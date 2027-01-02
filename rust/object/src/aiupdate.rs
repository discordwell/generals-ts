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
use xfer::{Saved, Snapshot, Xfer, XferMode, saved_fields, xferVersion};

pub const NO_MAX_SHOTS_LIMIT: i32 = 0x7fffffff;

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
        /// In a crowd: the number of what the order counts of who goes where, or 0
        flow: u32, state;
        /// and the ground, by its version, for which this unit is counted there
        countedIn: u32, state;
    }
}
/// The group that gives an order: how fast its slowest member is, and where its middle lies.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct GroupOrder {
    pub m_speed: Real,
    pub m_center: Coord3D,
    /// Nobody has asked yet, so nobody has worked it out: whoever takes another locomotor for this order has it by then.
    pub m_dirty: bool,
}
saved_fields! { LargeOrder { x y groupX groupY block width rank lane isWide victim depth } }
fields! {
    /// `xfer` below writes it, since a way, turrets, locomotors and states stand in its middle.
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
        /// Macro mode: until this step it has come along its way.
        m_glidedIn: u32, state;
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
        /// Not in the C++: for how many frames it has stood blocked on one spot, and where (`goesThroughWhoeverBarsIt`). Not in a saved game: behind a load the minute begins anew.
        m_wedgedFrames: u32, state;
        m_wedgedAt: Coord3D, state;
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
        /// For others, who cannot see its locomotors: LocomotorSurfaceType of all of them, and of the one that it uses
        m_surfaces: u32, state;
        m_curSurfaces: u32, state;
        /// The same of its states: AI_MOVE_OUT_OF_THE_WAY is the temporary one.
        m_isMovingOutOfTheWay: bool, state;
        m_curLocomotorSet: LocomotorSetType = LocomotorSetType::LOCOMOTORSET_INVALID, state;
        m_locomotorGoalType: AIUpdateInterface_LocoGoalType, state;
        m_locomotorGoalData: Coord3D, state;
        m_turretAI: [Option<Idx<TurretAI>>; MAX_TURRETS], state;
        /// What others may know of a turret: its own row only the unit sees.
        m_isTurretEnabled: [bool; MAX_TURRETS], state;
        /// Only saved: turrets that take turns are compiled out of the original (INTER_TURRET_DELAY).
        m_turretSyncFlag: WhichTurretType = WhichTurretType::TURRET_INVALID, state;
        m_attitude: AttitudeType = AttitudeType::AI_NORMAL, state;
        m_nextMoodCheckTime: u32, state;
        m_crateCreated: ObjectID, state;
        m_tmpInt: i32, state;
        m_largeOrder: Option<LargeOrder>, state;
        /// It stands in the queue of the path finder.
        m_isQueuedForPath: bool, state;
        /// What the states of m_stateMachine remember
        m_states: Option<Idx<AIStates>>, state;
        /// Only while it is saved or loaded
        m_rows: Option<Box<AIRows>>, derived;
        /// Object::m_group of the C++, which lasts as long as an order to all of them: who keeps to his place among them goes no faster than the slowest.
        m_group: Option<GroupOrder>, derived;

        /// What an attack remembers: its row is there always.
        m_attackState: Option<Idx<AIAttackState>>, state;
    }
}
fields! {
    /// The rows of an AI beside its own, while it is in a saved game's hands: `AIUpdateInterface::rows` brings them here and back.
    #[derive(Clone)]
    pub struct AIRows, state {
        path: Path, state;
        locomotors: LocomotorSet, state;
        turrets: [Option<TurretAI>; MAX_TURRETS], state;
        states: AIStates, state;
        attack: AIAttackState, state;
    }
}
impl AIUpdateInterface {
    /// Its other rows into its own (`true`), or back.
    pub fn rows(w: &mut Now, this: Idx<AIUpdateInterface>, isIn: bool) {
        let mut rows = w[this].m_rows.take().unwrap_or_default();
        let ai = &w[this];
        let (path, set, states, attack, turrets) = (ai.m_path, ai.m_locomotorSet, ai.m_states, ai.m_attackState, ai.m_turretAI);
        // Whatever goes one way comes back the other.
        path.into_iter().for_each(|at| std::mem::swap(&mut w[at], &mut rows.path));
        set.into_iter().for_each(|at| std::mem::swap(&mut w[at], &mut rows.locomotors));
        states.into_iter().for_each(|at| std::mem::swap(&mut w[at], &mut rows.states));
        attack.into_iter().for_each(|at| std::mem::swap(&mut w[at], &mut rows.attack));
        for (at, row) in turrets.into_iter().zip(&mut rows.turrets) {
            at.into_iter().for_each(|at| std::mem::swap(&mut w[at], row.get_or_insert_default()))
        }
        w[this].m_rows = isIn.then_some(rows);
        if !isIn {
            w[this].m_isTurretEnabled = turrets.map(|turret| turret.is_some_and(|turret| w[turret].m_enabled))
        }
    }
}
impl Snapshot for AIUpdateInterface {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let version = xferVersion(xfer, 4)?;
        self.base.xfer(xfer)?;
        let mut rows = self.m_rows.take().unwrap_or_default();
        let result = self.xferSelf(version, &mut rows, xfer);
        self.m_rows = Some(rows);
        result
    }
}
macro_rules! all {
    ($xfer:ident $me:ident $($field:ident)*) => { $($xfer.at("AIUpdateInterface", stringify!($field)); $me.$field.xfer($xfer)?;)* };
}
impl AIUpdateInterface {
    fn xferSelf(&mut self, version: u8, rows: &mut AIRows, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let isLoading = xfer.getXferMode() == XferMode::XFER_LOAD;
        if version < 4 {
            return Err(xfer::Error("a saved game of an old version of the original"));
        }
        all!(xfer self m_priorWaypointID m_currentWaypointID);
        rows.states.xferMachine(&mut self.m_stateMachine, &mut rows.attack, xfer)?;
        all!(xfer self m_isAiDead m_isRecruitable m_nextEnemyScanTime m_currentVictimID m_desiredSpeed m_lastCommandSource);
        // The second one twice, the x of the place too, in the C++ too
        self.m_guardTargetType[0].xfer(xfer)?;
        self.m_guardTargetType[1].xfer(xfer)?;
        self.m_guardTargetType[1].xfer(xfer)?;
        self.m_locationToGuard.x.xfer(xfer)?;
        all!(xfer self m_locationToGuard m_objectToGuard m_areaToGuard m_attackInfo m_waypointCount);
        let Some(queue) = usize::try_from(self.m_waypointCount).ok().and_then(|count| self.m_waypointQueue.get_mut(..count)) else {
            return Err(xfer::Error("SC_INVALID_DATA"));
        };
        queue.iter_mut().try_for_each(|pos| pos.xfer(xfer))?;
        all!(xfer self m_waypointIndex m_executingWaypointQueue m_completedWaypoint m_waitingForPath m_hasPath);
        if self.m_hasPath {
            rows.path.xfer(xfer)?
        }
        all!(xfer self m_requestedVictimID m_requestedDestination m_requestedDestination2 m_ignoreObstacleID m_pathExtraDistance m_pathfindGoalCell m_pathfindCurCell m_ignoreCollisionsUntil m_queueForPathFrame);
        all!(xfer self m_finalPosition m_doFinalPosition m_isAttackPath m_isFinalGoal m_isApproachPath m_isSafePath m_movementComplete m_isSafePath m_upgradedLocomotors m_canPathThroughUnits);
        all!(xfer self m_randomlyOffsetMoodCheck m_repulsor1 m_repulsor2 m_moveOutOfWay1 m_moveOutOfWay2);

        // LocomotorSet::xferSelfAndCurLocoPtr
        let set = &mut rows.locomotors;
        set.xfer(xfer)?;
        let mut current = self.m_curLocomotor.and_then(|at| set.m_locomotors.get(at as usize)).map_or(LocomotorTemplateRef::NONE, |it| it.m_template);
        current.xfer(xfer)?;
        if isLoading {
            self.m_curLocomotor = set.m_locomotors.iter().position(|it| it.m_template == current).map(|at| at as u32);
            if current.is_some() && self.m_curLocomotor.is_none() {
                return Err(xfer::Error("XFER_UNKNOWN_STRING"));
            }
        }

        all!(xfer self m_curLocomotorSet m_locomotorGoalType m_locomotorGoalData);
        // Which turrets there are says the module's data, so the file does not.
        rows.turrets.iter_mut().flatten().try_for_each(|turret| turret.xfer(xfer))?;
        all!(xfer self m_turretSyncFlag m_attitude m_nextMoodCheckTime m_crateCreated);
        if xfer.isLargeBattle() {
            let mut hasOrder = self.m_largeOrder.is_some();
            hasOrder.xfer(xfer)?;
            match hasOrder {
                true => self.m_largeOrder.get_or_insert_default().xfer(xfer)?,
                false => self.m_largeOrder = None,
            }
        }
        Ok(())
    }
}
impl AIUpdateInterface {
    pub fn setLocomotorGoalPositionOnPath(&mut self) {
        self.m_locomotorGoalType = AIUpdateInterface_LocoGoalType::POSITION_ON_PATH;
        self.m_locomotorGoalData = Coord3D::default()
    }
    pub fn setLocomotorGoalPositionExplicit(&mut self, newPos: &Coord3D) {
        self.m_locomotorGoalType = AIUpdateInterface_LocoGoalType::POSITION_EXPLICIT;
        self.m_locomotorGoalData = *newPos
    }
    pub fn setLocomotorGoalOrientation(&mut self, angle: Real) {
        self.m_locomotorGoalType = AIUpdateInterface_LocoGoalType::ANGLE;
        self.m_locomotorGoalData.x = angle
    }
    pub fn setLocomotorGoalNone(&mut self) {
        self.m_locomotorGoalType = AIUpdateInterface_LocoGoalType::NONE
    }
    /// This is used by the internal move to state to indicate that a move started.
    pub fn friend_startingMove(&mut self) {
        self.m_movementComplete = false; // we aren't finished moving.
        self.m_isMoving = true;
        self.setUnblocked()
    }
    /// This is used by the internal move to state to indicate that a move completed.
    pub fn friend_endingMove(&mut self) {
        self.m_movementComplete = true;
        self.m_isMoving = false
    }
    pub fn setUnblocked(&mut self) {
        self.m_blockedFrames = 0;
        self.m_isBlockedAndStuck = false
    }
    pub fn setFinalPosition(&mut self, pos: &Coord3D) {
        self.m_finalPosition = *pos;
        self.m_doFinalPosition = false
    }
    pub fn setCanPathThroughUnits(&mut self, canPath: bool) {
        self.m_canPathThroughUnits = canPath;
        if canPath {
            self.m_isBlockedAndStuck = false
        }
    }
    pub fn clearMoveOutOfWay(&mut self) {
        (self.m_moveOutOfWay1, self.m_moveOutOfWay2) = (ObjectID::INVALID_ID, ObjectID::INVALID_ID)
    }
    /// What he has made by killing somebody, if it does him good. A fault of the original: it clears the number before it looks for the crate, and so never finds one.
    pub fn checkForCrateToPickup(w: &mut W, this: Mine<AIUpdateInterface>) -> Option<Obj> {
        let id = std::mem::replace(&mut w[this].m_crateCreated, ObjectID::INVALID_ID);
        let found = if w.isOptimized() { w.findObjectByID(id) } else { None }?;
        Object::wouldLikeToCollideWith(w, found, w.me().idx(), CrateKind::ANY).then_some(found)
    }
    pub fn getCurrentStateID(&self) -> u32 {
        self.m_stateMachine.m_currentState
    }
    /// LocomotorSet::getValidSurfaces of somebody else: on what he can go with the locomotors that he has now
    pub fn getValidSurfaces(w: &W, this: Idx<AIUpdateInterface>) -> u32 {
        let set = data::<AIUpdateModuleData>(w, this).getLocomotorSet(w[this].m_curLocomotorSet);
        set.map_or(0, |all| all.iter().fold(0, |surfaces, it| surfaces | rules(w).TheLocomotorStore[*it].m_surfaces))
    }
    pub fn isInState(&self, state: AIStateType) -> bool {
        self.m_stateMachine.m_currentState == state.0 as u32
    }
    /// Who strikes back for a friend, and who guards a tunnel: in the C++ these two states do not say that there is an attack inside them (isAttack), so he does not count as attacking.
    pub fn hidesItsAttack(&self) -> bool {
        self.isInState(AIStateType::AI_GUARD_RETALIATE) || self.isInState(AIStateType::AI_GUARD_TUNNEL_NETWORK)
    }
}
class!(AIUpdateInterface = classes::AI_UPDATE_INTERFACE, shared, open, is UpdateModule BehaviorModule);

