/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! Translated to Rust and changed: of Module.h, BehaviorModule.h and UpdateModule.h what every module has, and of GameLogic.cpp who has his turn when: the heap of the sleepy updates.
//!
//! The heap is the exact order's. The fast one needs no order among those who are due in one phase: it has a list of modules for each who has turns, and for each phase when the first of them is due.

use crate::handles::{Idx, Mine};
use crate::turn::W;
use crate::world::{Done, World};
use fields::fields;
use std::sync::atomic::{AtomicBool, AtomicU8, AtomicU32, Ordering::Relaxed};
use xfer::{Retime, Snapshot, State, Unit, Xfer};

/// UpdateSleepTime: for how many frames a module sleeps. 1, UPDATE_SLEEP_NONE, is the next frame.
pub type SleepTime = u32;
pub const UPDATE_SLEEP_NONE: SleepTime = 1;
pub const UPDATE_SLEEP_FOREVER: SleepTime = 0x3fffffff;
/// What `W::dozes` and `W::dozesBeside` add to an answer
const DOZES: SleepTime = 1 << 31;
const BESIDE: SleepTime = 1 << 30;
/// What a module does until its next turn: it is awake, or sleeps by the rules; it dozes; it dozes, and wakes too when a row of its object is written.
const DOZES_NOT: u8 = 0;
const DOZES_ALONE: u8 = 1;
const DOZES_BESIDE: u8 = 2;

/// SleepyUpdatePhase
pub const PHASE_INITIAL: u8 = 0;
pub const PHASE_PHYSICS: u8 = 1;
pub const PHASE_NORMAL: u8 = 2;
pub const PHASE_FINAL: u8 = 3;
pub const PHASES: usize = 4;

fields! {
    /// Module, ObjectModule and BehaviorModule in one: three versions and no field in a saved game.
    #[derive(Clone)]
    pub struct BehaviorModule, state {
        /// The number of its ModuleData in the rules. It is given when the module is made and stays.
        m_moduleData: u32, state;
    }
}
impl Snapshot for BehaviorModule {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        (0..3).try_for_each(|_| xfer::xferVersion(xfer, 1).map(drop))
    }
}

fields! {
    #[derive(Clone)]
    pub struct UpdateModule : BehaviorModule, state {
        /// An absolute frame, with the phase in its two lowest bits. Only this file writes it.
        m_nextCallFrameAndPhase: NextCall, state;
        /// Its number in the heap, or its place among the modules of its object. NOT_THERE while nobody waits for it.
        m_indexInLogic: u32 = NOT_THERE, state;
    }
}
pub(crate) const NOT_THERE: u32 = u32::MAX;
/// It is written behind each turn. Atomic, so that it can be written where it stands while others read the same row, and a module that changes nothing else of itself is not copied for it.
/// The second one says how the module dozes until then: `W::dozes`.
#[derive(Default, Debug)]
pub struct NextCall(AtomicU32, AtomicU8);
impl NextCall {
    fn of(priority: u32) -> NextCall {
        NextCall(AtomicU32::new(priority), AtomicU8::new(DOZES_NOT))
    }
    fn get(&self) -> u32 {
        self.0.load(Relaxed)
    }
    #[inline(always)]
    fn dozes(&self) -> u8 {
        self.1.load(Relaxed)
    }
    fn set(&self, to: u32, dozes: u8) {
        self.0.store(to, Relaxed);
        self.1.store(dozes, Relaxed)
    }
}
impl Clone for NextCall {
    fn clone(&self) -> Self {
        NextCall(AtomicU32::new(self.get()), AtomicU8::new(self.dozes()))
    }
}
impl State for NextCall {
    fn put(&self, to: &mut Vec<u8>) {
        self.get().put(to);
        self.dozes().put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.0.get_mut().take(from)?;
        self.1.get_mut().take(from)
    }
    fn retime(&mut self, _: Unit, to: Retime) {
        let all = self.0.get_mut();
        *all = priority(to.at(*all >> 2), *all as u8 & 3)
    }
}
impl Snapshot for UpdateModule {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xfer::xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        let phase = self.m_nextCallFrameAndPhase.get() & 3;
        xfer.at("UpdateModule", "m_nextCallFrameAndPhase");
        let NextCall(next, dozes) = &mut self.m_nextCallFrameAndPhase;
        if *dozes.get_mut() != DOZES_NOT && xfer.getXferMode() != xfer::XferMode::XFER_LOAD {
            // Nobody knows there that it dozes, so it is awake. 0 stands for that, as in the oldest games.
            xfer::Saved::xfer(&mut { phase }, xfer)?
        } else {
            xfer::Saved::xfer(next.get_mut(), xfer)?
        }
        if xfer.getXferMode() == xfer::XferMode::XFER_LOAD {
            // ensure the phase matches.
            self.m_nextCallFrameAndPhase.set(self.m_nextCallFrameAndPhase.get() & !3 | phase, DOZES_NOT);
            // It is restored when all is loaded.
            self.m_indexInLogic = NOT_THERE
        }
        Ok(())
    }
}
crate::class!(BehaviorModule = 1, private, open);
crate::class!(UpdateModule = 2, private, open, is BehaviorModule);

