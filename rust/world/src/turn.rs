//! The world as a rule sees it.

use crate::class::{Class, Is, Shared};
use crate::deeds::{Out, Rank};
use crate::handles::{Idx, Mine};
use crate::pools::Raw;
use crate::updates::UpdateModule;
use crate::world::{One, World, row};
use math::randomvalue::RandomStream;
use math::real::realBits;
use std::marker::PhantomData;
use std::ops::{Deref, DerefMut, Index, IndexMut};

/// How a turn writes its own rows.
#[derive(Clone, Copy, PartialEq, Eq)]
pub(crate) enum Mode {
    /// Nobody else is at work: the exact order, and deeds.
    Alone,
    /// Others read the shared ones at the same time: into copies, which take the place of the rows when the batch is over.
    Copies,
    /// Nobody in this batch looks at others: in place.
    InPlace,
}

/// The world for the one whose turn it is. He reads the rows of others (`w[idx]`), reads and writes his own (`w[mine]`), and does something to others only with [`W::then`] and [`W::tell`].
///
/// In the exact order he sees all as it is at this moment. In the fast one he sees others as they were before the batch, and himself as he is now.
pub struct W<'a> {
    table: *const Raw,
    world: *mut World,
    pub(crate) out: &'a mut Out,
    me: u32,
    mode: Mode,
    /// How many of his rows he has copied.
    copies: u32,
    /// A bit for the place of each of them, modulo 64: most rows that he reads are others', and then this says at once that there is no copy.
    copied: u64,
    /// It is a turn and not a deed, so what he does to others has its effect later in the fast order: see `readAgain`.
    is_turn: bool,
    rules: PhantomData<&'a ()>,
}

/// The whole world, with nobody else at work. A deed gets it, in both orders: it reads and writes everybody (`w[idx]`), and what it does counts at once, as in the C++.
///
/// It is somebody's turn too, `w.me()`, so whatever takes a `&mut W` takes a `&mut Now`; for somebody else's there is [`Now::be`].
#[repr(transparent)]
pub struct Now<'a>(pub(crate) W<'a>);

