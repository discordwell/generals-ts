//! Everything that there is.

use crate::class::{Class, Is};
use crate::deeds::{Later, Out};
use crate::handles::{CLASSES, Idx, Mine};
use crate::pools::{Pool, Raw};
use crate::touched::Touched;
use crate::turn::{Now, W};
use crate::updates::{SleepTime, UpdateModule, Updates};
use bynumber::ByNumber;
use math::randomvalue::Seed;
use math::unitrandom::UnitRandom;
use std::any::{Any, TypeId};
use std::ops::{Index, IndexMut};
use std::sync::Arc;
use threads::Threads;
use xfer::{Names, Retime, State, Unit};

/// In which order those have their effect who have it in one frame.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Order {
    /// The original's: one after the other, as its heap of updates has them, each effect at once, all random numbers from one stream. The judge compares it, and old recordings play by it.
    Exact,
    /// docs/fast-order.md, by its number: batches in which everybody sees what was before them.
    Fast(u32),
}

/// What is over in a frame of the exact order, for the judge, who looks at the world after each of them.
#[derive(Clone, Copy, Debug)]
pub enum Done {
    /// A module has had its turn, or would have had one if its object were not disabled, and for how many frames it sleeps.
    Turn(Idx<UpdateModule>, SleepTime),
    /// Another part of the frame, by its name in object/src/holes.rs.
    Part(&'static str),
}

/// What there is once: the ground, the partition manager, the players. Its `State` says what of it changes in a game and cannot be worked out again.
pub trait One: State + Any + Send + Sync {
    /// Its place in the world.
    const NUMBER: usize;
}
pub(crate) struct Entry {
    kind: TypeId,
    pub one: Box<dyn Any + Send + Sync>,
    pub name: &'static str,
    pub put: fn(&(dyn Any + Send + Sync), &mut Vec<u8>),
    pub put_share: fn(&(dyn Any + Send + Sync), usize, usize, &mut Vec<u8>),
    pub show: fn(&(dyn Any + Send + Sync), &mut Vec<u8>, &mut Names),
    pub take: fn(&mut (dyn Any + Send + Sync), &mut &[u8]) -> xfer::Result<()>,
    pub retime: fn(&mut (dyn Any + Send + Sync), Retime),
}

pub struct World {
    /// Of each class where its rows are. Turns on other threads read it.
    pub(crate) table: Box<[Raw; CLASSES]>,
    pub(crate) pools: Vec<Option<Pool>>,
    pub(crate) ones: Vec<Option<Entry>>,
    /// What the files say. It does not change while there is a world, but for how many steps a second the numbers are.
    pub(crate) rules: Arc<dyn Any + Send + Sync>,
    /// What type they are. Every rule asks for them, and `downcast_ref` would ask by way of a virtual function.
    rulesKind: TypeId,
    pub(crate) order: Order,
    pub frame: u32,
    pub(crate) seed: u32,
    /// The original's one stream: the exact order's.
    pub random: Seed,
    pub(crate) updates: Updates,
    pub(crate) touched: Touched,
    /// The class of those who have turns.
    pub(crate) who: u16,
    /// By place of who has turns: his number, the original's ObjectID.
    pub(crate) numbers: Vec<u32>,
    /// By number: he, as a reference, or 0. No number is given twice.
    pub(crate) byNumber: ByNumber,
    /// Who goes when the frame is over.
    pub gone: Vec<u32>,
    /// For what runs alone.
    pub(crate) out: Out,
    /// What each piece of a batch leaves behind.
    pub(crate) outs: Vec<Out>,
    pub(crate) later: Later,
    /// How often in this frame something was done from outside: each time with other random numbers.
    pub(crate) outside: u16,
    /// The same when the last step of the game was over: `step`
    pub(crate) counted: u16,
    pub threads: Arc<Threads>,
    /// How often in a second there is a frame: 30, the original's, or 60. The rules were read for it: see `goOnWith`.
    pub(crate) steps: u32,
    isMacro: bool,
    /// For a test: every batch from its end.
    pub backwards: bool,
    /// For a test: nobody dozes (`W::dozes`). The game has to be the same.
    pub isThorough: bool,
    /// For the judge, and only in the exact order.
    pub done: Option<fn(&mut World, Done)>,
    /// For the judge too: each random number of the exact order since he has looked last, its bounds, and who has drawn it; and what else `W::note` has been told.
    pub drawn: Option<Vec<String>>,
    /// For whoever measures: `watch.rs`
    pub watch: Option<Box<crate::watch::Watch>>,
}

// SAFETY: the pointers of `table` go to rows that `pools` own, and those are Send and Sync.
unsafe impl Send for World {}
// SAFETY: as above.
unsafe impl Sync for World {}

impl World {
    pub fn new(order: Order, seed: u32, rules: Arc<dyn Any + Send + Sync>, threads: Arc<Threads>) -> World {
        let mut byNumber = ByNumber::default();
        // INVALID_ID is nobody's.
        byNumber.grow(1);
        World {
            table: Box::new([Raw::NONE; CLASSES]),
            pools: (0..CLASSES).map(|_| None).collect(),
            ones: Vec::new(),
            rulesKind: (*rules).type_id(),
            rules,
            order,
            frame: 0,
            seed,
            random: Seed::new(seed),
            updates: Updates::new(order == Order::Exact),
            touched: Touched::default(),
            who: 0,
            numbers: Vec::new(),
            byNumber,
            gone: Vec::new(),
            out: Out::default(),
            outs: Vec::new(),
            later: Later::default(),
            outside: 0,
            counted: 0,
            threads,
            steps: 30,
            isMacro: false,
            backwards: false,
            isThorough: false,
            done: None,
            drawn: None,
            watch: None,
        }
    }
    pub fn order(&self) -> Order {
        self.order
    }
    /// LOGICFRAMES_PER_SECOND of this game
    #[inline(always)]
    pub fn steps(&self) -> u32 {
        self.steps
    }
    /// Macro mode (docs/macro.md): whole wars of computers in seconds, to try plans. Its steps are long, and what would break with them has a simpler form. Nobody plays it.
    #[inline(always)]
    pub fn isMacro(&self) -> bool {
        self.isMacro
    }
    pub fn setMacro(&mut self) {
        self.isMacro = true
    }
    /// Before anything is in the world.
    pub fn setSteps(&mut self, steps: u32) {
        assert!(steps == 60 || steps > 0 && 30 % steps == 0, "a game has 60 or 30 frames a second, and macro mode 15, 10, 6 or 5");
        self.steps = steps
    }
    /// From now on chance decides otherwise. For a match that has ended in a fault and goes on from before it: with the same numbers it would come to the same fault.
    pub fn stir(&mut self, by: u32) {
        self.seed ^= by;
        self.random.words[0] ^= by
    }
    /// For a state that comes from a game with so many steps a second: what is here now is of no use any more. `rules` are the same ones, read for it.
    pub fn readFor(&mut self, steps: u32, rules: Arc<dyn Any + Send + Sync>) {
        assert!((*rules).type_id() == self.rulesKind, "other rules than the world was made with");
        self.setSteps(steps);
        self.rules = rules
    }
    /// What the files say.
    #[inline(always)]
    pub fn rules<R: 'static>(&self) -> &R {
        assert!(self.rulesKind == TypeId::of::<R>(), "the world was made with other rules");
        // SAFETY: they are an R, as has just been asked, and stay the same as long as the world lives.
        unsafe { &*(&raw const *self.rules).cast::<R>() }
    }
    #[inline(always)]
    pub fn isExact(&self) -> bool {
        self.order == Order::Exact
    }