impl UpdateModule {
    /// For a constructor whose module begins later than as soon as it can: `setWakeFrame` before the object is in the game.
    pub fn of(when: u32) -> UpdateModule {
        UpdateModule { m_nextCallFrameAndPhase: NextCall::of(priority(when, 0)), ..Default::default() }
    }
    /// The same for a row that is there already: in a constructor, as `setWakeFrame` in that of the C++.
    pub fn setFirstFrame(&mut self, when: u32) {
        self.m_nextCallFrameAndPhase.set(priority(when, 0), DOZES_NOT)
    }
    pub fn friend_getNextCallFrame(&self) -> u32 {
        self.m_nextCallFrameAndPhase.get() >> 2
    }
    pub fn getUpdatePhase(&self) -> u8 {
        self.m_nextCallFrameAndPhase.get() as u8 & 3
    }
    #[inline(always)]
    fn friend_setNextCallFrame(&self, frame: u32, dozes: u8) -> u32 {
        self.m_nextCallFrameAndPhase.set(priority(frame, self.getUpdatePhase()), dozes);
        self.m_nextCallFrameAndPhase.get()
    }
}
/// anything greater than "forever" is still "forever"
#[inline(always)]
fn priority(frame: u32, phase: u8) -> u32 {
    (if frame > UPDATE_SLEEP_FOREVER { UPDATE_SLEEP_FOREVER } else { frame }) << 2 | phase as u32
}

/// Who has his turn when.
#[derive(Default)]
pub(crate) struct Updates {
    isExact: bool,
    pub heap: Heap,
    /// By phase and place of who has turns: his modules of the phase, in the order in which he has them, each with its next frame.
    pub of: [Vec<Vec<(u32, u32)>>; PHASES],
    /// By phase and place: before this frame none of his modules is due. It may be too early, never too late.
    pub wake: [Vec<u32>; PHASES],
    /// The phases that have begun in this frame
    pub begun: [bool; PHASES],
    /// By place: whether one of his modules dozes so that it wakes when his own row is written.
    light: Vec<AtomicBool>,
}

/// m_sleepyUpdates, a vector that is maintained as a priority queue. A module keeps its number in it, and the queue is made of these numbers: so to move something in it touches a few small arrays and none of the modules.
#[derive(Default)]
pub(crate) struct Heap {
    pub modules: Vec<u32>,
    pub free: Vec<u32>,
    pub heap: Vec<u32>,
    pub priorities: Vec<u32>,
    pub places: Vec<u32>,
    /// m_curUpdateModule
    pub current: u32,
}

