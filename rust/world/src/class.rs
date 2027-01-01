//! What the world has to know of a class to keep its rows.

use xfer::{Names, Retime, State, Unit};

/// A class whose rows lie in a pool. `class!` writes it.
pub trait Class: Clone + Default + State + Send + Sync + 'static {
    const NUMBER: u16;
    const NAME: &'static str;
    /// No class is derived from it, so all its rows are as large.
    const FINAL: bool;
    /// Others read it in their turns.
    const SHARED: bool;
    const BASES: &'static [u16];
    const INFO: &'static ClassInfo = &ClassInfo::of::<Self>();
    /// Its rows are modules that have turns.
    const IS_UPDATE: bool = Self::NUMBER == crate::UpdateModule::NUMBER || isOneOf(crate::UpdateModule::NUMBER, Self::BASES);
}

const fn isOneOf(number: u16, all: &[u16]) -> bool {
    let mut at = 0;
    while at < all.len() {
        if all[at] == number {
            return true;
        }
        at += 1
    }
    false
}
/// Is the class `B` or derived from it.
pub trait Is<B> {}
impl<T> Is<T> for T {}

/// A class that others read in their turns.
#[diagnostic::on_unimplemented(
    message = "`{Self}` is private: in a turn only its owner knows it",
    label = "a private row of somebody else",
    note = "if it is your own, take `w.mine(it)`; if others have to read it, its `class!` has to say `shared`; a deed (`&mut Now`) sees everything"
)]
pub trait Shared: Class {}

/// `class!(DozerAIUpdate = 17, shared, is AIUpdateInterface UpdateModule BehaviorModule)`
///
/// - The number is the class's place in the world, 1 to 511.
/// - `shared`: others read it in their turns, so in the fast order its owner writes into a copy until the batch is over. `private`: in a turn only its owner sees it, and it is written in place.
/// - `open`: other classes are derived from it.
/// - `is`: all classes above it, as `fields!` has the next one in `base`.
#[macro_export]
macro_rules! class {
    ($T:ident = $number:expr, shared $($rest:tt)*) => {
        impl $crate::Shared for $T {}
        $crate::class! { @ $T, $number, true $($rest)* }
    };
    ($T:ident = $number:expr, private $($rest:tt)*) => { $crate::class! { @ $T, $number, false $($rest)* } };
    (@ $T:ident, $number:expr, $shared:literal $(, open $($open:ident)?)? $(, is $($Base:ident)+)?) => {
        impl $crate::Class for $T {
            const NUMBER: u16 = $number;
            const NAME: &'static str = stringify!($T);
            const FINAL: bool = $crate::class!(@final $(open $($open)?)?);
            const SHARED: bool = $shared;
            const BASES: &'static [u16] = &[$($(<$Base as $crate::Class>::NUMBER),+)?];
        }
        $($(impl $crate::Is<$Base> for $T {})+
        const _: () = assert!(std::mem::offset_of!($T, base) == 0, "what is above lies first: repr(C)");
        $(const _: () = assert!($shared || !<$Base as $crate::Class>::SHARED, "derived from a shared class");)+
        $(const _: () = assert!(!<$Base as $crate::Class>::FINAL, "derived from a class that does not say `open`");)+)?
    };
    (@final) => { true };
    (@final open) => { false };
}

/// What is asked of a row whose class is only known when the game runs.
pub struct ClassInfo {
    pub name: &'static str,
    pub number: u16,
    pub shared: bool,
    pub bases: &'static [u16],
    pub(crate) size: usize,
    pub(crate) align: usize,
    /// SAFETY of these: a place for a row of this class; all but `new` and the second of `clone` have one in it.
    pub(crate) new: unsafe fn(*mut u8),
    pub(crate) clone: unsafe fn(*const u8, *mut u8),
    pub(crate) drop: Option<unsafe fn(*mut u8)>,
    pub(crate) put: unsafe fn(*const u8, &mut Vec<u8>),
    pub(crate) show: unsafe fn(*const u8, &mut Vec<u8>, &mut Names),
    pub(crate) take: unsafe fn(*mut u8, &mut &[u8]) -> xfer::Result<()>,
    pub(crate) retime: unsafe fn(*mut u8, Retime),
}

impl ClassInfo {
    pub const fn of<T: Class>() -> ClassInfo {
        assert!(T::NUMBER > 0 && (T::NUMBER as usize) < crate::handles::CLASSES);
        ClassInfo {
            name: T::NAME,
            number: T::NUMBER,
            shared: T::SHARED,
            bases: T::BASES,
            size: size_of::<T>(),
            align: align_of::<T>(),
            // SAFETY: as the fields say.
            new: |at| unsafe { at.cast::<T>().write(T::default()) },
            clone: if std::mem::needs_drop::<T>() {
                // SAFETY: as the fields say.
                |from, to| unsafe { to.cast::<T>().write((*from.cast::<T>()).clone()) }
            } else {
                // SAFETY: as the fields say, and what has nothing to drop is its bytes.
                |from, to| unsafe { to.copy_from_nonoverlapping(from, size_of::<T>()) }
            },
            // SAFETY: as the fields say.
            drop: if std::mem::needs_drop::<T>() { Some(|at| unsafe { at.cast::<T>().drop_in_place() }) } else { None },
            // SAFETY: as the fields say.
            put: |from, to| unsafe { (*from.cast::<T>()).put(to) },
            // SAFETY: as the fields say.
            show: |from, to, names| unsafe { (*from.cast::<T>()).show(to, names) },
            // SAFETY: as the fields say.
            take: |to, from| unsafe { (*to.cast::<T>()).take(from) },
            // SAFETY: as the fields say.
            retime: |at, to| unsafe { (*at.cast::<T>()).retime(Unit::Nothing, to) },
        }
    }
}
