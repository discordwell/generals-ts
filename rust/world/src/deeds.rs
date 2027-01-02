//! What is done to others: noted while a batch runs, done when it is over, in an order that depends on nobody's place and no thread.

use crate::class::ClassInfo;
use crate::turn::{Mode, Now, W};
use crate::watch::Spent;
use crate::world::World;
use math::unitrandom::{UnitRandom, lots, mix};
use std::collections::BTreeMap;

/// When a deed is done, among all that the units have done in one batch: those with the lowest rank first, all of them, then the next ones. What a deed causes comes in its own rank, and when that has been, it comes once more.
/// The game has its list of them (docs/fast-order.md).
///
/// Within a rank they come in the order of the lots of those who do them, `mix(lots ^ number)`, drawn anew in each batch: so nobody is first because he was built first. What one and the same does stays in his order.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Rank {
    pub(crate) place: u8,
    pub(crate) byMaker: bool,
}
impl Rank {
    pub const fn of(place: u8) -> Rank {
        assert!(place < 255);
        Rank { place, byMaker: false }
    }
    /// Ascending by the number of who does it, and not by lot: where something is made that gets the next number. First what the batch itself has left, then what its deeds have.
    pub const fn ofMakers(place: u8) -> Rank {
        assert!(place < 255);
        Rank { place, byMaker: true }
    }
    /// When nothing else is left: `W::again`.
    pub(crate) const AGAIN: Rank = Rank { place: 255, byMaker: false };
}

/// 64 bytes that begin where a line of the caches does.
#[derive(Clone, Copy)]
#[repr(C, align(64))]
struct Line([u8; 64]);

type Run = unsafe fn(*const u128, &mut W);

#[derive(Clone, Copy)]
struct Note {
    rank: Rank,
    /// With the whole world, or in a turn of `whom`.
    alone: bool,
    /// A deed of a deed.
    late: bool,
    whom: u32,
    /// Numbers of the two.
    to: u32,
    by: u32,
    /// Where in `values` the deed lies: what it has caught.
    at: u32,
    run: Run,
}

/// What a piece of a batch leaves behind. On lines of its own: two threads write to neighbours all the time.
#[repr(align(128))]
pub(crate) struct Out {
    /// Rows that others read, as their owners have written them: which one, and its line in `room`.
    copies: Vec<(u32, u32, &'static ClassInfo)>,
    room: Vec<Line>,
    notes: Vec<Note>,
    values: Vec<u128>,
    pub gone: Vec<u32>,
    pub random: UnitRandom,
    /// The module whose turn it is.
    pub current: u32,
    /// For whoever measures: how long the modules of each class have had their turns, and how many there were
    turns: Vec<(u16, Spent)>,
    /// The same for deeds, by the place in the source that has written them
    done: BTreeMap<&'static str, Spent>,
    #[cfg(debug_assertions)]
    pub told: Vec<u32>,
}
impl Default for Out {
    fn default() -> Self {
        Out {
            copies: Vec::new(),
            room: Vec::new(),
            notes: Vec::new(),
            values: Vec::new(),
            gone: Vec::new(),
            random: UnitRandom::new(0, 0, 0, 0),
            current: u32::MAX,
            turns: Vec::new(),
            done: BTreeMap::new(),
            #[cfg(debug_assertions)]
            told: Vec::new(),
        }
    }
}

impl Out {
    #[cold]
    pub fn note_turn(&mut self, class: u16, time: std::time::Duration) {
        let once = Spent { all: time, count: 1, longest: time };
        match self.turns.iter_mut().find(|it| it.0 == class) {
            Some(it) => it.1.add(&once),
            None => self.turns.push((class, once)),
        }
    }
    #[cold]
    pub fn note_deed(&mut self, name: &'static str, time: std::time::Duration) {
        self.done.entry(name).or_default().add(&Spent { all: time, count: 1, longest: time })
    }
    /// One of the last `mine` copies.
    #[inline(always)]
    pub fn copy(&self, mine: u32, bits: u32) -> Option<*mut u8> {
        let from = self.copies.len() - mine as usize;
        self.copies[from..].iter().find(|copy| copy.0 == bits).map(|copy| self.room[copy.1 as usize..].as_ptr().cast_mut().cast())
    }
    /// # Safety
    /// `row` is a row of the class, and nobody writes to it.
    pub unsafe fn make_copy(&mut self, info: Option<&'static ClassInfo>, bits: u32, row: *const u8) -> *mut u8 {
        let Some(info) = info else { unreachable!("a row without a pool") };
        assert!(info.align <= align_of::<Line>());
        let at = self.room.len();
        self.room.resize(at + info.size.div_ceil(size_of::<Line>()), Line([0; 64]));
        self.copies.push((bits, at as u32, info));
        let copy = self.room[at..].as_mut_ptr().cast();
        // SAFETY: there is room for it, with its alignment.
        unsafe { (info.clone)(row, copy) };
        copy
    }
    /// The copies take the place of the rows.
    ///
    /// # Safety
    /// Nobody else looks at these rows meanwhile.
    unsafe fn hand_over(&mut self, world: *mut World) {
        for (bits, at, info) in self.copies.drain(..) {
            // SAFETY: the caller says so, and the bytes of the copy are forgotten.
            unsafe {
                let raw = *(*world).table.as_ptr().add((bits >> 23) as usize);
                let row = raw.rows.add((bits & 0x7f_ffff) as usize * info.size);
                if let Some(drop) = info.drop {
                    drop(row)
                }
                row.copy_from_nonoverlapping(self.room.as_ptr().add(at as usize).cast(), info.size)
            }
        }
        self.room.clear()
    }

