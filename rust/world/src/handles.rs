//! References that are numbers.

use crate::class::{Class, Is};
use std::cell::RefCell;
use std::fmt;
use std::marker::PhantomData;
use std::num::NonZeroU32;
use std::sync::atomic::{AtomicU64, Ordering::Relaxed};
use xfer::State;

/// The upper bits of a reference say which class the row is of, the lower ones where it lies among those of its class.
const PLACE_BITS: u32 = 23;
pub(crate) const CLASSES: usize = 1 << (32 - PLACE_BITS);

/// What is a pointer in the C++. It can be kept as long as the C++ keeps the pointer: a row is given to somebody else only after the end of the frame in which its owner has gone. What outlives him is his ObjectID.
///
/// Like a pointer it can be one to a class above (`up`): the same number, and the row knows its own class.
#[repr(transparent)]
pub struct Idx<T>(NonZeroU32, PhantomData<fn() -> T>);

/// The same for a row of the one whose turn it is. Only through it a turn can write.
#[repr(transparent)]
pub struct Mine<T>(pub(crate) Idx<T>);

impl<T> Idx<T> {
    #[inline(always)]
    pub(crate) fn new(class: u16, place: usize) -> Self {
        assert!(place >> PLACE_BITS == 0, "no more room for rows of one class");
        Self::of_bits((class as u32) << PLACE_BITS | place as u32).expect("classes begin with 1")
    }
    #[inline(always)]
    pub(crate) fn of_bits(bits: u32) -> Option<Self> {
        NonZeroU32::new(bits).map(|bits| Idx(bits, PhantomData))
    }
    #[inline(always)]
    pub fn bits(self) -> u32 {
        self.0.get()
    }
    #[inline(always)]
    pub fn class(self) -> u16 {
        (self.bits() >> PLACE_BITS) as u16
    }
    /// Where the row lies. For arrays that go beside a pool, and never for a rule: who lies first is chance.
    #[inline(always)]
    pub fn place(self) -> usize {
        (self.bits() & ((1 << PLACE_BITS) - 1)) as usize
    }
    /// The same as one of a class above.
    #[inline(always)]
    pub fn up<B>(self) -> Idx<B>
    where
        T: Is<B>,
    {
        Idx(self.0, PhantomData)
    }
    /// The same as one of a class below, if it is one.
    #[inline(always)]
    pub fn down<H: Class + Is<T>>(self) -> Option<Idx<H>> {
        const { assert!(H::FINAL, "a class with others below it: ask `w.is::<Class>(it)`") }
        (self.class() == H::NUMBER).then_some(Idx(self.0, PhantomData))
    }
    /// What stands in a new row until somebody writes there whom it means. `default()` leads out of all rows, and there may be somebody who goes by a row that nobody has any more: this one leads to a row of the right class.
    pub fn first() -> Self
    where
        T: Class,
    {
        const { assert!(T::FINAL, "a class with others below it has no rows of its own") }
        Self::new(T::NUMBER, 0)
    }
    /// Whoever knows of what class the row is. He is asked all the same: a state from others may have another row there than the rules would ever give, and a row of another class is no place to write to.
    #[doc(hidden)]
    #[inline(always)]
    pub fn cast<H: Class>(self) -> Idx<H> {
        if self.class() != H::NUMBER && (H::FINAL || !isBelow(self.class(), H::NUMBER)) {
            isAnother(H::NAME)
        }
        Idx(self.0, PhantomData)
    }
}
/// Of each class a bit for every class below it that a world has known. It is asked for nearly each reference in each step, so that is one look.
static BELOW: [[AtomicU64; CLASSES / 64]; CLASSES] = [const { [const { AtomicU64::new(0) }; CLASSES / 64] }; CLASSES];
pub(crate) fn knows(class: u16, above: &'static [u16]) {
    for above in above {
        BELOW[*above as usize][class as usize / 64].fetch_or(1 << (class % 64), Relaxed);
    }
}
#[inline(always)]
fn isBelow(class: u16, above: u16) -> bool {
    BELOW[above as usize][class as usize / 64].load(Relaxed) >> (class % 64) & 1 != 0
}
#[cold]
#[inline(never)]
fn isAnother(name: &str) -> ! {
    panic!("a row that is no {name}")
}
impl<T> Mine<T> {
    #[inline(always)]
    pub fn idx(self) -> Idx<T> {
        self.0
    }
    #[inline(always)]
    pub fn up<B>(self) -> Mine<B>
    where
        T: Is<B>,
    {
        Mine(self.0.up())
    }
    #[inline(always)]
    pub fn down<H: Class + Is<T>>(self) -> Option<Mine<H>> {
        self.0.down().map(Mine)
    }
    #[doc(hidden)]
    #[inline(always)]
    pub fn cast<H: Class + Is<T>>(self) -> Mine<H> {
        Mine(self.0.cast())
    }
}

