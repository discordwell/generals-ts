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

//! Translated to Rust and changed: AIStateMachine.h, AIDock.h, AIGuard.h, AITNGuard.h, AIGuardRetaliate.h and of JetAIUpdate.cpp, ChinookAIUpdate.cpp and HackInternetAIUpdate.cpp what the states of an AI remember, and which of it
//! the original saves. What the states do is in `ai` and in the areas of these units.
//!
//! In the C++ each state is an object with fields, and lives as long as its machine. Here a unit has one private row for all of them, with a struct for each class of states that has fields. The states that are derived from
//! AIInternalMoveToState share three of it; what they have beside it lies beside it. Nothing is set back when a state is entered but what its `onEnter` sets: the C++ keeps the rest for the life of the unit.

use super::statemachine::INVALID_STATE_ID;
use crate::*;
use enums::*;
use fields::fields;
use math::basetype::{Coord2D, Coord3D};
use math::matrix3d::Matrix3D;
use xfer::{Pointed, Saved, Snapshot, Xfer, counted, saved_fields, xferVersion};

/// Which class of machine an AI has: the states from 1000 on are its own.
pub mod aiMachine {
    pub const AI: u8 = 0;
    pub const JET: u8 = 1;
    pub const HELI: u8 = 2;
    pub const CHINOOK: u8 = 3;
    pub const HACK_INTERNET: u8 = 4;
}

