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

//! Translated to Rust and changed: AIGuard.cpp, AIGuardRetaliate.cpp, and of AIStates.cpp AIGuardState and AIGuardRetaliateState: he stays at a place, at a thing or in an area, attacks who comes near, pursues him for a while and goes back.
//!
//! Both are the same machine with other ranges. Whoever strikes back at somebody who has shot at him from afar guards the place at which he stood, and is done when nobody is there any more.
//!
//! Some do not shoot at what comes near: they get in (EnterGuard), or take it (HijackGuard).

use crate::aienter::enter;
use crate::aihunt::{States, aiOf, beginFetching, goOnFetching, hasNothingToFire, inner, setTeamTarget, teamVictim};
use crate::aistatemachine::{MoveTo, attack, internalMoveTo, memory};
use crate::*;
use enums::*;
use math::basetype::{Coord3D, RTS, sqr};
use object::*;
use weapons::{ObjectWeapons, isPossible};

const OUTSIDE_RADIUS: i32 = ExitConditions_ExitConditionsEnum::ATTACK_ExitIfOutsideRadius.0;
pub(crate) const EXPIRED_DURATION: i32 = ExitConditions_ExitConditionsEnum::ATTACK_ExitIfExpiredDuration.0;
const NO_UNIT_FOUND: i32 = ExitConditions_ExitConditionsEnum::ATTACK_ExitIfNoUnitFound.0;

const MOVE: MoveTo = MoveTo { memory, computePath: internalMoveTo::computePath };

/// Which of the two it is
#[derive(Clone, Copy, PartialEq)]
enum Kind {
    Guard,
    Retaliate,
}
use self::Kind::{Guard, Retaliate};

pub(crate) type Condition = (fn(&W, States) -> bool, u32);
const ATTACK_AGGRESSORS: &[Condition] = &[(hasAttackedMeAndICanReturnFire, AI_GUARD_ATTACK_AGGRESSOR as u32)];

pub(crate) const fn state(
    id: i32,
    onEnter: fn(&mut W, States) -> StateReturn,
    update: fn(&mut W, States) -> StateReturn,
    onExit: fn(&mut W, States, StateExitType),
    (success, failure): (i32, i32),
    conditions: &'static [Condition],
) -> State<AIStates> {
    State { id: id as u32, onEnter, update, onExit, success: success as u32, failure: failure as u32, conditions }
}
const fn attacker(
    id: i32,
    onEnter: fn(&mut W, States) -> StateReturn,
    update: fn(&mut W, States) -> StateReturn,
    next: i32,
    conditions: &'static [Condition],
) -> State<AIStates> {
    // AI_GUARD_OUTER lets the team keep its target.
    let onExit = if id == AI_GUARD_OUTER { leaveAttack } else { leaveAttackAndTarget };
    state(id, onEnter, update, onExit, (next, next), conditions)
}
/// AIGuardPickUpCrateState: picks up a crate from an enemy we killed.
pub(crate) const CRATE: State<AIStates> = state(
    AI_GUARD_GET_CRATE,
    |w, this| {
        let ai = aiOf(w);
        let Some(crate_) = AIUpdateInterface::checkForCrateToPickup(w, ai) else { return Success };
        guardMachine().setGoalObject(w, this, Some(crate_));
        beginFetching(w, this)
    },
    goOnFetching,
    |_, _, _| {},
    (AI_GUARD_RETURN, AI_GUARD_RETURN),
    &[],
);
const fn returns(onEnter: fn(&mut W, States) -> StateReturn, update: fn(&mut W, States) -> StateReturn) -> State<AIStates> {
    let onExit = |w: &mut W, _: States, status| {
        let ai = aiOf(w);
        internalMoveTo::onExit(w, ai, status, &MOVE)
    };
    state(AI_GUARD_RETURN, onEnter, update, onExit, (AI_GUARD_IDLE, AI_GUARD_INNER), ATTACK_AGGRESSORS)
}