/// AICommandParms: an order to an AI, with all that one can say in it.
#[derive(Clone, Default)]
pub struct AICommandParms {
    pub m_cmd: AICommandType,
    pub m_cmdSource: CommandSourceType,
    pub m_pos: Coord3D,
    pub m_obj: Option<Obj>,
    pub m_otherObj: Option<Obj>,
    pub m_team: Option<Idx<Team>>,
    pub m_coords: Vec<Coord3D>,
    pub m_waypoint: WaypointID,
    pub m_polygon: PolygonTriggerRef,
    /// misc usage
    pub m_intValue: i32,
    pub m_damage: DamageInfo,
    pub m_commandButton: CommandButtonRef,
}
impl AICommandParms {
    pub fn new(m_cmd: AICommandType, m_cmdSource: CommandSourceType) -> AICommandParms {
        AICommandParms { m_cmd, m_cmdSource, m_waypoint: WaypointID::INVALID_WAYPOINT_ID, ..Default::default() }
    }
}

fn aiClass(w: &W, ai: Idx<AIUpdateInterface>) -> &'static AIInterface {
    w.the::<ModuleClasses>().get(ai.class()).ai.unwrap_or_else(|| panic!("{ai:?} is no AI"))
}
virtuals! {
    /// The virtual functions of AIUpdateInterface: what jets, dozers, trucks and so on do in another way than all. `AIUpdateInterface::AI` in the crate `ai` has what all do.
    pub struct AIInterface by aiClass;
    /// makeStateMachine: the states that it can be in
    fn getMachine(w: &W, this: Idx<AIUpdateInterface>) -> &'static Machine<AIUpdateInterface>;
    fn aiDoCommand(w: &mut W, this: Mine<AIUpdateInterface>, parms: &AICommandParms);
    fn isIdle(w: &W, this: Idx<AIUpdateInterface>) -> bool;
    fn isAllowedToRespondToAiCommands(w: &W, this: Idx<AIUpdateInterface>, parms: &AICommandParms) -> bool;
    fn isAllowedToAdjustDestination(w: &W, this: Idx<AIUpdateInterface>) -> bool;
    fn isAllowedToMoveAwayFromUnit(w: &W, this: Idx<AIUpdateInterface>) -> bool;
    fn getTreatAsAircraftForLocoDistToGoal(w: &W, this: Mine<AIUpdateInterface>) -> bool;
    fn getBuildingToNotPathAround(w: &W, this: Idx<AIUpdateInterface>) -> ObjectID;
    fn chooseLocomotorSet(w: &mut W, this: Mine<AIUpdateInterface>, wst: LocomotorSetType) -> bool;
    /// Does it want to hear of `addTargeter`?
    fn countsTargeters(w: &W, this: Idx<AIUpdateInterface>) -> bool;
    fn addTargeter(w: &mut W, this: Mine<AIUpdateInterface>, id: ObjectID, add: bool);
    fn getAiFreeToExit(w: &W, this: Idx<AIUpdateInterface>, exiter: Obj) -> AIFreeToExitType;
    /// A jet that has just rolled: who aims at it does not get to shoot yet.
    fn isTemporarilyPreventingAimSuccess(w: &W, this: Idx<AIUpdateInterface>) -> bool;
    /// Where a shot goes that is meant for it while it rolls
    fn getSneakyTargetingOffset(w: &W, this: Idx<AIUpdateInterface>) -> Option<Coord3D>;
    /// Whether it rolls or walks, and does not fly or hover
    fn isDoingGroundMovement(w: &W, this: Idx<AIUpdateInterface>) -> bool;
    /// It has nowhere to go. A jet on the runway goes straight on.
    fn setLocomotorGoalNone(w: &mut W, this: Mine<AIUpdateInterface>);
    /// Whom it attacks is dead, or cannot be attacked any more.
    fn notifyVictimIsDead(w: &mut W, this: Mine<AIUpdateInterface>);
}