impl Heap {
    #[inline(always)]
    fn put(&mut self, i: usize, number: u32, priority: u32) {
        (self.heap[i], self.priorities[i]) = (number, priority);
        self.places[number as usize] = i as u32
    }
    /// pushSleepyUpdate
    fn push(&mut self, module: u32, priority: u32) -> u32 {
        let number = self.free.pop().unwrap_or_else(|| {
            self.modules.push(0);
            self.places.push(0);
            self.modules.len() as u32 - 1
        });
        self.modules[number as usize] = module;
        self.heap.push(number);
        self.priorities.push(priority);
        let i = self.heap.len() - 1;
        self.places[number as usize] = i as u32;
        self.rebalanceParent(i);
        number
    }
    /// eraseSleepyUpdate: swap with the final item, toss the final item, then rebalance
    pub fn erase(&mut self, number: u32) {
        let i = self.places[number as usize] as usize;
        self.free.push(number);
        if let (Some(last), Some(priority)) = (self.heap.pop(), self.priorities.pop())
            && i < self.heap.len()
        {
            self.put(i, last, priority);
            self.rebalance(i)
        }
    }
    // The C++ swaps a pair at each step of the two functions below. Here the one that moves is put down at the end.
    fn rebalanceParent(&mut self, mut i: usize) -> usize {
        let (number, priority, from) = (self.heap[i], self.priorities[i], i);
        while i > 0 {
            let parent = ((i + 1) >> 1) - 1;
            if self.priorities[parent] <= priority {
                break;
            }
            self.put(i, self.heap[parent], self.priorities[parent]);
            i = parent
        }
        if i != from {
            self.put(i, number, priority)
        }
        i
    }
    fn rebalanceChild(&mut self, mut i: usize) {
        let (number, priority, from, size) = (self.heap[i], self.priorities[i], i, self.heap.len());
        let mut child = ((i + 1) << 1) - 1;
        while child < size {
            // choose the higher-priority of the two children; we must be higher-pri than that.
            if child < size - 1 && self.priorities[child] > self.priorities[child + 1] {
                child += 1
            }
            // if we're higher-pri than our children, we're done.
            if priority <= self.priorities[child] {
                break;
            }
            self.put(i, self.heap[child], self.priorities[child]);
            i = child;
            child = ((i + 1) << 1) - 1
        }
        if i != from {
            self.put(i, number, priority)
        }
    }
    fn rebalance(&mut self, i: usize) {
        let i = self.rebalanceParent(i);
        self.rebalanceChild(i)
    }
    /// The one whose turn it was: the C++ puts its new frame where it stands and balances from the top, where it stood.
    pub fn done(&mut self, number: u32, priority: u32) {
        let i = self.places[number as usize] as usize;
        self.priorities[i] = priority;
        self.rebalance(0)
    }
    pub fn change(&mut self, number: u32, priority: u32) {
        let i = self.places[number as usize] as usize;
        self.priorities[i] = priority;
        self.rebalance(i)
    }
}

impl Updates {
    pub fn new(isExact: bool) -> Updates {
        Updates { isExact, heap: Heap { current: NOT_THERE, ..Default::default() }, ..Default::default() }
    }
    /// Places for so many.
    pub fn room(&mut self, places: usize) {
        if !self.isExact && self.wake[0].len() < places {
            self.of.iter_mut().for_each(|of| of.resize_with(places, Vec::new));
            self.wake.iter_mut().for_each(|wake| wake.resize(places, u32::MAX));
            self.light.resize_with(places, AtomicBool::default)
        }
    }
    /// The state of another has come, and who dozes in it stands in the rows. So whoever is written to next is looked at.
    pub fn anyMayDoze(&mut self) {
        self.light = self.wake[0].iter().map(|_| AtomicBool::new(true)).collect()
    }
}

