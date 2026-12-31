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

//! Translated to Rust and changed: of AIStates.cpp the attack with its machine: aim, fire, aim again. Whoever attacks stands still so far: to pursue and to approach needs the path finder.

use crate::statemachine::{EXIT_MACHINE_WITH_FAILURE, *};
use enums::*;
use math::trig::normalizeAngle;
use math::wwmath::WWMath;
use members::members;
use object::*;
use weapons::{ObjectWeapons, Target, WeaponMembers};

const CHASE_TARGET: u32 = AttackStateMachine_StateType::CHASE_TARGET.0 as u32;
const AIM_AT_TARGET: u32 = AttackStateMachine_StateType::AIM_AT_TARGET.0 as u32;
const FIRE_WEAPON: u32 = AttackStateMachine_StateType::FIRE_WEAPON.0 as u32;

type Attack = Mine<AIAttackState>;

/// AttackStateMachine
const ATTACK: Machine<AIAttackState> = Machine { machine: |it| &it.m_attackMachine, machine_mut: |it| &mut it.m_attackMachine, states: STATES };
const CONDITIONS: &[(fn(&W, Attack) -> bool, u32)] = &[(outOfWeaponRangeObject, CHASE_TARGET), (cannotPossiblyAttackObject, EXIT_MACHINE_WITH_FAILURE)];
// order matters: first state is the default state. The default is Aim rather than Approach so things that cannot move will be able to shoot things that are in range.
const STATES: &[State<AIAttackState>] = &[
    // This state will succeed when we are aiming a useful weapon at the victim, and fail if the victim is dead.
    // (Exception: if the weapon is on a turret, we don't leave this state unless we get out of range.)
    State {
        id: AIM_AT_TARGET,
        onEnter: aim::onEnter,
        update: aim::update,
        onExit: aim::onExit,
        success: FIRE_WEAPON,
        failure: EXIT_MACHINE_WITH_FAILURE,
        conditions: CONDITIONS,
    },
    // Note that the fire state succeeds iff it is able to fire... it will "fail" if unable to fire. However, it may be unable to fire because the target object is already dead.
    State {
        id: FIRE_WEAPON,
        onEnter: fire::onEnter,
        update: fire::update,
        onExit: fire::onExit,
        success: AIM_AT_TARGET,
        failure: AIM_AT_TARGET,
        conditions: CONDITIONS,
    },
    // What immobile things have in the original in the place of a pursuit.
    State {
        id: CHASE_TARGET,
        onEnter: |_, _| Failure,
        update: |_, _| Failure,
        onExit: |_, _, _| {},
        success: EXIT_MACHINE_WITH_FAILURE,
        failure: EXIT_MACHINE_WITH_FAILURE,
        conditions: &[],
    },
];

fn myAI(w: &W) -> Option<Mine<AIUpdateInterface>> {
    w[w.me()].m_ai.map(|ai| w.mine(ai))
}
fn setStatus(w: &mut W, bit: ObjectStatusTypes, set: bool) {
    let me = w.me();
    w[me].setStatus(bit, set)
}

/// Return true if the machine's owner's current weapon's range cannot reach the goalObject.
fn outOfWeaponRangeObject(w: &W, this: Attack) -> bool {
    let me = w.me().idx();
    match (ATTACK.getGoalObject(w, this), w[me].getCurrentWeapon()) {
        (Some(victim), Some(weapon)) => !Weapon::isWithinAttackRange(w, weapon, me, victim),
        _ => false,
    }
}
fn cannotPossiblyAttackObject(w: &W, this: Attack) -> bool {
    ATTACK.getGoalObject(w, this).is_some_and(|victim| !w[this].m_isForceAttacking && Object::getRelationship(w, w.me().idx(), victim) == Relationship::ALLIES)
}

/// AIAttackAimAtTargetState
mod aim {
    use super::*;

