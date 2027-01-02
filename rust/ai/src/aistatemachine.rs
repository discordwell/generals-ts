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

//! Translated to Rust and changed: of AIStates.cpp the machine that every AI has, and its states that wait and move. Those that attack are in `aistates`.
//!
//! What a state remembers lies in the unit's row of AIStates. A state that is derived from another one calls the functions of that one, as the C++ does, and says in a [`MoveTo`] what it has instead of them.

use crate::aiguard::{guard, guardRetaliate};
use crate::aihunt::{attackArea, attackSquad, hunt};
use crate::aitnguard::guardTunnelNetwork;
use crate::aiwaypoints::{attackFollowWaypoints, attackMoveTo, followWaypoints, followWaypointsExactly};
use crate::*;
use bitflags::ModelConditionFlags;
use enums::*;
use math::basetype::{Coord2D, Coord3D, RTS, sqr};
use moving::LocomotorMembers;
use object::{INVALID_STATE_ID, *};

/// An AI whose turn it is.
pub type Ai = Mine<AIUpdateInterface>;

const AI_IDLE: u32 = AIStateType::AI_IDLE.0 as u32;
fn idleCountdownDelay(w: &W) -> u32 {
    frames(w, LOGICFRAMES_PER_SECOND * 2)
}

/// The states of AIStateMachine by their numbers, which is how they are found at once. The first one is the default state.
pub const AI_STATES: [State<AIUpdateInterface>; AIStateType::NUM_AI_STATES.0 as usize] = {
    use AIStateType as S;
    const fn state(
        id: AIStateType,
        onEnter: fn(&mut W, Ai) -> StateReturn,
        update: fn(&mut W, Ai) -> StateReturn,
        onExit: fn(&mut W, Ai, StateExitType),
    ) -> State<AIUpdateInterface> {
        State { id: id.0 as u32, onEnter, update, onExit, success: AI_IDLE, failure: AI_IDLE, conditions: &[] }
    }
    // The machine of the C++ does not have this one either: machines of other classes do.
    const fn never(id: AIStateType) -> State<AIUpdateInterface> {
        missing(id, |_, _| Failure)
    }
    // Whoever is told to do what nobody has written yet stands still.
    const fn missing(id: AIStateType, onEnter: fn(&mut W, Ai) -> StateReturn) -> State<AIUpdateInterface> {
        state(id, onEnter, |_, _| Failure, |_, _, _| {})
    }
    /// With the states that follow it, when it has succeeded and when not
    const fn leadsTo(mut it: State<AIUpdateInterface>, success: AIStateType, failure: AIStateType) -> State<AIUpdateInterface> {
        (it.success, it.failure) = (success.0 as u32, failure.0 as u32);
        it
    }
    let mut all = [State::waits(AI_IDLE, AI_IDLE, AI_IDLE); AIStateType::NUM_AI_STATES.0 as usize];
    let list = [
        state(S::AI_IDLE, |w, ai| idle::onEnter(w, ai, true), |w, ai| idle::update(w, ai, true), |_, _, _| {}),
        state(S::AI_MOVE_TO, moveTo::onEnter, moveTo::update, |w, ai, status| internalMoveTo::onExit(w, ai, status, &moveTo::CLASS)),
        state(
            S::AI_FOLLOW_WAYPOINT_PATH_AS_TEAM,
            |w, ai| followWaypoints::onEnter(w, ai, true),
            |w, ai| followWaypoints::update(w, ai, true, false),
            followWaypoints::onExit,
        ),
        state(
            S::AI_FOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS,
            |w, ai| followWaypoints::onEnter(w, ai, false),
            |w, ai| followWaypoints::update(w, ai, false, false),
            followWaypoints::onExit,
        ),
        state(
            S::AI_FOLLOW_WAYPOINT_PATH_AS_TEAM_EXACT,
            |w, ai| followWaypointsExactly::onEnter(w, ai, true),
            followWaypointsExactly::update,
            followWaypointsExactly::onExit,
        ),
        state(
            S::AI_FOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS_EXACT,
            |w, ai| followWaypointsExactly::onEnter(w, ai, false),
            followWaypointsExactly::update,
            followWaypointsExactly::onExit,
        ),
        state(S::AI_FOLLOW_PATH, |w, ai| followPath::onEnter(w, ai, false), followPath::update, followPath::leave),
        state(S::AI_FOLLOW_EXITPRODUCTION_PATH, |w, ai| followPath::onEnter(w, ai, true), followPath::update, followPath::onExit),
        State::waits(S::AI_WAIT.0 as u32, AI_IDLE, AI_IDLE),
        state(S::AI_ATTACK_POSITION, |w, ai| attack::onEnter(w, ai, false, false), attack::update, attack::onExit),
        state(S::AI_ATTACK_OBJECT, |w, ai| attack::onEnter(w, ai, true, false), attack::update, attack::onExit),
        state(S::AI_FORCE_ATTACK_OBJECT, |w, ai| attack::onEnter(w, ai, true, true), attack::update, attack::onExit),
        state(S::AI_ATTACK_AND_FOLLOW_OBJECT, |w, ai| attack::begin(w, ai, true, true, false), attack::update, attack::onExit),
        state(S::AI_DEAD, dead::onEnter, dead::update, dead::onExit),
        state(S::AI_DOCK, crate::aidock::onEnter, crate::aidock::update, crate::aidock::onExit),
        state(S::AI_ENTER, enter::onEnter, enter::update, enter::onExit),
        state(S::AI_GUARD, guard::onEnter, guard::update, guard::onExit),
        state(S::AI_HUNT, hunt::onEnter, hunt::update, hunt::onExit),
        leadsTo(
            state(S::AI_WANDER, |w, ai| wander::onEnter(w, ai, false), |w, ai| wander::update(w, ai, false), wander::onExit),
            S::AI_IDLE,
            S::AI_MOVE_AWAY_FROM_REPULSORS,
        ),
        leadsTo(
            state(S::AI_PANIC, |w, ai| wander::onEnter(w, ai, true), |w, ai| wander::update(w, ai, true), wander::onExit),
            S::AI_IDLE,
            S::AI_MOVE_AWAY_FROM_REPULSORS,
        ),
        state(S::AI_ATTACK_SQUAD, attackSquad::onEnter, attackSquad::update, attackSquad::onExit),
        state(S::AI_GUARD_TUNNEL_NETWORK, guardTunnelNetwork::onEnter, guardTunnelNetwork::update, guardTunnelNetwork::onExit),
        never(S::AI_GET_REPAIRED),
        state(S::AI_MOVE_OUT_OF_THE_WAY, moveOutOfTheWay::onEnter, moveOutOfTheWay::update, moveOutOfTheWay::onExit),
        state(S::AI_MOVE_AND_TIGHTEN, moveAndTighten::onEnter, moveAndTighten::update, |w, ai, status| {
            internalMoveTo::onExit(w, ai, status, &moveAndTighten::CLASS)
        }),
        state(S::AI_MOVE_AND_EVACUATE, moveAndEvacuate::onEnter, moveAndEvacuate::update, moveAndEvacuate::onExit),
        leadsTo(
            state(S::AI_MOVE_AND_EVACUATE_AND_EXIT, moveAndEvacuate::onEnter, moveAndEvacuate::update, moveAndEvacuate::onExit),
            S::AI_MOVE_AND_DELETE,
            S::AI_MOVE_AND_DELETE,
        ),
        state(S::AI_MOVE_AND_DELETE, moveAndDelete::onEnter, moveAndDelete::update, moveAndDelete::onExit),
        state(S::AI_ATTACK_AREA, attackArea::onEnter, attackArea::update, attackArea::onExit),
        never(S::AI_HACK_INTERNET),
        state(S::AI_ATTACK_MOVE_TO, attackMoveTo::onEnter, attackMoveTo::update, attackMoveTo::onExit),
        state(
            S::AI_ATTACKFOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS,
            |w, ai| attackFollowWaypoints::onEnter(w, ai, false),
            |w, ai| attackFollowWaypoints::update(w, ai, false),
            attackFollowWaypoints::onExit,
        ),
        state(
            S::AI_ATTACKFOLLOW_WAYPOINT_PATH_AS_TEAM,
            |w, ai| attackFollowWaypoints::onEnter(w, ai, true),
            |w, ai| attackFollowWaypoints::update(w, ai, true),
            attackFollowWaypoints::onExit,
        ),
        state(S::AI_FACE_OBJECT, |w, ai| face::onEnter(w, ai, true), |w, ai| face::update(w, ai, true), |_, _, _| {}),
        state(S::AI_FACE_POSITION, |w, ai| face::onEnter(w, ai, false), |w, ai| face::update(w, ai, false), |_, _, _| {}),
        state(S::AI_RAPPEL_INTO, rappel::onEnter, rappel::update, rappel::onExit),
        never(S::AI_COMBATDROP),
        state(S::AI_EXIT, |w, ai| exit::onEnter(w, ai, false), exit::update, exit::onExit),
        never(S::AI_PICK_UP_CRATE),
        leadsTo(
            state(S::AI_MOVE_AWAY_FROM_REPULSORS, moveAwayFromRepulsors::onEnter, moveAwayFromRepulsors::update, moveAwayFromRepulsors::onExit),
            S::AI_WANDER_IN_PLACE,
            S::AI_WANDER_IN_PLACE,
        ),
        leadsTo(
            state(S::AI_WANDER_IN_PLACE, wanderInPlace::onEnter, wanderInPlace::update, wanderInPlace::onExit),
            S::AI_MOVE_AWAY_FROM_REPULSORS,
            S::AI_MOVE_AWAY_FROM_REPULSORS,
        ),
        State::waits(S::AI_BUSY.0 as u32, AI_IDLE, AI_IDLE),
        state(S::AI_EXIT_INSTANTLY, |w, ai| exit::onEnter(w, ai, true), exit::updateInstantly, exit::onExit),
        state(S::AI_GUARD_RETALIATE, guardRetaliate::onEnter, guardRetaliate::update, guardRetaliate::onExit),
    ];
    let mut i = 0;
    while i < list.len() {
        assert!(list[i].id == i as u32);
        all[i] = list[i];
        i += 1
    }
    all
};
pub const AI_STATE_MACHINE: Machine<AIUpdateInterface> =
    Machine { machine: |ai| &ai.m_stateMachine, machine_mut: |ai| &mut ai.m_stateMachine, states: &AI_STATES };