fields! {
    #[derive(Clone)]
    pub struct AIIdleState, version 1 {
        m_initialSleepOffset: u16 = 0xffff, save;
        m_shouldLookForTargets: bool, save;
        m_inited: bool, save;
    }
}
fields! {
    #[derive(Clone)]
    pub struct AIInternalMoveToState, version 1 {
        m_goalPosition: Coord3D, save;
        m_goalLayer: PathfindLayerEnum = PathfindLayerEnum::LAYER_INVALID, save;
        m_waitingForPath: bool, save;
        m_pathGoalPosition: Coord3D, save;
        m_pathTimestamp: u32, save;
        m_blockedRepathTimestamp: u32, save;
        /// Adjust destinations to avoid stacking units on top of each other. Normally true, but occasionally false for things like car bombs.
        m_adjustDestinations: bool = true, save;
    }
}
fields! {
    /// AIMoveAndTightenState and AIMoveAwayFromRepulsorsState
    #[derive(Clone)]
    pub struct AIMoveAndTightenState, state {
        m_okToRepathTimes: i32, state;
        m_checkForPath: bool, state;
    }
}
fields! {
    /// AIFollowWaypointPathState, and what is derived from it: AIAttackFollowWaypointPathState, AIWanderState, AIPanicState
    #[derive(Clone)]
    pub struct AIFollowWaypointPathState, state {
        m_groupOffset: Coord2D, state;
        m_angle: Real, state;
        m_framesSleeping: i32, state;
        m_currentWaypoint: WaypointID = WaypointID::INVALID_WAYPOINT_ID, state;
        m_priorWaypoint: WaypointID = WaypointID::INVALID_WAYPOINT_ID, state;
        m_appendGoalPosition: bool, state;
    }
}
fields! {
    /// Of AIWanderState, AIPanicState and AIWanderInPlaceState
    #[derive(Clone)]
    pub struct AIWanderTimes, state {
        m_waitFrames: i32, state;
        m_timer: i32, state;
    }
}
fields! {
    /// AIFollowPathState
    #[derive(Clone)]
    pub struct AIFollowPathState, state {
        /// current path index
        m_index: i32, state;
        m_adjustFinal: bool = true, state;
        m_adjustFinalOverride: bool, state;
        /// Of AI_FOLLOW_PATH and of AI_FOLLOW_EXITPRODUCTION_PATH, for the whole life of the unit
        m_retryCount: [i32; 2] = [10; 2], state;
        /// AI_FOLLOW_PATH's m_adjustDestinations as it stood when he left the state last. The states of the C++ are things of their own, and this one does not set it when it begins.
        m_adjustedLast: bool = true, state;
    }
}
fields! {
    #[derive(Clone)]
    pub struct AIAttackMoveToState, state {
        m_frameToSleepUntil: u32, state;
        m_retryCount: i32, state;
        /// Original command source.  We switch to CMD_FROM_AI when auto-acquiring.
        m_commandSrc: CommandSourceType, state;
        /// Where its last way led when he was in this state before. Whoever gets no way at once asks whether he is near it, and is content if so.
        m_lastPathGoal: Coord3D, state;
    }
}
fields! {
    #[derive(Clone)]
    pub struct AIRappelState, version 1 {
        m_rappelRate: Real, save;
        m_destZ: Real, save;
        m_targetIsBldg: bool, save;
    }
}
fields! {
    /// AIDockState, its machine and the states of that one
    #[derive(Clone)]
    pub struct AIDockState, state {
        m_usingPrecisionMovement: bool, state;
        /// The Approach Position I am holding, to make scoot forward checks quicker.
        m_approachPosition: i32 = -1, state;
        /// AIDockWaitForClearanceState's
        m_enterFrame: u32, state;
        /// AIDockProcessDockState's. The original does not save them: after loading an action may come a few frames sooner.
        m_nextDockActionFrame: u32, state;
        m_droneID: ObjectID, state;
        /// Not in the C++: he has asked the dock for something, and what it has said
        m_answer: i32, state;
    }
}
fields! {
    /// ExitConditions of AIGuard.h
    #[derive(Clone)]
    pub struct ExitConditions, state {
        /// ExitConditionsEnum
        m_conditionsToConsider: i32, state;
        m_center: Coord3D, state;
        m_radiusSqr: Real, state;
        m_attackGiveUpFrame: u32, state;
    }
}
fields! {
    /// The machines AIGuardMachine, AITNGuardMachine and AIGuardRetaliateMachine, and what their states have
    #[derive(Clone)]
    pub struct AIGuardMachine, state {
        m_targetToGuard: ObjectID, state;
        m_nemesisToAttack: ObjectID, state;
        m_positionToGuard: Coord3D, state;
        m_areaToGuard: PolygonTriggerRef, state;
        m_guardMode: GuardMode, state;
        m_exitConditions: ExitConditions, state;
        /// Of the state that is idle
        m_nextEnemyScanTime: u32, state;
        /// Where the object we are guarding was last.
        m_guardeePos: Coord3D, state;
        /// Of the state that returns
        m_nextReturnScanTime: u32, state;
        /// The inner state has an attack state or an enter state: its onExit asks which.
        m_hasAttackState: bool, state;
        m_hasEnterState: bool, state;
        /// He has just been told whom to attack: this first step nobody has asked for.
        m_isTold: bool, derived;
    }
}
fields! {
    /// JetPauseBeforeTakeoffState
    #[derive(Clone)]
    pub struct JetPauseBeforeTakeoffState, state {
        m_when: u32, state;
        m_whenTransfer: u32, state;
        m_afterburners: bool, state;
        m_resetTimer: bool, state;
        m_waitedForTaxiID: ObjectID, state;
    }
}
fields! {
    /// HeliTakeoffOrLandingState
    #[derive(Clone)]
    pub struct HeliTakeoffOrLandingState, state {
        m_path: [Coord3D; 2], state;
        m_index: i32, state;
        m_parkingLoc: Coord3D, state;
        m_parkingOrientation: Real, state;
    }
}
fields! {
    /// JetOrHeliReloadAmmoState
    #[derive(Clone)]
    pub struct JetOrHeliReloadAmmoState, version 1 {
        m_reloadTime: u32, save;
        m_reloadDoneFrame: u32, save;
    }
}
fields! {
    /// JetTakeoffOrLandingState: what the locomotor had before. The original does not save it.
    #[derive(Clone)]
    pub struct JetTakeoffOrLandingState, state {
        m_maxLift: Real, state;
        m_maxSpeed: Real, state;
        m_landingSoundPlayed: bool, state;
    }
}
fields! {
    /// ChinookTakeoffOrLandingState
    #[derive(Clone)]
    pub struct ChinookTakeoffOrLandingState, version 1 {
        m_destLoc: Coord3D, save;
        m_landing: bool, save;
    }
}
fields! {
    /// ChinookMoveToBldgState. It saves nothing of the class above it, so its goal is lost.
    #[derive(Clone)]
    pub struct ChinookMoveToBldgState, version 1 {
        m_oldPreferredHeight: Real, save;
        m_newPreferredHeight: Real, save;
        m_destZ: Real, save;
    }
}
fields! {
    /// A rope of ChinookCombatDropState, and who slides down on it
    #[derive(Clone)]
    pub struct RopeInfo, state {
        ropeID: DrawableID, state;
        dropStartMtx: Matrix3D, state;
        ropeSpeed: Real, state;
        ropeLen: Real, state;
        ropeLenMax: Real, state;
        nextDropTime: u32, state;
        rappellerIDs: Vec<ObjectID>, state;
    }
}

