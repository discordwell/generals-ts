//! Calls to a crate that lies above.

use std::collections::BTreeMap;
use std::marker::PhantomData;
use std::sync::Mutex;
use std::sync::atomic::{AtomicPtr, Ordering::Relaxed};

/// A place for a function that is defined in a crate above. The engine is one knot: whoever is damaged dies, and whoever dies makes something that shoots. So a crate says which functions it calls, and the one that knows all areas puts them in.
///
/// ```
/// use world::{Idx, Now, calls};
/// pub struct Object;
/// calls! {
///     fn Object_kill(w: &mut Now, victim: Idx<Object>);
///     fn TerrainLogic_getGroundHeight(x: f32, y: f32) -> f32 = 0.0;
/// }
/// // In the crate above, which has the function:
/// mod damage {
///     use super::*;
///     pub fn kill(_: &mut Now, _: Idx<Object>) {}
/// }
/// fn main() {
///     slots::Object_kill.fill(damage::kill);
///     assert_eq!(TerrainLogic_getGroundHeight(3.0, 4.0), 0.0);
///     assert_eq!(world::missing(), ["TerrainLogic_getGroundHeight"]);
///     assert_eq!(slots::empty(), ["TerrainLogic_getGroundHeight"])
/// }
/// ```
/// One that nobody has put in is written down by its name (`missing`), and the game goes on without it. If it has an answer, the answer stands behind its type, `-> Real = 0.0`, or there is no going on.
#[macro_export]
macro_rules! calls {
    (@without $name:ident) => { slots::$name.not_yet() };
    (@without $name:ident -> $result:ty) => { slots::$name.stop() };
    (@without $name:ident -> $result:ty = $answer:expr) => {{ slots::$name.not_yet(); $answer }};
    ($( $(#[$meta:meta])* fn $name:ident($($arg:ident : $type:ty),* $(,)?) $(-> $result:ty $(= $answer:expr)?)?; )*) => {
        $(
            $(#[$meta])*
            #[inline]
            pub fn $name($($arg: $type),*) $(-> $result)? {
                match slots::$name.get() {
                    Some(function) => function($($arg),*),
                    None => $crate::calls!(@without $name $(-> $result $(= $answer)?)?),
                }
            }
        )*
        /// The places for these functions.
        pub mod slots {
            #[allow(unused_imports)]
            use super::*;
            $( pub static $name: $crate::Slot<fn($($type),*) $(-> $result)?> = $crate::Slot::new(stringify!($name)); )*
            /// Those into which nobody has put anything, whether somebody asks for them or not
            pub fn empty() -> Vec<&'static str> {
                let all = [$( (stringify!($name), $name.get().is_none()) ),*];
                all.into_iter().filter(|(_, isEmpty)| *isEmpty).map(|(name, _)| name).collect()
            }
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
    pub fn get(&self) -> Option<F> {
        let function = self.function.load(Relaxed);
        // SAFETY: `fill` has put an F there.
        (!function.is_null()).then(|| unsafe { std::mem::transmute_copy(&function) })
    }
    #[cold]
    pub fn not_yet(&self) {
        notYet(self.name)
    }
    #[cold]
    pub fn stop(&self) -> ! {
        panic!("{} is not there yet, and nothing goes on without it", self.name)
    }
}

static MISSING: Mutex<BTreeMap<&str, u64>> = Mutex::new(BTreeMap::new());

/// Stands where something of the original has not been written yet. The game goes on, and the page says what it is.
pub fn notYet(what: &'static str) {
    *MISSING.lock().unwrap().entry(what).or_default() += 1
}
/// What was asked for so far and is not there yet.
pub fn missing() -> Vec<&'static str> {
    MISSING.lock().unwrap().keys().copied().collect()
}
/// The same with how often, and from here on it counts anew.
pub fn missingTimes() -> BTreeMap<&'static str, u64> {
    std::mem::take(&mut MISSING.lock().unwrap())
}