/// AIGuardMachine. The first state is the one to begin with. Guard return is more like an attack move, and will acquire targets while moving there. This breaks deployAI units because they have to completely unpack before realizing
/// that there is a target in range: so in Zero Hour it is the inner one.
static GUARD: Machine<AIStates> = inner(&[
    attacker(AI_GUARD_INNER, |w, this| attackInner(w, this, Guard), updateInner, AI_GUARD_OUTER, ATTACK_AGGRESSORS),
    returns(|w, this| goBack(w, this, Guard), |w, this| goOnBack(w, this, Guard)),
    state(AI_GUARD_IDLE, wait, |w, this| watch(w, this, Guard), |_, _, _| {}, (AI_GUARD_INNER, AI_GUARD_RETURN), ATTACK_AGGRESSORS),
    attacker(AI_GUARD_OUTER, |w, this| pursue(w, this, Guard), updatePursuit, AI_GUARD_GET_CRATE, &[]),
    CRATE,
    attacker(AI_GUARD_ATTACK_AGGRESSOR, |w, this| attackAggressor(w, this, Guard), updateAttack, AI_GUARD_INNER, &[]),
]);
/// The same in Generals
static GUARD_GENERALS: Machine<AIStates> = inner(&[
    returns(|w, this| goBack(w, this, Guard), |w, this| goOnBack(w, this, Guard)),
    state(AI_GUARD_IDLE, wait, |w, this| watch(w, this, Guard), |_, _, _| {}, (AI_GUARD_INNER, AI_GUARD_RETURN), ATTACK_AGGRESSORS),
    attacker(AI_GUARD_INNER, |w, this| attackInner(w, this, Guard), updateInner, AI_GUARD_OUTER, &[]),
    attacker(AI_GUARD_OUTER, |w, this| pursue(w, this, Guard), updatePursuit, AI_GUARD_GET_CRATE, &[]),
    CRATE,
    attacker(AI_GUARD_ATTACK_AGGRESSOR, |w, this| attackAggressor(w, this, Guard), updateAttack, AI_GUARD_RETURN, &[]),
]);
/// AIGuardRetaliateMachine: its numbers are the same.
static RETALIATE: Machine<AIStates> = inner(&[
    attacker(AI_GUARD_ATTACK_AGGRESSOR, |w, this| attackAggressor(w, this, Retaliate), updateAttack, AI_GUARD_RETURN, &[]),
    returns(|w, this| goBack(w, this, Retaliate), |w, this| goOnBack(w, this, Retaliate)),
    state(
        AI_GUARD_IDLE,
        wait,
        |w, this| watch(w, this, Retaliate),
        |_, _, _| {},
        (AI_GUARD_INNER, object::EXIT_MACHINE_WITH_SUCCESS as i32),
        ATTACK_AGGRESSORS,
    ),
    attacker(AI_GUARD_INNER, |w, this| attackInner(w, this, Retaliate), updateInner, AI_GUARD_OUTER, &[]),
    attacker(AI_GUARD_OUTER, |w, this| pursue(w, this, Retaliate), updatePursuit, AI_GUARD_GET_CRATE, &[]),
    CRATE,
]);
fn guardMachine() -> &'static Machine<AIStates> {
    if RTS::GENERALS() { &GUARD_GENERALS } else { &GUARD }
}

// ---- what the machine knows

/// We use the clearable last attacker because we should continue attacking the guy. But if he stops attacking us, then we want our timer to kick us off of him and make us go attack other units instead.
/// The original forgets him when it asks. Here a condition is only a question, and `forgetAggressor` comes behind.
fn hasAttackedMeAndICanReturnFire(w: &W, this: States) -> bool {
    Object::isAbleToAttack(w, w.me().idx()) && isAggressor(w, this)
}
/// Of who guards the tunnels, who does not ask whether he can attack at all
pub(crate) fn isAggressor(w: &W, _: States) -> bool {
    let me = w.me().idx();
    let attacker = Object::getActiveBody(w, me).and_then(|body| w.findObjectByID(w[body].getClearableLastAttacker()));
    attacker.is_some_and(|target| Object::getRelationship(w, me, target) == Relationship::ENEMIES && !w[target].isEffectivelyDead() && canAttack(w, target))
}
pub(crate) fn setLastDamageCleared(w: &mut W, cleared: bool) {
    if let Some(body) = Object::getActiveBody(w, w.me().idx()) {
        let body = w.mine(body);
        w[body].m_lastDamageCleared = cleared
    }
}
/// Behind each step: when it stays in a state that asks for an aggressor it has just asked. Whoever has gone round from state to state, as one who is dead and can attack nobody, stays in none and has not asked.
pub(crate) fn forgetAggressor(w: &mut W, this: States, machine: &Machine<AIStates>, result: StateReturn) {
    if result == Failure {
        return;
    }
    let current = w[this].m_machine.m_currentState;
    let hasAttacker = Object::getActiveBody(w, w.me().idx()).is_some_and(|body| w[body].getClearableLastAttacker() != ObjectID::INVALID_ID);
    if hasAttacker && machine.states.iter().any(|state| state.id == current && !state.conditions.is_empty()) {
        setLastDamageCleared(w, true)
    }
}
fn canAttack(w: &W, target: Obj) -> bool {
    isPossible(Object::getAbleToAttackSpecificObject(w, w.me().idx(), AbleToAttackType::ATTACK_NEW_TARGET, Some(target), CommandSourceType::CMD_FROM_AI))
}
/// getStdGuardRange
fn getStdGuardRange(w: &W) -> Real {
    AIUpdateInterface::getAdjustedVisionRange(w, aiOf(w).idx(), AI_VISIONFACTOR_OWNERTYPE | AI_VISIONFACTOR_MOOD | AI_VISIONFACTOR_GUARDINNER)
}
/// How far one goes after somebody
fn getOuterRange(w: &W) -> Real {
    AIUpdateInterface::getAdjustedVisionRange(w, aiOf(w).idx(), AI_VISIONFACTOR_OWNERTYPE | AI_VISIONFACTOR_MOOD)
}
/// The place, or where the thing is that he guards
fn guarded(w: &W, this: States) -> Coord3D {
    w.findObjectByID(w[this].m_guard.m_targetToGuard).map_or(w[this].m_guard.m_positionToGuard, |it| *w[it].getPosition())
}

