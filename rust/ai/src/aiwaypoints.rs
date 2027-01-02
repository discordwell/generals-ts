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

//! Translated to Rust and changed: of AIStates.cpp the states that follow the waypoints of a map, alone or as a team, exactly or around what is in the way, and those that attack whoever comes near while they move.
//!
//! Who moves as a team moves with all of it: the original asks his AIGroup, into which scripts have put the whole team. One who has reached a waypoint says so to the team, and the others leave theirs for it in their next turn.

use crate::aigroup::groupOrder;
use crate::aihunt::{ATTACK_MOVE, fetchCrate};
use crate::aistatemachine::{MoveTo, internalMoveTo, memory, moveTo};
use crate::aistates::attackOf;
use crate::*;
use enums::*;
use math::basetype::{Coord2D, Coord3D, RTS, sqr};
use moving::PathMembers;
use object::*;

const MOVE: MoveTo = MoveTo { memory, computePath: internalMoveTo::computePath };

/// A waypoint of the map, and to which others it leads
#[derive(Clone)]
pub(crate) struct Way {
    m_location: Coord3D,
    m_links: Vec<WaypointID>,
}
fn wayOf(w: &W, way: WaypointID) -> Option<Way> {
    TerrainLogic_getWaypoint(w, way.0).map(|(m_location, links)| Way { m_location, m_links: links.into_iter().map(WaypointID).collect() })
}

// ---- what a team has in common

/// AIGroup::getSpeed and getCenter for one's own team: who is the slowest of those that are whole, and the middle of all.
fn speedAndCenter(w: &mut W) -> Option<(Real, Coord3D)> {
    let ai = w.mine(w[w.me()].m_ai?);
    if let Some(group) = groupOrder(w, ai) {
        return Some((group.m_speed, group.m_center));
    }
    let team = w[w.me()].m_team?;
    let (mut speed, mut center, mut count) = (9999999999.9, Coord3D::default(), 0);
    for it in Team::members(w, team) {
        let Some(ai) = w[it].m_ai.filter(|_| !w[it].isDisabledByType(DisabledType::DISABLED_HELD)) else { continue };
        center += *w[it].getPosition();
        count += 1;
        // we won't consider slow speeds from objects that are being penalized by their damage state: instead only those objects that are penalized will fall out of "formation"
        let isPenalized = Object::getActiveBody(w, it).is_none_or(|body| w[body].m_curDamageState.0 >= rules(w).TheGlobalData.m_movementPenaltyDamageState.0);
        if let Some(most) = locomotorOf(w, ai).map(|loco| loco.m_maxSpeed)
            && !Object::isKindOf(w, it, KindOfType::KINDOF_IMMOBILE)
            && !isPenalized
            && most < speed
        {
            speed = most
        }
    }
    let n = count as Real;
    (count > 0).then_some((speed, Coord3D { x: center.x / n, y: center.y / n, z: center.z / n }))
}
/// The kind of locomotor that somebody uses now: nobody else sees the row in which his own stands.
pub(crate) fn locomotorOf<'a>(w: &W<'a>, ai: Idx<AIUpdateInterface>) -> Option<&'a LocomotorTemplate> {
    let all = data::<AIUpdateModuleData>(w, ai).getLocomotorSet(w[ai].m_curLocomotorSet)?;
    Some(&rules(w).TheLocomotorStore[*all.get(w[ai].m_curLocomotor? as usize)?])
}
fn tellTeam(w: &mut W, way: WaypointID) {
    let me = w.me().idx();
    if let Some(team) = w[me].m_team {
        w.then(rank::ORDER, me, move |w| w[team].m_currentWaypoint = way)
    }
}
/// Whoever has come into another team on his way may find that it goes nowhere.
fn teamsWaypoint(w: &W) -> Option<WaypointID> {
    let way = w[w[w.me()].m_team?].m_currentWaypoint;
    Some(if way == WaypointID(0) { WaypointID::INVALID_WAYPOINT_ID } else { way })
}

/// AIFollowWaypointPathState
pub(crate) mod followWaypoints {
    use super::*;