    pub fn onEnter(w: &mut W, this: Attack) -> StateReturn {
        // contained by AIAttackState, so no separate timer
        let source = w.me();
        let (Some(sourceAI), Some(weapon)) = (myAI(w), w[source].getCurrentWeapon()) else { return Failure }; // can't happen.
        w[this].m_canTurnInPlace = w[sourceAI].m_canTurnInPlace;
        let victim = ATTACK.getGoalObject(w, this);

        // If the object is garrisoning a building, then we want to force the object to move to the best fire point, check if it's in firing range, and if not move it back so another unit with longer range can!
        // The house gives the places: of two who want one the lot decides, and who has got none sees it by his range in the next step.
        if let (Some(victim), Some(container)) = (victim, w[source].m_containedBy)
            && let Some(contain) = w[container].m_contain
        {
            w.then(rank::CONTAIN, container, move |w| ContainModuleInterface::attemptBestFirePointPosition(w, contain, source.idx(), victim))
        }
        // add ourself as a targeter BEFORE calling isTemporarilyPreventingAimSuccess().
        if let Some(victim) = victim {
            addTargeter(w, victim);
            // Contact weapons don't aim.  They just go boom.  jba.
            if Weapon::isContactWeapon(w, weapon) && Weapon::isWithinAttackRange(w, weapon, source.idx(), victim) {
                return Success;
            }
        }
        w[this].m_setLocomotor = false;
        setStatus(w, ObjectStatusTypes::OBJECT_STATUS_IS_AIMING_WEAPON, true);
        Continue
    }

    pub fn onExit(w: &mut W, this: Attack, _: StateExitType) {
        // Tell the ai we are done moving, if we set the locomotor goal. Otherwise we already have an appropriate goal, and would "wiggle".
        if w[this].m_canTurnInPlace
            && w[this].m_setLocomotor
            && let Some(ai) = myAI(w)
        {
            w[ai].m_locomotorGoalAngle = None
        }
        setStatus(w, ObjectStatusTypes::OBJECT_STATUS_IS_AIMING_WEAPON, false)
    }

    /// Orient the machine's owner to face towards the given target
    pub fn update(w: &mut W, this: Attack) -> StateReturn {
        let source = w.me();
        let (Some(sourceAI), Some(weapon)) = (myAI(w), w[source].getCurrentWeapon()) else { return Failure };
        let victim = ATTACK.getGoalObject(w, this);
        if w[this].m_isAttackingObject && victim.is_none_or(|victim| w[victim].isEffectivelyDead()) {
            return Failure; // can't aim at dead things
        }
        let target = victim.map_or(w[this].m_attackMachine.m_goalPosition, |victim| *w[victim].getPosition());
        // PartitionManager::getRelativeAngle2D
        let (me, angle) = (*w[source].getPosition(), w[source].getOrientation());
        let relAngle = normalizeAngle(WWMath::Atan2(target.y - me.y, target.x - me.x) - angle);

        const REL_THRESH: Real = 0.035; // about 2 degrees. (getRelativeAngle2D is current only accurate to about 1.25 degrees)
        let aimDelta = Weapon::template(w, weapon).m_aimDelta;
        let aimDelta = if aimDelta < REL_THRESH { REL_THRESH } else { aimDelta };

        if !w[this].m_canTurnInPlace {
            w[sourceAI].m_locomotorGoalPosition = Some(target)
        } else if relAngle.abs() > aimDelta {
            w[sourceAI].m_locomotorGoalAngle = Some(angle + relAngle);
            w[this].m_setLocomotor = true
        }
        if relAngle.abs() < aimDelta {
            // we do this every time thru, just in case we get into a squabble with our turret-ai over whether or not we are a targeter... (srj)
            if let Some(victim) = victim {
                addTargeter(w, victim)
            }
            return Success;
        }
        // We are contained by something (transport, building). This means we can't actually move to the location and if we are firing on a specific target and that target is no longer in range,
        // then we need to abort the state so it can fire on other targets.
        if w[source].isDisabledByType(DisabledType::DISABLED_HELD) && !victim.is_some_and(|victim| Weapon::isWithinAttackRange(w, weapon, source.idx(), victim))
        {
            return Failure;
        }
        Continue
    }

    /// AIUpdateInterface::addTargeter: he hears of it, and does it himself.
    fn addTargeter(w: &mut W, victim: Obj) {
        w.tell(rank::ORDER, victim, |w| {
            if let Some(ai) = myAI(w) {
                w[ai].m_targeters += 1
            }
        })
    }
}

/// AIAttackFireWeaponState
mod fire {
    use super::*;