impl<'a> W<'a> {
    pub(crate) fn alone(world: &'a mut World, out: &'a mut Out, me: u32) -> W<'a> {
        W { table: world.table.as_ptr(), world, out, me, mode: Mode::Alone, copies: 0, copied: 0, is_turn: false, rules: PhantomData }
    }
    /// # Safety
    /// Nobody writes to the world until the batch is over, but each turn its own rows, and nobody else has a turn of `me`.
    #[inline(always)]
    pub(crate) unsafe fn in_batch(world: *mut World, out: &'a mut Out, me: u32, mode: Mode) -> W<'a> {
        // SAFETY: the caller says so.
        let table = unsafe { (*world).table.as_ptr() };
        W { table, world, out, me, mode, copies: 0, copied: 0, is_turn: true, rules: PhantomData }
    }
    /// In a batch it is read only for what nobody writes there.
    #[inline(always)]
    pub(crate) fn world(&self) -> &World {
        // SAFETY: there is no `&mut World` while a `W` is used but the one from which it was made.
        unsafe { &*self.world }
    }
    #[inline(always)]
    pub(crate) fn world_mut(&mut self) -> &mut World {
        debug_assert!(self.mode == Mode::Alone);
        // SAFETY: as above, and nobody else is at work.
        unsafe { &mut *self.world }
    }

    // ---- who

    /// Whose turn it is. The crate that has the class gives it a shorter name: `w.me()`.
    #[inline(always)]
    pub fn whose<T: Class>(&self) -> Mine<T> {
        debug_assert!(self.me != 0, "nobody's turn");
        // SAFETY: who has turns is of one class only, and `me` is one of them.
        Mine(unsafe { Idx::of_bits(self.me).unwrap_unchecked() })
    }
    #[inline(always)]
    pub fn isMe<T>(&self, who: Idx<T>) -> bool {
        who.bits() == self.me
    }
    /// My own row by a reference to it, so that I can write to it.
    #[inline(always)]
    #[track_caller]
    pub fn mine<T: Class>(&self, it: Idx<T>) -> Mine<T> {
        assert!(self.world().owner_of(it.bits()) == self.me, "{it:?} is somebody else's");
        Mine(it)
    }
    #[inline(always)]
    pub fn owner<T, O: Class>(&self, of: Idx<T>) -> Option<Idx<O>> {
        self.world().owner(of)
    }
    #[inline(always)]
    pub fn is<H: Class>(&self, it: Idx<impl Class>) -> bool {
        self.world().is::<H>(it)
    }
    #[inline(always)]
    pub fn down<T: Class, H: Class + Is<T>>(&self, it: Idx<T>) -> Option<Idx<H>> {
        self.world().down(it)
    }
    /// Nobody has given this row back: for whoever keeps a reference over a deed that may have ended him.
    pub fn isThere<T: Class>(&self, it: Idx<T>) -> bool {
        self.world().isThere(it)
    }
    /// GameLogic::findObjectByID
    #[inline(always)]
    pub fn find<T: Class>(&self, number: u32) -> Option<Idx<T>> {
        self.world().find(number)
    }
    /// His ObjectID.
    #[inline(always)]
    pub fn number<T>(&self, who: Idx<T>) -> u32 {
        self.world().number(who)
    }

    #[inline(always)]
    pub fn at_place<T: Class>(&self, place: usize) -> Idx<T> {
        self.world().at_place(place)
    }
    /// The number of anybody's ModuleData: it never changes.
    #[inline(always)]
    pub fn moduleData(&self, module: Idx<crate::BehaviorModule>) -> u32 {
        // SAFETY: only this one field is looked at, which nobody writes once the module is made.
        unsafe { (&raw const (*row(self.table, module)).m_moduleData).read() }
    }

    // ---- what is there for all

    #[inline(always)]
    pub fn getFrame(&self) -> u32 {
        self.world().frame
    }
    /// LOGICFRAMES_PER_SECOND of this game: 30 or 60, and fewer in macro mode. `object::frames` turns the original's frames into them.
    #[inline(always)]
    pub fn steps(&self) -> u32 {
        self.world().steps()
    }
    #[inline(always)]
    pub fn isExact(&self) -> bool {
        self.world().isExact()
    }
    /// Macro mode: what would break with its long steps has a simpler form there.
    #[inline(always)]
    pub fn isMacro(&self) -> bool {
        self.world().isMacro()
    }
    /// Others have their turns at the same time and look at him. If not, he may write at once what stands beside the rows, as long as nobody but he writes there.
    #[inline(always)]
    pub fn othersLook(&self) -> bool {
        self.mode == Mode::Copies
    }
    /// The whole world, for a rule that needs an answer from somebody whom it changes: in the exact order always, in the fast one only inside of a deed. Whoever may come to such a place in a turn has the whole turn as a deed
    /// (`then`), with a rank that says among whom he is.
    #[inline(always)]
    pub fn asDeed(&mut self) -> Option<&mut Now<'a>> {
        if self.mode == Mode::Alone { Some(as_now(self)) } else { None }
    }
    /// What there is once: `w.the::<TerrainLogic>()`. In a turn it is as the batch found it.
    #[inline(always)]
    pub fn the<T: One>(&self) -> &T {
        self.world().the()
    }
    /// What the files say. It can be held while the world changes.
    #[inline(always)]
    pub fn rules<R: 'static>(&self) -> &'a R {
        // SAFETY: the world holds the rules as long as it lives, does not change them, and lives longer than 'a.
        unsafe { (*self.world).rules() }
    }

    // ---- chance

    /// GameLogicRandomValue
    #[inline]
    #[track_caller]
    pub fn int(&mut self, lo: i32, hi: i32) -> i32 {
        if !self.isExact() {
            return self.out.random.int(lo, hi);
        }
        let (before, number) = (self.world().random.draws, self.world_mut().random.int(lo, hi));
        self.drawn(before, |who| format!("i32 {lo} {hi} {number} {who}"));
        number
    }
    /// GameLogicRandomValueReal
    #[inline]
    #[track_caller]
    pub fn real(&mut self, lo: f32, hi: f32) -> f32 {
        if !self.isExact() {
            return self.out.random.real(lo, hi);
        }
        let (before, number) = (self.world().random.draws, self.world_mut().random.real(lo, hi));
        self.drawn(before, |who| format!("f32 {:08x} {:08x} {:08x} {who}", realBits(lo), realBits(hi), realBits(number)));
        number
    }
    /// For the judge: a line of what happens beside random numbers.
    #[inline]
    pub fn note(&mut self, text: impl FnOnce(&W) -> String) {
        if self.isExact() && self.world().drawn.is_some() {
            let text = text(self);
            self.world_mut().drawn.as_mut().into_iter().for_each(|drawn| drawn.push(text.clone()))
        }
    }
    /// For the judge: a number has been drawn, unless there was none to draw.
    #[inline]
    #[track_caller]
    fn drawn(&mut self, before: u32, text: impl FnOnce(&std::panic::Location) -> String) {
        let world = self.world_mut();
        if let Some(drawn) = &mut world.drawn
            && world.random.draws != before
        {
            drawn.push(format!("d {}", text(std::panic::Location::caller())))
        }
    }

    // ---- what is done

    /// A deed: something that changes `whom` and whatever hangs on him. In the exact order it is done when this returns. In the fast one it waits until the batch is over, so it answers nothing, and whoever has to know
    /// what came of it goes on in [`W::again`].
    ///
    /// Of the deeds of a batch those with the lowest rank are done first, and within a rank they come by lot: see [`Rank`].
    #[inline]
    #[track_caller]
    pub fn then<T>(&mut self, rank: Rank, whom: Idx<T>, deed: impl FnOnce(&mut Now) + Send + 'static) {
        if self.isExact() {
            self.step(|w| deed(&mut Now(w.be_alone(whom.bits(), false))))
        } else {
            let (to, by) = (self.number_or_none(whom.bits()), self.number_or_none(self.me));
            self.out.note(rank, true, (whom.bits(), to), by, move |w| deed(as_now(w)))
        }
        self.told(whom.bits())
    }
    /// The same for what `whom` can do in a turn of his own: he writes only to himself. All who are told something do it side by side, on all threads.
    #[inline]
    #[track_caller]
    pub fn tell<T>(&mut self, rank: Rank, whom: Idx<T>, does: impl FnOnce(&mut W) + Send + 'static) {
        if self.isExact() {
            self.step(|w| does(&mut w.be_alone(whom.bits(), true)))
        } else {
            let (to, by) = (self.number_or_none(whom.bits()), self.number_or_none(self.me));
            self.out.note(rank, false, (whom.bits(), to), by, does)
        }
        self.told(whom.bits())
    }
    /// The rest of a rule that has to know what came of its deeds: whether the victim still lives, who got the last place. In the exact order it goes on at once.
    #[inline]
    pub fn again(&mut self, does: impl FnOnce(&mut W) + Send + 'static) {
        if self.isExact() {
            self.step(does)
        } else {
            let (me, number) = (self.me, self.number_or_none(self.me));
            self.out.note(Rank::AGAIN, false, (me, number), number, does)
        }
    }
    /// GameLogic::friend_awakenUpdateModule: a module of mine has its next turn in frame `when`.
    #[inline]
    pub fn awaken<T: Class + Is<UpdateModule>>(&mut self, module: Mine<T>, when: u32) {
        crate::updates::awaken(self, module.up(), when)
    }
    /// What has just happened matters to a module of mine only if it dozes. Who sleeps as in the original sleeps on, so nothing comes of it in the exact order.
    pub fn rouse<T: Class + Is<UpdateModule>>(&mut self, module: Mine<T>) {
        crate::updates::rouse(self, module.up())
    }
    /// I am gone when the frame is over. The crate that has the class knows what else belongs to it, and that nobody goes twice.
    pub fn go(&mut self) {
        let me = self.me;
        if self.mode == Mode::Alone { self.world_mut().gone.push(me) } else { self.out.gone.push(me) }
    }

    /// 0 for a player, in a world with more players than things
    #[inline(always)]
    fn number_or_none(&self, who: u32) -> u32 {
        self.world().numbers.get((who & 0x7f_ffff) as usize).copied().unwrap_or(0)
    }
    fn be_alone(&mut self, who: u32, is_turn: bool) -> W<'_> {
        debug_assert!(self.mode == Mode::Alone);
        self.touch(who);
        W { table: self.table, world: self.world, out: &mut *self.out, me: who, mode: Mode::Alone, copies: 0, copied: 0, is_turn, rules: PhantomData }
    }
    /// Something that the fast order does later, by itself: it has not done anything to anybody yet.
    #[inline(always)]
    fn step<R>(&mut self, does: impl FnOnce(&mut Self) -> R) -> R {
        #[cfg(debug_assertions)]
        let told = std::mem::take(&mut self.out.told);
        let result = does(self);
        #[cfg(debug_assertions)]
        {
            self.out.told = told
        }
        result
    }
    #[inline(always)]
    fn touch(&self, who: u32) {
        let world = self.world();
        world.touched.touch((who & 0x7f_ffff) as usize, world.frame)
    }
    pub(crate) fn begin_turn_of(&mut self, me: u32) {
        self.begin_turn(me);
        self.is_turn = true
    }
    #[inline(always)]
    pub(crate) fn begin_turn(&mut self, me: u32) {
        (self.me, self.copies, self.copied) = (me, 0, 0);
        self.touch(me);
        #[cfg(debug_assertions)]
        self.out.told.clear();
    }

    /// Whoever reads somebody to whom he has just done something sees in the exact order what came of it, and in the fast one what was before. Builds with debug assertions keep a list of such places: `readAgain`.
    #[inline(always)]
    fn told(&mut self, _whom: u32) {
        #[cfg(debug_assertions)]
        self.out.told.push(_whom);
    }
    #[inline(always)]
    #[track_caller]
    fn look<T: Class>(&self, _at: Idx<T>) {
        #[cfg(debug_assertions)]
        {
            let whose = self.world().owner_of(_at.bits());
            assert!(whose != 0, "{_at:?} is nobody's");
            assert!(self.mode != Mode::InPlace || whose == self.me || !T::SHARED, "in this batch nobody looks at others: they are at work on their rows");
            if self.is_turn && whose != self.me && self.out.told.contains(&whose) {
                crate::deeds::seen_again(std::panic::Location::caller())
            }
        }
    }

    // ---- rows

    /// Others read this row of mine.
    #[inline(always)]
    fn is_shared<T: Class>(&self, at: Idx<T>) -> bool {
        // SAFETY: `table` is the world's, and has a place for each class.
        if T::FINAL { T::SHARED } else { unsafe { (*self.table.add(at.class() as usize)).shared } }
    }
    #[inline(always)]
    fn copy(&self, bits: u32) -> Option<*mut u8> {
        if self.copied >> (bits & 63) & 1 == 0 { None } else { self.out.copy(self.copies, bits) }
    }
    #[inline(always)]
    fn copy_mut<T: Class>(&mut self, at: Idx<T>) -> *mut T {
        let copy = self.copy(at.bits()).unwrap_or_else(|| {
            self.copies += 1;
            self.copied |= 1 << (at.bits() & 63);
            // SAFETY: a row that is mine, so nobody writes to it now but I, and I write to copies.
            unsafe { self.out.make_copy(self.world().pools[at.class() as usize].as_ref().map(|pool| pool.info), at.bits(), row(self.table, at).cast()) }
        });
        copy.cast()
    }
}