fields! {
    /// What the states of a unit remember, and AIStateMachine itself. The plain numbers of the machine stand in `AIUpdateInterface::m_stateMachine`.
    #[derive(Clone)]
    pub struct AIStates, state {
        /// One of `aiMachine`
        m_class: u8, state;
        m_goalPath: Vec<Coord3D>, state;
        /// Where somebody is told to go: it is read when that state begins. A saved game has its name.
        m_goalWaypointID: WaypointID = WaypointID::INVALID_WAYPOINT_ID, state;
        m_goalSquad: Option<Vec<ObjectID>>, state;
        /// A temporary state to run for a while (usually AI_MOVE_OUT_OF_THE_WAY). It doesn't clear or reset the state machine, so that goes back to what it was doing.
        m_temporaryState: u32 = INVALID_STATE_ID, state;
        m_temporaryStateFramEnd: u32, state;
        /// Of large battles
        m_inCrowd: InCrowd, state;

        m_idle: AIIdleState, state;
        /// Of AI_MOVE_TO alone, of AI_MOVE_OUT_OF_THE_WAY alone, and of all others that are derived from AIInternalMoveToState: of the three one can be the temporary state while another waits.
        m_moveTo: AIInternalMoveToState, state;
        m_moveOutOfTheWay: AIInternalMoveToState, state;
        m_following: AIInternalMoveToState, state;
        m_moveAndTighten: AIMoveAndTightenState, state;
        m_followWaypointPath: AIFollowWaypointPathState, state;
        /// AIFollowWaypointPathExactState's
        m_lastWaypoint: WaypointID = WaypointID::INVALID_WAYPOINT_ID, state;
        m_wander: AIWanderTimes, state;
        /// The point we're wandering around, and where AIMoveAndEvacuateState began
        m_origin: Coord3D, state;
        m_followPath: AIFollowPathState, state;
        /// AIMoveAndDeleteState's
        m_appendGoalPosition: bool, state;
        /// Of AIEnterState, AIExitState and AIExitInstantlyState
        m_entryToClear: ObjectID, state;
        m_attackMoveTo: AIAttackMoveToState, state;
        /// AIFaceState's
        m_canTurnInPlace: bool, state;
        m_rappel: AIRappelState, state;
        /// Of AIHuntState and AIAttackAreaState
        m_nextEnemyScanTime: u32, state;

        /// The machine of a state that has one: AIDockState, the three that guard, AIHuntState, AIAttackAreaState, AIAttackSquadState, AIAttackMoveToState and AIAttackFollowWaypointPathState. Only one of them is at work. The
        /// states of the inner machine use the structs below and `m_following`; an attack in it uses the unit's AIAttackState.
        m_hasMachine: bool, state;
        m_machine: StateMachine, state;
        m_machineIdle: AIIdleState, state;
        m_dock: AIDockState, state;
        m_guard: AIGuardMachine, state;

        m_pauseBeforeTakeoff: JetPauseBeforeTakeoffState, state;
        m_heliTakeoffOrLanding: HeliTakeoffOrLandingState, state;
        m_jetTakeoffOrLanding: JetTakeoffOrLandingState, state;
        m_reloadAmmo: JetOrHeliReloadAmmoState, state;
        /// JetOrHeliCirclingDeadAirfieldState's: in so many frames it looks again for another airfield. The original does not save it.
        m_checkAirfield: i32, state;
        m_chinookTakeoffOrLanding: ChinookTakeoffOrLandingState, state;
        m_chinookMoveToBldg: ChinookMoveToBldgState, state;
        m_ropes: Vec<RopeInfo>, state;
        /// Of HackInternetState, PackingState and UnpackingState: frames till next cash update, or till it is packed
        m_framesRemaining: u32, state;
    }
}
class!(AIStates = classes::AI_STATES, private);