/// Somebody in the inner circle becomes the nemesis.
fn lookForInnerTarget(w: &mut W, this: States, kind: Kind) -> bool {
    let me = w.me().idx();
    if !Object::isAbleToAttack(w, me) {
        return false; // my, that was easy
    }
    // Check if team auto targets same victim.
    if let Some(victim) = teamVictim(w) {
        w[this].m_guard.m_nemesisToAttack = w.getID(victim);
        return true;
    }
    let (mut pos, mut range, area) = (guarded(w, this), getStdGuardRange(w), w[this].m_guard.m_areaToGuard);
    if let Some((center, radius)) = PolygonTrigger_getCircle(w, area) {
        // Nobody has gone into an area or come out of it for a while.
        let rate = rules(w).TheAIData.m_guardEnemyScanRate;
        if w.getFrame() > w.the::<GameLogic>().m_frameObjectsChangedTriggerAreas + rate {
            return false;
        }
        (pos, range) = (center, radius)
    }
    let onlyFlying = w[this].m_guard.m_guardMode == GuardMode::GUARDMODE_GUARD_FLYING_UNITS_ONLY;
    let isOffMap = |it: Obj| w[it].m_privateStatus & Object_ObjectPrivateStatusBits::OFF_MAP.0 as u8;
    let (enters, hijacks) = (Object::getTemplate(w, me).m_enterGuard, Object::getTemplate(w, me).m_hijackGuard);
    let wanted = if enters && !hijacks { Relationship::NEUTRAL } else { Relationship::ENEMIES };
    let source = CommandSourceType::CMD_FROM_AI;
    let isPossible = |it: Obj| {
        if enters {
            return ActionManager_canEnterObject(w, me, it, source, CanEnterType::DONT_CHECK_CAPACITY)
                && (!hijacks || ActionManager_canHijackVehicle(w, me, it, source));
        }
        // Different than guard... we won't allow acquiring of structures (unless base defenses)
        canAttack(w, it) && (kind == Guard || !isRejectedBuilding(w, me, it))
    };
    let isTarget = |it: Obj| {
        Object::getRelationship(w, me, it) == wanted
            && isPossible(it)
            && isOffMap(it) == isOffMap(me)
            && (area.is_none() || PolygonTrigger_pointInTrigger(w, area, w[it].getPosition()))
            && (!onlyFlying || isFlying(w, it))
    };
    let enemies =
        Object::getPlayerIndex(w, me).map_or(0, |player| if wanted == Relationship::ENEMIES { w.the::<PlayerList>().enemiesOf(player) } else { ANYBODY });
    let find =
        |allow: &dyn Fn(Obj) -> bool| getClosestObjectOf(w, enemies, Around::Pos(pos), range, DistanceCalculationType::FROM_CENTER_2D, allow).map(|it| it.0);
    let mut target = None;
    let repaired = kind == Guard && w.isOptimized();
    if repaired {
        // Repaired: a building that is begun draws the fire of all who guard the place, and what an aircraft carries is gone with it. Now it comes last, and for aircraft not at all.
        target = find(&|it| !w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) && isTarget(it))
    }
    if target.is_none() && !(repaired && Object::isKindOf(w, me, KindOfType::KINDOF_AIRCRAFT)) {
        target = find(&isTarget)
    }
    let Some(target) = target else { return false };
    w[this].m_guard.m_nemesisToAttack = w.getID(target);
    true
}
/// Object::isUsingAirborneLocomotor, for somebody else
fn isFlying(w: &W, it: Obj) -> bool {
    let loco = w[it].m_ai.and_then(|ai| crate::aiwaypoints::locomotorOf(w, ai));
    loco.is_some_and(|loco| loco.m_surfaces & LocomotorSurfaceType::LOCOMOTORSURFACE_AIR.0 as u32 != 0)
}