/// What the C++ asks and tells an AI's machine, m_stateMachine. A class of units with states of its own has another list of them: `AIInterface::getMachine`.
pub struct AIStateMachine;
impl AIStateMachine {
    fn machine(w: &W, ai: Ai) -> &'static Machine<AIUpdateInterface> {
        AIInterface::getMachine(w, ai.idx())
    }
    pub fn states(w: &W, ai: Ai) -> Mine<AIStates> {
        w.mine(w[ai].m_states.expect("a unit gets them when it is made"))
    }
    pub fn initDefaultState(w: &mut W, ai: Ai) -> StateReturn {
        Self::machine(w, ai).initDefaultState(w, ai)
    }
    pub fn clear(w: &mut W, ai: Ai) {
        Self::machine(w, ai).clear(w, ai);
        let states = Self::states(w, ai);
        // A closed fault: whoever has to get out of a burning car while he attacks runs to his victim first.
        if w.isOptimized() && w[states].m_temporaryState != INVALID_STATE_ID {
            Self::endTemporaryState(w, ai, StateExitType::EXIT_RESET)
        }
        let states = &mut w[states];
        states.m_goalPath.clear();
        states.m_goalWaypointID = WaypointID::INVALID_WAYPOINT_ID;
        states.m_goalSquad = None;
        AIUpdateInterface::wakeUpNow(w, ai)
    }
    pub fn setState(w: &mut W, ai: Ai, newState: AIStateType) -> StateReturn {
        let old = w[ai].m_stateMachine.m_currentState;
        let result = Self::machine(w, ai).setState(w, ai, newState.0 as u32);
        if old != newState.0 as u32 {
            AIUpdateInterface::wakeUpNow(w, ai)
        }
        result
    }
    /// The state is over, and somebody who was told so by a deed says it from outside: the same as if `update` had.
    pub fn leaveState(w: &mut W, ai: Ai, newState: AIStateType) {
        Self::machine(w, ai).internalSetState(w, ai, newState.0 as u32, 0);
        AIUpdateInterface::wakeUpNow(w, ai)
    }
    pub fn setGoalObject(w: &mut W, ai: Ai, obj: Option<Obj>) {
        Self::machine(w, ai).setGoalObject(w, ai, obj)
    }
    pub fn getGoalObject(w: &W, ai: Idx<AIUpdateInterface>) -> Option<Obj> {
        w.findObjectByID(w[ai].m_stateMachine.m_goalObjectID)
    }
    pub fn setGoalPosition(w: &mut W, ai: Ai, pos: &Coord3D) {
        Self::machine(w, ai).setGoalPosition(w, ai, pos)
    }
    /// Return path position at index "i"
    pub fn getGoalPathPosition(w: &W, ai: Ai, i: i32) -> Option<Coord3D> {
        w[Self::states(w, ai)].m_goalPath.get(usize::try_from(i).ok()?).copied()
    }

    /// The waypoints that somebody still has before him, for the lines that are drawn to them
    pub fn wayOf(w: &world::World, ai: Idx<AIUpdateInterface>) -> &[Coord3D] {
        let it = &w[ai];
        let path = it.m_states.filter(|_| it.isInState(AIStateType::AI_FOLLOW_PATH)).map_or(&[][..], |states| &w[states].m_goalPath[..]);
        usize::try_from(it.m_nextGoalPathIndex).ok().and_then(|next| path.get(next..)).unwrap_or_default()
    }

    fn endTemporaryState(w: &mut W, ai: Ai, status: StateExitType) {
        let states = Self::states(w, ai);
        let state = Self::machine(w, ai).state(w[states].m_temporaryState);
        (state.onExit)(w, ai, status);
        w[states].m_temporaryState = INVALID_STATE_ID;
        w[ai].m_isMovingOutOfTheWay = false
    }
    /// It guards, and nothing happens there. Who strikes back or guards tunnels does not count, as in the original.
    pub fn isInGuardIdleState(w: &W, ai: Ai) -> bool {
        let states = Self::states(w, ai);
        w[ai].isInState(AIStateType::AI_GUARD) && w[states].m_hasMachine && w[states].m_machine.m_currentState == AI_GUARD_IDLE as u32
    }
    /// Change the temporary state of the machine, and number of frames limit.
    pub fn setTemporaryState(w: &mut W, ai: Ai, newStateID: AIStateType, frameLimit: u32) -> StateReturn {
        let states = Self::states(w, ai);
        if w[states].m_temporaryState != INVALID_STATE_ID {
            Self::endTemporaryState(w, ai, StateExitType::EXIT_RESET)
        }
        let newState = Self::machine(w, ai).state(newStateID.0 as u32);
        w[states].m_temporaryState = newState.id;
        w[ai].m_isMovingOutOfTheWay = newStateID == AIStateType::AI_MOVE_OUT_OF_THE_WAY;
        let result = (newState.onEnter)(w, ai);
        if result != Continue {
            Self::endTemporaryState(w, ai, StateExitType::EXIT_NORMAL);
            return result;
        }
        w[states].m_temporaryStateFramEnd = w.getFrame() + frameLimit.min(frames(w, 60 * LOGICFRAMES_PER_SECOND));
        result
    }
    /// Run one step of the machine
    pub fn updateStateMachine(w: &mut W, ai: Ai) -> StateReturn {
        let states = Self::states(w, ai);
        let temporary = w[states].m_temporaryState;
        if temporary != INVALID_STATE_ID {
            // execute this state
            let mut status = (Self::machine(w, ai).state(temporary).update)(w, ai);
            let now = w[states].m_temporaryState;
            if now != temporary {
                // The reference's repair: the update has ended this state itself, or put another one into its place. The original ends whatever is there now.
                if now != INVALID_STATE_ID {
                    return Continue;
                }
            } else {
                if w[states].m_temporaryStateFramEnd < w.getFrame() && status == Continue {
                    // ran out of time.
                    status = Success
                }
                if status == Continue {
                    return status;
                }
                Self::endTemporaryState(w, ai, StateExitType::EXIT_NORMAL)
            }
        }
        Self::machine(w, ai).updateStateMachine(w, ai)
    }
}