    type This = Mine<AIStates>;
    const NONE: WaypointID = WaypointID::INVALID_WAYPOINT_ID;

    pub fn current(w: &W, this: This) -> Option<Way> {
        wayOf(w, w[this].m_followWaypointPath.m_currentWaypoint)
    }
    fn adjustDestination(w: &mut W, ai: Ai) -> bool {
        let set = AIUpdateInterface::getLocomotorSet(w, ai);
        let mut goal = memory(w, ai).m_goalPosition;
        let found = Pathfinder_adjustDestination(w, set, &mut goal, None);
        memory(w, ai).m_goalPosition = goal;
        found
    }
    fn updateGoal(w: &mut W, ai: Ai) {
        let (goal, layer) = (memory(w, ai).m_goalPosition, memory(w, ai).m_goalLayer);
        Pathfinder_updateGoal(w, &goal, layer)
    }
    fn usePreciseZPos(w: &mut W, ai: Ai) {
        // urg. hacky. if we are a projectile on the last segment, turn on precise z-pos.
        if Object::isKindOf(w, w.me().idx(), KindOfType::KINDOF_PROJECTILE) {
            AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| loco.setFlag(Locomotor_LocoFlag::PRECISE_Z_POS, true));
        }
    }

    pub fn onEnter(w: &mut W, ai: Ai, asTeam: bool) -> StateReturn {
        let (me, this) = (w.me(), AIStateMachine::states(w, ai));
        let m_currentWaypoint = w[this].m_goalWaypointID;
        w[this].m_followWaypointPath = AIFollowWaypointPathState { m_currentWaypoint, ..Default::default() };
        let Some(way) = current(w, this) else {
            // The C++ goes on without one when it is a team, and crashes.
            return Failure;
        };
        AIStateMachine::setGoalPosition(w, ai, &way.m_location);
        let mut speed = FAST_AS_POSSIBLE;
        if asTeam {
            tellTeam(w, m_currentWaypoint);
            if let Some((slowest, center)) = speedAndCenter(w) {
                let pos = *w[me].getPosition();
                speed = slowest;
                w[this].m_followWaypointPath.m_groupOffset = Coord2D { x: pos.x - center.x, y: pos.y - center.y }
            }
        }
        // set initial movement goal
        computeGoal(w, ai);
        let result = internalMoveTo::onEnter(w, ai, &MOVE);
        w[ai].m_desiredSpeed = speed;
        // Update the extra path distance.   AIInternalMoveToState::onEnter resets it.
        w[ai].m_pathExtraDistance = calcExtraPathDistance(w, &way);
        // We are in the middle of a path, so don't set the final goal location yet.
        let isLast = way.m_links.is_empty();
        memory(w, ai).m_adjustDestinations = isLast && AIUpdateInterface::isDoingGroundMovement(w, ai);
        if isLast {
            if internalMoveTo::getAdjustsDestination(w, ai, &MOVE) {
                if !adjustDestination(w, ai) {
                    return Failure;
                }
                updateGoal(w, ai)
            }
            usePreciseZPos(w, ai)
        }
        result
    }
    pub fn onExit(w: &mut W, ai: Ai, status: StateExitType) {
        internalMoveTo::onExit(w, ai, status, &MOVE);
        // turn off precision-z-pos when we exit, just in case.
        AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| {
            loco.setFlag(Locomotor_LocoFlag::PRECISE_Z_POS, false);
            loco.setFlag(Locomotor_LocoFlag::ULTRA_ACCURATE, false)
        });
        // In the C++ each state has a layer of its own, and no other one ever sets it.
        memory(w, ai).m_goalLayer = PathfindLayerEnum::LAYER_INVALID
    }

    /// A new waypoint: where he goes from now on. False when there is no place for him.
    fn goOn(w: &mut W, ai: Ai) -> bool {
        computeGoal(w, ai);
        let adjusts = internalMoveTo::getAdjustsDestination(w, ai, &MOVE);
        if adjusts && AIUpdateInterface::isDoingGroundMovement(w, ai) && !adjustDestination(w, ai) {
            return false;
        }
        w[ai].friend_startingMove();
        internalMoveTo::computePath(w, ai, &MOVE);
        if internalMoveTo::getAdjustsDestination(w, ai, &MOVE) {
            updateGoal(w, ai)
        }
        true
    }

    /// `attacks`: it is AIAttackFollowWaypointPathState that calls, which does not ask for the mood.
    pub fn update(w: &mut W, ai: Ai, asTeam: bool, attacks: bool) -> StateReturn {
        let this = AIStateMachine::states(w, ai);
        if w[this].m_followWaypointPath.m_framesSleeping > 0 {
            w[this].m_followWaypointPath.m_framesSleeping -= 1;
            return Continue;
        }
        let Some(way) = current(w, this) else { return Failure };
        AIStateMachine::setGoalPosition(w, ai, &way.m_location);

        if !attacks {
            let adjustment = AIUpdateInterface::getMoodMatrixActionAdjustment(w, ai.idx(), MoodMatrixAction::MM_Action_Move);
            if adjustment & MoodActionAdjustment::MAA_Action_To_AttackMove.0 as u32 != 0 {
                let cmd = if asTeam { AICommandType::AICMD_ATTACKFOLLOW_WAYPOINT_PATH_AS_TEAM } else { AICommandType::AICMD_ATTACKFOLLOW_WAYPOINT_PATH };
                let m_waypoint = w[this].m_followWaypointPath.m_currentWaypoint;
                let order = AICommandParms { m_waypoint, m_intValue: NO_MAX_SHOTS_LIMIT, ..AICommandParms::new(cmd, CommandSourceType::CMD_FROM_AI) };
                let mut mine = (memory(w, ai).clone(), w[this].m_followWaypointPath.clone());
                AIInterface::aiDoCommand(w, ai, &order);
                if !w[ai].isInState(if asTeam { AIStateType::AI_FOLLOW_WAYPOINT_PATH_AS_TEAM } else { AIStateType::AI_FOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS }) {
                    // In the C++ this state goes on to the end of its turn, although another one has taken its place, and each has a memory of its own.
                    if w.isExact() {
                        exchange(w, ai, &mut mine);
                        goOnWalking(w, ai, asTeam);
                        exchange(w, ai, &mut mine)
                    }
                    return Continue;
                }
            }
        }
        goOnWalking(w, ai, asTeam)
    }
    fn exchange(w: &mut W, ai: Ai, other: &mut (AIInternalMoveToState, AIFollowWaypointPathState)) {
        std::mem::swap(memory(w, ai), &mut other.0);
        let this = AIStateMachine::states(w, ai);
        std::mem::swap(&mut w[this].m_followWaypointPath, &mut other.1)
    }
    /// What is left of `update` when the mood has been asked
    fn goOnWalking(w: &mut W, ai: Ai, asTeam: bool) -> StateReturn {
        let this = AIStateMachine::states(w, ai);
        if w[this].m_followWaypointPath.m_appendGoalPosition && !w[ai].m_waitingForPath && w[ai].m_hasPath {
            // waypoints are always on the ground.
            let goal = memory(w, ai).m_goalPosition;
            if let Some(path) = AIUpdateInterface::getPath(w, ai) {
                w[path].appendNode(&goal, PathfindLayerEnum::LAYER_GROUND)
            }
            w[this].m_followWaypointPath.m_appendGoalPosition = false // just did it.
        }
        if asTeam
            && let Some(teams) = teamsWaypoint(w)
            && teams != w[this].m_followWaypointPath.m_currentWaypoint
        {
            let state = &mut w[this].m_followWaypointPath;
            state.m_priorWaypoint = std::mem::replace(&mut state.m_currentWaypoint, teams);
            if teams == NONE {
                return Success;
            }
            if !goOn(w, ai) {
                return Failure;
            }
        }

        // do movement
        let mut status = internalMoveTo::update(w, ai, &MOVE);
        if asTeam && isTeamThere(w, ai) {
            status = Success
        }
        // if move to has finished, move to next point on waypoint path
        if status == Continue {
            return status;
        }
        getNextWaypoint(w, ai);
        let (prior, next) = (w[this].m_followWaypointPath.m_priorWaypoint, w[this].m_followWaypointPath.m_currentWaypoint);
        if prior != NONE {
            w[ai].m_priorWaypointID = prior.0 as u32
        }
        // if there are no links from this waypoint, we're done
        if next == NONE {
            // Trigger "end of waypoint path" scripts (jba)
            w[ai].m_completedWaypoint = prior;
            return Success;
        }
        w[ai].m_currentWaypointID = next.0 as u32;
        if asTeam {
            tellTeam(w, next)
        }
        if goOn(w, ai) { Continue } else { Failure }
    }
    /// A team of a computer player in a skirmish is at a waypoint when its middle is near enough: nobody waits for the last one.
    fn isTeamThere(w: &mut W, ai: Ai) -> bool {
        let me = w.me().idx();
        let isSkirmishAI = Object::getControllingPlayer(w, me).is_some_and(|player| w[player].isSkirmishAIPlayer());
        let (Some(team), Some((_, center))) = (w[me].m_team.filter(|_| isSkirmishAI), speedAndCenter(w)) else { return false };
        // AIGroup::add takes who has an AI, and structures and the like.
        let numInGroup = Team::members(w, team).filter(|it| w[*it].m_ai.is_some() || Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE)).count();
        let goal = memory(w, ai).m_goalPosition;
        Coord2D { x: center.x - goal.x, y: center.y - goal.y }.length() <= numInGroup as Real * rules(w).TheAIData.m_skirmishGroupFudgeValue
    }

    pub fn computeGoal(w: &mut W, ai: Ai) {
        let this = AIStateMachine::states(w, ai);
        let Some(way) = current(w, this) else { return };
        // waypoints are always on the ground. except when they're on the wall.  jba.
        let (mut dest, mut layer) = (way.m_location, PathfindLayerEnum::LAYER_GROUND);
        if Pathfinder_isPointOnWall(w, &dest) {
            dest.z = Pathfinder_getWallHeight(w);
            layer = PathfindLayerEnum::LAYER_WALL
        }
        w[ai].m_pathExtraDistance = calcExtraPathDistance(w, &way);
        // We are in the middle of a path, so don't set the final goal location yet.
        let isLast = way.m_links.is_empty();
        if isLast {
            usePreciseZPos(w, ai)
        }
        let offset = w[this].m_followWaypointPath.m_groupOffset;
        let mut goal = Coord3D { x: dest.x + offset.x, y: dest.y + offset.y, z: dest.z };
        if layer != PathfindLayerEnum::LAYER_WALL {
            goal.z = TerrainLogic_getLayerHeight(w, goal.x, goal.y, PathfindLayerEnum::LAYER_GROUND)
        } else if !Pathfinder_isPointOnWall(w, &goal) {
            goal = dest
        }
        let extent = TerrainLogic_getMaximumPathfindExtent(w);
        if !RTS::GENERALS() && extent.isInRegionNoZ(&dest) && !extent.isInRegionNoZ(&goal) {
            // The waypoint is on the map, and the adjusted position is off map: clamp to in region. [8/28/2003]
            let within = |x: Real, lo: Real, hi: Real| {
                let x = if x < lo + PATHFIND_CELL_SIZE_F { lo + PATHFIND_CELL_SIZE_F } else { x };
                if x > hi - PATHFIND_CELL_SIZE_F { hi - PATHFIND_CELL_SIZE_F } else { x }
            };
            (goal.x, goal.y) = (within(goal.x, extent.lo.x, extent.hi.x), within(goal.y, extent.lo.y, extent.hi.y))
        }
        let leavesMap = !extent.isInRegionNoZ(&goal);
        let state = memory(w, ai);
        (state.m_goalPosition, state.m_goalLayer, state.m_adjustDestinations) = (goal, layer, isLast && !leavesMap);
        if leavesMap {
            AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| loco.setFlag(Locomotor_LocoFlag::ALLOW_INVALID_POSITION, true));
            w[this].m_followWaypointPath.m_appendGoalPosition = true
        }
    }
    /// How far it goes on behind this waypoint, so that nobody brakes there
    pub fn calcExtraPathDistance(w: &W, way: &Way) -> Real {
        let (mut extra, mut at) = (PATHFIND_CELL_SIZE_F / 10.0, way.clone());
        // just look ahead 5, in case of circular paths.  jba
        for _ in 0..5 {
            let Some(next) = at.m_links.first().and_then(|next| wayOf(w, *next)) else { break };
            extra += Coord2D { x: next.m_location.x - at.m_location.x, y: next.m_location.y - at.m_location.y }.length();
            at = next
        }
        extra
    }
    /// Where several ways go on, chance says which.
    pub fn getNextWaypoint(w: &mut W, ai: Ai) {
        let this = AIStateMachine::states(w, ai);
        let Some(way) = current(w, this) else { return };
        let which = w.int(0, way.m_links.len() as i32 - 1);
        let next = usize::try_from(which).ok().and_then(|which| way.m_links.get(which)).copied();
        let state = &mut w[this].m_followWaypointPath;
        state.m_priorWaypoint = std::mem::replace(&mut state.m_currentWaypoint, next.unwrap_or(NONE));
        AIStateMachine::setGoalPosition(w, ai, &way.m_location) // THANKS, JOHN
    }
}

