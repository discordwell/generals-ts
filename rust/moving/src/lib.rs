//! How things move: locomotors and physics.

mod contacts;
mod locomotor;
mod locomotorset;
mod path;
mod physicsupdate;
mod straight;
pub use contacts::*;
pub use locomotor::*;
pub use locomotorset::*;
pub use path::*;
pub use physicsupdate::*;

/// Puts the functions that other areas call into their slots.
pub fn fill() {
    use object::{PhysicsBehavior, slots};
    straight::fill();
    slots::PhysicsBehavior_applyShock.fill(PhysicsBehavior::applyShock);
    slots::PhysicsBehavior_applyRandomRotation.fill(PhysicsBehavior::applyRandomRotation)
}