saved_fields! {
    AIMoveAndTightenState { m_okToRepathTimes m_checkForPath }
    AIFollowWaypointPathState { m_groupOffset m_angle m_framesSleeping m_currentWaypoint m_priorWaypoint m_appendGoalPosition }
    AIWanderTimes { m_waitFrames m_timer }
    AIFollowPathState { m_index m_adjustFinal m_adjustFinalOverride }
    JetPauseBeforeTakeoffState { m_when m_whenTransfer m_afterburners m_resetTimer m_waitedForTaxiID }
    RopeInfo { ropeID dropStartMtx ropeSpeed ropeLen ropeLenMax nextDropTime rappellerIDs }
}

type Done = xfer::Result<()>;
const NO_STATE: xfer::Error = xfer::Error("a state that this machine does not have");

/// The class above it stands behind the version of its own, and then comes what it has itself.
fn over(xfer: &mut dyn Xfer, above: &mut AIInternalMoveToState) -> Done {
    xferVersion(xfer, 1)?;
    above.xfer(xfer)
}

impl AIStates {
    /// AIStateMachine::xfer
    pub fn xferMachine(&mut self, machine: &mut StateMachine, attack: &mut AIAttackState, xfer: &mut dyn Xfer) -> Done {
        xferVersion(xfer, 1)?;
        machine.xferWith(xfer, |state, xfer| self.xferState(state, attack, xfer))?;
        counted::<i32, _>(&mut self.m_goalPath, xfer)?;
        let mut goal = Some(self.m_goalWaypointID).filter(|id| *id != WaypointID::INVALID_WAYPOINT_ID).map(|id| id.0 as u32);
        xfer.xferPointer(Pointed::Waypoint, &mut goal)?;
        self.m_goalWaypointID = goal.map_or(WaypointID::INVALID_WAYPOINT_ID, |id| WaypointID(id as _));
        let mut hasSquad = self.m_goalSquad.is_some();
        hasSquad.xfer(xfer)?;
        if hasSquad {
            // Squad::xfer
            xferVersion(xfer, 1)?;
            counted::<u16, _>(self.m_goalSquad.get_or_insert_default(), xfer)?
        } else {
            self.m_goalSquad = None
        }
        self.m_temporaryState.xfer(xfer)?;
        if self.m_temporaryState != INVALID_STATE_ID {
            self.xferState(self.m_temporaryState, attack, xfer)?
        }
        self.m_temporaryStateFramEnd.xfer(xfer)
    }

