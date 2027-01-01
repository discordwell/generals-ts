/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! Translated to Rust and changed: DeployStyleAIUpdate.cpp and DeployStyleAIUpdate.h of the first game, which Zero Hour wrote anew: deploystyleaiupdate.rs. He keeps the last order from outside himself, idles while he unfolds or folds up, and
//! then gives it to himself once more.

use crate::deploystyleaiupdate::DeployStyleAIUpdate;
use crate::*;
use DeployStateTypes as State;
use ModelConditionFlagType as Seen;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;
use weapons::WeaponMembers;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

fields! {
    /// What only the class of the first game has
    #[derive(Clone)]
    pub struct Outside, state {
        m_lastOutsideCommand: AICommandParmsStorage, state;
        m_hasOutsideCommand: bool, state;
        m_designatedTargetID: ObjectID = ObjectID::INVALID_ID, state;
        m_attackObjectID: ObjectID = ObjectID::INVALID_ID, state;
        /// Used for attack position and guard position.
        m_position: Coord3D, state;
        m_isAttackMultiple: bool, state;
        m_isAttackObject: bool, state;
        m_isAttackPosition: bool, state;
        m_isGuardingPosition: bool, state;
        m_overriddenAttack: bool, state;
    }
}
type Deploying = Mine<DeployStyleAIUpdate>;
const CMD_FROM_AI: CommandSourceType = CommandSourceType::CMD_FROM_AI;

/// Version 2 has attack move, and version 3 guard and hunt.
pub(crate) fn xfer(this: &mut DeployStyleAIUpdate, xfer: &mut dyn Xfer) -> xfer::Result<()> {
    if xferVersion(xfer, 3)? < 3 {
        return Err(xfer::Error("a saved game of an old version of the original"));
    }
    this.base.xfer(xfer)?;
    let it = &mut this.m_outside;
    it.m_hasOutsideCommand.xfer(xfer)?;
    this.m_frameToWaitForDeploy.xfer(xfer)?;
    this.m_state.xfer(xfer)?;
    it.m_designatedTargetID.xfer(xfer)?;
    it.m_attackObjectID.xfer(xfer)?;
    it.m_position.xfer(xfer)?;
    it.m_isAttackMultiple.xfer(xfer)?;
    it.m_isAttackObject.xfer(xfer)?;
    it.m_isAttackPosition.xfer(xfer)?;
    it.m_isGuardingPosition.xfer(xfer)?;
    it.m_overriddenAttack.xfer(xfer)?;
    Saved::xfer(&mut it.m_lastOutsideCommand, xfer)
}

fn idle(w: &mut W, this: Deploying) {
    AIUpdateInterface::aiDoCommand(w, this.up(), &AICommandParms::new(AICommandType::AICMD_IDLE, CMD_FROM_AI))
}
fn attack(w: &mut W, this: Deploying, target: Obj) {
    let order = AICommandParms::new(AICommandType::AICMD_ATTACK_OBJECT, CMD_FROM_AI);
    aiDoCommand(w, this, &AICommandParms { m_obj: Some(target), m_intValue: NO_MAX_SHOTS_LIMIT, ..order })
}
fn repeatOutsideCommand(w: &mut W, this: Deploying) {
    let order = w[this].m_outside.m_lastOutsideCommand.reconstitute(w);
    aiDoCommand(w, this, &order)
}

pub(crate) fn aiDoCommand(w: &mut W, this: Deploying, parms: &AICommandParms) {
    use AICommandType as C;
    let ai: Ai = this.up();
    if !AIInterface::isAllowedToRespondToAiCommands(w, ai.idx(), parms) {
        return;
    }
    if parms.m_cmd != C::AICMD_IDLE && parms.m_cmd != C::AICMD_FOLLOW_PATH_APPEND {
        idle(w, this)
    }
    if parms.m_cmdSource == CMD_FROM_AI {
        // Always process AI issued commands.
        return AIUpdateInterface::aiDoCommand(w, ai, parms);
    }
    let before = &w[this].m_outside;
    let isIdle = parms.m_cmd == C::AICMD_IDLE;
    let m_lastOutsideCommand = if isIdle { before.m_lastOutsideCommand.clone() } else { AICommandParmsStorage::store(w, parms) };
    w[this].m_outside = Outside { m_lastOutsideCommand, m_hasOutsideCommand: before.m_hasOutsideCommand || !isIdle, ..Default::default() };
    // Only issue the command if we're not in the process of deploying/undeploying.
    if !matches!(w[this].m_state, State::DEPLOY | State::UNDEPLOY) {
        AIUpdateInterface::aiDoCommand(w, ai, parms)
    }
    let m_attackObjectID = parms.m_obj.map_or(ObjectID::INVALID_ID, |it| w.getID(it));
    let it = &mut w[this].m_outside;
    match parms.m_cmd {
        C::AICMD_GUARD_POSITION => (it.m_position, it.m_isGuardingPosition, it.m_isAttackMultiple) = (parms.m_pos, true, true),
        C::AICMD_GUARD_OBJECT
        | C::AICMD_GUARD_AREA
        | C::AICMD_ATTACKMOVE_TO_POSITION
        | C::AICMD_HUNT
        | C::AICMD_ATTACKFOLLOW_WAYPOINT_PATH
        | C::AICMD_ATTACKFOLLOW_WAYPOINT_PATH_AS_TEAM
        | C::AICMD_ATTACK_AREA => it.m_isAttackMultiple = true,
        C::AICMD_ATTACK_OBJECT | C::AICMD_FORCE_ATTACK_OBJECT => (it.m_isAttackObject, it.m_attackObjectID) = (true, m_attackObjectID),
        C::AICMD_ATTACK_POSITION => (it.m_isAttackPosition, it.m_position) = (true, parms.m_pos),
        _ => {}
    }
}