    // ---- rows

    fn pool<T: Class>(&mut self) -> &mut Pool {
        self.pools[T::NUMBER as usize].get_or_insert_with(|| Pool::new(T::INFO))
    }
    fn add_to<T: Class>(&mut self, row: T, owner: impl FnOnce(u32) -> u32) -> Idx<T> {
        let pool = self.pool::<T>();
        assert!(pool.info.name == T::NAME, "{} and {} have the same number", pool.info.name, T::NAME);
        let place = pool.take(0);
        let at = Idx::new(T::NUMBER, place);
        pool.owners[place] = owner(at.bits());
        // SAFETY: a row of T is there, and `&mut self` says that nobody holds a reference to it.
        unsafe { *pool.at(place).cast::<T>() = row };
        self.table[T::NUMBER as usize] = pool.raw();
        at
    }
    /// A row that belongs to somebody.
    pub fn add<T: Class, O>(&mut self, row: T, owner: Idx<O>) -> Idx<T> {
        self.touched.touch(owner.place(), self.frame);
        self.add_to(row, |_| owner.bits())
    }
    /// A row that belongs to nobody: a team, a player. Deeds write it.
    pub fn add_free<T: Class>(&mut self, row: T) -> Idx<T> {
        self.add_to(row, |own| own)
    }
    /// Somebody new, who will have turns. He gets the next number.
    pub fn begin<T: Class>(&mut self, row: T) -> Idx<T> {
        assert!(self.who == 0 || self.who == T::NUMBER, "only one class has turns");
        self.who = T::NUMBER;
        let who = self.add_to(row, |own| own);
        let number = self.byNumber.len();
        self.byNumber.set(number, who.bits());
        if self.numbers.len() <= who.place() {
            self.numbers.resize(who.place() + 1, 0)
        }
        self.numbers[who.place()] = number;
        self.updates.room(who.place() + 1);
        self.touched.room(who.place() + 1, self.frame);
        self.touched.touch(who.place(), self.frame);
        who
    }
    /// The next one who comes gets this number, if it is a higher one: a saved game or a map says it.
    pub fn nextNumber(&mut self, number: u32) {
        self.byNumber.grow(number)
    }
    pub fn give_back<T>(&mut self, at: Idx<T>) {
        if let Some(pool) = &mut self.pools[at.class() as usize] {
            pool.give_back(at.place())
        }
    }
    /// He is no more: his number finds nobody, and his row is as new. His other rows go one by one before him.
    pub fn end<T: Class>(&mut self, who: Idx<T>) {
        let number = std::mem::take(&mut self.numbers[who.place()]);
        self.byNumber.set(number, 0);
        self.give_back(who)
    }
    /// All rows of a class, as they lie: for what does not hang on an order.
    pub fn all<T: Class>(&self) -> impl Iterator<Item = Idx<T>> + '_ {
        let owners = self.pools[T::NUMBER as usize].as_ref().map_or(&[][..], |pool| &pool.owners);
        owners.iter().enumerate().filter(|(_, owner)| **owner != 0).map(|(place, _)| Idx::new(T::NUMBER, place))
    }
    /// Memory of the rows of each class, in bytes, and how large one is, without what it holds elsewhere
    pub fn room(&self) -> Vec<(&'static str, usize, usize)> {
        self.pools.iter().flatten().map(|pool| (pool.info.name, pool.bytes(), pool.info.size)).collect()
    }

    #[inline(always)]
    pub(crate) fn owner_of(&self, bits: u32) -> u32 {
        let Some(at) = Idx::<()>::of_bits(bits) else { return 0 };
        let raw = &self.table[at.class() as usize];
        if raw.owners.is_null() || cfg!(debug_assertions) && self.pools[at.class() as usize].as_ref().is_none_or(|pool| at.place() >= pool.owners.len()) {
            return 0;
        }
        // SAFETY: a reference comes from `add`, and places are never taken away.
        unsafe { *raw.owners.add(at.place()) }
    }
    /// Whose row it is.
    pub fn owner<T, O: Class>(&self, of: Idx<T>) -> Option<Idx<O>> {
        Idx::of_bits(self.owner_of(of.bits()))
    }
    /// Is it of the class or of one derived from it?
    pub fn is<H: Class>(&self, it: Idx<impl Class>) -> bool {
        it.class() == H::NUMBER || self.pools[it.class() as usize].as_ref().is_some_and(|pool| pool.info.bases.contains(&H::NUMBER))
    }
    /// The same as one of a class below that has others below it in its turn.
    pub fn down<T: Class, H: Class + Is<T>>(&self, it: Idx<T>) -> Option<Idx<H>> {
        self.is::<H>(it).then(|| it.cast())
    }

    /// The one who lies there: for arrays that go beside a pool.
    #[inline(always)]
    pub fn at_place<T: Class>(&self, place: usize) -> Idx<T> {
        assert!(self.pools[T::NUMBER as usize].as_ref().is_some_and(|pool| place < pool.owners.len()));
        Idx::new(T::NUMBER, place)
    }

    // ---- who there is

    /// Not for who has gone, even if somebody else has his row.
    pub fn isThere<T: Class>(&self, who: Idx<T>) -> bool {
        self.owner_of(who.bits()) != 0
    }
    /// m_nextObjID
    pub fn nextObjectID(&self) -> u32 {
        self.byNumber.len()
    }
    /// The heap of the exact order as it lies, for the judge: each module and its next frame.
    pub fn heap(&self) -> impl Iterator<Item = (Idx<UpdateModule>, u32)> + '_ {
        let heap = &self.updates.heap;
        heap.heap.iter().zip(&heap.priorities).filter_map(|(number, priority)| Some((Idx::of_bits(heap.modules[*number as usize])?, priority >> 2)))
    }
    /// How many modules wait for their turn in the heap: the exact order's.
    pub fn waiting(&self) -> Option<usize> {
        self.isExact().then_some(self.updates.heap.heap.len())
    }
    /// GameLogic::findObjectByID. Whoever is no more is not found.
    #[inline(always)]
    pub fn find<T: Class>(&self, number: u32) -> Option<Idx<T>> {
        Idx::of_bits(self.byNumber.get(number))
    }
    #[inline(always)]
    pub fn number<T>(&self, who: Idx<T>) -> u32 {
        self.numbers[who.place()]
    }

    // ---- what there is once

    pub fn put<T: One>(&mut self, one: T) {
        if self.ones.len() <= T::NUMBER {
            self.ones.resize_with(T::NUMBER + 1, || None)
        }
        // Two branches that are merged may have taken the same number.
        let isFree = self.ones[T::NUMBER].as_ref().is_none_or(|entry| entry.kind == TypeId::of::<T>());
        assert!(isFree, "{} has the number {} of something else", std::any::type_name::<T>(), T::NUMBER);
        self.give(Box::new(one))
    }
    #[inline(always)]
    pub fn the<T: One>(&self) -> &T {
        let Some(Some(entry)) = self.ones.get(T::NUMBER) else { nobody::<T>() };
        if entry.kind != TypeId::of::<T>() {
            nobody::<T>()
        }
        // SAFETY: it is a T: `give` has noted it. `downcast_ref` would ask by way of a virtual function.
        unsafe { &*(&raw const *entry.one).cast::<T>() }
    }
    #[inline(always)]
    pub fn the_mut<T: One>(&mut self) -> &mut T {
        self.ones.get_mut(T::NUMBER).and_then(|entry| entry.as_mut()?.one.downcast_mut()).unwrap_or_else(|| nobody::<T>())
    }
    pub(crate) fn lend<T: One>(&mut self) -> Box<T> {
        self.ones.get_mut(T::NUMBER).and_then(|entry| entry.take()?.one.downcast().ok()).unwrap_or_else(|| nobody::<T>())
    }
    pub(crate) fn give<T: One>(&mut self, one: Box<T>) {
        let name = std::any::type_name::<T>().rsplit("::").next().unwrap_or("");
        self.ones[T::NUMBER] = Some(Entry {
            kind: TypeId::of::<T>(),
            one,
            name,
            put: |one, to| one.downcast_ref::<T>().unwrap_or_else(|| nobody::<T>()).put(to),
            put_share: |one, share, of, to| one.downcast_ref::<T>().unwrap_or_else(|| nobody::<T>()).put_share(share, of, to),
            show: |one, to, names| one.downcast_ref::<T>().unwrap_or_else(|| nobody::<T>()).show(to, names),
            take: |one, from| one.downcast_mut::<T>().unwrap_or_else(|| nobody::<T>()).take(from),
            retime: |one, to| one.downcast_mut::<T>().unwrap_or_else(|| nobody::<T>()).retime(Unit::Nothing, to),
        })
    }
    /// For a function of something that is there once and needs the world beside it. Meanwhile it is not in the world.
    pub fn with<T: One, R>(&mut self, does: impl FnOnce(&mut T, &mut World) -> R) -> R {
        let mut one = self.lend::<T>();
        let result = does(&mut one, self);
        self.give(one);
        result
    }

    // ---- who does something from outside

    /// Something is done to `who`, or he does something, while no batch runs: an order of a player, the making of somebody. It counts at once in both orders, and what waits because he has said `then` is done when this returns.
    pub fn now<T, R>(&mut self, who: Idx<T>, does: impl FnOnce(&mut Now) -> R) -> R {
        let number = self.numbers.get(who.place()).copied().unwrap_or(0);
        self.run_outside(who.bits(), number, does)
    }
    /// The same when it is nobody's turn: an order to a player himself.
    pub fn now_nobody<R>(&mut self, does: impl FnOnce(&mut Now) -> R) -> R {
        self.run_outside(0, 0, does)
    }
    /// In place of `now`, where it is known that nothing would be done: whoever comes behind him draws the same random numbers.
    pub fn nothing(&mut self) {
        if !self.isExact() {
            self.outside = (self.outside + 1) & !crate::deeds::OUTSIDE
        }
    }
    /// A step of the game. What was done from outside since the last one does not count: whoever has saved the game, or has looked at it with `now`, has changed no random number of this step.
    pub fn step<R>(&mut self, does: impl FnOnce(&mut World) -> R) -> R {
        self.outside = self.counted;
        let result = does(self);
        self.counted = self.outside;
        result
    }
    /// A question to the rules by whoever only looks: the page, a test. It changes nothing, so a world that is asked goes on like one that is not.
    pub fn ask<R>(&mut self, question: impl FnOnce(&W) -> R) -> R {
        let mut out = std::mem::take(&mut self.out);
        let answer = question(&W::alone(self, &mut out, 0));
        self.out = out;
        answer
    }
    /// The same for what only its owner knows, or a deed.
    pub fn ask_all<R>(&mut self, question: impl FnOnce(&Now) -> R) -> R {
        let mut out = std::mem::take(&mut self.out);
        let answer = question(&Now(W::alone(self, &mut out, 0)));
        self.out = out;
        answer
    }
    fn run_outside<R>(&mut self, who: u32, number: u32, does: impl FnOnce(&mut Now) -> R) -> R {
        let mut out = std::mem::take(&mut self.out);
        if !self.isExact() {
            out.random = UnitRandom::new(self.seed, number, self.frame, crate::deeds::OUTSIDE | self.outside);
            self.outside = (self.outside + 1) & !crate::deeds::OUTSIDE
        }
        let result = does(&mut Now(W::alone(self, &mut out, who)));
        self.out = out;
        self.settle(crate::batch::BETWEEN);
        result
    }
}