/// AIFollowWaypointPathExactState: from point to point, whatever is there.
pub(crate) mod followWaypointsExactly {
    use super::*;
    /// WAYPOINT_PATH_LIMIT
    const MOST_WAYPOINTS: usize = 1024;

    pub fn onEnter(w: &mut W, ai: Ai, asTeam: bool) -> StateReturn {
        let (me, this) = (w.me(), AIStateMachine::states(w, ai));
        let first = w[this].m_goalWaypointID;
        let Some(way) = wayOf(w, first) else { return Failure };
        AIStateMachine::setGoalPosition(w, ai, &way.m_location);
        let (mut speed, mut offset) = (FAST_AS_POSSIBLE, Coord2D::default());
        if asTeam && let Some((slowest, center)) = speedAndCenter(w) {
            let pos = *w[me].getPosition();
            (speed, offset) = (slowest, Coord2D { x: pos.x - center.x, y: pos.y - center.y })
        }
        w[ai].setCanPathThroughUnits(true);
        memory(w, ai).m_adjustDestinations = false;
        // set initial movement goal
        let result = internalMoveTo::onEnter(w, ai, &MOVE);
        setPathFromWaypoint(w, ai, way, &offset);
        w[this].m_lastWaypoint = first;
        // allow it to move off the map.
        AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| loco.setFlag(Locomotor_LocoFlag::ALLOW_INVALID_POSITION, true));
        w[ai].m_desiredSpeed = speed;
        result
    }
    pub fn onExit(w: &mut W, ai: Ai, status: StateExitType) {
        internalMoveTo::onExit(w, ai, status, &MOVE);
        let last = w[AIStateMachine::states(w, ai)].m_lastWaypoint;
        w[ai].m_completedWaypoint = last;
        w[ai].setCanPathThroughUnits(false);
        AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| loco.setFlag(Locomotor_LocoFlag::ALLOW_INVALID_POSITION, false));
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        w[ai].setCanPathThroughUnits(true);
        internalMoveTo::update(w, ai, &MOVE)
    }
    /// AIUpdateInterface::setPathFromWaypoint
    fn setPathFromWaypoint(w: &mut W, ai: Ai, first: Way, offset: &Coord2D) {
        let mut path = Path::default();
        path.prependNode(w[w.me()].getPosition(), PathfindLayerEnum::LAYER_GROUND);
        path.m_isOptimized = true;
        let mut way = first;
        for _ in 0..=MOST_WAYPOINTS {
            let mut pos = Coord3D { x: way.m_location.x + offset.x, y: way.m_location.y + offset.y, z: way.m_location.z };
            let next = way.m_links.first().and_then(|next| wayOf(w, *next));
            if next.is_none() {
                Pathfinder_snapPosition(w, &mut pos)
            }
            path.appendNode(&pos, PathfindLayerEnum::LAYER_GROUND);
            let Some(next) = next else { break };
            way = next
        }
        AIUpdateInterface::destroyPath(w, ai);
        AIUpdateInterface::friend_setPath(w, ai, Some(path));
        w[ai].m_waitingForPath = false;
        // if we're no longer waiting for a path, make sure we wake up right away!
        AIUpdateInterface::wakeUpNow(w, ai)
    }
}