/// Whom he means by his order, if anybody, whether that one is in range, and whether he attacks at all
fn look(w: &mut W, this: Deploying) -> (Option<Obj>, bool, bool) {
    let (ai, me): (Ai, _) = (this.up(), w.me().idx());
    let Some(weapon) = w[me].getCurrentWeapon() else { return (None, false, false) };
    let isInRange = |w: &W, target: Obj| Weapon::isWithinAttackRange(w, weapon, me, target);
    let isAlive = |w: &W, it: &Obj| !w[*it].isEffectivelyDead();
    let it = &w[this].m_outside;
    if it.m_isAttackPosition {
        // Handle force attacking attacking specific position
        return (None, Weapon::isPosWithinAttackRange(w, weapon, me, &it.m_position), true);
    }
    if it.m_isAttackObject {
        // Handle attacking a specific object.
        let target = w.findObjectByID(it.m_attackObjectID).filter(|target| isAlive(w, target));
        return (target, target.is_some_and(|target| isInRange(w, target)), target.is_some());
    }
    if !it.m_isAttackMultiple {
        return (None, false, false);
    }
    // Handle attackmove and guard.
    let (last, isGuarding) = (it.m_designatedTargetID, it.m_isGuardingPosition);
    let target = match AIUpdateInterface::getWhichTurretForCurWeapon(w, ai.idx()) {
        Some(tur) => AIUpdateInterface::turret(w, ai, tur).and_then(|turret| TurretAI::getTurretTarget(w, turret, true)).and_then(Target::object),
        None => AIStateMachine::getGoalObject(w, ai.idx()), // NULL if we have a turret
    };
    // If we still don't have a target, get the last known target.
    let mut target = target.or_else(|| w.findObjectByID(last));
    let isNew = target.is_some_and(|target| !isAlive(w, &target));
    if isNew {
        // See if we can acquire one!
        target = AIUpdateInterface::getNextMoodTarget(w, ai, true, false)
    }
    if let Some(target) = target {
        // Finally... we have a target -- so are we in range?
        let isInRange = isInRange(w, target);
        w[this].m_outside.m_designatedTargetID = w.getID(target);
        // Continue overriding it as long as there are enemies in range!
        if w[this].m_outside.m_overriddenAttack && isNew && isInRange {
            attack(w, this, target)
        }
        return (Some(target), isInRange, true);
    }
    if !isGuarding {
        // No target, we must be done or moving.
        w[this].m_outside.m_designatedTargetID = ObjectID::INVALID_ID;
        return (None, false, false);
    }
    // While guarding, acquire a target periodically.
    let Some(target) = AIUpdateInterface::getNextMoodTarget(w, ai, false, false) else { return (None, false, false) };
    if !isInRange(w, target) {
        return (None, false, true);
    }
    // Continue overriding it as long as there are enemies in range!
    attack(w, this, target);
    (w[this].m_outside.m_overriddenAttack, w[this].m_outside.m_designatedTargetID) = (true, w.getID(target));
    (Some(target), true, true)
}