/// Of GameLogic::registerObject
pub(crate) fn enter(world: &mut World, module: Idx<UpdateModule>, phase: u8, when: u32) {
    let mut first = if when != 0 { when } else { world[module].friend_getNextCallFrame() };
    if first == 0 {
        // that didn't bother to call setWakeFrame() in its ctor. this is legal.
        first = if world.frame == 0 { 1 } else { world.frame }
    }
    let dozes = world[module].m_nextCallFrameAndPhase.dozes();
    world[module].m_nextCallFrameAndPhase.set(phase as u32, DOZES_NOT);
    let priority = world[module].friend_setNextCallFrame(first, dozes);
    let who = world.owner_of(module.bits());
    let updates = &mut world.updates;
    world[module].m_indexInLogic = if updates.isExact {
        updates.heap.push(module.bits(), priority)
    } else {
        let place = Idx::<()>::of_bits(who).map_or(0, Idx::place);
        if dozes == DOZES_BESIDE {
            updates.light[place].store(true, Relaxed)
        }
        let (wake, of) = (&mut updates.wake[phase as usize][place], &mut updates.of[phase as usize][place]);
        *wake = if first < *wake { first } else { *wake };
        of.push((module.bits(), priority >> 2));
        of.len() as u32 - 1
    }
}

/// Of GameLogic::loadPostProcess: all modules that have turns, each with its phase, in the order of the C++'s list of objects. When each has its next one says its own row. The heap is made of them all at once, so it lies as the original's.
pub(crate) fn restore(world: &mut World, modules: impl Iterator<Item = (Idx<UpdateModule>, u8)>) {
    world.updates.heap = Heap { current: NOT_THERE, ..Default::default() };
    world.updates.of.iter_mut().flatten().for_each(Vec::clear);
    world.updates.wake.iter_mut().flatten().for_each(|wake| *wake = u32::MAX);
    world.updates.begun = Default::default();
    for (module, phase) in modules {
        if !world.isExact() {
            enter(world, module, phase, 0);
            continue;
        }
        // note that 'when' will only be zero for legacy save files.
        let when = match world[module].friend_getNextCallFrame() {
            0 => {
                if world.frame == 0 {
                    1
                } else {
                    world.frame
                }
            }
            when => when,
        };
        world[module].m_nextCallFrameAndPhase.set(phase as u32, DOZES_NOT);
        let priority = world[module].friend_setNextCallFrame(when, DOZES_NOT);
        let heap = &mut world.updates.heap;
        let number = heap.modules.len() as u32;
        heap.modules.push(module.bits());
        heap.heap.push(number);
        heap.priorities.push(priority);
        heap.places.push(number);
        world[module].m_indexInLogic = number
    }
    // remakeSleepyUpdate
    let heap = &mut world.updates.heap;
    if !heap.heap.is_empty() {
        (0..=heap.heap.len() / 2)
            .rev()
            .filter(|parent| *parent < heap.heap.len())
            .collect::<Vec<_>>()
            .into_iter()
            .for_each(|parent| heap.rebalanceChild(parent))
    }
}

/// Of GameLogic::processDestroyList: none of his modules has a turn any more.
pub(crate) fn leave<T>(world: &mut World, who: Idx<T>, modules: impl Iterator<Item = Idx<UpdateModule>>) {
    if !world.isExact() {
        world.updates.of.iter_mut().for_each(|of| of[who.place()].clear());
        world.updates.wake.iter_mut().for_each(|wake| wake[who.place()] = u32::MAX);
        return;
    }
    // Since erasing a single entry can shuffle others, the C++ looks through the whole heap for them, then erases the last first. Sorted by their places they come in the same order.
    let mut numbers: Vec<u32> =
        modules.map(|module| std::mem::replace(&mut world[module].m_indexInLogic, NOT_THERE)).filter(|number| *number != NOT_THERE).collect();
    let heap = &mut world.updates.heap;
    numbers.sort_by_key(|number| heap.places[*number as usize]);
    for number in numbers.into_iter().rev() {
        heap.erase(number)
    }
}