// ---- attacks

/// AttackExitConditionsInterface::shouldExit
fn shouldExit(w: &W, this: States) -> bool {
    let exits = &w[this].m_guard.m_exitConditions;
    let on = |condition| exits.m_conditionsToConsider & condition != 0;
    if on(EXPIRED_DURATION) && w.getFrame() >= exits.m_attackGiveUpFrame {
        return true;
    }
    let Some(goal) = w.findObjectByID(w[this].m_machine.m_goalObjectID) else { return on(NO_UNIT_FOUND) };
    // when we search for a target we don't account for Z, so why should we here?
    let away = |it: Obj| sqr(w[it].getPosition().x - exits.m_center.x) + sqr(w[it].getPosition().y - exits.m_center.y);
    on(OUTSIDE_RADIUS) && away(goal) > exits.m_radiusSqr
        // Who strikes back never goes beyond standard guard radius himself.
        || on(OUTSIDE_RADIUS) && w[aiOf(w)].isInState(AIStateType::AI_GUARD_RETALIATE) && away(w.me().idx()) > sqr(getStdGuardRange(w))
}
/// `new AIAttackState` with these conditions, and its onEnter. Without somebody to attack it is a success, so he goes to the next state.
pub(crate) fn enterAttack(w: &mut W, this: States, nemesis: Obj, follow: bool, center: Coord3D, radius: Real, conditions: i32) -> StateReturn {
    let m_attackGiveUpFrame = giveUpFrame(w);
    w[this].m_guard.m_exitConditions = ExitConditions { m_conditionsToConsider: conditions, m_center: center, m_radiusSqr: sqr(radius), m_attackGiveUpFrame };
    w[this].m_guard.m_hasAttackState = true;
    w[this].m_machine.m_goalObjectID = w.getID(nemesis);
    w[this].m_machine.m_goalPosition = *w[nemesis].getPosition();
    let ai = aiOf(w);
    if !shouldExit(w, this) && attack::begin(w, ai, follow, true, false) == Continue { Continue } else { Success }
}
pub(crate) fn giveUpFrame(w: &W) -> u32 {
    w.getFrame() + rules(w).TheAIData.m_guardChaseUnitFrames
}
pub(crate) fn updateAttack(w: &mut W, this: States) -> StateReturn {
    if !w[this].m_guard.m_hasAttackState {
        return Success;
    }
    // if the position has moved (IE we're guarding an object), move with it.
    if let Some(it) = w.findObjectByID(w[this].m_guard.m_targetToGuard) {
        w[this].m_guard.m_exitConditions.m_center = *w[it].getPosition()
    }
    let ai = aiOf(w);
    if shouldExit(w, this) { Success } else { attack::update(w, ai) }
}
pub(crate) fn leaveAttack(w: &mut W, this: States, status: StateExitType) {
    if std::mem::take(&mut w[this].m_guard.m_hasAttackState) {
        let ai = aiOf(w);
        attack::onExit(w, ai, status)
    }
}
pub(crate) fn leaveAttackAndTarget(w: &mut W, this: States, status: StateExitType) {
    leaveAttack(w, this, status);
    if std::mem::take(&mut w[this].m_guard.m_hasEnterState) {
        let ai = aiOf(w);
        enter::onExit(w, ai, status)
    }
    setTeamTarget(w, None) // clear the target.
}
pub(crate) fn nemesisOf(w: &W, this: States) -> Option<Obj> {
    w.findObjectByID(w[this].m_guard.m_nemesisToAttack)
}

