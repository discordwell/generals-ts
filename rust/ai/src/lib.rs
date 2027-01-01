//! What everybody thinks: orders to one and to many, the machine of states, those that wait and move, those that attack.

mod aidock;
mod aienter;
mod aigroup;
mod aiguard;
mod aihunt;
mod airappel;
mod aistatemachine;
mod aistates;
mod aiteam;
mod aitnguard;
mod aiupdate;
mod aiwander;
mod aiwaypoints;
mod assaulttransportaiupdate;
mod columns;
mod crowd;
mod deploystyleaiupdate;
mod deploystyleaiupdate_generals;
mod hordeupdate;
mod missileaiupdate;
mod mobmemberslavedupdate;
mod mood;
mod slavedupdate;
mod turretai;
pub use aienter::*;
pub use aigroup::{groupDo, teamDo};
pub use aiguard::*;
pub use aihunt::*;
pub use airappel::*;
pub use aistatemachine::*;
pub use aistates::*;
pub use aiteam::*;
pub use aiupdate::*;
pub use aiwander::*;
pub use aiwaypoints::*;
pub use assaulttransportaiupdate::*;
pub use columns::TheAI;
pub use crowd::*;
pub use deploystyleaiupdate::*;
pub use hordeupdate::*;
pub use missileaiupdate::*;
pub use mobmemberslavedupdate::*;
pub use mood::*;
pub use slavedupdate::*;
pub use turretai::*;

/// Puts the functions that other areas call into their slots.
pub fn fill() {
    use object::{AIUpdateInterface, TurretAI, slots};
    slots::AIUpdateInterface_transferAttacks.fill(AIUpdateInterface::transferAttacks);
    slots::AIUpdateInterface_transferAttack.fill(|w, from, to| {
        use object::Turn;
        AIUpdateInterface::transferAttacks(w, w.getID(from), to)
    });
    slots::AIUpdateInterface_joinTeam.fill(|w, unit| {
        if let Some(ai) = w[unit].m_ai {
            let mut w = w.be(unit);
            let ai = w.mine(ai);
            AIUpdateInterface::joinTeam(&mut w, ai)
        }
    });
    slots::AIUpdateInterface_markAsDead.fill(AIUpdateInterface::markAsDead);
    slots::AIUpdateInterface_getGoalObject.fill(AIStateMachine::getGoalObject);
    slots::AIUpdateInterface_doPathfind.fill(AIUpdateInterface::doPathfind);
    slots::AIUpdateInterface_processCollision.fill(AIUpdateInterface::processCollision);
    slots::AssaultTransportAIUpdate_beginAssault.fill(AssaultTransportAIUpdate::beginAssault);
    slots::AIUpdateInterface_getNextMoodTarget.fill(AIUpdateInterface::getNextMoodTarget);
    slots::AIUpdateInterface_getMoodMatrixActionAdjustment.fill(AIUpdateInterface::getMoodMatrixActionAdjustment);
    slots::AIUpdateInterface_getMoodMatrixValue.fill(AIUpdateInterface::getMoodMatrixValue);
    slots::AIUpdateInterface_isWeaponSlotOnTurretAndAimingAtTarget.fill(AIUpdateInterface::isWeaponSlotOnTurretAndAimingAtTarget);
    slots::TurretAI_updateTurretAI.fill(TurretAI::updateTurretAI);
    slots::AIGroup_groupMoveToPosition.fill(aigroup::groupMoveToPosition);
    slots::AIGroup_groupIdle.fill(aigroup::groupIdle);
    slots::AIGroup_give.fill(aigroup::give);
    slots::AIGroup_groupScatter.fill(aigroup::groupScatter);
    slots::AIGroup_setWeaponLockForGroup.fill(aigroup::setWeaponLockForGroup);
    slots::AIGroup_releaseWeaponLockForGroup.fill(aigroup::releaseWeaponLockForGroup);
    slots::AIUpdateInterface_executeWaypointQueue.fill(AIUpdateInterface::executeWaypointQueue);
    slots::AIGroup_groupCreateFormation.fill(columns::groupCreateFormation);
    slots::SlavedUpdate_getSlaverID.fill(|w, obj| {
        let slaved = object::Object::findModule::<SlavedUpdate>(w, obj).map(|it| w[it].m_slaver);
        slaved.or_else(|| object::Object::findModule::<MobMemberSlavedUpdate>(w, obj).map(|it| w[it].m_slaver)).unwrap_or(enums::ObjectID::INVALID_ID)
    });
    slots::AIGroup_isIdle.fill(aigroup::isIdle);
    // A group is one only for as long as its order is given.
    slots::Object_leaveGroup.fill(|w, obj| {
        if let Some(ai) = w[obj].m_ai {
            w[ai].m_group = None
        }
    });
    slots::AIGroup_groupAttackObject.fill(|w, group, victim, shots, source| aigroup::groupAttackObject(w, group, false, victim, shots, source));
    slots::AIGroup_groupForceAttackObject.fill(|w, group, victim, shots, source| aigroup::groupAttackObject(w, group, true, victim, shots, source));
    slots::AIGroup_groupAttackPosition.fill(aigroup::groupAttackPosition);
    slots::AIGroup_groupAttackMoveToPosition.fill(aigroup::groupAttackMoveToPosition);
    slots::AIGroup_groupGuardPosition.fill(aigroup::groupGuardPosition);
    slots::AIGroup_groupGuardObject.fill(aigroup::groupGuardObject);
    slots::AIGroup_setMineClearingDetail.fill(aigroup::setMineClearingDetail)
}
