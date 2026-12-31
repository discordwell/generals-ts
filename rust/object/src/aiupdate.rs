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

//! Translated to Rust and changed: AIUpdate.h: what a unit has that thinks. What it does is in the crate `ai`.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, ICoord2D};
use xfer::{Snapshot, Xfer};

pub const MAX_WAYPOINTS: usize = AIUpdateInterface_MAX_WAYPOINTS as usize;
pub const MAX_TURRETS: usize = WhichTurretType::MAX_TURRETS.0 as usize;
pub const FAST_AS_POSSIBLE: Real = 999999.0;

fields! {
    /// In a large battle: what the last order to a group has given this unit
    #[derive(Clone)]
    pub struct LargeOrder, state {
        /// Its place
        x: Real, state;
        y: Real, state;
        groupX: Real, state;
        groupY: Real, state;
        block: i32, state;
        width: i32, state;
        rank: i32 = -1, state;
        lane: i32, state;
        isWide: bool, state;
        victim: ObjectID, state;
        depth: i32, state;
    }
}
fields! {
    /// In the order of the saved game, which `ai` writes, since a way, turrets and locomotors stand in its middle.
    #[derive(Clone)]
    pub struct AIUpdateInterface : UpdateModule, state {
        m_priorWaypointID: u32 = 0xfacade, state;
        m_currentWaypointID: u32 = 0xfacade, state;
        m_stateMachine: StateMachine, state;
        m_isAiDead: bool, state;
        /// Things default to being recruitable.
        m_isRecruitable: bool = true, state;
        m_nextEnemyScanTime: u32, state;
        m_currentVictimID: ObjectID, state;
        m_desiredSpeed: Real = FAST_AS_POSSIBLE, state;
        m_lastCommandSource: CommandSourceType = CommandSourceType::CMD_FROM_AI, state;
        m_guardMode: GuardMode, state;
        m_guardTargetType: [GuardTargetType; 2] = [GuardTargetType::GUARDTARGET_NONE; 2], state;
        m_locationToGuard: Coord3D, state;
        m_objectToGuard: ObjectID, state;
        m_areaToGuard: PolygonTriggerRef, state;
        m_attackInfo: AttackPriorityInfoRef, state;
        m_waypointCount: i32, state;
        m_waypointQueue: [Coord3D; MAX_WAYPOINTS], state;
        m_waypointIndex: i32, state;
        m_executingWaypointQueue: bool, state;
        m_completedWaypoint: WaypointID = WaypointID::INVALID_WAYPOINT_ID, state;
        m_waitingForPath: bool, state;
        /// m_path is there: its row below is there always.
        m_hasPath: bool, state;
        m_path: Option<Idx<Path>>, state;
        m_requestedVictimID: ObjectID, state;
        m_requestedDestination: Coord3D, state;
        m_requestedDestination2: Coord3D, state;
        m_pathTimestamp: u32, state;
        m_ignoreObstacleID: ObjectID, state;
        m_pathExtraDistance: Real, state;
        m_pathfindGoalCell: ICoord2D = ICoord2D { x: -1, y: -1 }, state;
        m_pathfindCurCell: ICoord2D = ICoord2D { x: -1, y: -1 }, state;
        m_blockedFrames: i32, state;
        m_curMaxBlockedSpeed: Real, state;
        m_bumpSpeedLimit: Real = FAST_AS_POSSIBLE, state;
        m_ignoreCollisionsUntil: u32, state;
        m_queueForPathFrame: u32, state;
        m_finalPosition: Coord3D, state;
        /// Only saved: the original moves on to m_finalPosition while this is true, and nothing ever makes it true.
        m_doFinalPosition: bool, state;
        m_isAttackPath: bool, state;
        m_isFinalGoal: bool, state;
        m_isApproachPath: bool, state;
        m_isSafePath: bool, state;
        m_movementComplete: bool, state;
        m_isMoving: bool, state;
        m_isBlocked: bool, state;
        m_isBlockedAndStuck: bool, state;
        m_upgradedLocomotors: bool, state;
        m_canPathThroughUnits: bool, state;
        m_randomlyOffsetMoodCheck: bool, state;
        m_allowedToChase: bool, state;
        m_isInUpdate: bool, state;
        m_fixLocoInPostProcess: bool, state;
        m_repulsor1: ObjectID, state;
        m_repulsor2: ObjectID, state;
        m_nextGoalPathIndex: i32 = -1, state;
        m_moveOutOfWay1: ObjectID, state;
        m_moveOutOfWay2: ObjectID, state;
        m_locomotorSet: Option<Idx<LocomotorSet>>, state;
        /// Which one of the set
        m_curLocomotor: Option<u32>, state;
        m_curLocomotorSet: LocomotorSetType = LocomotorSetType::LOCOMOTORSET_INVALID, state;
        m_locomotorGoalType: AIUpdateInterface_LocoGoalType, state;
        m_locomotorGoalData: Coord3D, state;
        m_turretAI: [Option<Idx<TurretAI>>; MAX_TURRETS], state;
        /// Only saved: turrets that take turns are compiled out of the original (INTER_TURRET_DELAY).
        m_turretSyncFlag: WhichTurretType = WhichTurretType::TURRET_INVALID, state;
        m_attitude: AttitudeType = AttitudeType::AI_NORMAL, state;
        m_nextMoodCheckTime: u32, state;
        m_crateCreated: ObjectID, state;
        m_tmpInt: i32, state;
        m_largeOrder: Option<LargeOrder>, state;

        // While there are no locomotors and no states but one, these stand for m_stateMachine's goal, for m_locomotorGoalData and for what a locomotor and a target are asked.
        m_goalObjectID: ObjectID, state;
        m_locomotorGoalAngle: Option<Real>, state;
        m_locomotorGoalPosition: Option<Coord3D>, state;
        m_canTurnInPlace: bool, state;
        m_targeters: u32, state;
        /// What it does now, while there are no states but these
        m_attackState: Option<Idx<AIAttackState>>, state;
    }
}
impl Snapshot for AIUpdateInterface {
    fn xfer(&mut self, _: &mut dyn Xfer) -> xfer::Result<()> {
        Err(xfer::Error("AIUpdateInterface"))
    }
}
class!(AIUpdateInterface = classes::AI_UPDATE_INTERFACE, shared, open, is UpdateModule BehaviorModule);

fields! {
    /// AIAttackState: a state that encloses a machine of its own. The original makes the machine when an attack begins and deletes it when it ends; here a unit keeps the rows, so no turn has to make one.
    #[derive(Clone)]
    pub struct AIAttackState, state {
        /// The machine is there, for the C++.
        m_isActive: bool, state;
        m_attackMachine: StateMachine, state;
        m_victimTeam: Option<Idx<Team>>, state;
        m_originalVictimPos: Coord3D, state;
        m_isAttackingObject: bool = true, state;
        m_isForceAttacking: bool, state;
        /// AIAttackAimAtTargetState's
        m_canTurnInPlace: bool, state;
        m_setLocomotor: bool, state;
    }
}
class!(AIAttackState = classes::AI_ATTACK_STATE, private);
