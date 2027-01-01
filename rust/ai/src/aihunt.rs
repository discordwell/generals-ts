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

//! Translated to Rust and changed: of AIStates.cpp the states of a unit that is to find its victims by itself: AIHuntState, AIAttackSquadState, AIAttackAreaState.
//!
//! Each has a machine inside that attacks or waits, AIAttackThenIdleStateMachine. Here a unit keeps the row of that machine, AIStates::m_machine, and as long as it is at work `m_hasMachine` says so: an attack then takes its goal
//! from it and not from the AI's own machine.

use crate::aistatemachine::{attack, idle, internalMoveTo, moveTo};
use crate::*;
use enums::*;
use object::*;
use weapons::ObjectWeapons;

pub(crate) type States = Mine<AIStates>;

/// The AI of the one whose turn it is
pub(crate) fn aiOf(w: &W) -> Ai {
    let me = w.me();
    w.mine(w[me].m_ai.expect("who has states has an AI"))
}

const fn attacks() -> State<AIStates> {
    State {
        id: AIStateType::AI_ATTACK_OBJECT.0 as u32,
        onEnter: |w, _| {
            let ai = aiOf(w);
            attack::begin(w, ai, false, true, false)
        },
        update: |w, _| {
            let ai = aiOf(w);
            attack::update(w, ai)
        },
        onExit: |w, _, status| {
            let ai = aiOf(w);
            attack::onExit(w, ai, status)
        },
        success: AIStateType::AI_IDLE.0 as u32,
        failure: AIStateType::AI_IDLE.0 as u32,
        conditions: &[],
    }
}
/// AIIdleState that does not look for targets: whoever has this machine does that.
const fn idles() -> State<AIStates> {
    State {
        id: AIStateType::AI_IDLE.0 as u32,
        onEnter: |w, _| {
            let ai = aiOf(w);
            idle::onEnter(w, ai, false)
        },
        update: |w, _| {
            let ai = aiOf(w);
            idle::update(w, ai, false)
        },
        onExit: |_, _, _| {},
        success: AIStateType::AI_IDLE.0 as u32,
        failure: AIStateType::AI_IDLE.0 as u32,
        conditions: &[],
    }
}
pub(crate) const fn inner(states: &'static [State<AIStates>]) -> Machine<AIStates> {
    Machine { machine: |states| &states.m_machine, machine_mut: |states| &mut states.m_machine, states }
}
/// AIAttackThenIdleStateMachine, and AIAttackMoveStateMachine, which begins with waiting
pub(crate) static ATTACK_THEN_IDLE: Machine<AIStates> = inner(&[attacks(), idles(), FETCHES]);
pub(crate) static ATTACK_MOVE: Machine<AIStates> = inner(&[idles(), attacks(), FETCHES]);

/// AIPickUpCrateState: three frames later he goes there, when the crate lies on the ground.
const FETCHES: State<AIStates> = State {
    id: AIStateType::AI_PICK_UP_CRATE.0 as u32,
    onEnter: beginFetching,
    update: goOnFetching,
    onExit: |w, _, status| {
        let ai = aiOf(w);
        internalMoveTo::onExit(w, ai, status, &moveTo::CLASS)
    },
    success: AIStateType::AI_IDLE.0 as u32,
    failure: AIStateType::AI_IDLE.0 as u32,
    conditions: &[],
};
pub(crate) fn beginFetching(w: &mut W, this: States) -> StateReturn {
    let Some(crate_) = w.findObjectByID(w[this].m_machine.m_goalObjectID) else { return Failure };
    let (pos, wait) = (*w[crate_].getPosition(), frames(w, 3));
    w[this].m_moveTo = AIInternalMoveToState { m_goalPosition: pos, m_adjustDestinations: true, ..Default::default() };
    w[this].m_wander.m_timer = wait as i32;
    Continue
}
pub(crate) fn goOnFetching(w: &mut W, this: States) -> StateReturn {
    let ai = aiOf(w);
    if w[this].m_wander.m_timer == 0 {
        return internalMoveTo::update(w, ai, &moveTo::CLASS);
    }
    w[this].m_wander.m_timer -= 1;
    if w[this].m_wander.m_timer == 0 { internalMoveTo::onEnter(w, ai, &moveTo::CLASS) } else { Continue }
}
/// With a crate that it has made by killing somebody a unit goes there first. Not in the original: it never finds the crate (AIUpdateInterface::checkForCrateToPickup).
pub(crate) fn fetchCrate(w: &mut W, ai: Ai, machine: &Machine<AIStates>) -> bool {
    let Some(crate_) = AIUpdateInterface::checkForCrateToPickup(w, ai) else { return false };
    let this = AIStateMachine::states(w, ai);
    machine.setGoalObject(w, this, Some(crate_));
    machine.setState(w, this, AIStateType::AI_PICK_UP_CRATE.0 as u32);
    true
}