// ---- moving, and attacking who comes near

/// What came of the machine that attacks on the way
enum OnTheWay {
    /// He is at it.
    Attacks,
    /// Nobody is there. He has just been at it, so he has to find his way again.
    GoesOn { wasAttacking: bool },
}
/// AIAttackMoveToState::update and AIAttackFollowWaypointPathState::update up to the movement. `found`: whoever he is, before the attack on him begins.
fn attackOnTheWay(w: &mut W, ai: Ai, over: fn(&mut W, Ai), found: fn(&mut W, Ai)) -> OnTheWay {
    const IDLE: u32 = AIStateType::AI_IDLE.0 as u32;
    let (me, this) = (w.me(), AIStateMachine::states(w, ai));
    let wasAttacking = w[this].m_machine.m_currentState != IDLE;
    if wasAttacking {
        // Between two of the original's frames the attack decides nothing, so he goes on where he was going.
        if beginsFrame(w, w[attackOf(w, ai)].m_beganIn) {
            w[ai].setLocomotorGoalNone();
            w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_MOVING, false)
        }
        ATTACK_MOVE.updateStateMachine(w, this);
        // if the machine is now idling, then we need to attempt to get a new target
        if w[this].m_machine.m_currentState != IDLE {
            return OnTheWay::Attacks;
        }
        over(w, ai)
    }
    if fetchCrate(w, ai, &ATTACK_MOVE) {
        return OnTheWay::Attacks;
    }
    if let Some(next) = AIUpdateInterface::getNextMoodTarget(w, ai, !wasAttacking, false) {
        found(w, ai);
        ATTACK_MOVE.setGoalObject(w, this, Some(next));
        ATTACK_MOVE.setState(w, this, AIStateType::AI_ATTACK_OBJECT.0 as u32);
        return OnTheWay::Attacks;
    }
    OnTheWay::GoesOn { wasAttacking }
}
/// Whose attack fails at once, and again each time he looks around, goes on in between: in the original he asks for his way in the next frame and is on it in the one behind that. With 60 steps he has it after two steps, and until the
/// second of those frames is over he stands, or he would creep past somebody whom he cannot shoot more than twice as fast.
fn waitsForHisWay(w: &mut W, ai: Ai) -> bool {
    let isEarly = w.repairs() >= 12 && stepsPerFrame(w) > 1.0 && w.getFrame().wrapping_sub(w[attackOf(w, ai)].m_beganIn) < frames(w, 2);
    if isEarly {
        w[ai].setLocomotorGoalNone()
    }
    isEarly
}
fn beginMachine(w: &mut W, ai: Ai) {
    let this = AIStateMachine::makeInner(w, ai, &ATTACK_MOVE);
    // The C++ makes the machine once for the whole life of the unit, clears it here and sets this state.
    ATTACK_MOVE.initDefaultState(w, this);
}
fn endMachine(w: &mut W, ai: Ai) {
    let this = AIStateMachine::states(w, ai);
    ATTACK_MOVE.setState(w, this, AIStateType::AI_IDLE.0 as u32);
    w[this].m_hasMachine = false
}

