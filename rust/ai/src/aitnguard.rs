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

//! Translated to Rust and changed: AITNGuard.cpp, and of AIStates.cpp AITunnelNetworkGuardState: a team sits in the tunnels of its player, comes out of the nearest one when one of them is attacked, and goes back in.

use crate::aienter::enter;
use crate::aiguard::*;
use crate::aihunt::{States, aiOf, hasNothingToFire, inner, setTeamTarget, teamTarget, teamVictim};
use crate::aistates::friend_setGoalObject;
use crate::*;
use enums::*;
use math::basetype::{Coord3D, RTS};
use object::*;
use weapons::{ObjectWeapons, isPossible};

const ATTACK_AGGRESSORS: &[Condition] = &[(isAggressor, AI_TN_GUARD_ATTACK_AGGRESSOR as u32)];

/// AITNGuardMachine. Order matters: first state is the default state. srj sez: I made "return" the start state, so that if ordered to guard a position that isn't the unit's current position, it moves to that position first.
static MACHINE: Machine<AIStates> = inner(&[
    state(AI_TN_GUARD_RETURN, goBack, goOnBack, leaveWay, (AI_TN_GUARD_IDLE, AI_TN_GUARD_INNER), ATTACK_AGGRESSORS),
    state(AI_TN_GUARD_IDLE, wait, watch, |_, _, _| {}, (AI_TN_GUARD_INNER, AI_TN_GUARD_RETURN), &[]),
    state(AI_TN_GUARD_INNER, attackNemesis, updateInner, leaveAttack, (AI_TN_GUARD_OUTER, AI_TN_GUARD_OUTER), ATTACK_AGGRESSORS),
    state(AI_TN_GUARD_OUTER, pursue, updatePursuit, leaveAttack, (AI_TN_GUARD_GET_CRATE, AI_TN_GUARD_GET_CRATE), &[]),
    CRATE,
    state(AI_TN_GUARD_ATTACK_AGGRESSOR, attackAggressor, updateAttack, leaveAttackAndTarget, (AI_TN_GUARD_RETURN, AI_TN_GUARD_RETURN), &[]),
]);

// ---- what he knows

fn findBestTunnel(w: &W, pos: &Coord3D) -> Option<Obj> {
    let player = Object::getControllingPlayer(w, w.me().idx())?;
    let mut best: Option<(Obj, Real)> = None;
    for tunnel in w[keeperOfTunnels(w, player)].m_tunnelSystem.m_tunnelIDs.iter().filter_map(|id| w.findObjectByID(*id)) {
        let (dx, dy) = (w[tunnel].getPosition().x - pos.x, w[tunnel].getPosition().y - pos.y);
        let distSqr = dx * dx + dy * dy;
        if best.is_none_or(|(_, nearest)| distSqr < nearest) {
            best = Some((tunnel, distSqr))
        }
    }
    best.map(|(tunnel, _)| tunnel)
}
/// Whom all go for who guard these tunnels
fn getCurNemesis(w: &mut W) -> Option<Obj> {
    let me = w.me().idx();
    let player = Object::getControllingPlayer(w, me)?;
    let nemesis = TunnelTracker_getCurNemesis(w, player);
    if nemesis.is_none() && w[keeperOfTunnels(w, player)].m_tunnelSystem.m_curNemesisID != ObjectID::INVALID_ID {
        w.then(rank::COUNT, me, move |w| TunnelTracker_forgetNemesis(w, player))
    }
    nemesis
}
fn updateNemesis(w: &mut W, target: Obj) {
    let me = w.me().idx();
    if let Some(player) = Object::getControllingPlayer(w, me) {
        w.then(rank::COUNT, me, move |w| TunnelTracker_updateNemesis(w, player, target))
    }
}
/// Whom the team is at, whether it is one that attacks together or not
fn getTeamTarget(w: &mut W) -> Option<Obj> {
    let team = w[w.me()].m_team?;
    teamTarget(w, team)
}
fn setNemesis(w: &mut W, this: States, target: Obj) {
    w[this].m_guard.m_nemesisToAttack = w.getID(target)
}