/// AIGuardInnerState: attack anything within this area till death.
fn attackInner(w: &mut W, this: States, kind: Kind) -> StateReturn {
    let Some(nemesis) = nemesisOf(w, this) else { return Success };
    // See if we try to enter the target
    if Object::getTemplate(w, w.me().idx()).m_enterGuard {
        (w[this].m_machine.m_goalObjectID, w[this].m_machine.m_goalPosition) = (w.getID(nemesis), *w[nemesis].getPosition());
        w[this].m_guard.m_hasEnterState = true;
        let ai = aiOf(w);
        return if enter::onEnter(w, ai) == Continue { Continue } else { Success };
    }
    let range = getStdGuardRange(w);
    let radius = if kind == Guard { range } else { 1.5 * range };
    let center = guarded(w, this);
    enterAttack(w, this, nemesis, false, center, radius, OUTSIDE_RADIUS | NO_UNIT_FOUND)
}
fn updateInner(w: &mut W, this: States) -> StateReturn {
    if !w[this].m_guard.m_hasEnterState {
        return updateAttack(w, this);
    }
    let ai = aiOf(w);
    enter::update(w, ai)
}
/// AIGuardOuterState: attack anything within this area that has been aggressive, until the timer expires.
fn pursue(w: &mut W, this: States, kind: Kind) -> StateReturn {
    // "patrol" mode does not follow targets outside the guard area.
    if kind == Guard && w[this].m_guard.m_guardMode == GuardMode::GUARDMODE_GUARD_WITHOUT_PURSUIT {
        return Success;
    }
    let Some(nemesis) = nemesisOf(w, this) else { return Success };
    let (mut center, mut range) = (guarded(w, this), getOuterRange(w));
    if kind == Retaliate {
        range = 0.67 * (range + getStdGuardRange(w))
    } else if let Some((middle, radius)) = PolygonTrigger_getCircle(w, w[this].m_guard.m_areaToGuard) {
        center = middle;
        if range < radius {
            range = radius
        }
    }
    enterAttack(w, this, nemesis, false, center, range, EXPIRED_DURATION | OUTSIDE_RADIUS | NO_UNIT_FOUND)
}
fn updatePursuit(w: &mut W, this: States) -> StateReturn {
    if !w[this].m_guard.m_hasAttackState {
        return Success;
    }
    if let Some(it) = w.findObjectByID(w[this].m_guard.m_targetToGuard) {
        w[this].m_guard.m_exitConditions.m_center = *w[it].getPosition()
    }
    if let Some(goal) = w.findObjectByID(w[this].m_machine.m_goalObjectID) {
        let delta = w[this].m_guard.m_exitConditions.m_center - *w[goal].getPosition();
        if delta.lengthSqr() <= sqr(getStdGuardRange(w)) {
            // reset the counter
            w[this].m_guard.m_exitConditions.m_attackGiveUpFrame = giveUpFrame(w)
        }
    }
    updateAttack(w, this)
}
/// AIGuardAttackAggressorState: attack something that attacked me (that I can attack).
fn attackAggressor(w: &mut W, this: States, kind: Kind) -> StateReturn {
    let me = w.me().idx();
    // Whoever comes here because he has asked who hit him has forgotten that one by it.
    if !std::mem::take(&mut w[this].m_guard.m_isTold) {
        setLastDamageCleared(w, true)
    }
    let last = Object::getActiveBody(w, me).map(|body| (w[body].m_lastDamageInfo.in_.m_sourceID, w[body].m_lastDamageInfo.in_.m_damageType));
    let last = last.filter(|(source, _)| *source != ObjectID::INVALID_ID);
    let nemesis = if kind == Guard {
        if let Some((source, _)) = last {
            w[this].m_guard.m_nemesisToAttack = source
        }
        nemesisOf(w, this)
    } else {
        // Get the specified nemesis. If he doesn't exist... look at the object that damaged us last.
        nemesisOf(w, this).or_else(|| {
            let (source, _) = last.filter(|(_, how)| *how != DamageType::DAMAGE_HEALING)?;
            let nemesis = w.findObjectByID(source)?;
            if Object::getRelationship(w, me, nemesis) == Relationship::ENEMIES {
                w[this].m_guard.m_nemesisToAttack = source
            }
            Some(nemesis)
        })
    };
    let Some(nemesis) = nemesis else { return Success };
    // Don't allow guarding units to leave their guard radius!
    let (center, range) = (guarded(w, this), getStdGuardRange(w));
    let radius = if kind == Guard { range } else { getOuterRange(w) + range };
    let inside = if RTS::GENERALS() { 0 } else { OUTSIDE_RADIUS };
    enterAttack(w, this, nemesis, kind == Guard, center, radius, EXPIRED_DURATION | NO_UNIT_FOUND | inside)
}