impl AIStateMachine {
    /// What in the C++ is `new` for the machine of a state
    pub(crate) fn makeInner(w: &mut W, ai: Ai, machine: &Machine<AIStates>) -> States {
        let this = Self::states(w, ai);
        let states = &mut w[this];
        states.m_machine = StateMachine { m_defaultStateID: machine.states[0].id, ..Default::default() };
        states.m_hasMachine = true;
        this
    }
    /// And what is its destructor: the state in which it is ends.
    pub(crate) fn endInner(w: &mut W, ai: Ai, machine: &Machine<AIStates>) {
        let this = Self::states(w, ai);
        w[this].m_machine.m_locked = false;
        machine.clear(w, this);
        w[this].m_hasMachine = false
    }
    /// Runs a machine inside while nobody can change the state of the AI itself: the machine inside can find targets, and it is important to not switch out of this state because of that. jba.
    pub(crate) fn updateInner(w: &mut W, ai: Ai, machine: &Machine<AIStates>) -> StateReturn {
        let this = Self::states(w, ai);
        w[ai].m_stateMachine.m_locked = true;
        let result = machine.updateStateMachine(w, this);
        w[ai].m_stateMachine.m_locked = false;
        result
    }
    fn isInnerIdle(w: &W, this: States) -> bool {
        w[this].m_machine.m_currentState == AIStateType::AI_IDLE.0 as u32
    }
}

/// (this can happen for units which never auto-reload, like the Raptor)
pub(crate) fn hasNothingToFire(w: &W) -> bool {
    let me = w.me().idx();
    Object::isOutOfAmmo(w, me) && !Object::isKindOf(w, me, KindOfType::KINDOF_PROJECTILE)
}
/// Team::setTeamTargetObject for one's own team
pub(crate) fn setTeamTarget(w: &mut W, target: Option<Obj>) {
    let me = w.me().idx();
    if let Some(team) = w[me].m_team {
        w.then(rank::ORDER, me, move |w| Team_setTeamTargetObject(w, team, target))
    }
}
/// Whom the team attacks together, if it is of that sort
pub(crate) fn teamVictim(w: &mut W) -> Option<Obj> {
    let team = w[w.me()].m_team?;
    if Team::getTemplateInfo(w, team).m_attackCommonTarget { teamTarget(w, team) } else { None }
}
/// Team::getTeamTargetObject. By the rules Original the team forgets whom it must not attack just now as soon as somebody asks, and does not come back to him when he can be seen again.
pub(crate) fn teamTarget(w: &mut W, team: Idx<Team>) -> Option<Obj> {
    let target = Team_getTeamTargetObject(w, team);
    if target.is_none() && w.isExact() && w[team].m_commonAttackTarget != ObjectID::INVALID_ID {
        let me = w.me().idx();
        w.then(rank::ORDER, me, move |w| Team_setTeamTargetObject(w, team, None))
    }
    target
}
/// HUGE_DIST
const FARTHEST: Real = 1_000_000.0;
/// They want to find everything. A map for more than eight is larger than the original's number.
fn everywhere(w: &W) -> Real {
    if isManyPlayers(w) { 99999.9 } else { 9999.9 }
}