/// Somebody attacks one of the tunnels, or one of them attacks him.
fn lookForInnerTarget(w: &mut W, this: States) -> bool {
    let me = w.me().idx();
    // Check if team auto targets same victim. Then the one whom the others are after.
    if let Some(victim) = teamVictim(w).or_else(|| getCurNemesis(w)) {
        setNemesis(w, this, victim);
        return true;
    }
    // Scan my tunnels.
    let Some(player) = Object::getControllingPlayer(w, me) else { return false };
    let isEnemy = |w: &W, it: Obj| Object::getRelationship(w, me, it) == Relationship::ENEMIES;
    let rate = rules(w).TheAIData.m_guardEnemyScanRate;
    let mut found = None;
    for tunnel in w[keeperOfTunnels(w, player)].m_tunnelSystem.m_tunnelIDs.iter().filter_map(|id| w.findObjectByID(*id)) {
        // Check for attacking.
        if let Some(victim) = w[tunnel].m_ai.and_then(|ai| AIStateMachine::getGoalObject(w, ai)).filter(|victim| isEnemy(w, *victim)) {
            found = Some((victim, false));
            break;
        }
        // check for attacked.
        let Some(body) = Object::getActiveBody(w, tunnel).map(|body| &w[body]) else { continue };
        if body.m_lastDamageInfo.out.m_noEffect || body.m_lastDamageTimestamp.wrapping_add(rate) <= w.getFrame() {
            continue;
        }
        let attacker = w.findObjectByID(body.m_lastDamageInfo.in_.m_sourceID).filter(|attacker| isEnemy(w, *attacker));
        let canAttack = |it: &Obj| {
            let how = AbleToAttackType::ATTACK_TUNNEL_NETWORK_GUARD;
            isPossible(Object::getAbleToAttackSpecificObject(w, me, how, Some(*it), CommandSourceType::CMD_FROM_AI))
        };
        // winner.
        if let Some(attacker) = attacker.filter(canAttack) {
            found = Some((attacker, true));
            break;
        }
    }
    let Some((target, isForAll)) = found else { return false };
    setNemesis(w, this, target);
    if isForAll {
        setTeamTarget(w, Some(target));
        updateNemesis(w, target)
    }
    true
}

// ---- attacks: until the time is over, wherever they lead

