//! What everybody thinks: machines of states, and the states that attack.

mod aistates;
mod assaulttransportaiupdate;
mod deploystyleaiupdate;
mod hordeupdate;
mod mobmemberslavedupdate;
mod slavedupdate;
mod statemachine;
mod straight;
pub use aistates::*;
pub use assaulttransportaiupdate::*;
pub use deploystyleaiupdate::*;
pub use hordeupdate::*;
pub use mobmemberslavedupdate::*;
pub use slavedupdate::*;
pub use statemachine::*;

/// Puts the functions of this crate into the slots of those below.
pub fn fill() {
    use object::slots;
    // Stand-ins of straight.rs.
    slots::AIGroup_groupMoveToPosition.fill(straight::groupMoveToPosition);
    slots::AIGroup_groupIdle.fill(straight::groupIdle);
    slots::AIGroup_groupAttackObject.fill(straight::groupAttackObject);
    slots::AIGroup_groupForceAttackObject.fill(straight::groupAttackObject);
}
