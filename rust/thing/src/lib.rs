//! What every object does, whatever it is: its helpers so far.

mod disabled;
mod object;
mod objectrepulsorhelper;
mod objectsmchelper;
mod objectweaponstatushelper;
pub use self::object::*;
pub use disabled::*;
pub use objectrepulsorhelper::*;
pub use objectsmchelper::*;
pub use objectweaponstatushelper::*;

/// Puts the functions that other areas call into their slots.
pub fn fill() {
    use ::object::{Object, slots};
    slots::Object_setDisabledUntil.fill(Object::setDisabledUntil);
    slots::Object_clearDisabled.fill(Object::clearDisabled)
}