    #[inline]
    pub fn note<D: FnOnce(&mut W) + Send + 'static>(&mut self, rank: Rank, alone: bool, (whom, to): (u32, u32), by: u32, does: D) {
        const { assert!(align_of::<D>() <= align_of::<u128>()) }
        // SAFETY: `at` is where a D was written, and it is taken out once.
        unsafe fn run<D: FnOnce(&mut W)>(at: *const u128, w: &mut W) {
            let begin = w.world().watched();
            // SAFETY: the caller says so.
            unsafe { at.cast::<D>().read()(w) }
            if let (Some(begin), Some(end)) = (begin, w.world().watched()) {
                w.out.note_deed(std::any::type_name::<D>(), end - begin)
            }
        }
        let at = self.values.len();
        self.values.resize(at + size_of::<D>().div_ceil(size_of::<u128>()), 0);
        // SAFETY: there is room for it.
        unsafe { self.values.as_mut_ptr().add(at).cast::<D>().write(does) };
        self.notes.push(Note { rank, alone, late: false, whom, to, by, at: at as u32, run: run::<D> })
    }
}

/// Deeds that wait for their rank.
#[derive(Default)]
pub(crate) struct Later {
    notes: Vec<Note>,
    values: Vec<u128>,
    /// Of the rank that is at work: what decides, and which note.
    order: Vec<(u64, u32, u32)>,
    /// Which of `order` go to one and the same, for those who do it themselves.
    groups: Vec<(u32, u32)>,
}
impl Later {
    fn gather(&mut self, out: &mut Out, late: bool) {
        let from = self.values.len() as u32;
        self.values.append(&mut out.values);
        self.notes.extend(out.notes.drain(..).map(|note| Note { at: note.at + from, late, ..note }))
    }
}

/// What the random numbers of a deed are drawn for: they are those of who does it, and what somebody is told he does with his own. `pass`: how often the rank has been at work in this batch, from 1. The occasion of a turn is the number of its module's class, below 512,
/// and what is done from outside has the highest bit.
fn occasion(pass: u8, batch: u32, rank: Rank) -> u16 {
    (if pass < 15 { pass } else { 15 } as u16) << 11 | (batch as u16) << 8 | rank.place as u16
}
pub(crate) const OUTSIDE: u16 = 1 << 15;
/// So many who are told something make a piece.
const PIECE: usize = 32;