/// AIHuntState: seek and destroy.
pub(crate) mod hunt {
    use super::*;

    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        let this = AIStateMachine::makeInner(w, ai, &ATTACK_THEN_IDLE);
        // first time thru, use a random amount so that everyone doesn't scan on the same frame, to avoid "spikes".
        let rate = frames(w, AIHuntState_ENEMY_SCAN_RATE);
        w[this].m_nextEnemyScanTime = w.getFrame() + w.int(0, rate as i32) as u32;
        ATTACK_THEN_IDLE.initDefaultState(w, this)
    }
    pub fn onExit(w: &mut W, ai: Ai, _: StateExitType) {
        AIStateMachine::endInner(w, ai, &ATTACK_THEN_IDLE);
        // release any temporary locks.
        let me = w.me();
        w[me].m_weaponSet.releaseWeaponLock(WeaponLockType::LOCKED_TEMPORARILY)
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let (me, this, now) = (w.me().idx(), AIStateMachine::states(w, ai), w.getFrame());
        // look around for better victims every so often
        if now >= w[this].m_nextEnemyScanTime {
            // if all of our weapons are out of ammo, can't hunt.
            if hasNothingToFire(w) {
                return Failure;
            }
            if fetchCrate(w, ai, &ATTACK_THEN_IDLE) {
                return Continue;
            }
            w[this].m_nextEnemyScanTime = now + frames(w, AIHuntState_ENEMY_SCAN_RATE);
            let allHunt = Object::getControllingPlayer(w, me).map(|player| w[player].m_unitsShouldHunt);
            let victim = chooseVictim(w, ai, allHunt == Some(true));
            ATTACK_THEN_IDLE.setGoalObject(w, this, victim);
            if AIStateMachine::isInnerIdle(w, this) {
                if victim.is_some() {
                    ATTACK_THEN_IDLE.setState(w, this, AIStateType::AI_ATTACK_OBJECT.0 as u32);
                } else if allHunt == Some(false) {
                    // If we are not doing an all hunt, then exit hunt state - no more victims.
                    return Success; // we killed everything :) jba.
                }
            }
        }
        // even if the machine inside sleeps, we still need to be called every frame.
        dontSleep(AIStateMachine::updateInner(w, ai, &ATTACK_THEN_IDLE))
    }
    fn chooseVictim(w: &mut W, ai: Ai, allHunt: bool) -> Option<Obj> {
        let (me, info) = (w.me().idx(), w[ai].m_attackInfo);
        // Check if team auto targets same victim.
        let common = teamVictim(w);
        if common.is_some() && info.is_none() {
            return common;
        }
        let mut victim = findClosestEnemy(w, me, everywhere(w), AI_CAN_ATTACK, info, |_| true);
        if victim.is_none() && allHunt {
            // If we are doing an all hunt, try hunting without the attack priority info. jba.
            victim = findClosestEnemy(w, me, everywhere(w), AI_CAN_ATTACK, AttackPriorityInfoRef::NONE, |_| true)
        }
        if w[me].m_team.is_some_and(|team| Team::getTemplateInfo(w, team).m_attackCommonTarget) {
            // Check priorities.
            if let Some(common) = common.filter(|_| info.is_some()) {
                let priority = |it: Obj| AttackPriorityInfo_getPriority(w, info, it);
                if victim.is_none_or(|victim| priority(common) >= priority(victim)) {
                    victim = Some(common)
                }
            }
            setTeamTarget(w, victim)
        }
        victim
    }
}

/// AIAttackAreaState: whoever is in an area of the map
pub(crate) mod attackArea {
    use super::*;

    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        let this = AIStateMachine::makeInner(w, ai, &ATTACK_THEN_IDLE);
        let rate = frames(w, AIAttackAreaState_ENEMY_SCAN_RATE);
        w[this].m_nextEnemyScanTime = w.getFrame() + w.int(0, rate as i32) as u32;
        ATTACK_THEN_IDLE.initDefaultState(w, this)
    }
    pub fn onExit(w: &mut W, ai: Ai, _: StateExitType) {
        AIStateMachine::endInner(w, ai, &ATTACK_THEN_IDLE)
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let (me, this, now) = (w.me().idx(), AIStateMachine::states(w, ai), w.getFrame());
        if now >= w[this].m_nextEnemyScanTime {
            if hasNothingToFire(w) {
                return Failure;
            }
            w[this].m_nextEnemyScanTime = now + frames(w, AIAttackAreaState_ENEMY_SCAN_RATE);
            let (area, info) = (w[ai].m_areaToGuard, w[ai].m_attackInfo);
            if area.is_none() {
                return Failure;
            }
            let victim = findClosestEnemy(w, me, everywhere(w), AI_CAN_ATTACK, info, |it| PolygonTrigger_pointInTrigger(w, area, w[it].getPosition()));
            ATTACK_THEN_IDLE.setGoalObject(w, this, victim);
            if victim.is_none() {
                return Success;
            }
            if AIStateMachine::isInnerIdle(w, this) {
                ATTACK_THEN_IDLE.setState(w, this, AIStateType::AI_ATTACK_OBJECT.0 as u32);
            }
        }
        dontSleep(AIStateMachine::updateInner(w, ai, &ATTACK_THEN_IDLE))
    }
}