// ---- waiting, and the way back

/// AIGuardIdleState: wait till something shows up to attack.
fn wait(w: &mut W, this: States) -> StateReturn {
    // first time thru, use a random amount so that everyone doesn't scan on the same frame, to avoid "spikes".
    let rate = rules(w).TheAIData.m_guardEnemyScanRate;
    w[this].m_guard.m_nextEnemyScanTime = w.getFrame() + w.int(0, rate as i32) as u32;
    Continue
}
fn watch(w: &mut W, this: States, kind: Kind) -> StateReturn {
    let now = w.getFrame();
    if now < w[this].m_guard.m_nextEnemyScanTime {
        return Sleep(w[this].m_guard.m_nextEnemyScanTime - now);
    }
    let rate = rules(w).TheAIData.m_guardEnemyScanRate;
    w[this].m_guard.m_nextEnemyScanTime = now + rate;
    // Check to see if we have created a crate we need to pick up.
    if w[aiOf(w)].m_crateCreated != ObjectID::INVALID_ID {
        let machine = if kind == Guard { guardMachine() } else { &RETALIATE };
        machine.setState(w, this, AI_GUARD_GET_CRATE as u32);
        // If it is gone already he is in this state again, with another time by chance.
        return Sleep(w[this].m_guard.m_nextEnemyScanTime - now);
    }
    // if anyone is in the inner area, return success.
    if lookForInnerTarget(w, this, kind) {
        return Success;
    }
    if kind == Retaliate {
        return Failure;
    }
    // See if the object we are guarding moved.
    if let Some(it) = w.findObjectByID(w[this].m_guard.m_targetToGuard) {
        let (pos, before) = (*w[it].getPosition(), w[this].m_guard.m_guardeePos);
        if [before.x - pos.x, before.y - pos.y].iter().any(|delta| sqr(*delta) > 4.0 * PATHFIND_CELL_SIZE_F * PATHFIND_CELL_SIZE_F) {
            w[this].m_guard.m_guardeePos = pos;
            return Failure; // goes to AI_GUARD_RETURN.
        }
    }
    Sleep(rate)
}

/// AIGuardReturnState: restore to a position within the inner circle.
fn goBack(w: &mut W, this: States, _: Kind) -> StateReturn {
    let rate = rules(w).TheAIData.m_guardEnemyReturnScanRate;
    w[this].m_guard.m_nextReturnScanTime = w.getFrame() + w.int(0, rate as i32) as u32;
    // no, no, no, don't look for a target in onEnter, unless you like really slow maps. (srj)
    let mut goal = guarded(w, this);
    if let Some((center, _)) = PolygonTrigger_getCircle(w, w[this].m_guard.m_areaToGuard) {
        goal = center
    }
    let ai = aiOf(w);
    if AIUpdateInterface::isDoingGroundMovement(w, ai) {
        let set = AIUpdateInterface::getLocomotorSet(w, ai);
        Pathfinder_adjustDestination(w, set, &mut goal, None);
    }
    let state = memory(w, ai);
    (state.m_goalPosition, state.m_adjustDestinations) = (goal, true);
    internalMoveTo::onEnter(w, ai, &MOVE)
}
fn goOnBack(w: &mut W, this: States, kind: Kind) -> StateReturn {
    let now = w.getFrame();
    if now >= w[this].m_guard.m_nextReturnScanTime {
        w[this].m_guard.m_nextReturnScanTime = now + rules(w).TheAIData.m_guardEnemyReturnScanRate;
        if lookForInnerTarget(w, this, kind) {
            return Failure; // early termination because we found a target.
        }
    }
    // Just let the return movement finish.
    let ai = aiOf(w);
    internalMoveTo::update(w, ai, &MOVE)
}

/// Behind loading: a saved game has not what a guard's attack is at, so those at his place and on who shot at him begin anew. That of a pursuit does not, a fault of the C++ (`AIGuardOuterState onEnter();` only declares something): he gives it up.
pub(crate) fn loadPostProcess(w: &mut W, ai: Ai) {
    let this = AIStateMachine::states(w, ai);
    let kind = match AIStateType(w[ai].getCurrentStateID() as i32) {
        AIStateType::AI_GUARD => Guard,
        AIStateType::AI_GUARD_RETALIATE => Retaliate,
        AIStateType::AI_GUARD_TUNNEL_NETWORK => return aitnguard::loadPostProcess(w, this),
        _ => return,
    };
    let cleared = Object::getActiveBody(w, w.me().idx()).is_some_and(|body| w[body].m_lastDamageCleared);
    match w[this].m_machine.m_currentState as i32 {
        AI_GUARD_INNER => attackInner(w, this, kind),
        AI_GUARD_ATTACK_AGGRESSOR => attackAggressor(w, this, kind),
        _ => return,
    };
    // Who has shot at him while he is at it is not forgotten.
    setLastDamageCleared(w, cleared)
}