pub(crate) fn update(w: &mut W, this: Deploying) -> SleepTime {
    let ai: Ai = this.up();
    let (target, isInRange, isAttacking) = look(w, this);
    let isGuarding = w[this].m_outside.m_isGuardingPosition;
    let remainDeployed = isGuarding && target.is_none() && !AIUpdateInterface::isMoving(w, ai.idx()) && !w[ai].m_waitingForPath;
    let now = w.getFrame();
    let isOver = w[this].m_frameToWaitForDeploy != 0 && now >= w[this].m_frameToWaitForDeploy;
    match w[this].m_state {
        State::READY_TO_MOVE if remainDeployed || isInRange && isAttacking => setMyState(w, this, State::DEPLOY),
        State::READY_TO_ATTACK => {
            let goes = if isAttacking { !isInRange } else { w[ai].m_waitingForPath || w[ai].m_hasPath };
            let outside = &w[this].m_outside;
            if !remainDeployed && goes {
                let isCentering = data::<DeployStyleAIUpdateModuleData>(w, this.idx()).m_turretsMustCenterBeforePacking;
                let mustCenter = isCentering && AIUpdateInterface::getWhichTurretForCurWeapon(w, ai.idx()).is_some();
                setMyState(w, this, if mustCenter { State::ALIGNING_TURRETS } else { State::UNDEPLOY })
            } else if target.is_none() && outside.m_overriddenAttack && outside.m_hasOutsideCommand {
                // For multiple attacks we specifically order the unit to attack one object. After object is dead, we revert to our original command.
                repeatOutsideCommand(w, this)
            }
        }
        State::DEPLOY if isOver => {
            setMyState(w, this, State::READY_TO_ATTACK);
            if let Some(target) = target.filter(|_| w[this].m_outside.m_isAttackMultiple && isInRange && isAttacking) {
                attack(w, this, target);
                w[this].m_outside.m_overriddenAttack = true
            }
        }
        State::UNDEPLOY if isOver => setMyState(w, this, State::READY_TO_MOVE),
        State::ALIGNING_TURRETS => {
            let tur = AIUpdateInterface::getWhichTurretForCurWeapon(w, ai.idx());
            if tur.is_some_and(|tur| AIUpdateInterface::isTurretInNaturalPosition(w, ai, tur)) {
                setMyState(w, this, State::UNDEPLOY)
            }
        }
        _ => {}
    }
    let mine = match w[this].m_state {
        State::DEPLOY | State::UNDEPLOY => {
            let left = w[this].m_frameToWaitForDeploy.saturating_sub(now);
            idle(w, this);
            left.max(UPDATE_SLEEP_NONE)
        }
        State::ALIGNING_TURRETS => {
            idle(w, this);
            UPDATE_SLEEP_NONE // no sleep for us right now.
        }
        _ => UPDATE_SLEEP_FOREVER, // we can sleep for, well, a while
    };
    mine.min(AIUpdateInterface::update(w, ai))
}

fn setMyState(w: &mut W, this: Deploying, stateID: State) {
    let (ai, me, now, d): (Ai, _, _, _) = (this.up(), w.me(), w.getFrame(), data::<DeployStyleAIUpdateModuleData>(w, this.idx()));
    w[this].m_state = stateID;
    let show = |w: &mut W, goes: &[Seen], comes: Option<Seen>| {
        goes.iter().for_each(|it| w[me].m_modelCondition.set(*it, false));
        comes.into_iter().for_each(|it| w[me].m_modelCondition.set(it, true))
    };
    let enableTurret = |w: &mut W, enabled: bool| {
        if let Some(tur) = AIUpdateInterface::getWhichTurretForCurWeapon(w, ai.idx()).filter(|_| d.m_turretsFunctionOnlyWhenDeployed) {
            AIUpdateInterface::setTurretEnabled(w, ai, tur, enabled)
        }
    };
    w[this].m_frameToWaitForDeploy = match stateID {
        State::DEPLOY => now + d.m_unpackTime,
        State::UNDEPLOY => now + d.m_packTime,
        _ => 0,
    };
    match stateID {
        State::DEPLOY => {
            // Tell our object to deploy (so it can continue the same attack later).
            idle(w, this);
            show(w, &[Seen::MODELCONDITION_PACKING], Some(Seen::MODELCONDITION_UNPACKING));
            // Make sure the animation matches the length of unpacking
            animationTakes(w, d.m_unpackTime, true);
            unitSound(w, "Deploy")
        }
        State::UNDEPLOY => {
            // Tell our object to pack up (so it can continue the same move later).
            idle(w, this);
            show(w, &[Seen::MODELCONDITION_UNPACKING, Seen::MODELCONDITION_DEPLOYED], Some(Seen::MODELCONDITION_PACKING));
            // Make sure the animation matches the length of packing
            animationTakes(w, d.m_packTime, true);
            enableTurret(w, false);
            unitSound(w, "Undeploy")
        }
        State::READY_TO_MOVE => {
            // We're ready to move, so restore our command!
            if w[this].m_outside.m_hasOutsideCommand {
                repeatOutsideCommand(w, this)
            }
            show(w, &[Seen::MODELCONDITION_PACKING], None)
        }
        State::READY_TO_ATTACK => {
            // We're ready to attack, so restore our command!
            if !w[this].m_outside.m_isAttackMultiple && w[this].m_outside.m_hasOutsideCommand {
                repeatOutsideCommand(w, this)
            }
            show(w, &[Seen::MODELCONDITION_UNPACKING], Some(Seen::MODELCONDITION_DEPLOYED));
            enableTurret(w, true)
        }
        State::ALIGNING_TURRETS => {
            if let Some(tur) = AIUpdateInterface::getWhichTurretForCurWeapon(w, ai.idx()) {
                AIUpdateInterface::recenterTurret(w, ai, tur)
            }
        }
        _ => {}
    }
}