fn attack(w: &mut W, this: States, nemesis: Obj, follow: bool) -> StateReturn {
    enterAttack(w, this, nemesis, follow, Coord3D::default(), 0.0, EXPIRED_DURATION)
}
/// AITNGuardInnerState: attack anything within this area till death.
fn attackNemesis(w: &mut W, this: States) -> StateReturn {
    match nemesisOf(w, this) {
        Some(nemesis) => attack(w, this, nemesis, false),
        None => Success,
    }
}
fn updateInner(w: &mut W, this: States) -> StateReturn {
    let victim = getTeamTarget(w);
    if let Some(nemesis) = nemesisOf(w, this) {
        if let Some(victim) = victim.filter(|victim| *victim != nemesis) {
            updateNemesis(w, nemesis);
            setNemesis(w, this, victim)
        }
    } else if let Some(next) = victim.or_else(|| getCurNemesis(w)) {
        // killed him.
        setNemesis(w, this, next);
        w[this].m_guard.m_exitConditions.m_attackGiveUpFrame = giveUpFrame(w);
        return Continue;
    }
    updateAttack(w, this)
}
/// AITNGuardOuterState: attack anything within this area that has been aggressive, until the timer expires.
fn pursue(w: &mut W, this: States) -> StateReturn {
    // "patrol" mode does not follow targets outside the guard area.
    if w[this].m_guard.m_guardMode == GuardMode::GUARDMODE_GUARD_WITHOUT_PURSUIT {
        return Success;
    }
    attackNemesis(w, this)
}
fn updatePursuit(w: &mut W, this: States) -> StateReturn {
    // From the reference: a loaded game has none.
    if !w[this].m_guard.m_hasAttackState && (nemesisOf(w, this).is_none() || attackNemesis(w, this) != Continue) {
        return Success;
    }
    let goal = w.findObjectByID(w[this].m_machine.m_goalObjectID).or_else(|| nemesisOf(w, this));
    // Check if team auto targets same victim.
    if goal.is_none()
        && let Some(victim) = teamVictim(w)
    {
        // The time for the pursuit goes on.
        let m_attackGiveUpFrame = w[this].m_guard.m_exitConditions.m_attackGiveUpFrame;
        let result = attack(w, this, victim, false);
        w[this].m_guard.m_exitConditions.m_attackGiveUpFrame = m_attackGiveUpFrame;
        return result;
    }
    updateAttack(w, this)
}
/// AITNGuardAttackAggressorState. While he shoots the original means to say his enemy to the tunnels again, and asks the wrong machine whether he shoots: so nobody hears of him after this.
fn attackAggressor(w: &mut W, this: States) -> StateReturn {
    setLastDamageCleared(w, true);
    let source = Object::getActiveBody(w, w.me().idx()).map(|body| w[body].m_lastDamageInfo.in_.m_sourceID);
    if let Some(source) = source.filter(|source| *source != ObjectID::INVALID_ID) {
        w[this].m_guard.m_nemesisToAttack = source
    }
    let Some(nemesis) = nemesisOf(w, this) else { return Success };
    updateNemesis(w, nemesis);
    attack(w, this, nemesis, true)
}

// ---- in the tunnels, and the way there

/// AITNGuardIdleState: wait till something shows up to attack.
fn wait(w: &mut W, this: States) -> StateReturn {
    // first time thru, use a random amount so that everyone doesn't scan on the same frame, to avoid "spikes".
    let rate = rules(w).TheAIData.m_guardEnemyScanRate;
    w[this].m_guard.m_nextEnemyScanTime = w.getFrame() + w.int(0, rate as i32) as u32;
    let ai = aiOf(w);
    friend_setGoalObject(w, ai, None);
    Continue
}
fn watch(w: &mut W, this: States) -> StateReturn {
    let (me, ai, now) = (w.me().idx(), aiOf(w), w.getFrame());
    if now < w[this].m_guard.m_nextEnemyScanTime {
        return Sleep(w[this].m_guard.m_nextEnemyScanTime - now);
    }
    let rate = rules(w).TheAIData.m_guardEnemyScanRate;
    w[this].m_guard.m_nextEnemyScanTime = now + rate;
    friend_setGoalObject(w, ai, None);
    // Check to see if we have created a crate we need to pick up.
    if w[ai].m_crateCreated != ObjectID::INVALID_ID {
        MACHINE.setState(w, this, AI_TN_GUARD_GET_CRATE as u32);
        // If it is gone already he is in this state again, with another time by chance.
        return Sleep(w[this].m_guard.m_nextEnemyScanTime - now);
    }
    let isInside = w[me].m_containedBy.is_some();
    if lookForInnerTarget(w, this) {
        let Some(nemesis) = nemesisOf(w, this) else { return Continue };
        if !isInside {
            return Success; // Transitions to AI_TN_GUARD_INNER.
        }
        // He comes out next to his victim, and is at him when he looks again.
        let Some(tunnel) = findBestTunnel(w, w[nemesis].getPosition()).filter(|it| w[*it].m_contain.is_some()) else { return Failure };
        w.then(rank::CONTAIN, tunnel, move |w| Object_exitInAHurry(w, tunnel, me));
        return Continue;
    }
    if !isInside && findBestTunnel(w, w[me].getPosition()).is_some() {
        return Failure; // go to AI_TN_GUARD_RETURN, & enter a tunnel.
    }
    Sleep(rate)
}