#[cold]
fn nobody<T>() -> ! {
    panic!("there is no {} in this world, or it is at work itself", std::any::type_name::<T>())
}

impl<T: Class> Index<Idx<T>> for World {
    type Output = T;
    #[inline(always)]
    fn index(&self, at: Idx<T>) -> &T {
        debug_assert!(self.owner_of(at.bits()) != 0, "{at:?} is nobody's");
        // SAFETY: a reference comes from `add`, and rows are never taken away.
        unsafe { &*row(self.table.as_ptr(), at) }
    }
}
impl<T: Class> IndexMut<Idx<T>> for World {
    #[inline(always)]
    fn index_mut(&mut self, at: Idx<T>) -> &mut T {
        debug_assert!(self.owner_of(at.bits()) != 0, "{at:?} is nobody's");
        self.touched.touch((self.owner_of(at.bits()) & 0x7f_ffff) as usize, self.frame);
        self.written(at);
        // SAFETY: as above.
        unsafe { &mut *row(self.table.as_ptr(), at) }
    }
}
impl<T: Class> Index<Mine<T>> for World {
    type Output = T;
    #[inline(always)]
    fn index(&self, at: Mine<T>) -> &T {
        &self[at.idx()]
    }
}
impl<T: Class> IndexMut<Mine<T>> for World {
    #[inline(always)]
    fn index_mut(&mut self, at: Mine<T>) -> &mut T {
        &mut self[at.idx()]
    }
}

/// Where a row lies. That of a class without others below it is found without a look at its class.
///
/// # Safety
/// `table` is a world's, and `at` one of its references.
#[inline(always)]
pub(crate) unsafe fn row<T: Class>(table: *const Raw, at: Idx<T>) -> *mut T {
    // SAFETY: the caller says so.
    unsafe {
        if T::FINAL {
            (*table.add(T::NUMBER as usize)).rows.cast::<T>().add(at.place())
        } else {
            let raw = *table.add(at.class() as usize);
            raw.rows.add(at.place() * raw.stride as usize).cast()
        }
    }
}