fn setModelCondition(w: &mut W, flag: ModelConditionFlagType, set: bool) {
    let me = w.me();
    w[me].m_modelCondition.set(flag, set)
}

/// AIIdleState
pub(crate) mod idle {
    use super::*;

    /// `looks`: for targets. The machine inside of a state that attacks has one that does not, with a memory of its own.
    fn memory<'a>(w: &'a mut W<'_>, ai: Ai, looks: bool) -> &'a mut AIIdleState {
        let states = AIStateMachine::states(w, ai);
        let states = &mut w[states];
        if looks { &mut states.m_idle } else { &mut states.m_machineIdle }
    }

    /// Stake out our space.
    pub fn onEnter(w: &mut W, ai: Ai, looks: bool) -> StateReturn {
        AIUpdateInterface::resetNextMoodCheckTime(w, ai);
        // reset the idle countdown so that we don't do expensive checks too often, randomized so we avoid spikes
        let delay = idleCountdownDelay(w) as i32;
        let m_initialSleepOffset = w.int(0, delay) as u16;
        *memory(w, ai, looks) = AIIdleState { m_initialSleepOffset, m_shouldLookForTargets: looks, m_inited: true };
        // never sleep at the start, since we have to do checkGoalPos first time thru
        Continue
    }

    fn doInitIdleState(w: &mut W, ai: Ai, looks: bool) {
        // Only do it once, but do it in the update cause onEnter for idle is called during object creation. jba.
        if !std::mem::replace(&mut memory(w, ai, looks).m_inited, false) {
            return;
        }
        let ultraAccurate = AIUpdateInterface::getCurLocomotor(w, ai).is_some_and(|loco| loco.getFlag(Locomotor_LocoFlag::ULTRA_ACCURATE));
        if AIInterface::isIdle(w, ai.idx()) && AIUpdateInterface::isDoingGroundMovement(w, ai) {
            // If a unit is moving, and you hit stop, it forces it into the idle state. Depending where it is, it may be between pathfind grids.
            // This is a bad thing. So it "cheat moves", to the nearest grid.
            let me = w.me();
            let goalPos = *w[me].getPosition();
            // but only if we have a valid position.
            if goalPos != Coord3D::default() {
                let layer = w[me].m_layer;
                Pathfinder_updateGoal(w, &goalPos, layer);
                if !ultraAccurate && let Some(goalPos) = Pathfinder_goalPosition(w) {
                    if w.getFrame() <= 1 {
                        setPosition(w, &goalPos)
                    }
                    Pathfinder_updateGoal(w, &goalPos, layer)
                }
            }
        }
        w[ai].setLocomotorGoalNone();
        AIUpdateInterface::setCurrentVictim(w, ai, None)
    }

    /// Just sit there.
    pub fn update(w: &mut W, ai: Ai, looks: bool) -> StateReturn {
        // A closed fault: whoever has done what he was told and stands inside the walls of a building comes out.
        if w.isOptimized()
            && memory(w, ai, looks).m_inited
            && let Some(place) = Object_outOfWalls(w, w.me().idx())
        {
            AIUpdateInterface::aiMoveToPosition(w, ai, &place, CommandSourceType::CMD_FROM_AI);
            return Continue;
        }
        doInitIdleState(w, ai, looks);

        let oldSleepOffset = std::mem::take(&mut memory(w, ai, looks).m_initialSleepOffset);
        let mut timeToSleep = idleCountdownDelay(w) + oldSleepOffset as u32;

        // This state is used internally some places, so we don't necessarily want to be looking for targets
        if looks && !w[ai].m_stateMachine.m_locked {
            // if we are here, it's time to check again
            let me = w.me();
            // do repulsor logic
            if Object::isKindOf(w, me.idx(), KindOfType::KINDOF_CAN_BE_REPULSED) && AIInterface::isIdle(w, ai.idx()) && findClosestRepulsor(w).is_some() {
                AIStateMachine::setState(w, ai, AIStateType::AI_MOVE_AWAY_FROM_REPULSORS);
                // since we just changed the state, it doesn't really matter what we return here.
                return Continue;
            }
            if let Some(crate_) = AIUpdateInterface::checkForCrateToPickup(w, ai) {
                AIUpdateInterface::aiMoveToObject(w, ai, crate_, CommandSourceType::CMD_FROM_AI);
                return Continue;
            }

            let isOut = [
                DisabledType::DISABLED_PARALYZED,
                DisabledType::DISABLED_UNMANNED,
                DisabledType::DISABLED_EMP,
                DisabledType::DISABLED_SUBDUED,
                DisabledType::DISABLED_HACKED,
            ];
            if !isOut.iter().any(|kind| w[me].isDisabledByType(*kind)) {
                // mood targeting
                let moodAdjust = AIUpdateInterface_getMoodMatrixActionAdjustment(w, ai.idx(), MoodMatrixAction::MM_Action_Idle);
                if moodAdjust & MoodActionAdjustment::MAA_Affect_Range_IgnoreAll.0 as u32 == 0 {
                    // If we're supposed to attack based on mood, etc, then we will do so.
                    if let Some(enemy) = AIUpdateInterface_getNextMoodTarget(w, ai, true, true) {
                        AIUpdateInterface::aiAttackObject(w, ai, enemy, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_AI);
                        // weird but true. return state_continue, because if we're here, we're actually an attack state
                        return Continue;
                    }
                }
            }

            let (now, nextMoodCheckTime) = (w.getFrame(), w[ai].m_nextMoodCheckTime);
            // if we need to look for targets, might need to sleep less.
            if nextMoodCheckTime > now && nextMoodCheckTime - now < timeToSleep {
                timeToSleep = nextMoodCheckTime - now;
                // if we do this, save the random sleep offset for next time.
                memory(w, ai, looks).m_initialSleepOffset = oldSleepOffset
            }
        }
        Sleep(timeToSleep)
    }
}