// ---- the two states of the AI itself

/// AIGuardState
pub(crate) mod guard {
    use super::*;

    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        let machine = guardMachine();
        let this = AIStateMachine::makeInner(w, ai, machine);
        // tell the guarding machine what it is guarding with
        let mut guard = AIGuardMachine { m_guardMode: w[ai].m_guardMode, ..Default::default() };
        // getGuardTargetType is the last one: m_guardTargetType[1]
        match w[ai].m_guardTargetType[1] {
            GuardTargetType::GUARDTARGET_LOCATION => guard.m_positionToGuard = w[ai].m_locationToGuard,
            GuardTargetType::GUARDTARGET_OBJECT => guard.m_targetToGuard = w[ai].m_objectToGuard,
            GuardTargetType::GUARDTARGET_AREA => guard.m_areaToGuard = w[ai].m_areaToGuard,
            _ => {}
        }
        w[this].m_guard = guard;
        // now that essential parameters are set, set the machine's initial state
        if machine.initDefaultState(w, this) == Failure {
            return Failure;
        }
        let result = machine.setState(w, this, AI_GUARD_RETURN as u32);
        forgetAggressor(w, this, machine, result);
        result
    }
    pub fn onExit(w: &mut W, ai: Ai, _: StateExitType) {
        AIStateMachine::endInner(w, ai, guardMachine());
        clearGuardTargetType(w, ai)
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let (this, machine) = (AIStateMachine::states(w, ai), guardMachine());
        if !w[this].m_hasMachine {
            return Failure; // We actually already exited.
        }
        // if all of our weapons are out of ammo, can't attack.
        if (RTS::GENERALS() || isJet(ai)) && hasNothingToFire(w) && !Object::getTemplate(w, w.me().idx()).m_enterGuard {
            return Failure;
        }
        let result = AIStateMachine::updateInner(w, ai, machine);
        forgetAggressor(w, this, machine, result);
        result
    }
}
/// AIGuardRetaliateState
pub(crate) mod guardRetaliate {
    use super::*;

    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        let this = AIStateMachine::makeInner(w, ai, &RETALIATE);
        let goal = AIStateMachine::getGoalObject(w, ai.idx()).map_or(ObjectID::INVALID_ID, |it| w.getID(it));
        w[this].m_guard =
            AIGuardMachine { m_positionToGuard: w[ai].m_stateMachine.m_goalPosition, m_nemesisToAttack: goal, m_isTold: true, ..Default::default() };
        // When he cannot attack him he turns for home, asks there for the first time who has hit him, and tries once more, all in the same moment.
        let result = RETALIATE.initDefaultState(w, this);
        forgetAggressor(w, this, &RETALIATE, result);
        result
    }
    pub fn onExit(w: &mut W, ai: Ai, _: StateExitType) {
        AIStateMachine::endInner(w, ai, &RETALIATE);
        clearGuardTargetType(w, ai)
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let this = AIStateMachine::states(w, ai);
        if !w[this].m_hasMachine || isJet(ai) && hasNothingToFire(w) && !Object::getTemplate(w, w.me().idx()).m_enterGuard {
            return Failure;
        }
        let result = RETALIATE.updateStateMachine(w, this);
        forgetAggressor(w, this, &RETALIATE, result);
        result
    }
}
fn isJet(ai: Ai) -> bool {
    ai.idx().class() == classes::JET_AI_UPDATE
}
pub(crate) fn clearGuardTargetType(w: &mut W, ai: Ai) {
    let ai = &mut w[ai];
    ai.m_guardTargetType = [GuardTargetType::GUARDTARGET_NONE, ai.m_guardTargetType[0]]
}

// ---- the orders