fields! {
    /// AIAttackState: a state that encloses a machine of its own. The original makes the machine when an attack begins and deletes it when it ends; here a unit keeps the rows, so no turn has to make one.
    #[derive(Clone)]
    pub struct AIAttackState, state {
        /// The machine is there, for the C++.
        m_isActive: bool, state;
        m_attackMachine: StateMachine, state;
        /// Its step: from here on the original's frames are counted.
        m_beganIn: u32, state;
        m_victimTeam: Option<Idx<Team>>, state;
        m_originalVictimPos: Coord3D, state;
        m_isAttackingObject: bool = true, state;
        m_isForceAttacking: bool, state;
        /// Follow the victim until it dies
        m_follow: bool, state;
        m_lockedWeaponOnEnter: Option<Idx<Weapon>>, state;
        /// AIAttackAimAtTargetState's
        m_canTurnInPlace: bool, state;
        m_setLocomotor: bool, state;
        /// By its kinds, when it is made: whether CHASE_TARGET and APPROACH_TARGET are states that move it. Of what is immobile, or rides on somebody, they are not.
        m_canApproach: bool = true, state;
        m_approach: AIAttackApproachTargetState, state;
        /// CHASE_TARGET's
        m_pursue: AIAttackApproachTargetState, state;
    }
}
fields! {
    /// AIAttackApproachTargetState and AIAttackPursueTargetState. Each has a goal of its own, and who comes back to one finds there what he left.
    #[derive(Clone)]
    pub struct AIAttackApproachTargetState : AIInternalMoveToState, state {
        /// Where we think our victim is
        m_prevVictimPos: Coord3D, state;
        /// When we last computed an approach goal
        m_approachTimestamp: u32, state;
        /// If true, follow object until it dies
        m_follow: bool, state;
        /// If false, attacking position
        m_isAttackingObject: bool, state;
        /// If true, we check and stop as soon we can fire.  Used when we have to path to the object instead of to a firing position.
        m_stopIfInRange: bool, state;
        /// If true, we can attack other units along the way.
        m_isInitialApproach: bool = true, state;
    }
}
saved_fields! { AIAttackApproachTargetState { m_prevVictimPos m_approachTimestamp m_follow m_isAttackingObject m_stopIfInRange m_isInitialApproach } }
class!(AIAttackState = classes::AI_ATTACK_STATE, private);