impl World {
    /// Does what a batch has left, rank after rank, until nothing is left.
    pub(crate) fn settle(&mut self, batch: u32) {
        if self.isExact() {
            debug_assert!(self.out.notes.is_empty());
            return;
        }
        let mut later = std::mem::take(&mut self.later);
        for out in &mut self.outs {
            if !out.notes.is_empty() {
                later.gather(out, false)
            }
            self.gone.append(&mut out.gone)
        }
        later.gather(&mut self.out, false);
        let lots = lots(self.seed, self.frame, batch);
        if let Some(watch) = &mut self.watch {
            for out in self.outs.iter_mut().chain([&mut self.out]) {
                for (name, spent) in std::mem::take(&mut out.done) {
                    watch.sites.entry(name).or_default().add(&spent)
                }
            }
            for (class, spent) in self.outs.iter_mut().flat_map(|out| out.turns.drain(..)) {
                let name = self.pools[class as usize].as_ref().map_or("", |pool| pool.info.name);
                watch.turns.entry(name).or_default().add(&spent)
            }
        }
        let mut passes = [0u8; 256];
        while let Some(rank) = later.notes.iter().map(|note| note.rank).min_by_key(|rank| rank.place) {
            later.order.clear();
            // First the deeds, and when they are done what somebody is told.
            let is_alone = later.notes.iter().any(|note| note.rank == rank && note.alone);
            for (i, note) in later.notes.iter().enumerate().filter(|(_, note)| note.rank == rank && note.alone == is_alone) {
                let lot = mix(lots ^ note.by);
                // Those who are told something do it each for himself: which of them is first makes no difference, but his have to stand together.
                let order = match note.alone {
                    _ if rank.byMaker => (note.late as u64, note.by),
                    true => (lot as u64, 0),
                    false => (note.to as u64, lot),
                };
                later.order.push((order.0, order.1, i as u32))
            }
            // The last of the three keeps the order in which one and the same has done several things.
            later.order.sort_unstable();
            let pass = &mut passes[rank.place as usize];
            *pass = pass.saturating_add(1);
            let occasion = occasion(*pass, batch, rank);
            if let Some(watch) = &mut self.watch {
                let counts = watch.deeds.entry((batch, rank.place)).or_default();
                *(if is_alone { &mut counts.0 } else { &mut counts.1 }) += later.order.len() as u64
            }
            if is_alone {
                self.do_alone(&later, occasion)
            } else {
                self.do_themselves(&mut later, occasion)
            }
            later.notes.retain(|note| note.rank != rank || note.alone != is_alone);
            for out in &mut self.outs {
                if !out.notes.is_empty() {
                    later.gather(out, true)
                }
                self.gone.append(&mut out.gone)
            }
            later.gather(&mut self.out, true)
        }
        later.values.clear();
        self.later = later
    }

    fn do_alone(&mut self, later: &Later, occasion: u16) {
        let (seed, frame) = (self.seed, self.frame);
        let mut out = std::mem::take(&mut self.out);
        let mut last = u32::MAX;
        for &(_, _, i) in &later.order {
            let note = &later.notes[i as usize];
            if note.by != last {
                last = note.by;
                out.random = UnitRandom::new(seed, note.by, frame, occasion)
            }
            let mut w = W::alone(self, &mut out, 0);
            w.begin_turn(note.whom);
            // SAFETY: each note is done once.
            unsafe { (note.run)(later.values.as_ptr().add(note.at as usize), &mut w) }
        }
        self.out = out
    }

    fn do_themselves(&mut self, later: &mut Later, occasion: u16) {
        later.groups.clear();
        let Later { notes, values, order, groups, .. } = later;
        for (at, (_, _, i)) in order.iter().enumerate() {
            let whom = notes[*i as usize].whom;
            match groups.last_mut() {
                Some(last) if notes[order[last.0 as usize].2 as usize].whom == whom => last.1 = at as u32 + 1,
                _ => groups.push((at as u32, at as u32 + 1)),
            }
        }
        struct Values<'a>(&'a [u128]);
        // SAFETY: what a deed has caught is Send, and each is taken out by one thread.
        unsafe impl Sync for Values<'_> {}
        let (notes, order, groups, values) = (&notes[..], &order[..], &groups[..], &Values(values));
        self.pieces(groups.len(), PIECE, Mode::Copies, |w, group| {
            let (from, to) = groups[group];
            let first = &notes[order[from as usize].2 as usize];
            w.begin_turn(first.whom);
            w.begin_random_of(first.to, occasion);
            for (_, _, i) in &order[from as usize..to as usize] {
                let note = &notes[*i as usize];
                // SAFETY: each note is done once.
                unsafe { (note.run)(values.0.as_ptr().add(note.at as usize), w) }
            }
        })
    }

    /// Does `work` for each number below `count`, in pieces and on all threads, and then hands over what they have written.
    pub(crate) fn pieces(&mut self, count: usize, size: usize, mode: Mode, work: impl Fn(&mut W, usize) + Sync) {
        let pieces = count.div_ceil(size);
        if self.outs.len() < pieces {
            self.outs.resize_with(pieces, Out::default)
        }
        struct Shared(*mut World, *mut Out);
        // SAFETY: each piece is on one thread, with an `Out` of its own, and turn.rs says who writes what.
        unsafe impl Sync for Shared {}
        let mut outs = std::mem::take(&mut self.outs);
        let threads = self.threads.clone();
        let backwards = self.backwards;
        let shared = &Shared(self, outs.as_mut_ptr());
        // Whoever cuts the work into parts for others has to wait for them: what is little is done alone. What comes out is the same.
        let few = count <= 2 * size;
        let each = |all: &(dyn Fn(usize) + Sync)| if few { (0..pieces).for_each(all) } else { threads.run(pieces, all) };
        each(&|piece| {
            // SAFETY: as above.
            let mut w = unsafe { W::in_batch(shared.0, &mut *shared.1.add(piece), 0, mode) };
            let all = piece * size..count.min((piece + 1) * size);
            if backwards { all.rev().for_each(|i| work(&mut w, i)) } else { all.for_each(|i| work(&mut w, i)) }
        });
        if mode == Mode::Copies {
            // SAFETY: all turns are over, and nobody has written a row that is not his.
            each(&|piece| unsafe { (*shared.1.add(piece)).hand_over(shared.0) })
        }
        self.outs = outs
    }
}