    /// The `xfer` of the state itself
    fn xferState(&mut self, state: u32, attack: &mut AIAttackState, xfer: &mut dyn Xfer) -> Done {
        if state >= 1000 {
            return self.xferOwnState(state, xfer);
        }
        match AIStateType(state as i32) {
            AIStateType::AI_IDLE => self.m_idle.xfer(xfer),
            AIStateType::AI_MOVE_TO => self.m_moveTo.xfer(xfer),
            AIStateType::AI_MOVE_OUT_OF_THE_WAY => self.m_moveOutOfTheWay.xfer(xfer),
            AIStateType::AI_MOVE_AND_TIGHTEN | AIStateType::AI_MOVE_AWAY_FROM_REPULSORS => {
                over(xfer, &mut self.m_following)?;
                self.m_moveAndTighten.xfer(xfer)
            }
            AIStateType::AI_WANDER_IN_PLACE => {
                over(xfer, &mut self.m_following)?;
                self.m_origin.xfer(xfer)?;
                self.m_wander.xfer(xfer)
            }
            AIStateType::AI_ATTACK_MOVE_TO => {
                let version = xferVersion(xfer, 2)?;
                self.m_following.xfer(xfer)?;
                if version >= 2 {
                    self.m_attackMoveTo.m_frameToSleepUntil.xfer(xfer)?;
                    self.m_attackMoveTo.m_retryCount.xfer(xfer)?
                }
                self.m_hasMachine = true;
                self.xferAttackThenIdle(attack, xfer)
            }
            AIStateType::AI_ATTACKFOLLOW_WAYPOINT_PATH_AS_TEAM | AIStateType::AI_ATTACKFOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS => {
                xferVersion(xfer, 1)?;
                self.xferFollowWaypointPath(xfer)?;
                self.m_hasMachine = true;
                self.xferAttackThenIdle(attack, xfer)
            }
            AIStateType::AI_FOLLOW_WAYPOINT_PATH_AS_TEAM | AIStateType::AI_FOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS => self.xferFollowWaypointPath(xfer),
            AIStateType::AI_WANDER | AIStateType::AI_PANIC => {
                xferVersion(xfer, 1)?;
                self.xferFollowWaypointPath(xfer)?;
                self.m_wander.xfer(xfer)
            }
            AIStateType::AI_FOLLOW_WAYPOINT_PATH_AS_TEAM_EXACT | AIStateType::AI_FOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS_EXACT => {
                over(xfer, &mut self.m_following)?;
                self.m_lastWaypoint.xfer(xfer)
            }
            AIStateType::AI_FOLLOW_PATH | AIStateType::AI_FOLLOW_EXITPRODUCTION_PATH => self.xferFollowPath(xfer),
            AIStateType::AI_MOVE_AND_EVACUATE | AIStateType::AI_MOVE_AND_EVACUATE_AND_EXIT => {
                over(xfer, &mut self.m_following)?;
                self.m_origin.xfer(xfer)
            }
            AIStateType::AI_MOVE_AND_DELETE => {
                over(xfer, &mut self.m_following)?;
                self.m_appendGoalPosition.xfer(xfer)
            }
            AIStateType::AI_ENTER => self.xferEnter(xfer),
            AIStateType::AI_EXIT | AIStateType::AI_EXIT_INSTANTLY => {
                xferVersion(xfer, 1)?;
                self.m_entryToClear.xfer(xfer)
            }
            AIStateType::AI_ATTACK_POSITION
            | AIStateType::AI_ATTACK_OBJECT
            | AIStateType::AI_FORCE_ATTACK_OBJECT
            | AIStateType::AI_ATTACK_AND_FOLLOW_OBJECT => attack.xfer(xfer),
            AIStateType::AI_ATTACK_SQUAD => self.xferInner(xfer, |states, xfer| states.xferAttackThenIdle(attack, xfer)),
            AIStateType::AI_HUNT | AIStateType::AI_ATTACK_AREA => {
                self.xferInner(xfer, |states, xfer| states.xferAttackThenIdle(attack, xfer))?;
                self.m_nextEnemyScanTime.xfer(xfer)
            }
            AIStateType::AI_DOCK => {
                self.xferInner(xfer, Self::xferDockMachine)?;
                self.m_dock.m_usingPrecisionMovement.xfer(xfer)
            }
            AIStateType::AI_GUARD => self.xferInner(xfer, |states, xfer| states.xferGuardMachine(Guard::Place, xfer)),
            AIStateType::AI_GUARD_TUNNEL_NETWORK => self.xferInner(xfer, |states, xfer| states.xferGuardMachine(Guard::TunnelNetwork, xfer)),
            AIStateType::AI_GUARD_RETALIATE => self.xferInner(xfer, |states, xfer| states.xferGuardMachine(Guard::Retaliate, xfer)),
            AIStateType::AI_FACE_OBJECT | AIStateType::AI_FACE_POSITION => self.xferFace(xfer),
            AIStateType::AI_RAPPEL_INTO => self.m_rappel.xfer(xfer),
            AIStateType::AI_WAIT | AIStateType::AI_BUSY | AIStateType::AI_DEAD => xferVersion(xfer, 1).map(drop),
            _ => Err(NO_STATE),
        }
    }
    fn xferFollowWaypointPath(&mut self, xfer: &mut dyn Xfer) -> Done {
        over(xfer, &mut self.m_following)?;
        self.m_followWaypointPath.xfer(xfer)
    }
    fn xferFollowPath(&mut self, xfer: &mut dyn Xfer) -> Done {
        over(xfer, &mut self.m_following)?;
        self.m_followPath.xfer(xfer)
    }
    fn xferEnter(&mut self, xfer: &mut dyn Xfer) -> Done {
        over(xfer, &mut self.m_following)?;
        self.m_entryToClear.xfer(xfer)
    }
    fn xferFace(&mut self, xfer: &mut dyn Xfer) -> Done {
        xferVersion(xfer, 1)?;
        self.m_canTurnInPlace.xfer(xfer)
    }