#[members::members(GuardOrders)]
impl AIUpdateInterface {
    /// What the three orders to guard have in common
    pub fn privateGuard(w: &mut W, this: Ai, target: GuardTargetType, guardMode: GuardMode, cmdSource: CommandSourceType) {
        let all = &mut w[this].m_guardTargetType;
        if all[1] == GuardTargetType::GUARDTARGET_NONE {
            all[1] = target
        } else {
            all[0] = target
        }
        w[this].m_guardMode = guardMode;
        AIStateMachine::clear(w, this);
        w[this].m_lastCommandSource = cmdSource;
        AIStateMachine::setState(w, this, AIStateType::AI_GUARD);
    }
    pub fn privateGuardTunnelNetwork(w: &mut W, this: Ai, guardMode: GuardMode, cmdSource: CommandSourceType) {
        if Self::mayGuard(w) {
            w[this].m_guardMode = guardMode;
            AIStateMachine::clear(w, this);
            w[this].m_lastCommandSource = cmdSource;
            AIStateMachine::setState(w, this, AIStateType::AI_GUARD_TUNNEL_NETWORK);
        }
    }
    fn mayGuard(w: &W) -> bool {
        let me = w.me().idx();
        Object::isMobile(w, me) && !Object::isKindOf(w, me, KindOfType::KINDOF_PROJECTILE)
    }
    pub fn privateGuardPosition(w: &mut W, this: Ai, pos: &Coord3D, guardMode: GuardMode, cmdSource: CommandSourceType) {
        if Self::mayGuard(w) {
            let isFromPlayer = cmdSource == CommandSourceType::CMD_FROM_PLAYER;
            w[this].m_locationToGuard = if isFromPlayer { clipToPlayableArea(w, pos) } else { *pos };
            Self::privateGuard(w, this, GuardTargetType::GUARDTARGET_LOCATION, guardMode, cmdSource)
        }
    }
    pub fn privateGuardObject(w: &mut W, this: Ai, objectToGuard: Option<Obj>, guardMode: GuardMode, cmdSource: CommandSourceType) {
        // The reference's repair: a stored command can name an object that is gone.
        if let Some(it) = objectToGuard.filter(|_| Self::mayGuard(w)) {
            w[this].m_objectToGuard = w.getID(it);
            Self::privateGuard(w, this, GuardTargetType::GUARDTARGET_OBJECT, guardMode, cmdSource)
        }
    }
    pub fn privateGuardArea(w: &mut W, this: Ai, areaToGuard: PolygonTriggerRef, guardMode: GuardMode, cmdSource: CommandSourceType) {
        if let Some((center, _)) = PolygonTrigger_getCircle(w, areaToGuard).filter(|_| Self::mayGuard(w)) {
            let ai = &mut w[this];
            (ai.m_areaToGuard, ai.m_locationToGuard, ai.m_objectToGuard) = (areaToGuard, center, ObjectID::INVALID_ID);
            Self::privateGuard(w, this, GuardTargetType::GUARDTARGET_AREA, guardMode, cmdSource)
        }
    }
    pub fn privateGuardRetaliate(w: &mut W, this: Ai, victim: Option<Obj>, pos: &Coord3D, maxShotsToFire: i32, cmdSource: CommandSourceType) {
        let Some(victim) = victim else { return };
        AIStateMachine::clear(w, this);
        AIStateMachine::setGoalObject(w, this, Some(victim));
        Self::setGoalPositionClipped(w, this, pos, cmdSource);
        w[this].m_lastCommandSource = cmdSource;
        AIStateMachine::setState(w, this, AIStateType::AI_GUARD_RETALIATE);
        Self::setMaxShotCount(w, maxShotsToFire)
    }
}
/// TerrainLogic::findClosestEdgePoint for a place that lies outside
fn clipToPlayableArea(w: &W, pos: &Coord3D) -> Coord3D {
    let (r, mut pos) = (TerrainLogic_getExtent(w), *pos);
    if pos.x >= r.lo.x && pos.x <= r.hi.x && pos.y >= r.lo.y && pos.y <= r.hi.y {
        return pos;
    }
    // below, right, above, left: of equals the first one
    let edges = [(pos.y - r.lo.y).abs(), (pos.x - r.hi.x).abs(), (pos.y - r.hi.y).abs(), (pos.x - r.lo.x).abs()];
    let nearest = (1..4).fold(0, |best, i| if edges[i] < edges[best] { i } else { best });
    match nearest {
        0 => pos.y = r.lo.y,
        1 => pos.x = r.hi.x,
        2 => pos.y = r.hi.y,
        _ => pos.x = r.lo.x,
    }
    pos.z = TerrainLogic_getLayerHeight(w, pos.x, pos.y, PathfindLayerEnum::LAYER_GROUND);
    pos
}