/// GameLogic::friend_awakenUpdateModule
#[inline]
pub(crate) fn awaken(w: &mut W, module: Mine<UpdateModule>, when: u32) {
    // You should not call setWakeFrame() from inside your update(), because it will be ignored, in favor of the return code from update.
    if w.current() == module.0.bits() {
        return;
    }
    let now = w.getFrame();
    if w[module].m_nextCallFrameAndPhase.dozes() != DOZES_NOT {
        w.wakes(module)
    }
    let next = w[module].friend_getNextCallFrame();
    // subtle but important case: if we are already awake, and someone calls setWakeFrame(self, UPDATE_SLEEP_NONE), we don't want to reset our wake frame, since that would prevent us from getting called THIS frame.
    if when == next || now > 0 && next == now && when == now + 1 {
        return;
    }
    set_next_call(w, module, when)
}
pub(crate) fn rouse(w: &mut W, module: Mine<UpdateModule>) {
    if w[module].m_nextCallFrameAndPhase.dozes() != DOZES_NOT {
        awaken(w, module, w.getFrame() + UPDATE_SLEEP_NONE)
    }
}
fn set_next_call(w: &mut W, module: Mine<UpdateModule>, when: u32) {
    let priority = w[module].friend_setNextCallFrame(when, DOZES_NOT);
    let number = w[module].m_indexInLogic;
    // Something that happens while the object is made: it does not wait for its turn yet.
    if number != NOT_THERE {
        w.set_next(number, priority)
    }
}

/// UpdateModule::update and what GameLogic::update does around it. `turn` calls `update`, or does not when its object is disabled, and says for how many frames the module sleeps.
pub type Turn = fn(&mut W, Mine<UpdateModule>) -> SleepTime;

/// All who are due in this frame, one after the other, as the heap has them.
pub(crate) fn in_order(world: &mut World, turn: Turn) {
    let now = world.frame;
    let mut out = std::mem::take(&mut world.out);
    while let Some(&number) = world.updates.heap.heap.first() {
        // we're done, everyone else is sleeping.
        if world.updates.heap.priorities[0] >> 2 > now {
            break;
        }
        let Some(module) = Idx::<UpdateModule>::of_bits(world.updates.heap.modules[number as usize]) else { break };
        let who = world.owner_of(module.bits());
        world.updates.heap.current = module.bits();
        let sleep = {
            let mut w = W::alone(world, &mut out, 0);
            w.begin_turn_of(who);
            turn(&mut w, Mine(module))
        };
        world.updates.heap.current = NOT_THERE;
        let priority = world[module].friend_setNextCallFrame(now + if sleep < 1 { UPDATE_SLEEP_NONE } else { sleep }, DOZES_NOT);
        world.updates.heap.done(number, priority);
        if let Some(done) = world.done {
            done(world, Done::Turn(module, sleep))
        }
    }
    world.out = out
}

/// A turn in a batch: all modules of the phase that are due, in the order in which their object has them.
#[inline]
pub(crate) fn in_batch(w: &mut W, phase: u8, turn: Turn) {
    let (now, place) = (w.getFrame(), w.whose::<UpdateModule>().0.place());
    // Nobody comes or goes while a batch runs, so the list stays as long as it is.
    let count = w.world().updates.of[phase as usize][place].len();
    for i in 0..count {
        let (module, next) = w.world().updates.of[phase as usize][place][i];
        if next > now {
            continue;
        }
        let Some(module) = Idx::<UpdateModule>::of_bits(module) else { continue };
        w.out.current = module.bits();
        w.begin_random(module.class());
        let begin = w.world().watched();
        let sleep = turn(w, Mine(module));
        if let (Some(begin), Some(end)) = (begin, w.world().watched()) {
            w.out.note_turn(module.class(), end - begin)
        }
        w.out.current = NOT_THERE;
        let dozes = match (sleep & DOZES != 0, sleep & BESIDE != 0) {
            (false, _) => DOZES_NOT,
            (true, false) => DOZES_ALONE,
            (true, true) => {
                w.world().updates.light[place].store(true, Relaxed);
                DOZES_BESIDE
            }
        };
        let sleep = sleep & !(DOZES | BESIDE);
        let priority = w[Mine(module)].friend_setNextCallFrame(now + if sleep < 1 { UPDATE_SLEEP_NONE } else { sleep }, dozes);
        // SAFETY: as in `set_next`.
        unsafe { *w.next_ptr(phase, place, i) = priority >> 2 }
    }
    let wake = w.world().updates.of[phase as usize][place].iter().map(|(_, next)| *next).min().unwrap_or(u32::MAX);
    // SAFETY: as in `set_next`.
    unsafe { *w.wake_ptr(phase, place) = wake }
}

