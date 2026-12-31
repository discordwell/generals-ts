//! Bodies, damage, healing, death and merit.

mod activebody;
mod death;
pub use activebody::*;
pub use death::*;

/// Puts the functions that other areas call into their slots.
pub fn fill() {
    use object::{Object, slots};
    slots::Object_attemptDamage.fill(Object::attemptDamage);
    slots::Object_kill.fill(Object::kill);
    slots::Object_scoreTheKill.fill(Object::scoreTheKill)
}