/// What a class derived from AIInternalMoveToState has of its own.
pub struct MoveTo {
    /// Where it remembers what AIInternalMoveToState has.
    pub memory: for<'a> fn(&'a mut W<'_>, Ai) -> &'a mut AIInternalMoveToState,
    /// (Re)compute a path to the goal position
    pub computePath: fn(&mut W, Ai, &MoveTo) -> bool,
}
/// What all states use that are derived from it, but for the two that can be a temporary state while another one waits
pub fn memory<'a>(w: &'a mut W<'_>, ai: Ai) -> &'a mut AIInternalMoveToState {
    let states = AIStateMachine::states(w, ai);
    &mut w[states].m_following
}

/// AIInternalMoveToState: basic pathfinding and moving to a goal position. Not for direct use, but for deriving from.
pub mod internalMoveTo {
    use super::*;

    /// Compare two positions to see if they are logically equal
    pub fn isSamePosition(ourPos: &Coord3D, prevTargetPos: &Coord3D, curTargetPos: &Coord3D) -> bool {
        // for pathfinding purposes, only care about 2d pos. (srj)
        let diff = Coord2D { x: curTargetPos.x - prevTargetPos.x, y: curTargetPos.y - prevTargetPos.y };
        let toTarget = Coord2D { x: curTargetPos.x - ourPos.x, y: curTargetPos.y - ourPos.y };
        // Tolerance is (dist/10)squared.
        const TOLERANCE_FACTOR: Real = 1.0 / 100.0;
        let toleranceSqr = (toTarget.x * toTarget.x + toTarget.y * toTarget.y) * TOLERANCE_FACTOR;
        diff.x * diff.x + diff.y * diff.y <= toleranceSqr
    }

    pub fn getAdjustsDestination(w: &mut W, ai: Ai, class: &MoveTo) -> bool {
        !w[w.me()].testStatus(ObjectStatusTypes::OBJECT_STATUS_PARACHUTING)
            && AIInterface::isAllowedToAdjustDestination(w, ai.idx())
            && (class.memory)(w, ai).m_adjustDestinations
    }
    /// (Re)compute a path to the goal position, if we are on our own, or we are the leader of a group.
    pub fn computePath(w: &mut W, ai: Ai, class: &MoveTo) -> bool {
        let (adjusts, state) = (getAdjustsDestination(w, ai, class), (class.memory)(w, ai));
        state.m_waitingForPath = true;
        let goal = state.m_goalPosition;
        AIUpdateInterface::requestPath(w, ai, &goal, adjusts);
        w[ai].friend_startingMove();
        true
    }
    pub fn forceRepath(w: &mut W, ai: Ai, class: &MoveTo) {
        let repathTime = frames(w, AIInternalMoveToState_MIN_REPATH_TIME);
        let state = (class.memory)(w, ai);
        state.m_pathGoalPosition = Coord3D { x: -100.0, y: -100.0, z: -100.0 };
        state.m_pathTimestamp = repathTime.wrapping_neg()
    }

    /// We are initiating a moveTo action. Pathfind from m_goalPosition to goal.
    pub fn onEnter(w: &mut W, ai: Ai, class: &MoveTo) -> StateReturn {
        let me = w.me();
        let waits = w[ai].m_waitingForPath;
        (class.memory)(w, ai).m_waitingForPath = waits;
        if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_IMMOBILE) {
            return Failure;
        }
        let isUltraAccurate = AIUpdateInterface::withCurLocomotor(w, ai, |loco, w| {
            loco.startMove(w);
            loco.getFlag(Locomotor_LocoFlag::ULTRA_ACCURATE)
        });
        if isUltraAccurate == Some(true) {
            // if we're being ultra accurate, we can't adjust the destination. jba.
            (class.memory)(w, ai).m_adjustDestinations = false
        }
        w[ai].friend_startingMove();

        if w[me].m_physics.is_some_and(|physics| w[physics].isMotive(w.getFrame())) {
            // If we were already moving, go immediately to the animation.
            // This is so if you redirect a moving infantry or other animated model, he doesn't pop into idle for 1 frame.  jba.
            // Determine if we are on a cliff cell... if so, use the climbing model condition instead of moving.
            // A fault of the original: a plane beside the map, where there is no cell, climbs too.
            let isCliff = Pathfinder_getCellType(w, w[me].m_layer, &cellBelow(w, me.idx())).is_none_or(|cell| cell == PathfindCell_CellType::CELL_CLIFF);
            setModelCondition(w, if isCliff { ModelConditionFlagType::MODELCONDITION_CLIMBING } else { ModelConditionFlagType::MODELCONDITION_MOVING }, true)
        } else if Object::isKindOf(w, me.idx(), KindOfType::KINDOF_DOZER) && Object::isKindOf(w, me.idx(), KindOfType::KINDOF_HARVESTER) {
            // Since the worker can go into its attack modelcondition in AIAttack::OnEnter(), it needs to get its
            // moving modelcondition set timely enough to trigger a transition from conditionX into ATTACKING|MOVING...
            setModelCondition(w, ModelConditionFlagType::MODELCONDITION_MOVING, true)
        }