#[inline(always)]
fn as_now<'b, 'a>(w: &'b mut W<'a>) -> &'b mut Now<'a> {
    debug_assert!(w.mode == Mode::Alone);
    // SAFETY: repr(transparent)
    unsafe { &mut *(w as *mut W<'a>).cast() }
}

/// Somebody else, as he was before the batch; myself as I am now.
impl<T: Shared> Index<Idx<T>> for W<'_> {
    type Output = T;
    #[inline(always)]
    #[track_caller]
    fn index(&self, at: Idx<T>) -> &T {
        self.look(at);
        match self.copy(at.bits()) {
            // SAFETY: a copy of a row of T.
            Some(copy) => unsafe { &*copy.cast() },
            // SAFETY: nobody writes to a shared row while a batch runs; `look` says where that does not hold.
            None => unsafe { &*row(self.table, at) },
        }
    }
}
impl<T: Class> Index<Mine<T>> for W<'_> {
    type Output = T;
    #[inline(always)]
    fn index(&self, at: Mine<T>) -> &T {
        match if T::FINAL && !T::SHARED { None } else { self.copy(at.0.bits()) } {
            // SAFETY: a copy of a row of T.
            Some(copy) => unsafe { &*copy.cast() },
            // SAFETY: `Mine` is made only for rows of whose turn it is, and he is at work on one thread.
            None => unsafe { &*row(self.table, at.0) },
        }
    }
}
impl<T: Class> IndexMut<Mine<T>> for W<'_> {
    #[inline(always)]
    fn index_mut(&mut self, at: Mine<T>) -> &mut T {
        self.written(at.0);
        if self.mode == Mode::Copies && self.is_shared(at.0) {
            // SAFETY: a copy of a row of T.
            return unsafe { &mut *self.copy_mut(at.0) };
        }
        // SAFETY: as above; others do not read it: it is private, or nobody looks at others in this batch, or nobody else is at work.
        unsafe { &mut *row(self.table, at.0) }
    }
}