impl World {
    /// The same as `Now::ask_each` for whoever only looks, from outside of a step: he may also see what only its owner knows, by the `World`.
    pub fn look_each<T: Send>(&mut self, count: usize, look: impl Fn(&World, &W, usize) -> T + Sync) -> Vec<T> {
        struct Shared(*mut World);
        // SAFETY: as long as `self` is borrowed nobody writes to the world, and those who look have it only to look.
        unsafe impl Sync for Shared {}
        let (isExact, threads) = (self.isExact(), self.threads.clone());
        let shared = &Shared(self);
        let mut answers: Vec<Option<T>> = (0..count).map(|_| None).collect();
        let one = |i: usize, answer: &mut [Option<T>]| {
            let mut out = Out::default();
            // SAFETY: as above.
            let (world, w) = unsafe { (&*shared.0, W::in_batch(shared.0, &mut out, 0, Mode::Alone)) };
            answer[0] = Some(look(world, &w, i))
        };
        // By the original's order a search leaves marks behind: see there.
        if isExact {
            answers.chunks_mut(1).enumerate().for_each(|(i, answer)| one(i, answer))
        } else {
            threads.each(&mut answers[..], 1, one)
        }
        answers.into_iter().flatten().collect()
    }
}
impl Now<'_> {
    /// Questions to the world as it is now that take long, one for each number below `count`, on all threads at once. The answers come in the order of the numbers, and are the same on any number of threads, since nobody changes anything meanwhile.
    /// Who asks sees what only its owner knows too, as in any deed.
    pub fn ask_each<T: Send>(&self, count: usize, ask: impl Fn(&Now, usize) -> T + Sync) -> Vec<T> {
        // By the original's order a search leaves marks behind for the next one (partition/src/search.rs): on several threads each would pass by whom another has met.
        if self.isExact() {
            return (0..count).map(|i| ask(self, i)).collect();
        }
        struct Shared(*mut World);
        // SAFETY: as long as `self` is borrowed nobody writes to the world, and those who ask have it only to look.
        unsafe impl Sync for Shared {}
        let shared = &Shared(std::ptr::from_ref(self.0.world()).cast_mut());
        let mut answers: Vec<Option<T>> = (0..count).map(|_| None).collect();
        self.0.world().threads.each(&mut answers[..], 1, |i, answer| {
            let mut out = Out::default();
            // SAFETY: as above.
            let w = unsafe { Now(W::in_batch(shared.0, &mut out, 0, Mode::Alone)) };
            answer[0] = Some(ask(&w, i))
        });
        answers.into_iter().flatten().collect()
    }
}
impl W<'_> {
    /// The random numbers of a module's turn: `class` is the occasion.
    #[inline(always)]
    pub(crate) fn begin_random(&mut self, class: u16) {
        self.begin_random_of(self.number(self.whose::<crate::BehaviorModule>().0), class)
    }
    #[inline(always)]
    pub(crate) fn begin_random_of(&mut self, number: u32, occasion: u16) {
        self.out.random = UnitRandom::new(self.world().seed, number, self.getFrame(), occasion)
    }
}

/// Places that read somebody to whom the same turn has just done something: file and line. In the fast order they see what was before. Each of them has to be looked at once, and mostly the rest of the rule belongs into `w.again`.
/// Only builds with debug assertions know them, in both orders.
pub fn readAgain() -> Vec<String> {
    SEEN.lock().map_or(Vec::new(), |seen| seen.iter().map(|(file, line)| format!("{file}:{line}")).collect())
}
static SEEN: std::sync::Mutex<std::collections::BTreeSet<(&'static str, u32)>> = std::sync::Mutex::new(std::collections::BTreeSet::new());
#[cfg(debug_assertions)]
pub(crate) fn seen_again(place: &'static std::panic::Location<'static>) {
    if let Ok(mut seen) = SEEN.lock() {
        seen.insert((place.file(), place.line()));
    }
}