    /// Start firing.
    pub fn onEnter(w: &mut W, _: Attack) -> StateReturn {
        // Passive stuff will approach but not attack, so we check here (after approach is complete)
        if myAI(w).is_none_or(|ai| w[ai].m_attitude == AttitudeType::AI_SLEEP) {
            return Failure;
        }
        setStatus(w, ObjectStatusTypes::OBJECT_STATUS_IS_FIRING_WEAPON, true);
        Continue
    }

    /// Fire the owner's weapon once and exit.
    pub fn update(w: &mut W, this: Attack) -> StateReturn {
        let victim = ATTACK.getGoalObject(w, this);
        // if our target is dead, go ahead and stop.
        if w[this].m_isAttackingObject && victim.is_none_or(|victim| w[victim].isEffectivelyDead()) {
            return Failure;
        }
        let Some(weapon) = w[w.me()].getCurrentWeapon() else { return Failure };
        match Weapon::getStatus(w, weapon) {
            WeaponStatus::PRE_ATTACK => return Continue,
            WeaponStatus::READY_TO_FIRE => {}
            _ => return Failure,
        }
        // must adjust the state BEFORE calling fireWeapon, for FX to work correctly...
        Object::setFiringConditionForCurrentWeapon(w);
        match victim {
            Some(victim) if w[this].m_isAttackingObject => {
                Object::fireCurrentWeapon(w, Target::Object(victim));
                // The original goes on reading here: has the shot killed him, then who is next? That is known when all shots of this frame have been counted.
                w.again(move |w| chooseNextVictim(w, this, victim))
            }
            _ => {
                let pos = w[this].m_attackMachine.m_goalPosition;
                Object::fireCurrentWeapon(w, Target::Pos(pos));
            }
        }
        // clear this, just in case.
        setStatus(w, ObjectStatusTypes::OBJECT_STATUS_IGNORING_STEALTH, false);
        Success
    }

    /// The rest of AIAttackFireWeaponState::update: whoever has killed his victim, and may go on, takes the closest one of the same player around the place where the first one stood.
    fn chooseNextVictim(w: &mut W, this: Attack, victim: Obj) {
        let me = w.me().idx();
        let Some(continueRange) = w[me].getCurrentWeapon().map(|weapon| Weapon::template(w, weapon).m_continueAttackRange) else { return };
        if continueRange <= 0.0 || !(w[victim].isDestroyed() || w[victim].isEffectivelyDead()) {
            return;
        }
        // note that we look around originalVictimPos, *not* the current victim's pos.
        let around = PartitionManager_objectsInRange(w, &w[this].m_originalVictimPos, continueRange);
        let his = w[victim].m_team.map(|team| w[team].m_player);
        let mut closest: Option<(Obj, Real)> = None;
        for (it, distSqr) in around {
            // PartitionFilterSamePlayer, PartitionFilterPossibleToAttack
            let isPossible = w[it].m_team.map(|team| w[team].m_player) == his && !w[it].isEffectivelyDead() && !w[it].isDestroyed() && w[it].m_body.is_some();
            if isPossible && closest.is_none_or(|(_, best)| distSqr < best) {
                closest = Some((it, distSqr))
            }
        }
        if let Some((next, _)) = closest {
            AIAttackState::notifyNewVictimChosen(w, this, next)
        }
    }

    pub fn onExit(w: &mut W, _: Attack, _: StateExitType) {
        setStatus(w, ObjectStatusTypes::OBJECT_STATUS_IS_FIRING_WEAPON, false);
        setStatus(w, ObjectStatusTypes::OBJECT_STATUS_IGNORING_STEALTH, false);
        // this can occur if we start a preattack (eg, bayonet) and the target moves out range before we can actually "fire"...
        // leaving us thinking we're still "pre attacking". cancel this state to avoid confusion. (srj)
        if let Some(weapon) = w[w.me()].getCurrentWeapon()
            && Weapon::getStatus(w, weapon) == WeaponStatus::PRE_ATTACK
        {
            let weapon = w.mine(weapon);
            w[weapon].m_whenPreAttackFinished = 0
        }
    }
}