    // ---- the machines of these states

    /// A state with a machine of its own, if it is there
    fn xferInner(&mut self, xfer: &mut dyn Xfer, machine: impl FnOnce(&mut AIStates, &mut dyn Xfer) -> Done) -> Done {
        xferVersion(xfer, 1)?;
        self.m_hasMachine.xfer(xfer)?;
        if self.m_hasMachine { machine(self, xfer) } else { Ok(()) }
    }
    /// AIAttackThenIdleStateMachine and AIAttackMoveStateMachine
    fn xferAttackThenIdle(&mut self, attack: &mut AIAttackState, xfer: &mut dyn Xfer) -> Done {
        xferVersion(xfer, 1)?;
        let (idle, moveTo, wait) = (&mut self.m_machineIdle, &mut self.m_moveTo, &mut self.m_wander.m_timer);
        self.m_machine.xferWith(xfer, |state, xfer| match AIStateType(state as i32) {
            AIStateType::AI_ATTACK_OBJECT => attack.xfer(xfer),
            AIStateType::AI_IDLE => idle.xfer(xfer),
            // AIPickUpCrateState
            AIStateType::AI_PICK_UP_CRATE => {
                over(xfer, moveTo)?;
                wait.xfer(xfer)?;
                moveTo.m_goalPosition.xfer(xfer)
            }
            _ => Err(NO_STATE),
        })
    }
    fn xferDockMachine(&mut self, xfer: &mut dyn Xfer) -> Done {
        xferVersion(xfer, 1)?;
        let (following, dock) = (&mut self.m_following, &mut self.m_dock);
        self.m_machine.xferWith(xfer, |state, xfer| match state as i32 {
            AI_DOCK_APPROACH => {
                if xferVersion(xfer, 2)? >= 2 {
                    following.xfer(xfer)
                } else {
                    Ok(())
                }
            }
            AI_DOCK_WAIT_FOR_CLEARANCE => {
                if xferVersion(xfer, 2)? >= 2 {
                    dock.m_enterFrame.xfer(xfer)
                } else {
                    Ok(())
                }
            }
            AI_DOCK_PROCESS_DOCK => xferVersion(xfer, 1).map(drop),
            AI_DOCK_ADVANCE_POSITION | AI_DOCK_MOVE_TO_ENTRY | AI_DOCK_MOVE_TO_DOCK | AI_DOCK_MOVE_TO_EXIT | AI_DOCK_MOVE_TO_RALLY => following.xfer(xfer),
            _ => Err(NO_STATE),
        })?;
        self.m_dock.m_approachPosition.xfer(xfer)
    }
    fn xferGuardMachine(&mut self, kind: Guard, xfer: &mut dyn Xfer) -> Done {
        let version = xferVersion(xfer, 2)?;
        let mut machine = std::mem::take(&mut self.m_machine);
        // Forgot this in initial implementation.  jba.
        let result = if version >= 2 { machine.xferWith(xfer, |state, xfer| self.xferGuardState(kind, state, xfer)) } else { Ok(()) };
        self.m_machine = machine;
        result?;
        let guard = &mut self.m_guard;
        if matches!(kind, Guard::Place) {
            guard.m_targetToGuard.xfer(xfer)?
        }
        guard.m_nemesisToAttack.xfer(xfer)?;
        guard.m_positionToGuard.xfer(xfer)?;
        if matches!(kind, Guard::Place) { guard.m_areaToGuard.xfer(xfer) } else { Ok(()) }
    }
    /// The three have the same numbers.
    fn xferGuardState(&mut self, kind: Guard, state: u32, xfer: &mut dyn Xfer) -> Done {
        match state as i32 {
            AI_GUARD_INNER | AI_GUARD_OUTER | AI_GUARD_ATTACK_AGGRESSOR => xferVersion(xfer, 1).map(drop),
            AI_GUARD_IDLE => {
                xferVersion(xfer, 1)?;
                self.m_guard.m_nextEnemyScanTime.xfer(xfer)
            }
            AI_GUARD_RETURN => {
                xferVersion(xfer, 1)?;
                // The other two do not save where they go.
                if matches!(kind, Guard::TunnelNetwork) {
                    self.xferEnter(xfer)?
                }
                self.m_guard.m_nextReturnScanTime.xfer(xfer)
            }
            // Only Optimized is ever in it while a game is saved.
            AI_GUARD_GET_CRATE => {
                over(xfer, &mut self.m_moveTo)?;
                self.m_wander.m_timer.xfer(xfer)?;
                self.m_moveTo.m_goalPosition.xfer(xfer)
            }
            _ => Err(NO_STATE),
        }
    }