impl W<'_> {
    /// What an `update` answers whose next turns would change nothing for so many frames: in the original it has them all the same. In the fast order it has none of them, and nobody can tell: it goes by what stands in its own row and by the time, and whoever
    /// writes to that row, or wakes it, finds it awake.
    #[inline(always)]
    pub fn dozes(&self, frames: SleepTime) -> SleepTime {
        if self.hasEachTurn() || frames <= UPDATE_SLEEP_NONE { UPDATE_SLEEP_NONE } else { DOZES | frames }
    }
    /// The same for one that goes by what stands in the row of its object too, and by nothing else of it: whoever writes there wakes it.
    #[inline(always)]
    pub fn dozesBeside(&self, frames: SleepTime) -> SleepTime {
        if self.hasEachTurn() || frames <= UPDATE_SLEEP_NONE { UPDATE_SLEEP_NONE } else { DOZES | BESIDE | frames }
    }
    /// Nobody dozes: in the exact order, and for a test (`World::isThorough`).
    #[inline(always)]
    pub fn hasEachTurn(&self) -> bool {
        self.isExact() || self.world().isThorough
    }
    /// The frame in which a module of mine would have its next turn in this phase if it did not doze: for whoever counts the turns that he does not have, and has to stop.
    pub fn nextTurn(&self, phase: u8) -> u32 {
        self.getFrame() + self.world().updates.begun[phase as usize] as u32
    }
    /// friend_getNextCallFrame, and of a module that dozes the frame in which it would have its next turn if it did not
    pub fn nextCallFrame<T: crate::Class + crate::Is<UpdateModule>>(&self, module: Mine<T>) -> u32 {
        let it = &self[module.up::<UpdateModule>()];
        if it.m_nextCallFrameAndPhase.dozes() != DOZES_NOT { self.nextTurnOf(module.up()) } else { it.friend_getNextCallFrame() }
    }
    /// When a module of mine that dozes would have its next turn if it did not: in this frame if its phase is still to come, or if one that comes before it in the same phase has its turn just now.
    fn nextTurnOf(&self, module: Mine<UpdateModule>) -> u32 {
        let (it, now) = (&self[module], self.getFrame());
        let phase = it.getUpdatePhase();
        let isAhead = self.turnOf().is_some_and(|current| {
            let current = &self[Mine(current)];
            current.getUpdatePhase() == phase && current.m_indexInLogic < it.m_indexInLogic
        });
        if isAhead { now } else { self.nextTurn(phase) }
    }
    /// Something has been written to my row at `at`: whoever dozes and goes by it wakes.
    #[inline(always)]
    pub(crate) fn written<T: crate::Class>(&mut self, at: crate::Idx<T>) {
        if const { T::IS_UPDATE } {
            let module = Mine(at.cast::<UpdateModule>());
            if self[module].m_nextCallFrameAndPhase.dozes() != DOZES_NOT && self.current() != at.bits() {
                self.wakes(module)
            }
        } else if T::NUMBER == self.world().who && self.world().updates.light.get(at.place()).is_some_and(|light| light.load(Relaxed)) {
            self.wakesAll()
        }
    }
    #[cold]
    fn wakes(&mut self, module: Mine<UpdateModule>) {
        let next = self.nextTurnOf(module);
        set_next_call(self, module, next)
    }
    #[cold]
    fn wakesAll(&mut self) {
        let place = self.whose::<UpdateModule>().0.place();
        self.world().updates.light[place].store(false, Relaxed);
        for phase in 0..PHASES {
            for i in 0..self.world().updates.of[phase][place].len() {
                if let Some(module) = Idx::<UpdateModule>::of_bits(self.world().updates.of[phase][place][i].0)
                    && self[Mine(module)].m_nextCallFrameAndPhase.dozes() == DOZES_BESIDE
                    && self.current() != module.bits()
                {
                    self.wakes(Mine(module))
                }
            }
        }
    }
    #[inline(always)]
    fn current(&self) -> u32 {
        if self.isExact() { self.world().updates.heap.current } else { self.out.current }
    }
    /// The module whose `update` runs now, if one does.
    pub fn turnOf(&self) -> Option<Idx<UpdateModule>> {
        Some(self.current()).filter(|current| *current != NOT_THERE).and_then(Idx::of_bits)
    }
    fn set_next(&mut self, number: u32, priority: u32) {
        if self.isExact() {
            return self.world_mut().updates.heap.change(number, priority);
        }
        let place = self.whose::<UpdateModule>().0.place();
        let (next, phase) = (priority >> 2, priority as u8 & 3);
        // SAFETY: these are of the one whose turn it is, and nobody else looks at them while a batch runs.
        unsafe {
            *self.next_ptr(phase, place, number as usize) = next;
            let wake = self.wake_ptr(phase, place);
            *wake = if next < *wake { next } else { *wake }
        }
    }
    fn wake_ptr(&self, phase: u8, place: usize) -> *mut u32 {
        (&raw const self.world().updates.wake[phase as usize][place]).cast_mut()
    }
    fn next_ptr(&self, phase: u8, place: usize, i: usize) -> *mut u32 {
        (&raw const self.world().updates.of[phase as usize][place][i].1).cast_mut()
    }
}

