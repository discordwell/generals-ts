//! Calls to a crate that lies above.

use std::marker::PhantomData;
use std::sync::atomic::{AtomicPtr, Ordering::Relaxed};

/// A place for a function that is defined in a crate above. The engine is one knot: whoever is damaged dies, and whoever dies makes something that shoots. So a crate says which functions it calls, and the one that knows all areas puts them in.
///
/// ```
/// use world::{Idx, Now, calls};
/// pub struct Object;
/// calls! {
///     fn Object_kill(w: &mut Now, victim: Idx<Object>);
/// }
/// // In the crate above, which has the function:
/// mod damage {
///     use super::*;
///     pub fn kill(_: &mut Now, _: Idx<Object>) {}
/// }
/// fn main() {
///     slots::Object_kill.fill(damage::kill)
/// }
/// ```
/// One that nobody has put in says its name when it is called.
#[macro_export]
macro_rules! calls {
    ($( $(#[$meta:meta])* fn $name:ident($($arg:ident : $type:ty),* $(,)?) $(-> $result:ty)?; )*) => {
        $(
            $(#[$meta])*
            #[inline]
            pub fn $name($($arg: $type),*) $(-> $result)? {
                slots::$name.get()($($arg),*)
            }
        )*
        /// The places for these functions.
        pub mod slots {
            #[allow(unused_imports)]
            use super::*;
            $( pub static $name: $crate::Slot<fn($($type),*) $(-> $result)?> = $crate::Slot::new(stringify!($name)); )*
        }
    };
}

pub struct Slot<F> {
    name: &'static str,
    function: AtomicPtr<()>,
    of: PhantomData<F>,
}
// SAFETY: a function can be called from every thread.
unsafe impl<F> Sync for Slot<F> {}

impl<F: Copy + 'static> Slot<F> {
    pub const fn new(name: &'static str) -> Self {
        const { assert!(size_of::<F>() == size_of::<*mut ()>(), "a slot is for a pointer to a function") }
        Slot { name, function: AtomicPtr::new(std::ptr::null_mut()), of: PhantomData }
    }
    pub fn fill(&self, function: F) {
        // SAFETY: `new` has seen that it is as large, and only `get` takes it out.
        self.function.store(unsafe { std::mem::transmute_copy(&function) }, Relaxed)
    }
    #[inline(always)]
    pub fn get(&self) -> F {
        let function = self.function.load(Relaxed);
        if function.is_null() {
            missing(self.name)
        }
        // SAFETY: `fill` has put an F there.
        unsafe { std::mem::transmute_copy(&function) }
    }
}
#[cold]
fn missing(name: &str) -> ! {
    panic!("{name} is not there yet: nobody has filled its slot")
}