macro_rules! plain {
    ($($R:ident)*) => {$(
        impl<T> Clone for $R<T> {
            #[inline(always)]
            fn clone(&self) -> Self {
                *self
            }
        }
        impl<T> Copy for $R<T> {}
        impl<T> Eq for $R<T> {}
    )*};
}
plain!(Idx Mine);
impl<T> PartialEq for Idx<T> {
    #[inline(always)]
    fn eq(&self, that: &Self) -> bool {
        self.0 == that.0
    }
}
impl<T> PartialEq for Mine<T> {
    #[inline(always)]
    fn eq(&self, that: &Self) -> bool {
        self.0 == that.0
    }
}
impl<T> PartialEq<Mine<T>> for Idx<T> {
    #[inline(always)]
    fn eq(&self, that: &Mine<T>) -> bool {
        *self == that.0
    }
}
impl<T> From<Mine<T>> for Idx<T> {
    #[inline(always)]
    fn from(mine: Mine<T>) -> Self {
        mine.0
    }
}
impl<T> fmt::Debug for Idx<T> {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}#{}", std::any::type_name::<T>().rsplit(':').next().unwrap_or(""), self.place())
    }
}
impl<T> fmt::Debug for Mine<T> {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        self.0.fmt(f)
    }
}
/// Nobody that there is: lists that are read from bytes begin with it.
impl<T> Default for Idx<T> {
    fn default() -> Self {
        Idx(NonZeroU32::MAX, PhantomData)
    }
}
/// A class whose rows have a number of their own in a saved game.
pub trait Pointed {
    const POINTED: xfer::Pointed;
}
impl<T: Pointed> xfer::Pointer for Idx<T> {
    const POINTED: xfer::Pointed = T::POINTED;
    fn number(self) -> u32 {
        self.bits()
    }
    fn ofNumber(number: u32) -> Option<Self> {
        Self::of_bits(number)
    }
}
/// One that is never NULL
impl<T: Pointed> xfer::Saved for Idx<T> {
    fn xfer(&mut self, xfer: &mut dyn xfer::Xfer) -> xfer::Result<()> {
        let mut at = Some(*self);
        xfer::Saved::xfer(&mut at, xfer)?;
        *self = at.ok_or(xfer::Error("XFER_POINTER"))?;
        Ok(())
    }
}
thread_local! {
    /// What a state has brought since `heed`: each reference as it came, and the class of which its row has to be.
    static HEEDED: RefCell<Option<Vec<(u32, u16)>>> = const { RefCell::new(None) };
}
/// From now on every reference that is read on this thread is written down, until `heeded` asks for them.
pub(crate) fn heed() {
    HEEDED.set(Some(Vec::new()))
}
pub(crate) fn heeded() -> Vec<(u32, u16)> {
    HEEDED.take().unwrap_or_default()
}
impl<T: Class> State for Idx<T> {
    fn put(&self, to: &mut Vec<u8>) {
        self.bits().put(to)
    }
    fn show(&self, to: &mut Vec<u8>, names: &mut xfer::Names) {
        names.references.push(to.len());
        self.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        let mut bits = 0u32;
        bits.take(from)?;
        *self = Self::of_bits(bits).ok_or(xfer::Error("STATE_REFERENCE"))?;
        HEEDED.with_borrow_mut(|all| all.iter_mut().for_each(|all| all.push((bits, T::NUMBER))));
        Ok(())
    }
}