impl World {
    /// `W::written` while nobody has a turn: a deed writes to anybody.
    #[inline(always)]
    pub(crate) fn written<T: crate::Class>(&mut self, at: Idx<T>) {
        if const { T::IS_UPDATE } {
            // SAFETY: a module that has turns begins with what every one of them has (`class!`), and a reference points to a row.
            let dozes = unsafe { (*crate::world::row(self.table.as_ptr(), at).cast::<UpdateModule>()).m_nextCallFrameAndPhase.dozes() };
            if dozes != DOZES_NOT {
                wakeNow(self, at.cast())
            }
        } else if T::NUMBER == self.who && self.updates.light.get(at.place()).is_some_and(|light| light.load(Relaxed)) {
            wakeAllNow(self, at.place())
        }
    }
}
#[cold]
fn wakeNow(world: &mut World, module: Idx<UpdateModule>) {
    let place = Idx::<()>::of_bits(world.owner_of(module.bits())).map_or(0, Idx::place);
    // SAFETY: as in `World::written`. By `world[module]` it would be written once more.
    let it = unsafe { &*crate::world::row(world.table.as_ptr(), module) };
    let phase = it.getUpdatePhase() as usize;
    let next = world.frame + world.updates.begun[phase] as u32;
    it.friend_setNextCallFrame(next, DOZES_NOT);
    if it.m_indexInLogic != NOT_THERE {
        world.updates.of[phase][place][it.m_indexInLogic as usize].1 = next;
        let wake = &mut world.updates.wake[phase][place];
        *wake = if next < *wake { next } else { *wake }
    }
}
#[cold]
fn wakeAllNow(world: &mut World, place: usize) {
    world.updates.light[place].store(false, Relaxed);
    let all: Vec<u32> = world.updates.of.iter().flat_map(|of| of[place].iter().map(|(module, _)| *module)).collect();
    for module in all.into_iter().filter_map(Idx::<UpdateModule>::of_bits) {
        if world[module].m_nextCallFrameAndPhase.dozes() == DOZES_BESIDE {
            wakeNow(world, module)
        }
    }
}