#[members]
impl AIAttackState {
    /// Begin an attack on the machine's goal object. To do this complex behavior, instantiate another state machine as a "sub-machine" of the attack state.
    pub fn onEnter(w: &mut W, this: Attack) -> StateReturn {
        let source = w.me();
        let Some(ai) = myAI(w) else { return Failure };
        // if we are in sleep mode, we will not attack
        if w[ai].m_attitude == AttitudeType::AI_SLEEP {
            return Success;
        }
        // Don't allow units under construction to attack! This is an extra check to mitigate cheats. And without a weapon nobody can.
        if w[source].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) || w[source].getCurrentWeapon().is_none() {
            return Failure;
        }
        w[this].m_attackMachine = StateMachine { m_defaultStateID: AIM_AT_TARGET, ..Default::default() };
        w[this].m_isActive = true;
        if w[this].m_isAttackingObject {
            // tell the attack machine who the victim of the attack is
            let victim = w.findObjectByID(w[ai].m_goalObjectID).filter(|victim| !w[*victim].isEffectivelyDead());
            let Some(victim) = victim else { return Failure }; // we have nothing to attack!
            let (team, pos) = (w[victim].m_team, *w[victim].getPosition());
            let state = &mut w[this];
            (state.m_victimTeam, state.m_originalVictimPos) = (team, pos);
            ATTACK.setGoalObject(w, this, Some(victim))
        } else {
            let pos = w[ai].m_locomotorGoalPosition.unwrap_or_default();
            let state = &mut w[this];
            (state.m_attackMachine.m_goalPosition, state.m_originalVictimPos) = (pos, pos)
        }
        let result = ATTACK.initDefaultState(w, this);
        if result == Continue {
            setStatus(w, ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING, true);
            w[source].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_ATTACKING, true)
        }
        result
    }

    pub fn onExit(w: &mut W, this: Attack, _: StateExitType) {
        if std::mem::replace(&mut w[this].m_isActive, false) {
            ATTACK.halt(w, this)
        }
        for bit in [
            ObjectStatusTypes::OBJECT_STATUS_IS_FIRING_WEAPON,
            ObjectStatusTypes::OBJECT_STATUS_IS_AIMING_WEAPON,
            ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING,
            ObjectStatusTypes::OBJECT_STATUS_IGNORING_STEALTH,
        ] {
            setStatus(w, bit, false)
        }
        let me = w.me();
        w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_ATTACKING, false);
        if let Some(ai) = myAI(w) {
            let ai = &mut w[ai];
            (ai.m_currentVictimID, ai.m_goalObjectID) = (ObjectID::INVALID_ID, ObjectID::INVALID_ID)
        }
    }

    /// Execute one frame of "attack enemy" behavior.
    pub fn update(w: &mut W, this: Attack) -> StateReturn {
        let me = w.me().idx();
        let Some(ai) = myAI(w) else { return Failure };
        if w[this].m_isAttackingObject {
            let victim = w.findObjectByID(w[ai].m_goalObjectID).filter(|victim| !w[*victim].isEffectivelyDead());
            let Some(victim) = victim else { return Success }; // my, that was easy
            let id = w.getID(victim);
            w[ai].m_currentVictimID = id;
            // The team of the victim has changed since we began attacking it. Evaluate whether or not we should keep attacking it.
            // order matters: we want to know if I consider it to be an enemy, not vice versa
            if w[victim].m_team != w[this].m_victimTeam && Object::getRelationship(w, me, victim) != Relationship::ENEMIES {
                return Failure;
            }
            // Our parent machine has changed the goal.  We need to reset to the new goal.  jba.
            if w[this].m_attackMachine.m_goalObjectID != id {
                ATTACK.setGoalObject(w, this, Some(victim))
            }
        }
        // we've shot as many times as we are allowed to
        if w[me].getCurrentWeapon().is_none_or(|weapon| w[weapon].m_maxShotCount <= 0) {
            return Failure;
        }
        // If the attack state machine returns anything other than CONTINUE, it has finished.
        // Note the use of CONVERT_SLEEP_TO_CONTINUE; even if the sub-machine sleeps, we still need to be called every frame.
        match ATTACK.updateStateMachine(w, this) {
            Sleep(_) => Continue,
            other => other,
        }
    }

    pub fn notifyNewVictimChosen(w: &mut W, this: Attack, victim: Obj) {
        // do NOT update m_originalVictimPos here. It's a new victim, not the original!
        let (id, Some(ai)) = (w.getID(victim), myAI(w)) else { return };
        w[ai].m_goalObjectID = id;
        ATTACK.setGoalObject(w, this, Some(victim))
    }
}