        if getAdjustsDestination(w, ai, class) && !w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_RIDER8) {
            let set = AIUpdateInterface::getLocomotorSet(w, ai);
            let mut goal = (class.memory)(w, ai).m_goalPosition;
            if !Pathfinder_adjustDestination(w, set, &mut goal, None) {
                Pathfinder_snapClosestGoalPosition(w, &mut goal)
            }
            (class.memory)(w, ai).m_goalPosition = goal;
            let layer = TerrainLogic_getLayerForDestination(w, &goal);
            Pathfinder_updateGoal(w, &goal, layer)
        }

        // request a path to the destination
        if !(class.computePath)(w, ai, class) {
            w[ai].friend_endingMove();
            return Failure;
        }
        // Target to stop at the end of this path. This value will be overriden by the FollowWaypoint ai state.
        w[ai].m_pathExtraDistance = 0.0;
        w[ai].m_desiredSpeed = FAST_AS_POSSIBLE;
        startMoveSound(w);
        Continue
    }
    const MOVE_LOOPS: [ThingTemplateAudioType; 2] = [ThingTemplateAudioType::TTAUDIO_soundMoveLoop, ThingTemplateAudioType::TTAUDIO_soundMoveLoopDamaged];
    /// Start playing the object's move sound: one at the start, or else one that goes on as long as he moves.
    fn startMoveSound(w: &mut W) {
        let me = w.me().idx();
        let isDamaged = Object::getActiveBody(w, me).is_some_and(|body| w[body].m_curDamageState.0 > BodyDamageType::BODY_DAMAGED.0);
        let start = [ThingTemplateAudioType::TTAUDIO_soundMoveStart, ThingTemplateAudioType::TTAUDIO_soundMoveStartDamaged][isDamaged as usize];
        let sounds = &Object::getTemplate(w, me).m_audioarray;
        let name = &sounds[start.0 as usize];
        if name.is_empty() { soundLoop(w, &sounds[MOVE_LOOPS[isDamaged as usize].0 as usize], true) } else { sound(w, name) }
    }

    /// We are leaving the moveTo state.
    pub fn onExit(w: &mut W, ai: Ai, _: StateExitType, class: &MoveTo) {
        let me = w.me();
        // stop ambient sound associated with movement
        let sounds = &Object::getTemplate(w, me.idx()).m_audioarray;
        MOVE_LOOPS.iter().for_each(|it| soundLoop(w, &sounds[it.0 as usize], false));
        w[ai].friend_endingMove();
        let isUltraAccurate = AIUpdateInterface::getCurLocomotor(w, ai).is_some_and(|loco| loco.getFlag(Locomotor_LocoFlag::ULTRA_ACCURATE));
        if isUltraAccurate && w[me].m_team.is_some() && AIUpdateInterface::isDoingGroundMovement(w, ai) {
            let (goal, pos) = ((class.memory)(w, ai).m_goalPosition, *w[me].getPosition());
            let (dx, dy) = (goal.x - pos.x, goal.y - pos.y);
            // We are doing accurate ground movement, so make sure we end exactly at the goal.
            if dx * dx + dy * dy < PATHFIND_CELL_SIZE_F * PATHFIND_CELL_SIZE_F {
                w[ai].setFinalPosition(&goal)
            }
        }
    }

    /// Execute the moveTo behavior towards GoalPosition.
    pub fn update(w: &mut W, ai: Ai, class: &MoveTo) -> StateReturn {
        let (me, now) = (w.me(), w.getFrame());
        let hasPath = w[ai].m_hasPath;
        if (class.memory)(w, ai).m_waitingForPath {
            // bump the timer.
            (class.memory)(w, ai).m_pathTimestamp = now;
            if w[ai].m_waitingForPath {
                return Continue;
            }
            if !hasPath {
                return Failure;
            }
            let state = (class.memory)(w, ai);
            state.m_waitingForPath = false;
            state.m_pathGoalPosition = state.m_goalPosition;
            w[ai].m_glidedIn = now.wrapping_sub(1);
            if getAdjustsDestination(w, ai, class) {
                if let Some((pos, layer)) = AIUpdateInterface::endOfPath(w, ai) {
                    Pathfinder_updateGoal(w, &pos, layer)
                }
            } else {
                Pathfinder_removeGoal(w)
            }
        }

        let mut forceRecompute = !hasPath;
        let isStuck = if w.isMacro() {
            false // Nobody is in its way there.
        } else if w.isOptimized() {
            // In a large battle a new way could lead around who bars this one, but not past a queue.
            Crowd_isBarred(w, ai) && now - (class.memory)(w, ai).m_blockedRepathTimestamp > frames(w, 5 * LOGICFRAMES_PER_SECOND)
        } else {
            w[ai].m_isBlockedAndStuck || w[ai].m_blockedFrames as u32 > frames(w, 2 * LOGICFRAMES_PER_SECOND)
        };
        if isStuck {
            forceRecompute = true;
            (class.memory)(w, ai).m_blockedRepathTimestamp = now
        }

        // Determine if we are on a cliff cell... if so, use the climbing model condition instead of moving.
        use ModelConditionFlagType as Condition;
        let mut setConditionFlag = Condition::MODELCONDITION_MOVING;
        // Totally hacky set of conditions to make col. burton not slide down the cliffs backwards. jba. 31DEC2002
        let (layer, pos, below) = (w[me].m_layer, *w[me].getPosition(), cellBelow(w, me.idx()));
        if Pathfinder_getCellType(w, layer, &below) == Some(PathfindCell_CellType::CELL_CLIFF) && !Pathfinder_isPinched(w, layer, &below) {
            if AIUpdateInterface::getCurLocomotor(w, ai).is_some_and(|loco| loco.getFlag(Locomotor_LocoFlag::MOVING_BACKWARDS)) {
                setConditionFlag = Condition::MODELCONDITION_RAPPELLING;
                setModelCondition(w, Condition::MODELCONDITION_CLIMBING, false)
            } else {
                setConditionFlag = Condition::MODELCONDITION_CLIMBING;
                setModelCondition(w, Condition::MODELCONDITION_RAPPELLING, false)
            }
        }
        if w[ai].m_blockedFrames as u32 > frames(w, LOGICFRAMES_PER_SECOND / 4) {
            setModelCondition(w, Condition::MODELCONDITION_MOVING, false)
        } else {
            // Clear climbing if modelConditionFlag is not climbing
            if setConditionFlag == Condition::MODELCONDITION_MOVING {
                setModelCondition(w, Condition::MODELCONDITION_CLIMBING, false);
                setModelCondition(w, Condition::MODELCONDITION_RAPPELLING, false)
            }
            setModelCondition(w, Condition::MODELCONDITION_MOVING, true);
            setModelCondition(w, setConditionFlag, true)
        }

        if Object::isKindOf(w, me.idx(), KindOfType::KINDOF_PROJECTILE) && AIUpdateInterface::canComputeQuickPath(w, ai) {
            (class.memory)(w, ai).m_pathTimestamp = 0; // We can compute paths cheap, so don't delay to recompute.  jba.
            forceRecompute = true
        }
        if hasPath {
            w[ai].setLocomotorGoalPositionOnPath()
        }

        // if our goal has moved, recompute our path
        let repathTime = frames(w, AIInternalMoveToState_MIN_REPATH_TIME);
        let state = (class.memory)(w, ai);
        let (goal, isLate) = (state.m_goalPosition, now.wrapping_sub(state.m_pathTimestamp) > repathTime);
        if forceRecompute || isLate && !isSamePosition(&pos, &state.m_pathGoalPosition, &goal) {
            // goal moved - repath
            if !(class.computePath)(w, ai, class) {
                return Failure;
            }
            // srj sez: must re-set setLocoGoal after computePath, since computePath can set the loco goal to NONE...
            if !w[ai].m_hasPath {
                return Continue;
            }
            w[ai].setLocomotorGoalPositionOnPath()
        }

        if w.isOptimized() && !w.isMacro() && canSettle(w, ai, class) && Crowd_isPlaceFull(w, ai, &goal) {
            arrive(w, ai, class);
            return Success;
        }

        // Check if we have reached our destination
        let onPathDistToGoal = AIUpdateInterface::getLocomotorDistanceToGoal(w, ai);
        if AIUpdateInterface::getCurLocomotor(w, ai).is_some_and(|loco| onPathDistToGoal < loco.m_closeEnoughDist) {
            if AIUpdateInterface::isDoingGroundMovement(w, ai) {
                // sanity check
                let goalPos = AIUpdateInterface::endOfPath(w, ai).map_or(goal, |(pos, _)| pos);
                let delta = Coord3D { x: pos.x - goalPos.x, y: pos.y - goalPos.y, z: 0.0 };
                if delta.length() > 4.0 * PATHFIND_CELL_SIZE_F {
                    AIUpdateInterface::getLocomotorDistanceToGoal(w, ai);
                    return Continue;
                }
            }
            // we have reached the end of the path
            arrive(w, ai, class);
            return Success;
        }
        if w.isOptimized() && onPathDistToGoal > 6.0 * PATHFIND_CELL_SIZE_F && canRest(w, ai) {
            if w.isMacro() && AIUpdateInterface::isDoingGroundMovement(w, ai) {
                return Sleep(stepsOfAMove(w));
            }
            // In a large battle a unit that is far from its goal looks at its order in each sixth frame only, each one in another, while its locomotor goes on.
            let rest = frames(w, 6);
            return Sleep(rest - (now + w.number(me.idx())) % rest);
        }
        Continue
    }
    fn arrive(w: &mut W, ai: Ai, class: &MoveTo) {
        if getAdjustsDestination(w, ai, class) {
            w[ai].setLocomotorGoalNone();
            // Not on its way to a dock
            if w.isOptimized() && !w.isMacro() && !isAttack(w, ai) && !w[ai].isInState(AIStateType::AI_DOCK) {
                Crowd_settleDown(w, ai)
            }
        }
    }

    // ---- in a large battle

    fn isAttack(w: &W, ai: Ai) -> bool {
        w[ai].m_isAttackPath || w[w.me()].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING)
    }
    fn isMakingRoom(w: &W, ai: Ai) -> bool {
        w[AIStateMachine::states(w, ai)].m_temporaryState != INVALID_STATE_ID
    }
    /// May it stay where it is when those who came before it stand on its place or around it?
    fn canSettle(w: &mut W, ai: Ai, class: &MoveTo) -> bool {
        !isAttack(w, ai) && !isMakingRoom(w, ai) && !isComingOut(w, ai) && (getAdjustsDestination(w, ai, class) || goesThereTwice(w, ai))
    }
    /// Who gets out of something has the first point of his way twice, and looks for a free place only at the second one.
    fn goesThereTwice(w: &W, ai: Ai) -> bool {
        let index = w[AIStateMachine::states(w, ai)].m_followPath.m_index;
        let at = |index: i32| AIStateMachine::getGoalPathPosition(w, ai, index);
        w[ai].isInState(AIStateType::AI_FOLLOW_PATH) && at(index).zip(at(index + 1)).is_some_and(|(here, next)| here == next)
    }
    fn canRest(w: &W, ai: Ai) -> bool {
        let isGoing = w[ai].isInState(AIStateType::AI_MOVE_TO) && w[ai].m_stateMachine.m_goalObjectID == ObjectID::INVALID_ID;
        let isLooking = w[ai].m_nextMoodCheckTime <= w.getFrame() + frames(w, 6);
        !isMakingRoom(w, ai) && (isGoing || w[ai].isInState(AIStateType::AI_ATTACK_MOVE_TO) && !isLooking && !isAttack(w, ai))
    }
}