/// AIAttackSquadState: all of a team, one after the other
pub(crate) mod attackSquad {
    use super::*;

    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        let this = AIStateMachine::makeInner(w, ai, &ATTACK_THEN_IDLE);
        let victim = chooseVictim(w, ai);
        ATTACK_THEN_IDLE.setGoalObject(w, this, victim);
        ATTACK_THEN_IDLE.initDefaultState(w, this)
    }
    pub fn onExit(w: &mut W, ai: Ai, _: StateExitType) {
        AIStateMachine::endInner(w, ai, &ATTACK_THEN_IDLE)
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let this = AIStateMachine::states(w, ai);
        if !w[this].m_hasMachine {
            return Failure;
        }
        let attackStatus = dontSleep(ATTACK_THEN_IDLE.updateStateMachine(w, this));
        if !AIStateMachine::isInnerIdle(w, this) {
            return attackStatus;
        }
        if fetchCrate(w, ai, &ATTACK_THEN_IDLE) {
            return Continue;
        }
        // choose a new target and start over.
        let Some(victim) = chooseVictim(w, ai) else { return Success };
        ATTACK_THEN_IDLE.setGoalObject(w, this, Some(victim));
        ATTACK_THEN_IDLE.setState(w, this, AIStateType::AI_ATTACK_OBJECT.0 as u32);
        Continue
    }

    /// Squad::getLiveObjects: those who can be selected. Who is no more leaves the list.
    fn liveObjects(w: &mut W, this: States) -> Vec<Obj> {
        let mut squad = w[this].m_goalSquad.take().unwrap_or_default();
        squad.retain(|id| w.findObjectByID(*id).is_some());
        let all = squad.iter().filter_map(|id| w.findObjectByID(*id)).filter(|it| Object::isSelectable(w, *it)).collect();
        w[this].m_goalSquad = Some(squad);
        all
    }
    fn chooseVictim(w: &mut W, ai: Ai) -> Option<Obj> {
        use MoodMatrixParameters as M;
        let (me, this) = (w.me().idx(), AIStateMachine::states(w, ai));
        w[this].m_goalSquad.as_ref()?;
        let mood = AIUpdateInterface::getMoodMatrixValue(w, ai.idx());
        let is = |what: M| mood & what.0 as u32 != 0;
        if is(M::MM_Controller_AI) {
            if is(M::MM_Mood_Sleep) {
                return None;
            }
            if is(M::MM_Mood_Passive) {
                // whoever has hurt him last
                let body = Object::getActiveBody(w, me)?;
                return w.findObjectByID(w[body].m_lastDamageInfo.in_.m_sourceID);
            }
        }
        // if a player did this, we want to always give them the Seek and obliterate method.
        let difficulty = if ScriptEngine_getChooseVictimAlwaysUsesNormal(w) {
            GameDifficulty::DIFFICULTY_NORMAL
        } else if w[ai].m_lastCommandSource == CommandSourceType::CMD_FROM_PLAYER {
            GameDifficulty::DIFFICULTY_HARD
        } else {
            Object::getControllingPlayer(w, me).map_or(GameDifficulty::DIFFICULTY_NORMAL, |player| Player_getPlayerDifficulty(w, player))
        };
        match difficulty {
            GameDifficulty::DIFFICULTY_EASY => {
                // pick a random unit
                let objects = liveObjects(w, this);
                if objects.is_empty() { None } else { Some(objects[w.int(0, objects.len() as i32 - 1) as usize]) }
            }
            GameDifficulty::DIFFICULTY_NORMAL => {
                // pick the closest unit
                let squad = w[this].m_goalSquad.clone().unwrap_or_default();
                let isOffMap = |it: Obj| w[it].m_privateStatus & Object_ObjectPrivateStatusBits::OFF_MAP.0 as u8;
                let isOne = |it: Obj| squad.contains(&w.getID(it)) && !w[it].isEffectivelyDead() && isOffMap(it) == isOffMap(me);
                getClosestObject(w, Around::Thing(me), FARTHEST, DistanceCalculationType::FROM_CENTER_2D, isOne).map(|it| it.0)
            }
            // everyone picks the same unit
            GameDifficulty::DIFFICULTY_HARD | GameDifficulty::DIFFICULTY_BRUTAL => liveObjects(w, this).first().copied(),
            _ => None,
        }
    }
}

/// The orders that lead to these states
#[members::members(HuntOrders)]
impl AIUpdateInterface {
    /// AIStateMachine::setGoalTeam, and then the attack on all who are in it now
    pub fn privateAttackTeam(w: &mut W, this: Ai, team: Idx<Team>, maxShotsToFire: i32, cmdSource: CommandSourceType) {
        AIStateMachine::clear(w, this);
        let states = AIStateMachine::states(w, this);
        w[states].m_goalSquad = Some(Team::members(w, team).map(|it| w.getID(it)).collect());
        w[this].m_lastCommandSource = cmdSource;
        AIStateMachine::setState(w, this, AIStateType::AI_ATTACK_SQUAD);
        AIUpdateInterface::setMaxShotCount(w, maxShotsToFire)
    }
}