#[members]
impl AIUpdateInterface {
    const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| AIUpdateInterface::constructor(w, own(this))),
        destructor: Some(|w, this| AIUpdateInterface::destructor(w, own(this))),
        update: Some(|w, this| AIUpdateInterface::update(w, this.cast())),
        phase: Some(world::PHASE_INITIAL),
        // who is held in a building goes on
        disabledTypesToProcess: Some(|_, _| bitflags::DisabledMaskType::bit(DisabledType::DISABLED_HELD.0)),
        rows: Some(|w, this, isIn| AIUpdateInterface::rows(w, own(this), isIn)),
        ..ModuleClass::of::<AIUpdateInterface>()
    };

    /// The rows that belong to it: a machine for an attack, its way and its locomotors.
    fn constructor(w: &mut Now, this: Idx<AIUpdateInterface>) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        let (attack, states) = (w.add(AIAttackState::default(), me), w.add(AIStates::default(), me));
        let (path, set) = (w.add(Path::default(), me), w.add(LocomotorSet::default(), me));
        let isRider = Object::isKindOf(w, me, KindOfType::KINDOF_PORTABLE_STRUCTURE) && Object::isKindOf(w, me, KindOfType::KINDOF_CAN_ATTACK);
        w[attack].m_canApproach = !Object::isKindOf(w, me, KindOfType::KINDOF_IMMOBILE) && !isRider;
        let turrets = &data::<AIUpdateModuleData>(w, this).m_turretData;
        let turret = |(i, data): (usize, &Option<Box<TurretAIData>>)| data.as_ref().map(|data| TurretAI::new(WhichTurretType(i as i32), data));
        for (i, turret) in turrets.iter().enumerate().map(turret).enumerate() {
            let turret = turret.map(|turret| w.add(turret, me));
            w[this].m_turretAI[i] = turret
        }
        let ai = &mut w[this];
        ai.m_stateMachine.m_defaultStateID = AIStateType::AI_IDLE.0 as u32;
        (ai.m_attackState, ai.m_states, ai.m_path, ai.m_locomotorSet, ai.m_canTurnInPlace) = (Some(attack), Some(states), Some(path), Some(set), true)
    }
    fn destructor(w: &mut world::World, this: Idx<AIUpdateInterface>) {
        let ai = &mut w[this];
        let rows = (ai.m_attackState.take(), ai.m_path.take(), ai.m_locomotorSet.take(), std::mem::take(&mut ai.m_turretAI), ai.m_states.take());
        rows.0.into_iter().for_each(|row| w.give_back(row));
        rows.1.into_iter().for_each(|row| w.give_back(row));
        rows.2.into_iter().for_each(|row| w.give_back(row));
        rows.3.into_iter().flatten().for_each(|row| w.give_back(row));
        rows.4.into_iter().for_each(|row| w.give_back(row))
    }

    /// Of `update` so far: whoever attacks goes on with it, and turns to where he is told to.
    pub fn update(w: &mut W, this: Mine<AIUpdateInterface>) -> SleepTime {
        if w[w.me()].isEffectivelyDead() {
            return UPDATE_SLEEP_FOREVER;
        }
        if let Some(attack) = w[this].m_attackState.map(|it| w.mine(it))
            && w[attack].m_isActive
            && AIAttackState::update(w, attack) != Continue
        {
            AIAttackState::onExit(w, attack, StateExitType::EXIT_NORMAL)
        }
        crate::straight::update(w, this);
        if let Some(angle) = w[this].m_locomotorGoalAngle.take() {
            // Until there are locomotors: at once.
            let mut mtx = w[w.me()].m_transform;
            let turn = normalizeAngle(angle - w[w.me()].getOrientation());
            mtx.Rotate_Z(turn);
            setTransformMatrix(w, &mtx)
        }
        UPDATE_SLEEP_NONE
    }

    pub fn aiAttackObject(w: &mut W, this: Mine<AIUpdateInterface>, victim: Obj) {
        let id = w.getID(victim);
        w[this].m_goalObjectID = id;
        if let Some(attack) = w[this].m_attackState.map(|it| w.mine(it)) {
            AIAttackState::onEnter(w, attack);
        }
        w.awaken(this, w.getFrame() + UPDATE_SLEEP_NONE)
    }
}