/// AIMoveToState
pub mod moveTo {
    use super::*;
    pub const CLASS: MoveTo = MoveTo { memory, computePath: internalMoveTo::computePath };

    fn memory<'a>(w: &'a mut W<'_>, ai: Ai) -> &'a mut AIInternalMoveToState {
        let states = AIStateMachine::states(w, ai);
        &mut w[states].m_moveTo
    }

    fn halfHeight(w: &W, goal: Obj) -> Real {
        w[goal].m_geometryInfo.getMaxHeightAbovePosition() / 2.0
    }

    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        enter(w, ai, &CLASS)
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        go(w, ai, &CLASS)
    }

    /// For a state derived from it, or one of it in another machine, which remembers it elsewhere
    pub fn enter(w: &mut W, ai: Ai, class: &MoveTo) -> StateReturn {
        let me = w.me();
        // if we have a goal object, move to it, otherwise move to goal position
        let goalObject = AIStateMachine::getGoalObject(w, ai.idx());
        let mut goalPosition = w[ai].m_stateMachine.m_goalPosition;
        if let Some(goal) = goalObject {
            let pos = *w[goal].getPosition();
            goalPosition = pos;
            if Object::isKindOf(w, me.idx(), KindOfType::KINDOF_PROJECTILE) {
                let halfHeight = halfHeight(w, goal);
                goalPosition.z += halfHeight;
                if pos.z < goalPosition.z {
                    goalPosition.z += halfHeight
                }
            }
        }
        // If we have a goal object and are trying to ignore it as an obstacle... This is used in the case of units trying to get really close.
        let isIgnored = goalObject.is_some_and(|goal| w.getID(goal) == w[ai].m_ignoreObstacleID);
        let state = (class.memory)(w, ai);
        (state.m_goalPosition, state.m_adjustDestinations) = (goalPosition, !isIgnored);
        let result = internalMoveTo::onEnter(w, ai, class);
        keepWithGroup(w, ai);
        result
    }
    /// In a formation nobody is faster than the slowest.
    pub fn keepWithGroup(w: &mut W, ai: Ai) {
        if w[w.me()].m_formationID != FormationID::NO_FORMATION_ID
            && let Some(group) = crate::aigroup::groupOrder(w, ai)
        {
            w[ai].m_desiredSpeed = group.m_speed
        }
    }

    pub fn go(w: &mut W, ai: Ai, class: &MoveTo) -> StateReturn {
        let adjustment = AIUpdateInterface_getMoodMatrixActionAdjustment(w, ai.idx(), MoodMatrixAction::MM_Action_Move);
        if adjustment & MoodActionAdjustment::MAA_Action_To_AttackMove.0 as u32 != 0 {
            let goal = (class.memory)(w, ai).m_goalPosition;
            AIUpdateInterface::aiAttackMoveToPosition(w, ai, &goal, NO_MAX_SHOTS_LIMIT, CommandSourceType::CMD_FROM_AI)
        }
        goOn(w, ai, class)
    }
    /// The movement alone, without a look at the mood: of an attack-move
    pub fn goOn(w: &mut W, ai: Ai, class: &MoveTo) -> StateReturn {
        let me = w.me();
        // if we have a goal object, move to it, as it may have moved
        let isMissile = Object::isKindOf(w, me.idx(), KindOfType::KINDOF_PROJECTILE);
        let ourPos = *w[me].getPosition();
        if let Some(goal) = AIStateMachine::getGoalObject(w, ai.idx()) {
            let mut goalPosition = *w[goal].getPosition();
            if isMissile {
                goalPosition.z += halfHeight(w, goal);
                let zDelta = goalPosition.z - ourPos.z;
                if zDelta > 0.0 {
                    goalPosition.z += zDelta
                }
                if let (Some(physics), Some(his)) = (w[me].m_physics, w[goal].m_physics)
                    && !Object::isKindOf(w, goal, KindOfType::KINDOF_IMMOBILE)
                {
                    let delta = goalPosition - ourPos;
                    let physics = w.mine(physics);
                    let mut mySpeed = w[physics].getVelocityMagnitude();
                    let goalSpeed = math::trig::Sqrt(w[his].m_vel.lengthSqr());
                    let least = perStep(w, 5.0);
                    if mySpeed < least {
                        mySpeed = least // avoid divide by 0.
                    }
                    let leadDistance = (0.5 * delta.length() as f64 * goalSpeed as f64 / mySpeed as f64) as Real;
                    let dir = w[goal].getUnitDirectionVector3D();
                    goalPosition.x += dir.x * leadDistance;
                    goalPosition.y += dir.y * leadDistance;
                    goalPosition.z += dir.z * leadDistance
                }
            }
            (class.memory)(w, ai).m_goalPosition = goalPosition
        } else if isMissile {
            // When missiles are moving uphill, they need to start up quickly to clear hills.  jba.
            let mut goalPosition = w[ai].m_stateMachine.m_goalPosition;
            let zDelta = goalPosition.z - ourPos.z;
            if zDelta > 0.0 {
                goalPosition.z += zDelta
            }
            (class.memory)(w, ai).m_goalPosition = goalPosition
        }
        internalMoveTo::update(w, ai, class)
    }
}

/// AIMoveOutOfTheWayState: moves out of the way of another object.
mod moveOutOfTheWay {
    use super::*;
    const CLASS: MoveTo = MoveTo { memory, computePath };

