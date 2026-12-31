//! How things move: physics so far, then locomotors.

mod physicsupdate;
pub use physicsupdate::*;

/// Puts the functions that other areas call into their slots.
pub fn fill() {
    use object::{PhysicsBehavior, slots};
    slots::PhysicsBehavior_applyShock.fill(PhysicsBehavior::applyShock);
    slots::PhysicsBehavior_applyRandomRotation.fill(PhysicsBehavior::applyRandomRotation)
}