    // ---- jets, helicopters and hackers

    fn xferOwnState(&mut self, state: u32, xfer: &mut dyn Xfer) -> Done {
        match (self.m_class, state) {
            // RETURNING_FOR_LANDING, RETURN_TO_DEAD_AIRFIELD, and JetOrHeliTaxiState: TAXI_FROM_HANGAR, TAXI_TO_TAKEOFF, TAXI_FROM_LANDING
            (aiMachine::JET | aiMachine::HELI, 1011 | 1012 | 1001 | 1003 | 1008) => self.m_following.xfer(xfer),
            // PAUSE_BEFORE_TAKEOFF. It saves nothing of the class above it.
            (aiMachine::JET, 1004) => {
                xferVersion(xfer, 1)?;
                self.m_pauseBeforeTakeoff.xfer(xfer)
            }
            // TAKING_OFF, LANDING
            (aiMachine::JET, 1005 | 1007) => self.xferFollowPath(xfer),
            (aiMachine::HELI, 1005 | 1007) => {
                xferVersion(xfer, 1)?;
                let it = &mut self.m_heliTakeoffOrLanding;
                xfer::each(&mut it.m_path, xfer)?;
                it.m_index.xfer(xfer)?;
                it.m_parkingLoc.xfer(xfer)?;
                it.m_parkingOrientation.xfer(xfer)
            }
            // TAKING_OFF_AWAIT_CLEARANCE, LANDING_AWAIT_CLEARANCE, ORIENT_FOR_PARKING_PLACE, CIRCLING_DEAD_AIRFIELD
            (aiMachine::JET | aiMachine::HELI, 1002 | 1006 | 1009 | 1013) => xferVersion(xfer, 1).map(drop),
            // RELOAD_AMMO
            (aiMachine::JET | aiMachine::HELI, 1010) => self.m_reloadAmmo.xfer(xfer),

            // TAKING_OFF, LANDING, LAND_AND_EVAC, LAND_AND_EVAC_AND_EXIT, TAKEOFF_AND_EXIT
            (aiMachine::CHINOOK, 1001 | 1002 | 1005 | 1008 | 1010) => self.m_chinookTakeoffOrLanding.xfer(xfer),
            // MOVE_TO_AND_LAND, MOVE_TO_AND_EVAC, MOVE_TO_AND_EVAC_AND_EXIT
            (aiMachine::CHINOOK, 1003 | 1004 | 1007) => self.m_following.xfer(xfer),
            // EVAC_AND_TAKEOFF, EVAC_AND_EXIT, HEAD_OFF_MAP
            (aiMachine::CHINOOK, 1006 | 1009 | 1011) => Ok(()),
            // MOVE_TO_COMBAT_DROP
            (aiMachine::CHINOOK, 1012) => self.m_chinookMoveToBldg.xfer(xfer),
            // DO_COMBAT_DROP
            (aiMachine::CHINOOK, 1013) => {
                if xferVersion(xfer, 2)? < 2 {
                    return 0i32.xfer(xfer);
                }
                counted::<i32, _>(&mut self.m_ropes, xfer)
            }
            // MOVE_TO_AND_EVAC_AND_EXIT_INIT
            (aiMachine::CHINOOK, 1014) => xferVersion(xfer, 1).map(drop),

            (aiMachine::HACK_INTERNET, 1000..=1002) => {
                xferVersion(xfer, 1)?;
                self.m_framesRemaining.xfer(xfer)
            }
            _ => Err(NO_STATE),
        }
    }
}
/// The three machines that guard
#[derive(Clone, Copy)]
enum Guard {
    Place,
    TunnelNetwork,
    Retaliate,
}