/// AITNGuardReturnState: an AIEnterState, for the nearest tunnel
fn goBack(w: &mut W, this: States) -> StateReturn {
    let (me, ai) = (w.me().idx(), aiOf(w));
    let rate = rules(w).TheAIData.m_guardEnemyReturnScanRate;
    w[this].m_guard.m_nextReturnScanTime = w.getFrame() + w.int(0, rate as i32) as u32;
    if !RTS::GENERALS() {
        if w[me].m_containedBy.is_some() {
            return Success; // we are already inside our tunnel. jba [8/24/2003]
        }
        if let Some(victim) = getTeamTarget(w) {
            // We have a team target.  Go attack it rather than returning to the tunel. jba [8/24/2003]
            setNemesis(w, this, victim);
            return Failure; // Fail to return goes to inner attack state.
        }
    }
    // no, no, no, don't look for a target in onEnter, unless you like really slow maps. (srj)
    let Some(tunnel) = findBestTunnel(w, w[me].getPosition()) else { return Failure };
    (w[this].m_machine.m_goalObjectID, w[this].m_machine.m_goalPosition) = (w.getID(tunnel), *w[tunnel].getPosition());
    friend_setGoalObject(w, ai, Some(tunnel));
    w[this].m_guard.m_hasEnterState = true;
    enter::onEnter(w, ai)
}
fn goOnBack(w: &mut W, this: States) -> StateReturn {
    if let Some(target) = getTeamTarget(w).or_else(|| getCurNemesis(w)) {
        setNemesis(w, this, target);
        return Failure; // Fail to return goes to inner attack state.
    }
    // Just let the return movement finish.
    let ai = aiOf(w);
    if enter::update(w, ai) == Continue { Continue } else { Success }
}
fn leaveWay(w: &mut W, this: States, status: StateExitType) {
    w[this].m_guard.m_hasEnterState = false;
    let ai = aiOf(w);
    enter::onExit(w, ai, status)
}

/// Behind loading, as `aiguard::loadPostProcess`: an attack is not saved. Here a pursuit begins anew by itself.
pub(crate) fn loadPostProcess(w: &mut W, this: States) {
    let cleared = Object::getActiveBody(w, w.me().idx()).is_some_and(|body| w[body].m_lastDamageCleared);
    match w[this].m_machine.m_currentState as i32 {
        AI_TN_GUARD_INNER => attackNemesis(w, this),
        AI_TN_GUARD_ATTACK_AGGRESSOR => attackAggressor(w, this),
        _ => return,
    };
    setLastDamageCleared(w, cleared)
}

/// AITunnelNetworkGuardState
pub(crate) mod guardTunnelNetwork {
    use super::*;

    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        let this = AIStateMachine::makeInner(w, ai, &MACHINE);
        let (m_positionToGuard, m_guardMode) = (w[ai].m_locationToGuard, w[ai].m_guardMode);
        w[this].m_guard = AIGuardMachine { m_positionToGuard, m_guardMode, ..Default::default() };
        // now that essential parameters are set, set the machine's initial state
        if MACHINE.initDefaultState(w, this) == Failure {
            return Failure;
        }
        let result = MACHINE.setState(w, this, AI_TN_GUARD_RETURN as u32);
        forgetAggressor(w, this, &MACHINE, result);
        result
    }
    pub fn onExit(w: &mut W, ai: Ai, _: StateExitType) {
        AIStateMachine::endInner(w, ai, &MACHINE);
        clearGuardTargetType(w, ai)
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let this = AIStateMachine::states(w, ai);
        // if all of our weapons are out of ammo, can't attack.
        if !w[this].m_hasMachine || hasNothingToFire(w) {
            return Failure;
        }
        let result = AIStateMachine::updateInner(w, ai, &MACHINE);
        forgetAggressor(w, this, &MACHINE, result);
        result
    }
}