/// AIAttackMoveToState
pub(crate) mod attackMoveTo {
    use super::*;

    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        beginMachine(w, ai);
        let this = AIStateMachine::states(w, ai);
        let m_commandSrc = w[ai].m_lastCommandSource;
        let state = &mut w[this].m_attackMoveTo;
        (state.m_commandSrc, state.m_retryCount, state.m_frameToSleepUntil) = (m_commandSrc, AIAttackMoveToState_ATTACK_RETRY_COUNT, 0);
        let goal = state.m_lastPathGoal;
        memory(w, ai).m_pathGoalPosition = goal;
        moveTo::enter(w, ai, &MOVE)
    }
    pub fn onExit(w: &mut W, ai: Ai, status: StateExitType) {
        endMachine(w, ai);
        let goal = memory(w, ai).m_pathGoalPosition;
        let this = AIStateMachine::states(w, ai);
        w[this].m_attackMoveTo.m_lastPathGoal = goal;
        internalMoveTo::onExit(w, ai, status, &MOVE)
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let (me, this, now) = (w.me(), AIStateMachine::states(w, ai), w.getFrame());
        if !RTS::GENERALS() && JetAIUpdate_isOutOfSpecialReloadAmmo(w, me.idx()) {
            return Success; // We need to return to base to reload!
        }
        let over = |w: &mut W, ai: Ai| {
            let source = w[AIStateMachine::states(w, ai)].m_attackMoveTo.m_commandSrc;
            w[ai].m_lastCommandSource = source
        };
        let found = |w: &mut W, ai: Ai| w[ai].friend_endingMove();
        let OnTheWay::GoesOn { mut wasAttacking } = attackOnTheWay(w, ai, over, found) else {
            // Note that we picked up this command from the ai.
            w[ai].m_lastCommandSource = CommandSourceType::CMD_FROM_AI;
            return Continue;
        };
        let until = w[this].m_attackMoveTo.m_frameToSleepUntil;
        if until > now {
            return Continue;
        }
        wasAttacking |= until == now;
        if wasAttacking {
            moveTo::enter(w, ai, &MOVE);
            internalMoveTo::forceRepath(w, ai, &MOVE)
        }
        let result = moveTo::goOn(w, ai, &MOVE);
        if let Continue | Sleep(_) = result {
            return if waitsForHisWay(w, ai) { Continue } else { result };
        }
        if w[this].m_attackMoveTo.m_retryCount < 1 {
            return result;
        }
        // check for close enough.
        let (pos, goal) = (*w[me].getPosition(), memory(w, ai).m_pathGoalPosition);
        if sqr(pos.x - goal.x) + sqr(pos.y - goal.y) < sqr(AIAttackMoveToState_ATTACK_CLOSE_ENOUGH_CELLS as Real * PATHFIND_CELL_SIZE_F) {
            return result;
        }
        // Sleep 3 seconds.  We can attack during these frames, just not move.
        let pause = frames(w, 3 * LOGICFRAMES_PER_SECOND);
        let state = &mut w[this].m_attackMoveTo;
        state.m_retryCount -= 1;
        state.m_frameToSleepUntil = now + pause;
        Continue
    }
}