impl Snapshot for AIAttackState {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> Done {
        xferVersion(xfer, 1)?;
        self.m_isActive.xfer(xfer)?;
        self.m_originalVictimPos.xfer(xfer)?;
        if !self.m_isActive {
            return Ok(());
        }
        // AttackStateMachine::xfer
        xferVersion(xfer, 1)?;
        let mut machine = std::mem::take(&mut self.m_attackMachine);
        let result = machine.xferWith(xfer, |state, xfer| match AttackStateMachine_StateType(state as i32) {
            kind @ (AttackStateMachine_StateType::CHASE_TARGET | AttackStateMachine_StateType::APPROACH_TARGET) if self.m_canApproach => {
                let state = if kind == AttackStateMachine_StateType::CHASE_TARGET { &mut self.m_pursue } else { &mut self.m_approach };
                over(xfer, &mut state.base)?;
                state.xfer(xfer)
            }
            AttackStateMachine_StateType::AIM_AT_TARGET => {
                xferVersion(xfer, 1)?;
                self.m_canTurnInPlace.xfer(xfer)?;
                self.m_setLocomotor.xfer(xfer)
            }
            // Whoever cannot move has a state here that only fails, or goes on.
            AttackStateMachine_StateType::CHASE_TARGET | AttackStateMachine_StateType::FIRE_WEAPON => xferVersion(xfer, 1).map(drop),
            _ => Err(NO_STATE),
        });
        self.m_attackMachine = machine;
        result
    }
}