    fn memory<'a>(w: &'a mut W<'_>, ai: Ai) -> &'a mut AIInternalMoveToState {
        let states = AIStateMachine::states(w, ai);
        &mut w[states].m_moveOutOfTheWay
    }

    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        // Must have existing path.
        let Some((goal, _)) = AIUpdateInterface::endOfPath(w, ai) else { return Failure };
        let state = memory(w, ai);
        (state.m_goalPosition, state.m_adjustDestinations) = (goal, true);
        internalMoveTo::onEnter(w, ai, &CLASS)
    }
    pub fn onExit(w: &mut W, ai: Ai, status: StateExitType) {
        internalMoveTo::onExit(w, ai, status, &CLASS);
        AIUpdateInterface::destroyPath(w, ai);
        w[ai].setCanPathThroughUnits(false);
        w[ai].clearMoveOutOfWay()
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        if !RTS::GENERALS() && w[w.me()].isEffectivelyDead() { Success } else { internalMoveTo::update(w, ai, &CLASS) }
    }
    /// Just use the existing path.
    fn computePath(w: &mut W, ai: Ai, _: &MoveTo) -> bool {
        memory(w, ai).m_waitingForPath = true;
        if w[ai].m_isBlockedAndStuck {
            // don't repath, just stop.
            w[ai].setCanPathThroughUnits(true)
        }
        true
    }
}

/// AIMoveAndTightenState: moves toward goal pos to tighten up a formation.
mod moveAndTighten {
    use super::*;
    pub const CLASS: MoveTo = MoveTo { memory, computePath };

    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        let goal = w[ai].m_stateMachine.m_goalPosition;
        let states = AIStateMachine::states(w, ai);
        w[states].m_moveAndTighten = AIMoveAndTightenState { m_okToRepathTimes: 1, m_checkForPath: true };
        let state = memory(w, ai);
        (state.m_goalPosition, state.m_adjustDestinations) = (goal, false);
        Pathfinder_removeGoal(w);
        AIUpdateInterface::requestApproachPath(w, ai, &goal);
        internalMoveTo::onEnter(w, ai, &CLASS)
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let states = AIStateMachine::states(w, ai);
        if w[states].m_moveAndTighten.m_checkForPath && w[ai].m_hasPath && !w[ai].m_waitingForPath {
            w[states].m_moveAndTighten.m_checkForPath = false;
            memory(w, ai).m_adjustDestinations = true
        }
        internalMoveTo::update(w, ai, &CLASS)
    }
    fn computePath(w: &mut W, ai: Ai, _: &MoveTo) -> bool {
        if !w[ai].m_isBlockedAndStuck {
            return true; // just use the existing path.  See above.
        }
        let states = AIStateMachine::states(w, ai);
        if w[states].m_moveAndTighten.m_okToRepathTimes <= 0 {
            return false; // don't repath for now.  jba.
        }
        w[states].m_moveAndTighten.m_okToRepathTimes -= 1;
        let state = memory(w, ai);
        state.m_waitingForPath = true;
        let goal = state.m_goalPosition;
        AIUpdateInterface::requestPath(w, ai, &goal, true);
        true
    }
}

/// AIFollowPathState: from point to point.
pub mod followPath {
    use super::*;
    const CLASS: MoveTo = MoveTo { memory, computePath: internalMoveTo::computePath };

    /// How far it goes on behind this point, so that it does not brake there: true if there is a next one.
    fn lookAhead(w: &mut W, ai: Ai, index: i32, pos: &Coord3D) -> bool {
        let Some(nextPos) = AIStateMachine::getGoalPathPosition(w, ai, index + 1) else { return false };
        let mut offset = Coord2D { x: nextPos.x - pos.x, y: nextPos.y - pos.y }.length();
        if AIStateMachine::getGoalPathPosition(w, ai, index + 2).is_some() {
            offset += 4.0 * PATHFIND_CELL_SIZE_F
        }
        w[ai].m_pathExtraDistance = offset;
        // We are in the middle of a path, so don't set the final goal location yet.
        memory(w, ai).m_adjustDestinations = false;
        true
    }
    /// urg. hacky. if we are a projectile on the last segment, turn on precise z-pos.
    fn hitPrecisely(w: &mut W, ai: Ai) {
        if Object::isKindOf(w, w.me().idx(), KindOfType::KINDOF_PROJECTILE) {
            AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| loco.setFlag(Locomotor_LocoFlag::PRECISE_Z_POS, true));
        }
    }

    pub fn onEnter(w: &mut W, ai: Ai, exitsProduction: bool) -> StateReturn {
        // A fault of the original: whether he looks for a free place at his first point hangs on how his last path has ended.
        let states = AIStateMachine::states(w, ai);
        memory(w, ai).m_adjustDestinations = !exitsProduction && (w.isOptimized() || w[states].m_followPath.m_adjustedLast);
        if exitsProduction && AIStateMachine::getGoalPathPosition(w, ai, 0).is_some() {
            w[ai].setCanPathThroughUnits(true)
        }
        begin(w, ai)
    }
    /// The same for a state derived from it, which has said itself whether its first place may be another one
    pub fn begin(w: &mut W, ai: Ai) -> StateReturn {
        let states = AIStateMachine::states(w, ai);
        w[states].m_followPath.m_index = 0;
        let Some(pos) = AIStateMachine::getGoalPathPosition(w, ai, 0) else { return Failure };
        // set initial movement goal
        memory(w, ai).m_goalPosition = pos;
        w[states].m_followPath.m_adjustFinal = true;
        w[ai].m_nextGoalPathIndex = 0;
        let result = internalMoveTo::onEnter(w, ai, &CLASS);
        moveTo::keepWithGroup(w, ai);
        if !lookAhead(w, ai, 0, &pos) {
            memory(w, ai).m_adjustDestinations = true;
            w[ai].m_pathExtraDistance = 0.0;
            hitPrecisely(w, ai)
        }
        result
    }
    /// onExit of AI_FOLLOW_PATH
    pub fn leave(w: &mut W, ai: Ai, status: StateExitType) {
        let states = AIStateMachine::states(w, ai);
        w[states].m_followPath.m_adjustedLast = memory(w, ai).m_adjustDestinations;
        onExit(w, ai, status)
    }
    pub fn onExit(w: &mut W, ai: Ai, status: StateExitType) {
        internalMoveTo::onExit(w, ai, status, &CLASS);
        // turn off precision-z-pos when we exit, just in case.
        w[ai].setCanPathThroughUnits(false);
        AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| loco.setFlag(Locomotor_LocoFlag::PRECISE_Z_POS, false));
        w[ai].m_nextGoalPathIndex = -1
    }

    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let goal = memory(w, ai).m_goalPosition;
        AIStateMachine::setGoalPosition(w, ai, &goal);
        // do movement
        let status = internalMoveTo::update(w, ai, &CLASS);
        // if move to has finished, move to next point on path
        if status != Success && status != Failure {
            return status;
        }
        let states = AIStateMachine::states(w, ai);
        let exitsProduction = w[ai].isInState(AIStateType::AI_FOLLOW_EXITPRODUCTION_PATH) as usize;
        let state = &mut w[states].m_followPath;
        if status == Failure && state.m_retryCount[exitsProduction] > 0 {
            // If we failed, & haven't reached retry limit, try again.  jba.
            state.m_retryCount[exitsProduction] -= 1
        } else {
            state.m_index += 1
        }
        let mut index = state.m_index;
        let ourPos = *w[w.me()].getPosition();
        // In a large battle whoever comes out of a factory does not stop before its door, though he is there: somebody may still stand in it, and then he goes on to a place that is free.
        let comesOut = w.isOptimized() && isComingOut(w, ai);
        let tooClose = |pos: &Coord3D| !comesOut && sqr(pos.x - ourPos.x) + sqr(pos.y - ourPos.y) < sqr(PATHFIND_CELL_SIZE_F);
        let mut next = AIStateMachine::getGoalPathPosition(w, ai, index);
        while next.as_ref().is_some_and(tooClose) {
            index += 1;
            next = AIStateMachine::getGoalPathPosition(w, ai, index)
        }
        w[states].m_followPath.m_index = index;
        w[ai].m_nextGoalPathIndex = index;
        w[ai].m_ignoreObstacleID = ObjectID::INVALID_ID; // we have exited whatever object we are leaving, if any.  jba.
        // reached the end of the path
        let Some(mut pos) = next else { return Success };

        w[ai].friend_startingMove();
        // set next movement goal
        memory(w, ai).m_goalPosition = pos;
        if !lookAhead(w, ai, index, &pos) {
            let state = w[states].m_followPath.clone();
            let adjusts = state.m_adjustFinal && (state.m_adjustFinalOverride || AIUpdateInterface::isDoingGroundMovement(w, ai));
            memory(w, ai).m_adjustDestinations = adjusts;
            if internalMoveTo::getAdjustsDestination(w, ai, &CLASS) {
                let set = AIUpdateInterface::getLocomotorSet(w, ai);
                let found = Pathfinder_adjustDestination(w, set, &mut pos, None);
                memory(w, ai).m_goalPosition = pos;
                if !found {
                    return Failure;
                }
                let layer = TerrainLogic_getLayerForDestination(w, &pos);
                Pathfinder_updateGoal(w, &pos, layer)
            }
            hitPrecisely(w, ai)
        }
        internalMoveTo::computePath(w, ai, &CLASS);
        Continue
    }
}

