//! What everybody thinks: orders to one and to many, the machine of states, those that wait and move, those that attack.

mod aidock;
mod aienter;
mod aigroup;
mod aistatemachine;
mod aistates;
mod aiupdate;
mod aiwander;
mod assaulttransportaiupdate;
mod deploystyleaiupdate;
mod hordeupdate;
mod mobmemberslavedupdate;
mod slavedupdate;
pub use aienter::*;
pub use aistatemachine::*;
pub use aistates::*;
pub use aiupdate::*;
pub use aiwander::*;
pub use assaulttransportaiupdate::*;
pub use deploystyleaiupdate::*;
pub use hordeupdate::*;
pub use mobmemberslavedupdate::*;
pub use slavedupdate::*;

/// Puts the functions that other areas call into their slots.
pub fn fill() {
    use object::{AIUpdateInterface, slots};
    slots::AIUpdateInterface_markAsDead.fill(AIUpdateInterface::markAsDead);
    slots::AIUpdateInterface_doPathfind.fill(AIUpdateInterface::doPathfind);
    slots::AIUpdateInterface_processCollision.fill(AIUpdateInterface::processCollision);
    slots::AIGroup_groupMoveToPosition.fill(aigroup::groupMoveToPosition);
    slots::AIGroup_groupIdle.fill(aigroup::groupIdle);
    slots::AIGroup_groupScatter.fill(aigroup::groupScatter);
    slots::AIGroup_isIdle.fill(aigroup::isIdle);
    slots::AIGroup_groupAttackObject.fill(|w, group, victim, shots, source| aigroup::groupAttackObject(w, group, false, victim, shots, source));
    slots::AIGroup_groupForceAttackObject.fill(|w, group, victim, shots, source| aigroup::groupAttackObject(w, group, true, victim, shots, source));
    slots::AIGroup_groupAttackPosition.fill(aigroup::groupAttackPosition);
    slots::AIGroup_groupAttackMoveToPosition.fill(aigroup::groupAttackMoveToPosition)
}