impl<'a> Deref for Now<'a> {
    type Target = W<'a>;
    #[inline(always)]
    fn deref(&self) -> &W<'a> {
        &self.0
    }
}
impl<'a> DerefMut for Now<'a> {
    #[inline(always)]
    fn deref_mut(&mut self) -> &mut W<'a> {
        &mut self.0
    }
}
impl<'a> Now<'a> {
    /// The same, with `who` as the one whose turn it is: `setPosition(&mut w.be(rider), pos)`.
    #[inline(always)]
    pub fn be<T>(&mut self, who: Idx<T>) -> Now<'_> {
        Now(self.0.be_alone(who.bits(), false))
    }
    #[inline(always)]
    pub fn the_mut<T: One>(&mut self) -> &mut T {
        self.0.world_mut().the_mut()
    }
    /// Something of him is another that stands in no row of his own, as whose he is when his team gets another player: as if his row were written.
    pub fn stir<T: Class>(&mut self, who: Idx<T>) {
        _ = &mut self[who]
    }
    /// For work that several threads can share, while nobody else is at work
    pub fn threads(&self) -> std::sync::Arc<threads::Threads> {
        self.0.world().threads.clone()
    }
    /// For a function of something that is there once and needs the world beside it.
    pub fn with<T: One, R>(&mut self, does: impl FnOnce(&mut T, &mut Now) -> R) -> R {
        let mut one = self.0.world_mut().lend::<T>();
        let result = does(&mut one, self);
        self.0.world_mut().give(one);
        result
    }
    pub fn add<T: Class, O>(&mut self, row: T, owner: Idx<O>) -> Idx<T> {
        self.0.world_mut().add(row, owner)
    }
    /// A row that belongs to nobody: a team, a player.
    pub fn add_free<T: Class>(&mut self, row: T) -> Idx<T> {
        self.0.world_mut().add_free(row)
    }
    pub fn begin<T: Class>(&mut self, row: T) -> Idx<T> {
        self.0.world_mut().begin(row)
    }
    pub fn give_back<T>(&mut self, at: Idx<T>) {
        self.0.world_mut().give_back(at)
    }
    /// GameLogic::registerObject for one of his modules: its turns are in this phase, the first in frame `when`, or, when that is 0, as its constructor has it or as soon as it can be.
    pub fn enter<T: Class + Is<UpdateModule>>(&mut self, module: Idx<T>, phase: u8, when: u32) {
        crate::updates::enter(self.0.world_mut(), module.up(), phase, when)
    }
    /// The same for one that is only known as a module: it has to be one that has turns.
    /// After loading: all modules that have turns, with their phases, in the order of the original's list of objects.
    pub fn restoreTurns(&mut self, modules: &[(Idx<crate::BehaviorModule>, u8)]) {
        let updates: Vec<_> = modules.iter().filter_map(|(module, phase)| Some((self.0.down(*module)?, *phase))).collect();
        crate::updates::restore(self.0.world_mut(), updates.into_iter())
    }
    pub fn enterModule(&mut self, module: Idx<crate::BehaviorModule>, phase: u8, when: u32) {
        if let Some(module) = self.0.down(module) {
            crate::updates::enter(self.0.world_mut(), module, phase, when)
        }
    }
    pub fn all<T: Class>(&self) -> impl Iterator<Item = Idx<T>> + '_ {
        self.0.world().all()
    }
}
impl<T: Class> Index<Idx<T>> for Now<'_> {
    type Output = T;
    #[inline(always)]
    fn index(&self, at: Idx<T>) -> &T {
        &self.0.world()[at]
    }
}
impl<T: Class> IndexMut<Idx<T>> for Now<'_> {
    #[inline(always)]
    fn index_mut(&mut self, at: Idx<T>) -> &mut T {
        &mut self.0.world_mut()[at]
    }
}
impl<T: Class> Index<Mine<T>> for Now<'_> {
    type Output = T;
    #[inline(always)]
    fn index(&self, at: Mine<T>) -> &T {
        &self.0.world()[at.0]
    }
}
impl<T: Class> IndexMut<Mine<T>> for Now<'_> {
    #[inline(always)]
    fn index_mut(&mut self, at: Mine<T>) -> &mut T {
        &mut self.0.world_mut()[at.0]
    }
}