/// AIAttackFollowWaypointPathState
pub(crate) mod attackFollowWaypoints {
    use super::*;

    pub fn onEnter(w: &mut W, ai: Ai, asTeam: bool) -> StateReturn {
        beginMachine(w, ai);
        followWaypoints::onEnter(w, ai, asTeam)
    }
    pub fn onExit(w: &mut W, ai: Ai, status: StateExitType) {
        endMachine(w, ai);
        followWaypoints::onExit(w, ai, status)
    }
    pub fn update(w: &mut W, ai: Ai, asTeam: bool) -> StateReturn {
        match attackOnTheWay(w, ai, |_, _| {}, |_, _| {}) {
            OnTheWay::Attacks => return Continue,
            OnTheWay::GoesOn { wasAttacking: true } => {
                // Update the goal waypoint if we've moved along the path.
                followWaypoints::computeGoal(w, ai);
                internalMoveTo::computePath(w, ai, &MOVE);
            }
            _ => {}
        }
        let result = followWaypoints::update(w, ai, asTeam, true);
        if matches!(result, Continue | Sleep(_)) && waitsForHisWay(w, ai) { Continue } else { result }
    }
}

// ---- the orders

#[members::members(WaypointOrders)]
impl AIUpdateInterface {
    /// privateFollowWaypointPath and its four kin: which of them, `state` says.
    pub fn privateFollowWaypoints(w: &mut W, this: Ai, way: WaypointID, cmdSource: CommandSourceType, state: AIStateType) {
        if !Object::isMobile(w, w.me().idx()) {
            return;
        }
        AIStateMachine::clear(w, this);
        let states = AIStateMachine::states(w, this);
        w[states].m_goalWaypointID = way;
        w[this].m_lastCommandSource = cmdSource;
        AIStateMachine::setState(w, this, state);
    }
}