/// AIAttackState, as a state of this machine
pub(crate) mod attack {
    use super::*;

    fn state(w: &W, ai: Ai) -> Mine<AIAttackState> {
        w.mine(w[ai].m_attackState.expect("a unit gets it when it is made"))
    }
    pub fn onEnter(w: &mut W, ai: Ai, isAttackingObject: bool, isForceAttacking: bool) -> StateReturn {
        begin(w, ai, false, isAttackingObject, isForceAttacking)
    }
    /// `follow`: until the victim is dead, wherever it goes.
    pub fn begin(w: &mut W, ai: Ai, follow: bool, isAttackingObject: bool, isForceAttacking: bool) -> StateReturn {
        let this = state(w, ai);
        (w[this].m_follow, w[this].m_isAttackingObject, w[this].m_isForceAttacking) = (follow, isAttackingObject, isForceAttacking);
        AIAttackState::onEnter(w, this)
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let this = state(w, ai);
        AIAttackState::update(w, this)
    }
    pub fn onExit(w: &mut W, ai: Ai, status: StateExitType) {
        let this = state(w, ai);
        AIAttackState::onExit(w, this, status)
    }
}

/// AIDeadState
mod dead {
    use super::*;

    /// Just sit there, but dead-like.
    pub fn onEnter(w: &mut W, _: Ai) -> StateReturn {
        use ModelConditionFlagType as M;
        // dying objects are NEVER firing, surrendered, etc, so clear 'em all here.
        let nonDyingStuff = ModelConditionFlags::of([
            M::MODELCONDITION_USING_WEAPON_A,
            M::MODELCONDITION_USING_WEAPON_B,
            M::MODELCONDITION_USING_WEAPON_C,
            M::MODELCONDITION_FIRING_A,
            M::MODELCONDITION_FIRING_B,
            M::MODELCONDITION_FIRING_C,
            M::MODELCONDITION_BETWEEN_FIRING_SHOTS_A,
            M::MODELCONDITION_BETWEEN_FIRING_SHOTS_B,
            M::MODELCONDITION_BETWEEN_FIRING_SHOTS_C,
            M::MODELCONDITION_RELOADING_A,
            M::MODELCONDITION_RELOADING_B,
            M::MODELCONDITION_RELOADING_C,
            M::MODELCONDITION_PREATTACK_A,
            M::MODELCONDITION_PREATTACK_B,
            M::MODELCONDITION_PREATTACK_C,
            M::MODELCONDITION_MOVING,
        ]);
        let me = w.me();
        w[me].m_modelCondition.clearAndSet(nonDyingStuff, ModelConditionFlags::bit(M::MODELCONDITION_DYING.0));
        // Scripts that count a player's units do not count him any more.
        w.then(rank::COUNT, me.idx(), ScriptEngine_notifyOfObjectCreationOrDestruction);
        Continue
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let me = w.me();
        w[ai].setLocomotorGoalNone();
        // re-mark this every time, just in case our health miraculously heals from 0 to nonzero...
        Object::markEffectivelyDead(w, true);
        if Object::isKindOf(w, me.idx(), KindOfType::KINDOF_INFANTRY)
            && let Some(physics) = w[me].m_physics
        {
            // we want 'em to stop, but looks wonky if they stop dead in their tracks in onEnter. this slows 'em down quickly
            const FACTOR: Real = 0.8; // 0.8 ^ 30 == 0.012, so they slow to 4% of speed over 1 sec
            let physics = w.mine(physics);
            let vel = w[physics].getVelocityMagnitude();
            let slower = eachStep(w, FACTOR);
            w[physics].scrubVelocity2D(vel * slower)
        }
        Continue
    }
    pub fn onExit(w: &mut W, _: Ai, _: StateExitType) {
        setModelCondition(w, ModelConditionFlagType::MODELCONDITION_DYING, false)
    }
}

/// AIFaceState
pub mod face {
    use super::*;

    pub fn onEnter(w: &mut W, ai: Ai, isObject: bool) -> StateReturn {
        let canTurnInPlace = AIUpdateInterface::getCurLocomotor(w, ai).is_some_and(|loco| loco.template(w).m_minSpeed == 0.0);
        let states = AIStateMachine::states(w, ai);
        w[states].m_canTurnInPlace = canTurnInPlace;
        if isObject && AIStateMachine::getGoalObject(w, ai.idx()).is_none() { Failure } else { Continue } // Nothing to face...
    }
    pub fn update(w: &mut W, ai: Ai, isObject: bool) -> StateReturn {
        let me = w.me();
        let mut pos = w[ai].m_stateMachine.m_goalPosition;
        if isObject {
            let Some(target) = AIStateMachine::getGoalObject(w, ai.idx()) else { return Failure }; // Nothing to face.
            pos = *w[target].getPosition()
        }
        let relAngle = getRelativeAngle2D(w, me.idx(), &pos);
        const REL_THRESH: Real = 0.035; // about 2 degrees. (getRelativeAngle2D is current only accurate to about 1.25 degrees)
        if relAngle.abs() < REL_THRESH {
            return Success;
        }
        if w[AIStateMachine::states(w, ai)].m_canTurnInPlace {
            let desiredAngle = w[me].getOrientation() + relAngle;
            w[ai].setLocomotorGoalOrientation(desiredAngle)
        } else {
            w[ai].setLocomotorGoalPositionExplicit(&pos)
        }
        Continue
    }
}
