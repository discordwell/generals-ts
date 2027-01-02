// The fallback: people play these rules in rust/ai/src/aistatemachine.rs. Change them there. AGENTS.md beside this file says what may change here.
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

// Translated to TypeScript and changed: GameLogic/AIStateMachine.h and GameLogic/AI/AIStates.cpp.

import {
  AIAttackApproachTargetState_MIN_RECOMPUTE_TIME, AIAttackAreaState_ENEMY_SCAN_RATE, AIAttackMoveToState_ATTACK_CLOSE_ENOUGH_CELLS, AIAttackMoveToState_ATTACK_RETRY_COUNT,
  AIAttackPursueTargetState_MIN_RECOMPUTE_TIME, AIDockMachine, AIFreeToExitType, AIGuardMachine, AIGuardRetaliateMachine, AIHuntState_ENEMY_SCAN_RATE,
  AIIdleState_AIIdleTargetingType, AIInternalMoveToState_MIN_REPATH_TIME, AIStateType, AITNGuardMachine, AI_CAN_ATTACK, AI_GUARD_RETURN, AbleToAttackType,
  AttackStateMachine_StateType, AudioHandleSpecialValues, BodyDamageType, CONVERT_SLEEP_TO_CONTINUE, CanAttackResult, CanEnterType, CommandSourceType, ContinueState, Coord2D,
  Coord3D, Cos, DisabledType, DistanceCalculationType, EXIT_MACHINE_WITH_FAILURE, ExitDoorType, FAST_AS_POSSIBLE, FXList, FailureState, FindPositionOptions, FormationID, G,
  GameDifficulty, GameLogicRandomValue, GameLogicRandomValueReal, GeometryType, GuardTargetType, HUGE_DIST, INVALID_STATE_ID, IS_CONDITION_WORSE, KindOfType,
  LOGICFRAMES_PER_SECOND, Large, LocomotorSetType, MAKE_MODELCONDITION_MASK, MAKE_OBJECT_STATUS_MASK, ModelConditionFlagType, ModelConditionFlags, MoodActionAdjustment, MoodMatrixAction,
  MoodMatrixParameters, NO_MAX_SHOTS_LIMIT, Object, ObjectEnterExitType, ObjectID, ObjectStatusTypes, PATHFIND_CELL_SIZE, PATHFIND_CELL_SIZE_F, PI, PartitionFilterAcceptOnSquad,
  PartitionFilterPolygonTrigger, PartitionFilterPossibleToAttack, PartitionFilterSameMapStatus, PartitionFilterSamePlayer, PathfindCell_CellType, PathfindLayerEnum, PlayerType, type AIUpdateInterface,
  REAL_TO_INT, REAL_TO_INT_FLOOR, RTS, Region3D, Relationship, STATE_SLEEP, IS_STATE_SLEEP, Sin, Squad, State, StateConditionInfo, StateExitType, StateMachine, StateReturnType, Team, Waypoint,
  WaypointID, Weapon, WeaponChoiceCriteria, WeaponLockType, WeaponSlotType, WeaponStatus, WhichTurretType, Xfer, XferMode, XferType, ref, refTo, sqr, Pro, leaveWalls, isClearing, getVictimAntiMask,
} from './all.ts'

const fround = Math.fround

export class AIStateMachine extends StateMachine {
  m_goalPath: Coord3D[] = []
  m_goalWaypoint: Waypoint | null = null
  m_goalSquad: Squad | null = null
  /** A temporary state to run for a while (usually AI_MOVE_OUT_OF_THE_WAY). It doesn't clear or reset the state machine, so that goes back to what it was doing. */
  m_temporaryState: State | null = null
  m_temporaryStateFramEnd: number = 0

  constructor(owner: Object | null, name: string) {
    super(owner, name)
    const S = AIStateType

    // order matters: first state is the default state.
    this.defineState(S.AI_IDLE, new AIIdleState(this, AIIdleState_AIIdleTargetingType.LOOK_FOR_TARGETS), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_MOVE_TO, new AIMoveToState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_MOVE_OUT_OF_THE_WAY, new AIMoveOutOfTheWayState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_MOVE_AND_TIGHTEN, new AIMoveAndTightenState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_MOVE_AWAY_FROM_REPULSORS, new AIMoveAwayFromRepulsorsState(this), S.AI_WANDER_IN_PLACE, S.AI_WANDER_IN_PLACE)
    this.defineState(S.AI_WANDER_IN_PLACE, new AIWanderInPlaceState(this), S.AI_MOVE_AWAY_FROM_REPULSORS, S.AI_MOVE_AWAY_FROM_REPULSORS)
    this.defineState(S.AI_ATTACK_MOVE_TO, new AIAttackMoveToState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_ATTACKFOLLOW_WAYPOINT_PATH_AS_TEAM, new AIAttackFollowWaypointPathState(this, true), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_ATTACKFOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS, new AIAttackFollowWaypointPathState(this, false), S.AI_IDLE, S.AI_IDLE)

    this.defineState(S.AI_FOLLOW_WAYPOINT_PATH_AS_TEAM, new AIFollowWaypointPathState(this, true), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_FOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS, new AIFollowWaypointPathState(this, false), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_FOLLOW_WAYPOINT_PATH_AS_TEAM_EXACT, new AIFollowWaypointPathExactState(this, true), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_FOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS_EXACT, new AIFollowWaypointPathExactState(this, false), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_FOLLOW_PATH, new AIFollowPathState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_FOLLOW_EXITPRODUCTION_PATH, new AIFollowPathState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_MOVE_AND_EVACUATE, new AIMoveAndEvacuateState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_MOVE_AND_EVACUATE_AND_EXIT, new AIMoveAndEvacuateState(this), S.AI_MOVE_AND_DELETE, S.AI_MOVE_AND_DELETE)
    this.defineState(S.AI_MOVE_AND_DELETE, new AIMoveAndDeleteState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_WAIT, new AIWaitState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_ATTACK_POSITION, new AIAttackState(this, false, false, false, null), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_ATTACK_OBJECT, new AIAttackState(this, false, true, false, null), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_FORCE_ATTACK_OBJECT, new AIAttackState(this, false, true, true, null), S.AI_IDLE, S.AI_IDLE)

    this.defineState(S.AI_ATTACK_AND_FOLLOW_OBJECT, new AIAttackState(this, true, true, false, null), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_ATTACK_SQUAD, new AIAttackSquadState(this, null), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_WANDER, new AIWanderState(this), S.AI_IDLE, S.AI_MOVE_AWAY_FROM_REPULSORS)
    this.defineState(S.AI_PANIC, new AIPanicState(this), S.AI_IDLE, S.AI_MOVE_AWAY_FROM_REPULSORS)
    this.defineState(S.AI_DEAD, new AIDeadState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_DOCK, new AIDockState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_ENTER, new AIEnterState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_EXIT, new AIExitState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_EXIT_INSTANTLY, new AIExitInstantlyState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_GUARD, new AIGuardState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_GUARD_TUNNEL_NETWORK, new AITunnelNetworkGuardState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_GUARD_RETALIATE, new AIGuardRetaliateState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_HUNT, new AIHuntState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_ATTACK_AREA, new AIAttackAreaState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_FACE_OBJECT, new AIFaceState(this, true), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_FACE_POSITION, new AIFaceState(this, false), S.AI_IDLE, S.AI_IDLE)

    this.defineState(S.AI_RAPPEL_INTO, new AIRappelState(this), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_BUSY, new AIBusyState(this), S.AI_IDLE, S.AI_IDLE)
  }

  override destroy(): void {
    if (this.m_goalSquad) this.m_goalSquad.destroy()
    super.destroy()
  }

  override clear(): void {
    super.clear()
    if (Pro.repairs) {
      // A closed fault: whoever has to get out of a burning car while he attacks runs to his victim first.
      this.m_temporaryState?.onExit(StateExitType.EXIT_RESET)
      this.m_temporaryState = null
    }
    this.m_goalPath.length = 0
    this.m_goalWaypoint = null
    this.m_goalSquad = null

    const ai = this.getOwner()!.getAI()
    if (ai) ai.friend_notifyStateMachineChanged()
  }

  override setState(newStateID: number): StateReturnType {
    const oldID = this.getCurrentStateID()
    const tmp = super.setState(newStateID)

    const ai = this.getOwner()!.getAI()
    if (ai && oldID !== newStateID) ai.friend_notifyStateMachineChanged()

    return tmp
  }

  /** Define a simple path */
  setGoalPath(path: Coord3D[] | null): void {
    this.m_goalPath = path!.map(pos => pos.clone())
  }

  /** Add a point to a simple path */
  addToGoalPath(pathPoint: Coord3D | null): void {
    if (this.m_goalPath.length === 0) {
      this.m_goalPath.push(pathPoint!.clone())
    } else {
      const finalPoint = this.m_goalPath[this.m_goalPath.length - 1]!
      if (!finalPoint.equals(pathPoint!)) this.m_goalPath.push(pathPoint!.clone())
    }
  }

  /** Return path position at index "i" */
  getGoalPathPosition(i: number): Coord3D | null {
    if (i < 0 || i >= this.m_goalPath.length) return null

    return this.m_goalPath[i]!
  }

  getGoalPathSize(): number {
    return this.m_goalPath.length
  }

  /** Set the current goal waypoint. If we reach this waypoint and there are connections to further points, continue on. */
  setGoalWaypoint(way: Waypoint | null): void {
    this.m_goalWaypoint = way
  }

  getGoalWaypoint(): Waypoint | null {
    return this.m_goalWaypoint
  }

  setGoalTeam(team: Team | null): void {
    if (this.m_goalSquad === null) this.m_goalSquad = new Squad()

    this.m_goalSquad.squadFromTeam(team, true)
  }

  getGoalSquad(): Squad | null {
    return this.m_goalSquad
  }

  /** Change the temporary state of the machine, and number of frames limit. */
  setTemporaryState(newStateID: number, frameLimitCoount: number): StateReturnType {
    // extract the state associated with the given ID
    const newState = this.internalGetState(newStateID)
    if (this.m_temporaryState) {
      this.m_temporaryState.onExit(StateExitType.EXIT_RESET)
      this.m_temporaryState = null
    }
    if (newState) {
      this.m_temporaryState = newState
      const ret = newState.onEnter()
      if (ret !== StateReturnType.STATE_CONTINUE) {
        this.m_temporaryState.onExit(StateExitType.EXIT_NORMAL)
        this.m_temporaryState = null
        return ret
      }
      const FRAME_COUNT_MAX = 60 * LOGICFRAMES_PER_SECOND
      if (frameLimitCoount > FRAME_COUNT_MAX) frameLimitCoount = FRAME_COUNT_MAX
      this.m_temporaryStateFramEnd = (G.TheGameLogic!.getFrame() + frameLimitCoount) >>> 0
      return ret
    }
    return StateReturnType.STATE_FAILURE
  }

  getTemporaryState(): number {
    return this.m_temporaryState ? this.m_temporaryState.getID() : INVALID_STATE_ID
  }

  /** Run one step of the machine */
  override updateStateMachine(): StateReturnType {
    this.Add_Ref()
    const temporaryState = this.m_temporaryState
    if (temporaryState) {
      // execute this state
      let status = temporaryState.update()
      if (this.m_temporaryState !== temporaryState) {
        // The reference's repair: the update has ended this state itself, or put another one into its place. The original ends whatever is there now.
        if (this.m_temporaryState !== null) {
          this.Release_Ref()
          return StateReturnType.STATE_CONTINUE
        }
      } else {
        if (this.m_temporaryStateFramEnd < G.TheGameLogic!.getFrame()) {
          // ran out of time.
          if (status === StateReturnType.STATE_CONTINUE) status = StateReturnType.STATE_SUCCESS
        }
        if (status === StateReturnType.STATE_CONTINUE) {
          this.Release_Ref()
          return status
        }
        temporaryState.onExit(StateExitType.EXIT_NORMAL)
        this.m_temporaryState = null
      }
    }
    const retType = super.updateStateMachine()
    this.Release_Ref()
    return retType
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)

    // extend base class
    super.xfer(xfer)

    const count = ref(this.m_goalPath.length)
    xfer.xferInt(count)
    for (let i = 0; i < count.value; i++) {
      const pos = new Coord3D()
      if (xfer.getXferMode() !== XferMode.XFER_LOAD) pos.set(this.m_goalPath[i]!)
      xfer.xferCoord3D(pos)
      if (xfer.getXferMode() === XferMode.XFER_LOAD) this.m_goalPath.push(pos)
    }

    const waypointName = ref('')
    if (this.m_goalWaypoint) waypointName.value = this.m_goalWaypoint.getName()
    xfer.xferAsciiString(waypointName)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      if (waypointName.value !== '') this.m_goalWaypoint = G.TheTerrainLogic!.getWaypointByName(waypointName.value)
    }
    const hasSquad = ref(this.m_goalSquad !== null)
    xfer.xferBool(hasSquad)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      if (hasSquad.value && this.m_goalSquad === null) this.m_goalSquad = new Squad()
    }
    if (hasSquad.value) xfer.xferSnapshot(this.m_goalSquad)

    const id = ref<number>(INVALID_STATE_ID)
    if (this.m_temporaryState) id.value = this.m_temporaryState.getID()
    xfer.xferUnsignedInt(id)
    if (xfer.getXferMode() === XferMode.XFER_LOAD && id.value !== INVALID_STATE_ID) this.m_temporaryState = this.internalGetState(id.value)
    if (this.m_temporaryState !== null) xfer.xferSnapshot(this.m_temporaryState)

    xfer.xferUnsignedInt(refTo(this, 'm_temporaryStateFramEnd'))
  }
}

// The conditions of AttackStateMachine. They use the CONTINUE mode (not NEW) since we already have acquired the target.
const objectConditionsNormal = [
  new StateConditionInfo(outOfWeaponRangeObject, AttackStateMachine_StateType.CHASE_TARGET, null),
  new StateConditionInfo(wantToSquishTarget, AttackStateMachine_StateType.CHASE_TARGET, null),
  new StateConditionInfo(cannotPossiblyAttackObject, EXIT_MACHINE_WITH_FAILURE, AbleToAttackType.ATTACK_CONTINUED_TARGET),
]
const objectConditionsForced = [
  new StateConditionInfo(outOfWeaponRangeObject, AttackStateMachine_StateType.CHASE_TARGET, null),
  new StateConditionInfo(cannotPossiblyAttackObject, EXIT_MACHINE_WITH_FAILURE, AbleToAttackType.ATTACK_CONTINUED_TARGET_FORCED),
  new StateConditionInfo(wantToSquishTarget, AttackStateMachine_StateType.CHASE_TARGET, null),
]
const positionConditions = [new StateConditionInfo(outOfWeaponRangePosition, AttackStateMachine_StateType.CHASE_TARGET, null)]
const portableStructureChaseConditions = [new StateConditionInfo(inWeaponRangeObject, AttackStateMachine_StateType.AIM_AT_TARGET, null)]

export class AttackStateMachine extends StateMachine {
  constructor(owner: Object | null, att: AIAttackState | null, name: string, follow: boolean, attackingObject: boolean, forceAttacking: boolean) {
    super(owner, name)
    const obj = owner!
    const S = AttackStateMachine_StateType
    const objectConditions = forceAttacking ? objectConditionsForced : objectConditionsNormal

    // order matters: first state is the default state.
    // The default is Aim rather than Approach so things that cannot move will be able to shoot
    // things that are in range. Things that cannot move will automatically FAILURE on approach state.

    // This state will succeed when we are aiming a useful weapon at the victim, and fail if the victim is dead.
    // (Exception: if the weapon is on a turret, we don't leave this state unless we get out of range.)
    this.defineState(S.AIM_AT_TARGET, new AIAttackAimAtTargetState(this, attackingObject, forceAttacking), S.FIRE_WEAPON, EXIT_MACHINE_WITH_FAILURE, attackingObject ? objectConditions : positionConditions)

    // Note that the fire state succeeds iff it is able to fire... it will "fail" if unable to fire.
    // However, it may be unable to fire because the target object is already dead.
    this.defineState(S.FIRE_WEAPON, new AIAttackFireWeaponState(this, att), S.AIM_AT_TARGET, S.AIM_AT_TARGET, attackingObject ? objectConditions : positionConditions)

    if (obj.isKindOf(KindOfType.KINDOF_IMMOBILE) === false) {
      if (obj.isKindOf(KindOfType.KINDOF_PORTABLE_STRUCTURE) && obj.isKindOf(KindOfType.KINDOF_CAN_ATTACK)) {
        // we're a rider on a mobile object, so we can't control our motion. just make bogus states that always fall back into "aim".
        this.defineState(S.CHASE_TARGET, new ContinueState(this), EXIT_MACHINE_WITH_FAILURE, EXIT_MACHINE_WITH_FAILURE, portableStructureChaseConditions)
      } else if (attackingObject) {
        // This state will pursue a target that is moving away from it. If it is not moving away, it will drop into the AIAttackApproachTarget state.
        this.defineState(S.CHASE_TARGET, new AIAttackPursueTargetState(this, follow, attackingObject, forceAttacking), S.APPROACH_TARGET, S.APPROACH_TARGET)

        // This state will succeed when we have a useful weapon within range of victim, and fail if the victim is dead
        this.defineState(S.APPROACH_TARGET, new AIAttackApproachTargetState(this, follow, attackingObject, forceAttacking), S.AIM_AT_TARGET, EXIT_MACHINE_WITH_FAILURE)
      } else {
        this.defineState(S.CHASE_TARGET, new AIAttackApproachTargetState(this, follow, attackingObject, forceAttacking), S.AIM_AT_TARGET, EXIT_MACHINE_WITH_FAILURE)
        this.defineState(S.APPROACH_TARGET, new AIAttackApproachTargetState(this, follow, attackingObject, forceAttacking), S.AIM_AT_TARGET, EXIT_MACHINE_WITH_FAILURE)
      }
    } else {
      // This state always instantly fails, so when immobile things transition here, we bail.
      this.defineState(S.CHASE_TARGET, new FailureState(this), EXIT_MACHINE_WITH_FAILURE, EXIT_MACHINE_WITH_FAILURE)
    }
  }

  override xfer(xfer: Xfer): void {
    const cv = 1
    xfer.xferVersion(ref<number>(cv), cv)

    super.xfer(xfer)
  }
}

const IDLE_COUNTDOWN_DELAY = LOGICFRAMES_PER_SECOND * 2

export class AIIdleState extends State {
  m_initialSleepOffset: number = 0
  m_shouldLookForTargets: boolean = false
  m_inited: boolean = false

  constructor(machine: StateMachine | null, shouldLookForTargets: AIIdleState_AIIdleTargetingType) {
    super(machine, 'AIIdleState')
    this.m_shouldLookForTargets = shouldLookForTargets === AIIdleState_AIIdleTargetingType.LOOK_FOR_TARGETS
    this.m_inited = false
    this.m_initialSleepOffset = 0xffff
  }

  doInitIdleState(): void {
    // Only do it once, but do it in the update cause onEnter for idle is called during object creation. jba.
    if (!this.m_inited) return

    this.m_inited = false

    const obj = this.getMachineOwner()!
    const ai = obj.getAI()!
    const loco = ai.getCurLocomotor()
    const ultraAccurate = loco !== null && loco.isUltraAccurate()
    if (ai.isIdle() && ai.isDoingGroundMovement()) {
      // If a unit is moving, and you hit stop, it forces it into the idle state. Depending where it is, it may be between pathfind grids.
      // This is a bad thing. So it "cheat moves", to the nearest grid.

      // Update the goal.
      const goalPos = obj.getPosition()!.clone()
      // but only if we have a valid position.
      if (goalPos.x !== 0 || goalPos.y !== 0 || goalPos.z !== 0) {
        G.TheAI!.pathfinder()!.updateGoal(obj, goalPos, obj.getLayer())
        if (!ultraAccurate && G.TheAI!.pathfinder()!.goalPosition(obj, goalPos)) {
          if (G.TheGameLogic!.getFrame() <= 1) obj.setPosition(goalPos)
          G.TheAI!.pathfinder()!.updateGoal(obj, goalPos, obj.getLayer())
        }
      }
    }

    ai.setLocomotorGoalNone()
    ai.setCurrentVictim(null)
  }

  override isIdle(): boolean {
    return true
  }

  /** Stake out our space. */
  override onEnter(): StateReturnType {
    const obj = this.getMachineOwner()!
    const ai = obj.getAI()

    // We could possibly not have ai here if we were constructed this frame. Strange but true. :-<
    if (ai) ai.resetNextMoodCheckTime()

    this.m_inited = true

    // reset the idle countdown so that we don't do expensive checks too often,
    // randomized so we avoid spikes
    this.m_initialSleepOffset = GameLogicRandomValue(0, IDLE_COUNTDOWN_DELAY) & 0xffff

    // never sleep at the start, since we have to do checkGoalPos first time thru
    return StateReturnType.STATE_CONTINUE
  }

  /** Just sit there. */
  override update(): StateReturnType {
    if (this.m_inited && Pro.repairs && leaveWalls(this.getMachineOwner()!)) return StateReturnType.STATE_CONTINUE

    this.doInitIdleState()

    let timeToSleep = IDLE_COUNTDOWN_DELAY + this.m_initialSleepOffset
    const oldSleepOffset = this.m_initialSleepOffset
    this.m_initialSleepOffset = 0

    // This state is used internally some places, so we don't necessarily want to be looking for targets
    // Places that use AI_IDLE internally should set this to false in the constructor. jkmcd
    if (this.m_shouldLookForTargets && !this.getMachine()!.isLocked()) {
      // if we are here, it's time to check again
      const obj = this.getMachineOwner()!
      const ai = obj.getAI()!

      // do repulsor logic
      if (obj.isKindOf(KindOfType.KINDOF_CAN_BE_REPULSED) && ai.isIdle()) {
        const enemy = G.TheAI!.findClosestRepulsor(obj, obj.getVisionRange())
        if (enemy) {
          this.getMachine()!.setState(AIStateType.AI_MOVE_AWAY_FROM_REPULSORS)
          // since we just changed the state, it doesn't really matter what we return here.
          return StateReturnType.STATE_CONTINUE
        }
      }

      const crate = ai.checkForCrateToPickup()
      if (crate) {
        ai.aiMoveToObject(crate, CommandSourceType.CMD_FROM_AI)
        return StateReturnType.STATE_CONTINUE
      }

      if (
        !obj.isDisabledByType(DisabledType.DISABLED_PARALYZED) &&
        !obj.isDisabledByType(DisabledType.DISABLED_UNMANNED) &&
        !obj.isDisabledByType(DisabledType.DISABLED_EMP) &&
        !obj.isDisabledByType(DisabledType.DISABLED_SUBDUED) &&
        !obj.isDisabledByType(DisabledType.DISABLED_HACKED)
      ) {
        // mood targeting
        const moodAdjust = ai.getMoodMatrixActionAdjustment(MoodMatrixAction.MM_Action_Idle)
        if ((moodAdjust & MoodActionAdjustment.MAA_Affect_Range_IgnoreAll) === 0) {
          // If we're supposed to attack based on mood, etc, then we will do so.
          const enemy = ai.getNextMoodTarget(true, true)
          if (enemy) {
            ai.aiAttackObject(enemy, NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_AI)
            // weird but true. return state_continue, because if we're here, we're actually an attack state
            // since we just changed the state, it doesn't really matter what we return here.
            return StateReturnType.STATE_CONTINUE
          }
        }
      }

      const now = G.TheGameLogic!.getFrame()
      const nextMoodCheckTime = ai.getNextMoodCheckTime()
      if (nextMoodCheckTime > now) {
        // if we need to look for targets, might need to sleep less.
        const moodSleep = nextMoodCheckTime - now
        if (moodSleep < timeToSleep) {
          timeToSleep = moodSleep
          // if we do this, save the random sleep offset for next time.
          this.m_initialSleepOffset = oldSleepOffset
        }
      }
    }

    return STATE_SLEEP(timeToSleep)
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)

    xfer.xferUnsignedShort(refTo(this, 'm_initialSleepOffset'))
    xfer.xferBool(refTo(this, 'm_shouldLookForTargets'))
    xfer.xferBool(refTo(this, 'm_inited'))
  }

  override loadPostProcess(): void {}
}

/** Compare two positions to see if they are logically equal */
function isSamePosition(ourPos: Coord3D, prevTargetPos: Coord3D, curTargetPos: Coord3D): boolean {
  // for pathfinding purposes, only care about 2d pos. (srj)
  const diffX = fround(curTargetPos.x - prevTargetPos.x)
  const diffY = fround(curTargetPos.y - prevTargetPos.y)
  const toTargetX = fround(curTargetPos.x - ourPos.x)
  const toTargetY = fround(curTargetPos.y - ourPos.y)

  // Tolerance is (dist/10)squared.
  const TOLERANCE_FACTOR = fround(1 / 100)
  const toleranceSqr = fround(fround(fround(toTargetX * toTargetX) + fround(toTargetY * toTargetY)) * TOLERANCE_FACTOR)

  if (fround(fround(diffX * diffX) + fround(diffY * diffY)) > toleranceSqr) return false

  return true
}

const scratchDelta = new Coord3D()
const scratchDir = new Coord3D()

/**
 * Basic pathfinding and moving to a goal position.
 * Not for direct use (hence no associated state ID), but for deriving from.
 */
export class AIInternalMoveToState extends State {
  m_goalPosition: Coord3D = new Coord3D()
  m_goalLayer: PathfindLayerEnum = PathfindLayerEnum.LAYER_INVALID
  m_pathGoalPosition: Coord3D = new Coord3D()
  m_ambientPlayingHandle: number = 0
  m_pathTimestamp: number = 0
  m_blockedRepathTimestamp: number = 0
  /** Adjust destinations to avoid stacking units on top of each other. Normally true, but occasionally false for things like car bombs. */
  m_adjustDestinations: boolean = true
  m_waitingForPath: boolean = false

  /** We are initiating a moveTo action. Pathfind from m_goalPosition to goal. */
  override onEnter(): StateReturnType {
    this.m_ambientPlayingHandle = AudioHandleSpecialValues.AHSV_Error
    const obj = this.getMachineOwner()!
    const ai = obj.getAI()!
    this.m_waitingForPath = ai.isWaitingForPath()

    if (obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_IMMOBILE)) return StateReturnType.STATE_FAILURE

    if (ai.getCurLocomotor()) {
      ai.getCurLocomotor()!.startMove()
      if (ai.getCurLocomotor()!.isUltraAccurate()) this.setAdjustsDestination(false) // if we're being ultra accurate, we can't adjust the destination. jba.
    }
    ai.friend_startingMove()

    // get object physics state
    const physics = obj.getPhysics()
    if (physics && physics.isMotive()) {
      // If we were already moving, go immediately to the animation.
      // This is so if you redirect a moving infantry or other animated model, he doesn't
      // pop into idle for 1 frame.  jba.
      // Determine if we are on a cliff cell... if so, use the climbing model condition instead of moving.
      const cellX = REAL_TO_INT(fround(obj.getPosition()!.x / PATHFIND_CELL_SIZE))
      const cellY = REAL_TO_INT(fround(obj.getPosition()!.y / PATHFIND_CELL_SIZE))

      const cell = G.TheAI!.pathfinder()!.getCell(obj.getLayer(), cellX, cellY)
      const modelConditionFlag = cell && cell.getType() !== PathfindCell_CellType.CELL_CLIFF ? ModelConditionFlagType.MODELCONDITION_MOVING : ModelConditionFlagType.MODELCONDITION_CLIMBING
      obj.setModelConditionState(modelConditionFlag)
    }
    // Since the worker can go into its attack modelcondition in AIAttack::OnEnter(), it needs to get its
    // moving modelcondition set timely enough to trigger a transition from conditionX into ATTACKING|MOVING...
    else if (obj.isKindOf(KindOfType.KINDOF_DOZER) && obj.isKindOf(KindOfType.KINDOF_HARVESTER)) obj.setModelConditionState(ModelConditionFlagType.MODELCONDITION_MOVING)

    if (this.getAdjustsDestination() && !obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_RIDER8)) {
      if (!G.TheAI!.pathfinder()!.adjustDestination(obj, ai.getLocomotorSet(), this.m_goalPosition)) G.TheAI!.pathfinder()!.snapClosestGoalPosition(obj, this.m_goalPosition)
      G.TheAI!.pathfinder()!.updateGoal(obj, this.m_goalPosition, G.TheTerrainLogic!.getLayerForDestination(this.m_goalPosition))
    }

    // request a path to the destination
    if (!this.computePath()) {
      ai.friend_endingMove()
      return StateReturnType.STATE_FAILURE
    }

    // Target to stop at the end of this path.
    // This value will be overriden by the FollowWaypoint ai state.
    ai.setPathExtraDistance(0)
    ai.setDesiredSpeed(FAST_AS_POSSIBLE)

    this.startMoveSound()
    return StateReturnType.STATE_CONTINUE
  }

  /** We are leaving the moveTo state. */
  override onExit(status: StateExitType): void {
    const obj = this.getMachineOwner()!
    const ai = obj.getAI()

    // stop ambient sound associated with movement
    G.TheAudio!.removeAudioEvent(this.m_ambientPlayingHandle)

    // If this onExit is the result of the state machine being deleted, then there is no AI.
    // (This is why destructors should not do game logic)
    if (ai) {
      ai.friend_endingMove()
      if (obj.getTeam() && ai.isDoingGroundMovement() && ai.getCurLocomotor() && ai.getCurLocomotor()!.isUltraAccurate()) {
        const dx = fround(this.m_goalPosition.x - obj.getPosition()!.x)
        const dy = fround(this.m_goalPosition.y - obj.getPosition()!.y)
        // We are doing accurate ground movement, so make sure we end exactly at the goal.
        if (fround(fround(dx * dx) + fround(dy * dy)) < PATHFIND_CELL_SIZE_F * PATHFIND_CELL_SIZE_F) ai.setFinalPosition(this.m_goalPosition)
      }
    }
  }

  /** Execute the moveTo behavior towards GoalPosition. */
  override update(): StateReturnType {
    const obj = this.getMachineOwner()!
    const ai = obj.getAI()!

    const thePath = ai.getPath()
    if (this.m_waitingForPath) {
      // bump the timer.
      this.m_pathTimestamp = G.TheGameLogic!.getFrame()
      if (ai.isWaitingForPath()) return StateReturnType.STATE_CONTINUE
      if (thePath === null) return StateReturnType.STATE_FAILURE
      this.m_waitingForPath = false
      this.m_pathGoalPosition.set(this.m_goalPosition)
      if (this.getAdjustsDestination()) G.TheAI!.pathfinder()!.updateGoal(obj, thePath.getLastNode()!.getPosition(), thePath.getLastNode()!.getLayer())
      else G.TheAI!.pathfinder()!.removeGoal(obj)
    }

    let forceRecompute = false
    if (thePath === null) forceRecompute = true
    const isStuck = Large.on ? ai.isBarred() && G.TheGameLogic!.getFrame() - this.m_blockedRepathTimestamp > 5 * LOGICFRAMES_PER_SECOND : ai.isBlockedAndStuck() || ai.getNumFramesBlocked() > 2 * LOGICFRAMES_PER_SECOND
    if (isStuck) {
      forceRecompute = true
      this.m_blockedRepathTimestamp = G.TheGameLogic!.getFrame()
    }

    // Determine if we are on a cliff cell... if so, use the climbing model condition instead of moving.
    const cellX = REAL_TO_INT(fround(obj.getPosition()!.x / PATHFIND_CELL_SIZE))
    const cellY = REAL_TO_INT(fround(obj.getPosition()!.y / PATHFIND_CELL_SIZE))

    const cell = G.TheAI!.pathfinder()!.getCell(obj.getLayer(), cellX, cellY)
    let setConditionFlag: ModelConditionFlagType = ModelConditionFlagType.MODELCONDITION_MOVING
    // Totally hacky set of conditions to make col. burton not slide down the cliffs backwards. jba. 31DEC2002
    if (cell && cell.getType() === PathfindCell_CellType.CELL_CLIFF && !cell.getPinched()) {
      if (ai.getCurLocomotor() && ai.getCurLocomotor()!.isMovingBackwards()) {
        setConditionFlag = ModelConditionFlagType.MODELCONDITION_RAPPELLING
        obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_CLIMBING)
      } else {
        setConditionFlag = ModelConditionFlagType.MODELCONDITION_CLIMBING
        obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_RAPPELLING)
      }
    }
    if (ai.getNumFramesBlocked() > ((LOGICFRAMES_PER_SECOND / 4) | 0)) {
      obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_MOVING)
    } else {
      // Clear climbing if modelConditionFlag is not climbing
      if (setConditionFlag === ModelConditionFlagType.MODELCONDITION_MOVING) {
        obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_CLIMBING)
        obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_RAPPELLING)
      }

      obj.setModelConditionState(ModelConditionFlagType.MODELCONDITION_MOVING)

      if (setConditionFlag !== ModelConditionFlagType.MODELCONDITION_MOVING) obj.setModelConditionState(setConditionFlag)
    }

    if (ai.canComputeQuickPath()) {
      if (obj.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
        this.m_pathTimestamp = 0 // We can compute paths cheap, so don't delay to recompute.  jba.
        forceRecompute = true
      }
    }

    if (thePath !== null) ai.setLocomotorGoalPositionOnPath()

    // if our goal has moved, recompute our path
    if (forceRecompute || (G.TheGameLogic!.getFrame() - this.m_pathTimestamp) >>> 0 > AIInternalMoveToState_MIN_REPATH_TIME) {
      if (forceRecompute || !isSamePosition(obj.getPosition()!, this.m_pathGoalPosition, this.m_goalPosition)) {
        // goal moved - repath
        if (!this.computePath()) return StateReturnType.STATE_FAILURE

        // srj sez: must re-set setLocoGoal after computePath, since computePath
        // can set the loco goal to NONE...
        if (ai.getPath() !== null) ai.setLocomotorGoalPositionOnPath()
        else return StateReturnType.STATE_CONTINUE
      }
    }

    if (Large.on && this.canSettle() && ai.isPlaceFull(this.m_goalPosition)) {
      if (this.getAdjustsDestination()) {
        ai.setLocomotorGoalNone()
        if (Large.on && !this.isAttack() && this.getMachine() === ai.getStateMachine()) ai.settleDown() // Not on its way to a dock.
      }
      return StateReturnType.STATE_SUCCESS
    }

    // Check if we have reached our destination
    const onPathDistToGoal = ai.getLocomotorDistanceToGoal()
    if (ai.getCurLocomotor() && onPathDistToGoal < ai.getCurLocomotor()!.getCloseEnoughDist()) {
      if (ai.isDoingGroundMovement()) {
        // sanity check
        const lastNode = ai.getPath()!.getLastNode()
        const goalPos = lastNode ? lastNode.getPosition()! : this.m_goalPosition
        const delta = scratchDelta
        delta.x = fround(obj.getPosition()!.x - goalPos.x)
        delta.y = fround(obj.getPosition()!.y - goalPos.y)
        delta.z = 0
        if (delta.length() > 4 * PATHFIND_CELL_SIZE_F) {
          ai.getLocomotorDistanceToGoal()
          return StateReturnType.STATE_CONTINUE
        }
      }
      // we have reached the end of the path
      if (this.getAdjustsDestination()) {
        ai.setLocomotorGoalNone()
        if (Large.on && !this.isAttack() && this.getMachine() === ai.getStateMachine()) ai.settleDown() // Not on its way to a dock.
      }
      return StateReturnType.STATE_SUCCESS
    }

    return Large.on && onPathDistToGoal > 6 * PATHFIND_CELL_SIZE_F ? this.rest() : StateReturnType.STATE_CONTINUE
  }

  /**
   * In a large battle: a unit that is far from its goal looks at its order in each sixth frame only, each one in another, while its locomotor goes on. Not where something else than the unit's own
   * machine runs this state, which could take a sleep for an end.
   */
  rest(): StateReturnType {
    const obj = this.getMachineOwner()!
    const machine = obj.getAI()!.getStateMachine()!
    if (this.getMachine() !== machine || machine.getTemporaryState() !== INVALID_STATE_ID || !this.canRest()) return StateReturnType.STATE_CONTINUE
    return STATE_SLEEP(6 - (G.TheGameLogic!.getFrame() + obj.getID()) % 6)
  }
  canRest(): boolean { return false }
  /** In a large battle: is it good enough to stand near the goal? Not for who wants to get in somewhere, to dock or to attack. */
  canSettle(): boolean { return !this.isAttack() && this.getAdjustsDestination() }

  setAdjustsDestination(b: boolean): void {
    this.m_adjustDestinations = b
  }

  getAdjustsDestination(): boolean {
    const obj = this.getMachineOwner()!
    if (obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_PARACHUTING)) return false

    const ai = obj.getAI()
    if (ai && !ai.isAllowedToAdjustDestination()) return false

    return this.m_adjustDestinations
  }

  /** (Re)compute a path to the goal position, if we are on our own, or we are the leader of a group. */
  computePath(): boolean {
    const obj = this.getMachineOwner()!
    const ai = obj.getAI()!

    this.m_waitingForPath = true
    ai.requestPath(this.m_goalPosition, this.getAdjustsDestination())
    ai.friend_startingMove()
    return true
  }

  forceRepath(): void {
    this.m_pathGoalPosition.x = this.m_pathGoalPosition.y = this.m_pathGoalPosition.z = -100
    this.m_pathTimestamp = -AIInternalMoveToState_MIN_REPATH_TIME >>> 0
  }

  /** Start playing the object's move sound. */
  startMoveSound(): void {
    const obj = this.getMachineOwner()!
    const objBody = obj.getBodyModule()
    if (objBody && IS_CONDITION_WORSE(objBody.getDamageState(), BodyDamageType.BODY_DAMAGED)) {
      const soundEventMoveDamaged = obj.getTemplate()!.getSoundMoveStartDamaged()!.clone()
      if (soundEventMoveDamaged.getEventName() !== '') {
        soundEventMoveDamaged.setObjectID(obj.getID())
        G.TheAudio!.addAudioEvent(soundEventMoveDamaged)
      } else {
        soundEventMoveDamaged.set(obj.getTemplate()!.getSoundMoveLoopDamaged()!)
        if (soundEventMoveDamaged.getEventName() !== '') {
          soundEventMoveDamaged.setObjectID(obj.getID())
          this.m_ambientPlayingHandle = G.TheAudio!.addAudioEvent(soundEventMoveDamaged)
        }
      }
    } else {
      const soundEventMove = obj.getTemplate()!.getSoundMoveStart()!.clone()
      soundEventMove.setObjectID(obj.getID())

      if (soundEventMove.getEventName() !== '') {
        G.TheAudio!.addAudioEvent(soundEventMove)
      } else {
        soundEventMove.set(obj.getTemplate()!.getSoundMoveLoop()!)
        soundEventMove.setObjectID(obj.getID())
        if (soundEventMove.getEventName() !== '') this.m_ambientPlayingHandle = G.TheAudio!.addAudioEvent(soundEventMove)
      }
    }
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)

    xfer.xferCoord3D(this.m_goalPosition)
    xfer.xferUser_Ref(refTo(this, 'm_goalLayer'), XferType.Enum)
    xfer.xferBool(refTo(this, 'm_waitingForPath'))
    xfer.xferCoord3D(this.m_pathGoalPosition)
    xfer.xferUnsignedInt(refTo(this, 'm_pathTimestamp'))
    xfer.xferUnsignedInt(refTo(this, 'm_blockedRepathTimestamp'))
    xfer.xferBool(refTo(this, 'm_adjustDestinations'))
  }

  override loadPostProcess(): void {
    this.startMoveSound()
  }
}

function findEnemyInContainer(killer: Object, bldg: Object): Object | null {
  const items = bldg.getContain() ? bldg.getContain()!.getContainedItemsList() : null
  if (items) {
    for (const it of items) {
      if (it!.isEffectivelyDead()) continue

      // order matters: we want to know if I consider it to be an enemy, not vice versa
      if (killer.getRelationship(it) === Relationship.ENEMIES) return it
    }
  }
  return null
}

function killEnemiesInContainer(killer: Object, bldg: Object, maxToKill: number): number {
  let numKilled = 0
  while (numKilled < maxToKill) {
    const enemy = findEnemyInContainer(killer, bldg)
    if (enemy) {
      const containedByObject = enemy.getContainedBy()
      if (containedByObject) {
        const contain = containedByObject.getContain()
        if (contain) contain.removeFromContain(enemy)
      }
      killer.scoreTheKill(enemy)
      enemy.kill()
      ++numKilled
    } else {
      break
    }
  }
  return numKilled
}

export class AIRappelState extends State {
  m_rappelRate: number = 0
  m_destZ: number = 0
  m_targetIsBldg: boolean = false

  constructor(machine: StateMachine | null) {
    super(machine, 'AIRappelState')
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)

    xfer.xferReal(refTo(this, 'm_rappelRate'))
    xfer.xferReal(refTo(this, 'm_destZ'))
    xfer.xferBool(refTo(this, 'm_targetIsBldg'))
  }

  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const obj = this.getMachineOwner()!
    if (!obj.isKindOf(KindOfType.KINDOF_CAN_RAPPEL)) return StateReturnType.STATE_FAILURE

    obj.setModelConditionState(ModelConditionFlagType.MODELCONDITION_RAPPELLING)
    // don't hold the object, or we'll be unable to be forced out of this state.
    // instead, just manipulate physics directly.
    obj.getPhysics()!.resetDynamicPhysics()

    this.m_targetIsBldg = true
    const bldg = this.getMachineGoalObject()
    if (bldg === null || bldg.isEffectivelyDead() || !bldg.isKindOf(KindOfType.KINDOF_STRUCTURE)) this.m_targetIsBldg = false

    const pos = obj.getPosition()!

    const onlyHealthyBridges = true // ignore dead bridges.
    const layerAtDest = G.TheTerrainLogic!.getHighestLayerForDestination(pos, onlyHealthyBridges)
    this.m_destZ = G.TheTerrainLogic!.getLayerHeight(pos.x, pos.y, layerAtDest)
    if (this.m_targetIsBldg) this.m_destZ = fround(this.m_destZ + bldg!.getGeometryInfo().getMaxHeightAbovePosition())
    else obj.setLayer(layerAtDest)

    const ai = obj.getAI()!
    const MAX_RAPPEL_RATE = fround(fround(Math.abs(G.TheWritableGlobalData!.m_gravity) * LOGICFRAMES_PER_SECOND) * 2.5)
    this.m_rappelRate = -Math.min(ai.getDesiredSpeed(), MAX_RAPPEL_RATE)

    return StateReturnType.STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {
    const obj = this.getMachineOwner()!
    const ai = obj.getAI()!
    obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_RAPPELLING)
    ai.setDesiredSpeed(FAST_AS_POSSIBLE)
  }

  override update(): StateReturnType {
    let result: StateReturnType = StateReturnType.STATE_CONTINUE

    const obj = this.getMachineOwner()!
    const pos = obj.getPosition()!

    const bldg = this.getMachineGoalObject()
    if (this.m_targetIsBldg && (bldg === null || bldg.isEffectivelyDead())) {
      // if bldg is destroyed, just head for the ground
      // BGC - bldg could be destroyed as they are heading down the rope.
      this.m_targetIsBldg = false
      this.m_destZ = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)
    }

    // nuke 2d speed...
    obj.getPhysics()!.scrubVelocity2D(0)
    // and clamp z speed to rappel rate (gravity will have accelerated us)
    obj.getPhysics()!.scrubVelocityZ(this.m_rappelRate)

    if (!this.m_targetIsBldg) {
      // if heading for ground, do this every frame... since jitter at the very start
      // can move us slightly, and on uneven ground it might matter.
      this.m_destZ = G.TheTerrainLogic!.getLayerHeight(pos.x, pos.y, obj.getLayer())
    }
    if (pos.z <= this.m_destZ) {
      const tmp = pos.clone()
      tmp.z = this.m_destZ
      obj.setPosition(tmp)

      if (this.m_targetIsBldg) {
        // if there are enemies... kill up to two. if we kill two, then we die ourselves,
        // otherwise we enter the bldg.
        const MAX_TO_KILL = 2
        const numKilled = killEnemiesInContainer(obj, bldg!, MAX_TO_KILL)

        if (numKilled > 0) {
          const fx = obj.getTemplate()!.getPerUnitFX('CombatDropKillFX')
          FXList.doFXObj(fx, bldg, null)
        }

        if (numKilled === MAX_TO_KILL) {
          obj.kill()
        } else {
          if (bldg!.getContain() && bldg!.getContain()!.isValidContainerFor(obj, true)) {
            bldg!.getContain()!.addToContain(obj)
          } else {
            // this can legitimately happen if you drop into a full (or nearly full) building.
            // let's just place the guy on the ground nearby, since it sucks to fall from the top of a building.
            const exitAngle = bldg!.getOrientation()
            // Garrison doesn't have reserveDoor or exitDelay, so if we do nothing, everyone will appear on top
            // of each other and get stuck inside each others' extent (except for the first guy).  So we'll
            // scatter the start point around a little to make it better.
            const offset = Math.min(obj.getGeometryInfo().getBoundingCircleRadius(), bldg!.getGeometryInfo().getBoundingCircleRadius())
            const angle = GameLogicRandomValueReal(PI, fround(2 * PI)) // Downish.
            const startPosition = bldg!.getPosition()!.clone()
            startPosition.x = fround(startPosition.x + fround(offset * Cos(angle)))
            startPosition.y = fround(startPosition.y + fround(offset * Sin(angle)))
            startPosition.z = G.TheTerrainLogic!.getGroundHeight(startPosition.x, startPosition.y)

            obj.setPosition(startPosition)
            obj.setOrientation(exitAngle)

            const options = new FindPositionOptions()
            options.startAngle = fround(1.5 * PI) // Down.
            options.maxRadius = 200
            const endPosition = new Coord3D()
            const foundPosition = G.ThePartitionManager!.findPositionAround(startPosition, options, endPosition)

            if (foundPosition) {
              const exitPath = [endPosition]
              const ai = obj.getAI()
              if (ai) ai.aiFollowPath(exitPath, bldg, CommandSourceType.CMD_FROM_AI)
            }
          }
        }
      }

      result = StateReturnType.STATE_SUCCESS
    }

    return result
  }
}

export class AIBusyState extends State {
  constructor(machine: StateMachine | null) {
    super(machine, 'AIBusyState')
  }

  override onEnter(): StateReturnType {
    return StateReturnType.STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {}

  override update(): StateReturnType {
    return StateReturnType.STATE_CONTINUE
  }

  override isBusy(): boolean {
    return true
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const cv = 1
    xfer.xferVersion(ref<number>(cv), cv)
  }

  override loadPostProcess(): void {}
}

/** With a crate that it has made by killing somebody a unit goes there first. Not in the original: it never finds the crate (AIUpdateInterface.checkForCrateToPickup). */
export class AIPickUpCrateState extends AIInternalMoveToState {
  m_delayCounter: number = 0

  constructor(machine: StateMachine | null) { super(machine, 'AIAttackPickUpCrateState') }

  override onEnter(): StateReturnType {
    const crate = this.getMachineGoalObject()
    if (!crate) return StateReturnType.STATE_FAILURE
    this.setAdjustsDestination(true)
    this.m_goalPosition.set(crate.getPosition()!)
    this.m_delayCounter = 3
    return StateReturnType.STATE_CONTINUE
  }
  override update(): StateReturnType {
    if (this.m_delayCounter === 0) return super.update()
    return --this.m_delayCounter === 0 ? super.onEnter() : StateReturnType.STATE_CONTINUE
  }

  override xfer(xfer: Xfer): void {
    xfer.xferVersion(ref<number>(1), 1)

    super.xfer(xfer)

    xfer.xferInt(refTo(this, 'm_delayCounter'))
    xfer.xferCoord3D(this.m_goalPosition)
  }
}
function fetchCrate(ai: AIUpdateInterface, machine: StateMachine): boolean {
  const crate = ai.checkForCrateToPickup()
  if (!crate) return false
  machine.setGoalObject(crate)
  machine.setState(AIStateType.AI_PICK_UP_CRATE)
  return true
}

export class AIAttackMoveStateMachine extends StateMachine {
  constructor(owner: Object | null, name: string) {
    super(owner, name)
    const S = AIStateType
    // order matters: first state is the default state.
    this.defineState(S.AI_IDLE, new AIIdleState(this, AIIdleState_AIIdleTargetingType.DO_NOT_LOOK_FOR_TARGETS), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_ATTACK_OBJECT, new AIAttackState(this, false, true, false, null), S.AI_IDLE, S.AI_IDLE)
    this.defineState(S.AI_PICK_UP_CRATE, new AIPickUpCrateState(this), S.AI_IDLE, S.AI_IDLE)
  }

  override xfer(xfer: Xfer): void {
    const cv = 1
    xfer.xferVersion(ref<number>(cv), cv)

    super.xfer(xfer)
  }
}

/** Move to the GoalPosition, or GoalObject. Has no crc/xfer as has no member vars. jba. */
export class AIMoveToState extends AIInternalMoveToState {
  /** This thing is ACTUALLY A MOVE TO. Child classes should set it false. */
  m_isMoveTo: boolean = false

  constructor(machine: StateMachine | null) {
    super(machine, 'AIMoveToState')
    this.m_isMoveTo = true
  }

  override onEnter(): StateReturnType {
    this.setAdjustsDestination(true)

    // If we have a goal object and are trying to ignore it as an obstacle...
    // This is used in the case of units trying to get really close.
    const ai = this.getMachineOwner()!.getAI()
    if (this.getMachineGoalObject()) {
      if (ai && this.getMachineGoalObject()!.getID() === ai.getIgnoredObstacleID()) this.setAdjustsDestination(false)
    }

    // if we have a goal object, move to it, otherwise move to goal position
    if (this.getMachineGoalObject()) {
      this.m_goalPosition.set(this.getMachineGoalObject()!.getPosition()!)
      if (this.getMachineOwner()!.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
        const halfHeight = fround(this.getMachineGoalObject()!.getGeometryInfo().getMaxHeightAbovePosition() / 2)
        this.m_goalPosition.z = fround(this.m_goalPosition.z + halfHeight)
        if (this.getMachineGoalObject()!.getPosition()!.z < this.m_goalPosition.z) this.m_goalPosition.z = fround(this.m_goalPosition.z + halfHeight)
      }
    } else {
      this.m_goalPosition.set(this.getMachineGoalPosition()!)
    }

    const ret = super.onEnter()
    if (this.getMachineOwner()!.getFormationID() !== FormationID.NO_FORMATION_ID) {
      const group = ai!.getGroup()
      if (group) {
        const speed = group.getSpeed()
        ai!.setDesiredSpeed(speed)
      }
    }
    return ret
  }

  override update(): StateReturnType {
    const ai = this.getMachineOwner()!.getAI()!

    const adjustment = ai.getMoodMatrixActionAdjustment(MoodMatrixAction.MM_Action_Move)
    if (this.m_isMoveTo && adjustment & MoodActionAdjustment.MAA_Action_To_AttackMove) ai.aiAttackMoveToPosition(this.m_goalPosition, NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_AI)

    // if we have a goal object, move to it, as it may have moved
    const goalObj = this.getMachineGoalObject()
    const obj = this.getMachineOwner()!
    if (goalObj) {
      this.m_goalPosition.set(goalObj.getPosition()!)
      const gotPhysics = obj.getPhysics() !== null && goalObj.getPhysics() !== null
      const isMissile = obj.isKindOf(KindOfType.KINDOF_PROJECTILE)
      if (isMissile) {
        const halfHeight = fround(this.getMachineGoalObject()!.getGeometryInfo().getMaxHeightAbovePosition() / 2)
        this.m_goalPosition.z = fround(this.m_goalPosition.z + halfHeight)
        const zDelta = fround(this.m_goalPosition.z - obj.getPosition()!.z)
        if (zDelta > 0) this.m_goalPosition.z = fround(this.m_goalPosition.z + zDelta)
      }
      if (gotPhysics && isMissile && !goalObj.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
        const ourPos = obj.getPosition()!
        const delta = scratchDelta
        delta.x = fround(this.m_goalPosition.x - ourPos.x)
        delta.y = fround(this.m_goalPosition.y - ourPos.y)
        delta.z = fround(this.m_goalPosition.z - ourPos.z)
        let mySpeed = obj.getPhysics()!.getVelocityMagnitude()
        const goalSpeed = goalObj.getPhysics()!.getVelocityMagnitude()
        if (mySpeed < 5) mySpeed = 5 // avoid divide by 0.
        const leadDistance = fround((0.5 * delta.length() * goalSpeed) / mySpeed)
        const dir = scratchDir
        goalObj.getUnitDirectionVector3D(dir)
        this.m_goalPosition.x = fround(this.m_goalPosition.x + fround(dir.x * leadDistance))
        this.m_goalPosition.y = fround(this.m_goalPosition.y + fround(dir.y * leadDistance))
        this.m_goalPosition.z = fround(this.m_goalPosition.z + fround(dir.z * leadDistance))
      }
    } else {
      const isMissile = obj.isKindOf(KindOfType.KINDOF_PROJECTILE)
      if (isMissile) {
        // When missiles are moving uphill, they need to start up quickly to clear hills.  jba.
        this.m_goalPosition.set(this.getMachineGoalPosition()!)
        const zDelta = fround(this.m_goalPosition.z - obj.getPosition()!.z)
        if (zDelta > 0) this.m_goalPosition.z = fround(this.m_goalPosition.z + zDelta)
      }
    }

    return super.update()
  }

  override canRest(): boolean { return this.constructor === AIMoveToState && this.getMachineGoalObject() === null }
}

/** Moves out of the way of another object. Has no crc/xfer as has no member vars. jba. */
export class AIMoveOutOfTheWayState extends AIInternalMoveToState {
  constructor(machine: StateMachine | null) {
    super(machine, 'AIMoveOutOfTheWayState')
  }

  override canSettle(): boolean { return false }

  override onEnter(): StateReturnType {
    this.setAdjustsDestination(true)
    const obj = this.getMachineOwner()!
    const ai = obj.getAI()!

    // Must have existing path.
    if (ai.getPath() === null) return StateReturnType.STATE_FAILURE
    this.m_goalPosition.set(ai.getPath()!.getLastNode()!.getPosition()!)
    return super.onEnter()
  }

  override onExit(status: StateExitType): void {
    super.onExit(status)
    const ai = this.getMachineOwner()!.getAI()
    if (ai) {
      ai.destroyPath()
      ai.setCanPathThroughUnits(false)
      ai.clearMoveOutOfWay()
    }
  }

  override update(): StateReturnType {
    if (!RTS.GENERALS && this.getMachineOwner()!.isEffectivelyDead()) return StateReturnType.STATE_SUCCESS
    return super.update()
  }

  override computePath(): boolean {
    const obj = this.getMachineOwner()!
    const ai = obj.getAI()!
    this.m_waitingForPath = true
    if (ai.isBlockedAndStuck()) {
      ai.setCanPathThroughUnits(true)
      return true // don't repath, just stop.
    }
    return true // just use the existing path.  See above.
  }
}

/** Moves toward goal pos to tighten up a formation. */
export class AIMoveAndTightenState extends AIInternalMoveToState {
  m_okToRepathTimes: number = 0
  m_checkForPath: boolean = false

  constructor(machine: StateMachine | null, name: string = 'AIMoveAndTightenState') {
    super(machine, name)
  }

  override onEnter(): StateReturnType {
    this.setAdjustsDestination(false)
    const obj = this.getMachineOwner()!
    const ai = obj.getAI()!
    this.m_okToRepathTimes = 1
    this.m_checkForPath = true
    G.TheAI!.pathfinder()!.removeGoal(obj)
    this.m_goalPosition.set(this.getMachineGoalPosition()!)
    ai.requestApproachPath(this.m_goalPosition)
    return super.onEnter()
  }

  override update(): StateReturnType {
    if (this.m_checkForPath) {
      const obj = this.getMachineOwner()!
      const ai = obj.getAI()!
      const thePath = ai.getPath()
      if (thePath && !ai.isWaitingForPath()) {
        this.setAdjustsDestination(true)
        this.m_checkForPath = false
      }
    }
    return super.update()
  }

  override computePath(): boolean {
    const obj = this.getMachineOwner()!
    const ai = obj.getAI()!
    if (ai.isBlockedAndStuck()) {
      if (this.m_okToRepathTimes > 0) {
        this.m_okToRepathTimes--
        this.m_waitingForPath = true
        ai.requestPath(this.m_goalPosition, true)
        return true
      }
      return false // don't repath for now.  jba.
    }
    return true // just use the existing path.  See above.
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)

    // extend base class
    super.xfer(xfer)
    xfer.xferInt(refTo(this, 'm_okToRepathTimes'))
    xfer.xferBool(refTo(this, 'm_checkForPath'))
  }
}

/** Moves toward goal pos to get away from an enemy. */
export class AIMoveAwayFromRepulsorsState extends AIMoveAndTightenState {
  constructor(machine: StateMachine | null) {
    super(machine, 'AIMoveAwayFromRepulsors')
  }

  // These three call the functions of AIInternalMoveToState and not those of the base class.
  override onEnter(): StateReturnType {
    this.setAdjustsDestination(false)
    const obj = this.getMachineOwner()!
    const enemy = G.TheAI!.findClosestRepulsor(this.getMachineOwner(), obj.getVisionRange())
    const ai = this.getMachineOwner()!.getAI()
    if (!enemy || !ai) return StateReturnType.STATE_FAILURE
    ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_PANIC)

    obj.setModelConditionState(ModelConditionFlagType.MODELCONDITION_PANICKING)
    this.m_okToRepathTimes = 1
    this.m_checkForPath = true
    G.TheAI!.pathfinder()!.removeGoal(obj)
    ai.requestSafePath(enemy.getID())
    return AIInternalMoveToState.prototype.onEnter.call(this)
  }

  override update(): StateReturnType {
    if (this.m_checkForPath) {
      const obj = this.getMachineOwner()!
      const ai = obj.getAI()!
      const thePath = ai.getPath()
      if (thePath && !ai.isWaitingForPath()) {
        this.m_goalPosition.set(thePath.getLastNode()!.getPosition()!)
        this.setAdjustsDestination(false)
        this.m_checkForPath = false
      }
    }
    return AIInternalMoveToState.prototype.update.call(this)
  }

  override onExit(status: StateExitType): void {
    AIInternalMoveToState.prototype.onExit.call(this, status)
    const obj = this.getMachineOwner()
    if (obj) obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_PANICKING)
  }

  override computePath(): boolean {
    if (this.m_okToRepathTimes > 0) {
      this.m_okToRepathTimes--
      return true
    }
    return false // don't recompute path, just stop moving.
  }
}

/**
 * Returns true if we can pursue the unit. Requires that:
 * 1. We are faster than the other unit.
 * 2. The other unit is moving.
 * 3. The other unit is moving away from us.
 */
function canPursue(source: Object, weapon: Weapon, victim: Object): boolean {
  // This state is only used if the target is moving away from us, and has physics.
  if (!victim.getPhysics()) return false
  const ai = source.getAI()
  if (!ai) return false

  // Have to have a turret to pursue.
  const tur = ai.getWhichTurretForCurWeapon()
  if (tur === WhichTurretType.TURRET_INVALID) return false

  if (G.TheAI!.getAiData()!.m_aiCrushesInfantry) {
    // Always pursue if we can squish.
    if (source.getControllingPlayer() && source.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_COMPUTER && source.canCrushOrSquish(victim)) return true
  }

  // Don't chase it if we are already too close.
  if (weapon.isTooClose(source, victim)) return false

  const ourMaxSpeed = source.getAI()!.getCurLocomotorSpeed()

  const victimSpeed = victim.getPhysics()!.getForwardSpeed2D()
  if (victimSpeed >= ourMaxSpeed) return false // we can't catch them.
  if (victimSpeed < fround(ourMaxSpeed / 10)) return false // They aren't moving very fast, so don't chase.
  const dx = fround(victim.getPosition()!.x - source.getPosition()!.x)
  const dy = fround(victim.getPosition()!.y - source.getPosition()!.y)
  const victimVector = victim.getUnitDirectionVector2D()!
  if (fround(fround(dx * victimVector.x) + fround(dy * victimVector.y)) < 0) return false // they are moving towards us.
  return true
}

const attackCenter = new Coord3D()

/**
 * A closed fault: a plane flies on to a place that was looked for as for a tank. When it is told to shoot at the ground it looks for it anew at each click, and before a large building it is too near there for more than one
 * missile, and comes back for each of the others. Now it shoots as soon as it can.
 */
function shootsFromWhereItIs(source: Object, goal: Coord3D | null, victim: Object | null): boolean {
  const weapon = Pro.repairs && source.isKindOf(KindOfType.KINDOF_AIRCRAFT) && source.isAboveTerrain() ? source.getCurrentWeapon() : null
  if (!weapon) return false
  if (!victim) return weapon.isWithinAttackRange_Object_Coord3D(source, goal)
  const least = weapon.getTemplate()!.getMinimumAttackRange()
  return least > 0 && victim.isKindOf(KindOfType.KINDOF_STRUCTURE) && victim.getGeometryInfo().getBoundingSphereRadius() > least && weapon.isWithinAttackRange(source, victim)
}

/** Compute a valid spot to fire on GoalObject, and move there. */
export class AIAttackApproachTargetState extends AIInternalMoveToState {
  m_prevVictimPos: Coord3D = new Coord3D()
  m_approachTimestamp: number = 0
  m_follow: boolean = false
  m_isAttackingObject: boolean = false
  /** If true, we check and stop as soon we can fire. Used when we have to path to the object instead of to a firing position. */
  m_stopIfInRange: boolean = false
  /** If true, we can attack other units along the way. We will check for them every N frames (N specified in AI.ini) */
  m_isInitialApproach: boolean = false
  m_isForceAttacking: boolean = false

  constructor(machine: StateMachine | null, follow: boolean, attackingObject: boolean, forceAttacking: boolean) {
    super(machine, 'AIAttackApproachTargetState')
    this.m_follow = follow
    this.m_isAttackingObject = attackingObject
    // the first pass through this state shall allow a unit to attack incidental targets (if it is turreted)
    this.m_isInitialApproach = true
    this.m_isForceAttacking = forceAttacking
  }

  override isAttack(): boolean {
    return true
  }

  override onEnter(): StateReturnType {
    // contained by AIAttackState, so no separate timer
    // urg. hacky. if we are a projectile, turn on precise z-pos.
    const source = this.getMachineOwner()!
    const ai = source.getAI()!
    if (source.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
      if (ai.getCurLocomotor()) ai.getCurLocomotor()!.setUsePreciseZPos(true)
    }

    if (this.getMachine()!.isGoalObjectDestroyed()) {
      return StateReturnType.STATE_SUCCESS // Already killed victim.
    }

    this.m_prevVictimPos.x = 0
    this.m_prevVictimPos.y = 0
    this.m_prevVictimPos.z = 0

    this.m_approachTimestamp = -AIAttackApproachTargetState_MIN_RECOMPUTE_TIME >>> 0

    // See if we're close enough.
    const victim = this.getMachineGoalObject()
    if (victim) {
      const weapon = source.getCurrentWeapon()
      if (!weapon) {
        return StateReturnType.STATE_FAILURE
      }
      if (weapon.isWithinAttackRange(source, victim)) {
        let viewBlocked = false
        if (ai.isDoingGroundMovement() && !victim.isSignificantlyAboveTerrain()) {
          viewBlocked = G.TheAI!.pathfinder()!.isAttackViewBlockedByObstacle(source, source.getPosition()!, victim, victim.getPosition()!)
        }
        if (!viewBlocked) {
          return StateReturnType.STATE_SUCCESS
        }
      }

      // Check here:  If we are a player, and we got to this state via an ai command (ie we auto-acquired),
      // we don't want to chase the unit. isAllowedToChase is set when we are in a deploy and attack state (troop crawler).
      // Kris (July 2003): If we are retaliating... don't fail out!
      if (ai.getCurrentStateID() !== AIStateType.AI_GUARD_RETALIATE) {
        if (source.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_HUMAN) {
          if (ai.getLastCommandSource() === CommandSourceType.CMD_FROM_AI && !ai.isAllowedToChase()) {
            if (!weapon.isContactWeapon()) {
              return StateReturnType.STATE_FAILURE
            }
          }
        } else if (!RTS.GENERALS) {
          // Computer player.  Don't chase aircraft, unless we're hunting. jba [8/27/2003]
          const hunt = ai.getCurrentStateID() === AIStateType.AI_HUNT
          if (!hunt && victim.isKindOf(KindOfType.KINDOF_AIRCRAFT) && victim.isAirborneTarget()) {
            return StateReturnType.STATE_FAILURE
          }
        }
      }
      if (canPursue(source, weapon, victim)) {
        return StateReturnType.STATE_SUCCESS // break out, and do the pursuit state.
      }
    } else if (shootsFromWhereItIs(source, this.getMachineGoalPosition(), null)) {
      return StateReturnType.STATE_SUCCESS
    } else if (!RTS.GENERALS) {
      // Attacking a position.  For a varitey of reasons, we need to destroy any existing path or we spin. jba. [8/25/2003]
      ai.destroyPath()
    }
    // If we have a turret, start aiming.
    const tur = ai.getWhichTurretForCurWeapon()
    if (tur !== WhichTurretType.TURRET_INVALID) {
      if (this.m_isAttackingObject) {
        ai.setTurretTargetObject(tur, victim, this.m_isForceAttacking)
      } else {
        ai.setTurretTargetPosition(tur, this.getMachineGoalPosition())
      }
    }

    // find a good spot to shoot from
    if (this.computePath() === false) return StateReturnType.STATE_FAILURE

    if (RTS.GENERALS) return super.onEnter()
    this.setAdjustsDestination(false)
    const ret = super.onEnter()
    this.setAdjustsDestination(true)
    return ret
  }

  override onExit(status: StateExitType): void {
    // contained by AIAttackState, so no separate timer
    super.onExit(status)

    const ai = this.getMachineOwner()!.getAI()
    const obj = this.getMachineOwner()!
    if (ai) {
      ai.ignoreObstacle(null)

      // Per JohnA, this state should not be calling ai->destroyPath, because we can have spastic users
      // that click the target repeadedly. This will prevent the unit from stuttering for said spastic
      // users.
      // urg. hacky. if we are a projectile, reset precise z-pos.
      if (this.getMachineOwner()!.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
        if (ai.getCurLocomotor()) ai.getCurLocomotor()!.setUsePreciseZPos(false)
      }
      if (ai.isDoingGroundMovement()) {
        const dx = fround(this.m_goalPosition.x - obj.getPosition()!.x)
        const dy = fround(this.m_goalPosition.y - obj.getPosition()!.y)
        if (fround(fround(dx * dx) + fround(dy * dy)) < fround(PATHFIND_CELL_SIZE_F * PATHFIND_CELL_SIZE_F) * 0.125) {
          // We are doing accurate ground movement, so make sure we end exactly at the goal.
          obj.setPosition(this.m_goalPosition)
        }
      }
    }

    this.m_isInitialApproach = false // We only want to allow turreted things to fire at enemies during their first approach
  }

  override update(): StateReturnType {
    // contained by AIAttackState, so no separate timer

    let code = this.updateInternal()
    const source = this.getMachineOwner()!
    const ai = source.getAI()!

    if (this.m_follow && this.m_isAttackingObject) {
      // Basically, if the object is alive, we continue, in case the target moves.
      const victim = this.getMachineGoalObject()
      if (victim && source.isMobile() && !victim.getTemplate()!.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
        if (code !== StateReturnType.STATE_CONTINUE) {
          this.m_isInitialApproach = false
        }
        // Object is still alive (and so are we)
        // It could move (and so can we), so just continue & keep checking.
        code = StateReturnType.STATE_CONTINUE
      }
    }

    if (this.m_isInitialApproach) {
      const tur = ai.getWhichTurretForCurWeapon()
      if (tur !== WhichTurretType.TURRET_INVALID) {
        const temporaryTarget = ai.getNextMoodTarget(true, false)
        if (temporaryTarget) {
          ai.setTurretTargetObject(tur, temporaryTarget, this.m_isForceAttacking)
        }
      }
    }

    return code
  }

  /** Compute a valid spot to fire our weapon from. Result in m_goalPosition. Return false if can't find a good spot. */
  override computePath(): boolean {
    let forceRepath = false

    // if we're immobile we can't possibly approach the target
    if (this.getMachineOwner()!.isMobile() === false) return false

    const ai = this.getMachineOwner()!.getAI()!

    if (ai.isBlockedAndStuck()) forceRepath = true
    if (this.m_waitingForPath) return true

    if (!forceRepath && ai.getPath() === null && !ai.isWaitingForPath()) forceRepath = true

    // force minimum time between recomputation
    if (!forceRepath && (G.TheGameLogic!.getFrame() - this.m_approachTimestamp) >>> 0 < AIAttackApproachTargetState_MIN_RECOMPUTE_TIME) return true

    this.m_approachTimestamp = G.TheGameLogic!.getFrame()

    // if we have a goal object, move to it, otherwise move to goal position
    if (this.getMachineGoalObject()) {
      const source = this.getMachineOwner()!
      // if our victim's position hasn't changed, don't re-path
      if (!forceRepath && isSamePosition(source.getPosition()!, this.m_prevVictimPos, this.getMachineGoalObject()!.getPosition()!)) return true

      const weapon = source.getCurrentWeapon()
      if (!weapon) return false

      // remember where we think our victim is, so if it moves, we can re-path
      const victim = this.getMachineGoalObject()!
      this.m_prevVictimPos.set(victim.getPosition()!)
      if (canPursue(source, weapon, victim)) return false // break out, and do the pursuit state.
      this.setAdjustsDestination(true)
      if (weapon.isContactWeapon()) {
        // Weapon is basically a contact weapon, so let the attacker pathfind into the target.
        ai.ignoreObstacle(victim)
        this.setAdjustsDestination(false) // We want to run into the target.
        ai.setPathExtraDistance(10 * PATHFIND_CELL_SIZE_F) // We don't want it to slow down.
      }

      this.m_goalPosition.set(this.m_prevVictimPos)
      this.m_waitingForPath = true
      if (RTS.GENERALS && ai.isBlockedAndStuck()) {
        ai.requestPath(this.m_goalPosition, this.getAdjustsDestination())
        return true
      }

      const pos = attackCenter
      victim.getGeometryInfo().getCenterPosition(victim.getPosition()!, pos)

      ai.requestAttackPath(victim.getID(), pos)
      this.m_stopIfInRange = false // we have calculated a position to shoot from, so go there.

      return true
    } else {
      // goal position.
      this.setAdjustsDestination(true)
      this.m_stopIfInRange = false // Attack position is used by missiles, and they hit the position.
      this.m_goalPosition.set(this.getMachineGoalPosition()!)
      if (!forceRepath) return true // fixed positions don't move.
      // must use computeAttackPath so that min ranges are considered.
      this.m_waitingForPath = true
      ai.requestAttackPath(ObjectID.INVALID_ID, this.m_goalPosition)
      return true
    }
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferCoord3D(this.m_prevVictimPos)
    xfer.xferUnsignedInt(refTo(this, 'm_approachTimestamp'))
    xfer.xferBool(refTo(this, 'm_follow'))
    xfer.xferBool(refTo(this, 'm_isAttackingObject'))
    xfer.xferBool(refTo(this, 'm_stopIfInRange'))
    xfer.xferBool(refTo(this, 'm_isInitialApproach'))
  }

  updateInternal(): StateReturnType {
    const ai = this.getMachineOwner()!.getAI()!
    if (this.getMachine()!.isGoalObjectDestroyed()) {
      ai.notifyVictimIsDead()
      ai.setCurrentVictim(null)
      return StateReturnType.STATE_FAILURE
    }
    this.m_stopIfInRange = !ai.isAttackPath()

    let code: StateReturnType = StateReturnType.STATE_FAILURE
    const source = this.getMachineOwner()!
    const weapon = source.getCurrentWeapon()
    const victim = this.getMachineGoalObject()
    if (victim) {
      if (!RTS.GENERALS && source.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_COMPUTER) {
        const hunt = ai.getCurrentStateID() === AIStateType.AI_HUNT
        // Computer player.  Don't chase aircraft unless hunting. jba [8/27/2003]
        if (!hunt && victim.isKindOf(KindOfType.KINDOF_AIRCRAFT) && victim.isAirborneTarget()) {
          return StateReturnType.STATE_FAILURE
        }
      }
      if (
        victim.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) &&
        !victim.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) &&
        !victim.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED) &&
        !(Pro.repairs && isClearing(this.getMachineOwner()!, victim)) // A closed fault: nobody goes near a mine that he cannot see, although he is told to clear it.
      ) {
        return StateReturnType.STATE_FAILURE // If obj is stealthed, can no longer approach.
      }
      ai.setCurrentVictim(victim)
      // Attacking an object.
      if (weapon && weapon.isContactWeapon() && weapon.isWithinAttackRange(source, victim)) {
        return StateReturnType.STATE_SUCCESS
      }
      if (shootsFromWhereItIs(source, null, victim)) return StateReturnType.STATE_SUCCESS
      if (this.m_stopIfInRange && weapon && weapon.isWithinAttackRange(source, victim)) {
        let viewBlocked = false
        if (ai.isDoingGroundMovement() && !victim.isSignificantlyAboveTerrain()) {
          viewBlocked = G.TheAI!.pathfinder()!.isAttackViewBlockedByObstacle(source, source.getPosition()!, victim, victim.getPosition()!)
        }
        if (!viewBlocked) {
          return StateReturnType.STATE_SUCCESS
        }
      }
      // find a good spot to shoot from
      if (this.computePath() === false) return StateReturnType.STATE_SUCCESS
      code = super.update()

      if (code !== StateReturnType.STATE_CONTINUE) {
        return StateReturnType.STATE_SUCCESS // Always return state success, as state failure exits the attack.
        // we may need to aim & do another approach if the target moved.  jba.
      }
    } else {
      // Attacking a position.
      if (shootsFromWhereItIs(source, this.m_goalPosition, null)) return StateReturnType.STATE_SUCCESS
      // find a good spot to shoot from
      if (this.m_stopIfInRange && weapon && weapon.isWithinAttackRange_Object_Coord3D(source, this.m_goalPosition)) {
        let viewBlocked = false
        if (ai.isDoingGroundMovement()) {
          viewBlocked = G.TheAI!.pathfinder()!.isAttackViewBlockedByObstacle(source, source.getPosition()!, null, this.m_goalPosition)
        }
        if (!viewBlocked) {
          return StateReturnType.STATE_SUCCESS
        }
      }
      if (this.computePath() === false) return StateReturnType.STATE_FAILURE
      code = super.update()
    }
    return code
  }
}

export class AIAttackPursueTargetState extends AIInternalMoveToState {
  readonly m_prevVictimPos = new Coord3D() // Where we think our victim is
  m_approachTimestamp = 0 // When we last computed an approach goal
  declare m_follow: boolean // If true, follow object until it dies
  declare m_isAttackingObject: boolean // If false, attacking position
  m_stopIfInRange = false // If true, we check and stop as soon we can fire.  Used when we have to path to the object instead of to a firing position.
  m_isInitialApproach = true // If true, we can attack other units along the way.
  declare m_isForceAttacking: boolean

  constructor(machine: StateMachine | null, follow: boolean, attackingObject: boolean, forceAttacking: boolean) {
    super(machine, 'AIAttackPursueTargetState')
    this.m_follow = follow
    this.m_isAttackingObject = attackingObject
    this.m_isForceAttacking = forceAttacking
  }

  override isAttack(): boolean { return true }

  override onEnter(): StateReturnType {
    // contained by AIAttackState, so no separate timer
    // If we return STATE_SUCCESS or STATE_FAILURE, we proceed to AIAttackApproachTargetState.
    const source = this.getMachineOwner()!
    const ai = source.getAI()!

    if (source.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
      return StateReturnType.STATE_SUCCESS // Projectiles go directly to AIAttackApproachTargetState.
    }

    if (this.getMachine()!.isGoalObjectDestroyed()) {
      return StateReturnType.STATE_SUCCESS // Already killed victim.
    }
    if (!this.m_isAttackingObject) {
      return StateReturnType.STATE_SUCCESS // only pursue objects - positions don't move.
    }

    this.setAdjustsDestination(false)

    // Check here:  If we are a player, and we got to this state via an ai command (ie we auto-acquired),
    // we don't want to chase the unit.
    // Kris (July 2003): If we are retaliating... don't succeed out!
    if (ai.getCurrentStateID() !== AIStateType.AI_GUARD_RETALIATE) {
      if (source.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_HUMAN) {
        if (ai.getLastCommandSource() === CommandSourceType.CMD_FROM_AI) {
          return StateReturnType.STATE_SUCCESS
        }
      }
    }

    this.m_prevVictimPos.x = 0
    this.m_prevVictimPos.y = 0
    this.m_prevVictimPos.z = 0

    this.m_approachTimestamp = -AIAttackPursueTargetState_MIN_RECOMPUTE_TIME >>> 0

    // See if we're close enough.
    const victim = this.getMachineGoalObject()
    if (victim) {
      const weapon = source.getCurrentWeapon()
      if (!weapon) {
        return StateReturnType.STATE_FAILURE
      }
      if (!canPursue(source, weapon, victim)) {
        return StateReturnType.STATE_SUCCESS
      }
    } else {
      return StateReturnType.STATE_SUCCESS // gotta have a victim.
    }
    // If we have a turret, start aiming.
    const tur = ai.getWhichTurretForCurWeapon()
    if (tur !== WhichTurretType.TURRET_INVALID) {
      ai.setTurretTargetObject(tur, victim, this.m_isForceAttacking)
    } else {
      return StateReturnType.STATE_SUCCESS // we only pursue with turrets, as non-turreted weapons can't fire on the run.
    }

    // find a good spot to shoot from
    if (this.computePath() === false) return StateReturnType.STATE_SUCCESS

    return super.onEnter()
  }

  override onExit(status: StateExitType): void {
    // contained by AIAttackState, so no separate timer
    super.onExit(status)

    this.m_isInitialApproach = false // We only want to allow turreted things to fire at enemies during their first approach
  }

  override update(): StateReturnType {
    // contained by AIAttackState, so no separate timer

    const code = this.updateInternal()
    const source = this.getMachineOwner()!
    const ai = source.getAI()!

    if (this.m_isInitialApproach) {
      const tur = ai.getWhichTurretForCurWeapon()
      if (tur !== WhichTurretType.TURRET_INVALID) {
        const temporaryTarget = ai.getNextMoodTarget(true, false)
        if (temporaryTarget) {
          ai.setTurretTargetObject(tur, temporaryTarget, this.m_isForceAttacking)
        }
      }
    }

    return code
  }

  /**
   * Compute a valid spot to fire our weapon from.
   * Result in m_goalPosition.
   * Return false if can't find a good spot.
   */
  override computePath(): boolean {
    let forceRepath = false

    // if we're immobile we can't possibly approach the target
    if (this.getMachineOwner()!.isMobile() === false) return false

    const ai = this.getMachineOwner()!.getAI()!

    if (ai.isBlockedAndStuck()) {
      return false
    }
    if (this.m_waitingForPath) return true

    if (!forceRepath && ai.getPath() === null && !ai.isWaitingForPath()) {
      forceRepath = true
    }

    // force minimum time between recomputation
    if (!forceRepath && (G.TheGameLogic!.getFrame() - this.m_approachTimestamp) >>> 0 < AIAttackPursueTargetState_MIN_RECOMPUTE_TIME) {
      return true
    }

    this.m_approachTimestamp = G.TheGameLogic!.getFrame()

    // if we have a goal object, move to it, otherwise fail & continue to AIAttackApproachTargetState
    if (this.getMachineGoalObject()) {
      const source = this.getMachineOwner()!
      // if our victim's position hasn't changed, don't re-path
      if (!forceRepath && isSamePosition(source.getPosition()!, this.m_prevVictimPos, this.getMachineGoalObject()!.getPosition()!)) return true

      const weapon = source.getCurrentWeapon()
      if (!weapon) {
        return false
      }
      if (!canPursue(source, weapon, this.getMachineGoalObject()!)) {
        return false
      }

      // remember where we think our victim is, so if it moves, we can re-path
      const victim = this.getMachineGoalObject()!
      this.m_prevVictimPos.set(victim.getPosition()!)

      this.setAdjustsDestination(true)

      this.m_goalPosition.set(this.m_prevVictimPos)
      this.m_waitingForPath = true
      ai.requestPath(this.m_goalPosition, false)
      this.m_stopIfInRange = false // we have calculated a position to shoot from, so go there.
      return true
    }

    return false
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferCoord3D(this.m_prevVictimPos)
    xfer.xferUnsignedInt(refTo(this, 'm_approachTimestamp'))
    xfer.xferBool(refTo(this, 'm_follow'))
    xfer.xferBool(refTo(this, 'm_isAttackingObject'))
    xfer.xferBool(refTo(this, 'm_stopIfInRange'))
    xfer.xferBool(refTo(this, 'm_isInitialApproach'))
  }

  updateInternal(): StateReturnType {
    const ai = this.getMachineOwner()!.getAI()!
    if (this.getMachine()!.isGoalObjectDestroyed()) {
      ai.notifyVictimIsDead()
      ai.setCurrentVictim(null)
      return StateReturnType.STATE_FAILURE
    }
    this.m_stopIfInRange = false

    const source = this.getMachineOwner()!
    let code: StateReturnType = StateReturnType.STATE_FAILURE
    const victim = this.getMachineGoalObject()
    if (victim) {
      if (
        victim.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) &&
        !victim.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) &&
        !victim.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED)
      ) {
        return StateReturnType.STATE_FAILURE // If obj is stealthed, can no longer pursue.
      }
      ai.setCurrentVictim(victim)
      // Attacking an object.
      // find a good spot to shoot from
      if (this.computePath() === false) return StateReturnType.STATE_FAILURE
      code = super.update()
      if (code !== StateReturnType.STATE_CONTINUE) {
        return StateReturnType.STATE_SUCCESS // Always return state success, as state failure exits the attack.
        // we may need to aim & do another approach if the target moved.  jba.
      }
      const weapon = source.getCurrentWeapon()
      if (!weapon) return StateReturnType.STATE_FAILURE
      // If we have a turret, start aiming.
      const tur = ai.getWhichTurretForCurWeapon()
      if (tur === WhichTurretType.TURRET_INVALID) {
        return StateReturnType.STATE_SUCCESS // We currently only pursue with a turret weapon.
      }

      let viewBlocked = false
      if (ai.isDoingGroundMovement() && !victim.isSignificantlyAboveTerrain()) {
        viewBlocked = G.TheAI!.pathfinder()!.isAttackViewBlockedByObstacle(source, source.getPosition()!, victim, victim.getPosition()!)
      }
      if (!viewBlocked && victim.getPhysics() && weapon.isWithinAttackRange(source, victim)) {
        // If we have a turret, start aiming.
        ai.setTurretTargetObject(tur, victim, this.m_isForceAttacking)
        //  match speeds;
        this.m_isInitialApproach = false
        let victimSpeed = victim.getPhysics()!.getForwardSpeed2D()
        if (weapon.isGoalPosWithinAttackRange(source, source.getPosition(), victim, victim.getPosition())) {
          victimSpeed = fround(victimSpeed * fround(0.95))
        }
        if (source.canCrushOrSquish(victim)) {
          victimSpeed = FAST_AS_POSSIBLE
        }
        ai.setDesiredSpeed(victimSpeed)
      } else {
        ai.setDesiredSpeed(FAST_AS_POSSIBLE)
      }
    }
    return code
  }
}

/** Execute an Attack-Move */
export class AIAttackMoveToState extends AIMoveToState {
  m_commandSrc: CommandSourceType = 0 // Original command source.  We switch to CMD_FROM_AI when auto-acquiring.
  m_attackMoveMachine: StateMachine | null = null
  m_frameToSleepUntil = 0
  m_retryCount = 0

  constructor(machine: StateMachine | null) {
    super(machine)
    this.m_isMoveTo = false
    this.m_frameToSleepUntil = 0
    this.m_retryCount = AIAttackMoveToState_ATTACK_RETRY_COUNT
    this.m_attackMoveMachine = new AIAttackMoveStateMachine(this.getMachineOwner(), 'AIAttackMoveMachine')
    this.m_attackMoveMachine.initDefaultState()
  }

  override destroy(): void {
    this.m_attackMoveMachine?.Release_Ref()
    super.destroy()
  }

  override isAttack(): boolean { return this.m_attackMoveMachine ? this.m_attackMoveMachine.isInAttackState() : false }
  /** In the frame in which it may look for a target again it has to be awake: otherwise its turret looks first, and it drives past the enemy. */
  override canRest(): boolean { return this.getMachineOwner()!.getAI()!.getNextMoodCheckTime() > G.TheGameLogic!.getFrame() + 6 }

  override onEnter(): StateReturnType {
    const owner = this.getMachineOwner()!
    const ai = owner.getAI()!
    this.m_attackMoveMachine!.clear()
    this.m_attackMoveMachine!.setState(AIStateType.AI_IDLE)
    this.m_commandSrc = ai.getLastCommandSource()
    this.m_retryCount = AIAttackMoveToState_ATTACK_RETRY_COUNT
    this.m_frameToSleepUntil = 0

    return super.onEnter()
  }

  override onExit(status: StateExitType): void {
    this.m_attackMoveMachine!.setState(AIStateType.AI_IDLE)
    super.onExit(status)
  }

  override update(): StateReturnType {
    const owner = this.getMachineOwner()!
    const ai = owner.getAI()!
    const attackMoveMachine = this.m_attackMoveMachine!

    let forceRetargetThisFrame = false
    let shouldRepathThisFrame = false

    const jetAI = ai.getJetAIUpdate()
    if (!RTS.GENERALS && jetAI && jetAI.isOutOfSpecialReloadAmmo()) {
      //We need to return to base to reload!
      return StateReturnType.STATE_SUCCESS
    }

    if (!attackMoveMachine.isInIdleState()) {
      ai.setLocomotorGoalNone()
      owner.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_MOVING)
      attackMoveMachine.updateStateMachine()

      // if the machine is now idling, then we need to attempt to get a new target
      if (attackMoveMachine.isInIdleState()) {
        forceRetargetThisFrame = true
        shouldRepathThisFrame = true
        ai.friend_setLastCommandSource(this.m_commandSrc)
      } else {
        return StateReturnType.STATE_CONTINUE
      }
    }

    if (attackMoveMachine.isInIdleState()) {
      if (fetchCrate(ai, attackMoveMachine)) return StateReturnType.STATE_CONTINUE

      const nextObjectToAttack = ai.getNextMoodTarget(!forceRetargetThisFrame, false)
      if (nextObjectToAttack !== null) {
        ai.friend_endingMove()
        attackMoveMachine.setGoalObject(nextObjectToAttack)
        attackMoveMachine.setState(AIStateType.AI_ATTACK_OBJECT)
        // Note that we picked up this command from the ai.
        ai.friend_setLastCommandSource(CommandSourceType.CMD_FROM_AI)
        // we don't want an update to take place 'till next frame.
        return StateReturnType.STATE_CONTINUE
      }
    }

    if (this.m_frameToSleepUntil > G.TheGameLogic!.getFrame()) {
      return StateReturnType.STATE_CONTINUE
    } else if (this.m_frameToSleepUntil === G.TheGameLogic!.getFrame()) {
      shouldRepathThisFrame = true
    }

    if (shouldRepathThisFrame) {
      super.onEnter()
      this.forceRepath()
    }

    let ret = super.update()
    if (ret !== StateReturnType.STATE_CONTINUE && !IS_STATE_SLEEP(ret)) {
      if (this.m_retryCount < 1) return ret
      /* check for close enough. */
      const distSqr = fround(sqr(fround(owner.getPosition()!.x - this.m_pathGoalPosition.x)) + sqr(fround(owner.getPosition()!.y - this.m_pathGoalPosition.y)))
      if (distSqr < sqr(fround(AIAttackMoveToState_ATTACK_CLOSE_ENOUGH_CELLS * PATHFIND_CELL_SIZE_F))) {
        return ret
      }

      ret = StateReturnType.STATE_CONTINUE
      this.m_retryCount--
      // Sleep 3 seconds.  We can attack during these frames, just not move.
      this.m_frameToSleepUntil = (G.TheGameLogic!.getFrame() + 3 * LOGICFRAMES_PER_SECOND) >>> 0
    }
    return ret
  }

  override crc(_xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 2
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    if (version.value >= 2) {
      xfer.xferUnsignedInt(refTo(this, 'm_frameToSleepUntil'))
      xfer.xferInt(refTo(this, 'm_retryCount'))
    }
    xfer.xferSnapshot(this.m_attackMoveMachine)
  }

  override loadPostProcess(): void {}
}

// Scratch objects of the functions that follow a path. None of these functions is entered again while it uses one.
const groupCenter = new Coord3D()
const pathDelta = new Coord2D()
const pathfindExtent = new Region3D()
const waypointDest = new Coord3D()

/** Follow a waypoint path */
export class AIFollowWaypointPathState extends AIInternalMoveToState {
  readonly m_groupOffset = new Coord2D()
  m_angle = 0
  m_framesSleeping = 0
  m_currentWaypoint: Waypoint | null = null
  m_priorWaypoint: Waypoint | null = null
  m_appendGoalPosition = false
  declare readonly m_moveAsGroup: boolean
  // this is necessary because we derive from FollowWaypointPathState, but we do not want to incur the
  // expense of checking RTTI to determine whether we are actually a FollowWaypointPathState or not
  declare readonly m_isFollowWaypointPathState: boolean // derived classes should set this false.

  constructor(machine: StateMachine | null, asGroup: boolean, isFollow = true) {
    super(machine, 'AIFollowWaypointPathState')
    this.m_isFollowWaypointPathState = isFollow
    this.m_moveAsGroup = asGroup
  }

  override canSettle(): boolean { return true }

  override onEnter(): StateReturnType {
    this.m_appendGoalPosition = false // not moving off the map at this point.
    this.m_priorWaypoint = null
    this.m_currentWaypoint = (this.getMachine() as AIStateMachine).getGoalWaypoint()
    const ai = this.getMachineOwner()!.getAI()!

    if (this.m_currentWaypoint === null && !this.m_moveAsGroup) return StateReturnType.STATE_FAILURE

    this.getMachine()!.setGoalPosition(this.m_currentWaypoint!.getLocation())

    this.m_framesSleeping = 0
    this.m_groupOffset.x = this.m_groupOffset.y = 0

    const obj = this.getMachineOwner()!

    let speed: number = FAST_AS_POSSIBLE
    if (this.m_moveAsGroup && this.m_currentWaypoint) {
      obj.getTeam()!.setCurrentWaypoint(this.m_currentWaypoint)
      const group = ai.getGroup()
      if (group) {
        speed = group.getSpeed()
        group.getCenter(groupCenter)
        this.m_groupOffset.x = fround(obj.getPosition()!.x - groupCenter.x)
        this.m_groupOffset.y = fround(obj.getPosition()!.y - groupCenter.y)
      }
    }
    if (this.m_currentWaypoint === null && this.m_moveAsGroup) {
      this.m_currentWaypoint = obj.getTeam()!.getCurrentWaypoint()
    }
    // set initial movement goal
    this.computeGoal(this.m_moveAsGroup)
    const ret = super.onEnter()

    ai.setDesiredSpeed(speed)

    // Update the extra path distance.   AIInternalMoveToState::onEnter resets it.
    ai.setPathExtraDistance(this.calcExtraPathDistance())
    if (this.hasNextWaypoint()) {
      // We are in the middle of a path, so don't set the final goal location yet.
      this.setAdjustsDestination(false)
    } else {
      this.setAdjustsDestination(ai.isDoingGroundMovement())
      if (this.getAdjustsDestination()) {
        if (!G.TheAI!.pathfinder()!.adjustDestination(this.getMachineOwner(), ai.getLocomotorSet(), this.m_goalPosition)) {
          return StateReturnType.STATE_FAILURE
        }
        G.TheAI!.pathfinder()!.updateGoal(this.getMachineOwner(), this.m_goalPosition, this.m_goalLayer)
      }
      // urg. hacky. if we are a projectile on the last segment, turn on precise z-pos.
      if (obj.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
        if (ai.getCurLocomotor()) ai.getCurLocomotor()!.setUsePreciseZPos(true)
      }
    }
    return ret
  }

  override onExit(status: StateExitType): void {
    super.onExit(status)

    // turn off precision-z-pos when we exit, just in case.
    const ai = this.getMachineOwner()!.getAI()
    if (ai && ai.getCurLocomotor()) {
      ai.getCurLocomotor()!.setUsePreciseZPos(false)
      ai.getCurLocomotor()!.setUltraAccurate(false)
    }
  }

  override update(): StateReturnType {
    if (this.m_framesSleeping > 0) {
      this.m_framesSleeping--
      return StateReturnType.STATE_CONTINUE
    }
    const obj = this.getMachineOwner()!
    const ai = obj.getAI()!

    this.getMachine()!.setGoalPosition(this.m_currentWaypoint!.getLocation())

    const adjustment = ai.getMoodMatrixActionAdjustment(MoodMatrixAction.MM_Action_Move)
    if (this.m_isFollowWaypointPathState && adjustment & MoodActionAdjustment.MAA_Action_To_AttackMove) {
      if (this.m_moveAsGroup) {
        ai.aiAttackFollowWaypointPathAsTeam(this.m_currentWaypoint, NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_AI)
      } else {
        ai.aiAttackFollowWaypointPath(this.m_currentWaypoint, NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_AI)
      }
    }

    if (this.m_appendGoalPosition) {
      const thePath = ai.getPath()
      if (!ai.isWaitingForPath() && ai.getPath()) {
        thePath!.appendNode(this.m_goalPosition, PathfindLayerEnum.LAYER_GROUND) // waypoints are always on the ground.
        this.m_appendGoalPosition = false // just did it.
      }
    }
    if (this.m_moveAsGroup && this.m_currentWaypoint !== obj.getTeam()!.getCurrentWaypoint()) {
      this.m_priorWaypoint = this.m_currentWaypoint
      this.m_currentWaypoint = obj.getTeam()!.getCurrentWaypoint()
      if (this.m_currentWaypoint === null) {
        return StateReturnType.STATE_SUCCESS
      }
      this.computeGoal(false)
      if (this.getAdjustsDestination() && ai.isDoingGroundMovement()) {
        if (!G.TheAI!.pathfinder()!.adjustDestination(obj, ai.getLocomotorSet(), this.m_goalPosition)) {
          return StateReturnType.STATE_FAILURE
        }
      }
      ai.friend_startingMove()
      this.computePath()
      if (this.getAdjustsDestination()) {
        G.TheAI!.pathfinder()!.updateGoal(obj, this.m_goalPosition, this.m_goalLayer)
      }
    }

    // do movement
    let status = super.update()

    // We may want to allow ourselves to bail out of this one early. In order to do this, we check and
    // see if we're moving as a group, and then if our team is owned by an AI Skirmish player.
    // If it is, then we compute the group centroid, and see if it is within some distance of the
    if (this.m_moveAsGroup) {
      if (obj.getControllingPlayer()!.isSkirmishAIPlayer()) {
        const team = obj.getTeam()!
        const group = G.TheAI!.createGroup()!
        team.getTeamAsAIGroup(group)

        const pos = groupCenter
        group.getCenter(pos)

        pos.x = fround(pos.x - this.m_goalPosition.x)
        pos.y = fround(pos.y - this.m_goalPosition.y)
        pos.z = 0

        const numInGroup = group.getCount()
        if (pos.length() <= fround(numInGroup * G.TheAI!.getAiData()!.m_skirmishGroupFudgeValue)) {
          // Consider ourselves close enough.
          status = StateReturnType.STATE_SUCCESS
        }
      }
    }

    // if move to has finished, move to next point on waypoint path
    if (status !== StateReturnType.STATE_CONTINUE) {
      this.m_currentWaypoint = this.getNextWaypoint()

      if (this.m_priorWaypoint) ai.setPriorWaypointID(this.m_priorWaypoint.getID())
      if (this.m_currentWaypoint) ai.setCurrentWaypointID(this.m_currentWaypoint.getID())

      // if there are no links from this waypoint, we're done
      if (this.m_currentWaypoint === null) {
        /// Trigger "end of waypoint path" scripts (jba)
        ai.setCompletedWaypoint(this.m_priorWaypoint)
        return StateReturnType.STATE_SUCCESS
      }
      if (this.m_moveAsGroup) {
        obj.getTeam()!.setCurrentWaypoint(this.m_currentWaypoint)
      }

      this.computeGoal(false)
      if (this.getAdjustsDestination() && ai.isDoingGroundMovement()) {
        if (!G.TheAI!.pathfinder()!.adjustDestination(obj, ai.getLocomotorSet(), this.m_goalPosition)) {
          return StateReturnType.STATE_FAILURE
        }
      }
      ai.friend_startingMove()
      this.computePath()
      if (this.getAdjustsDestination()) {
        G.TheAI!.pathfinder()!.updateGoal(obj, this.m_goalPosition, this.m_goalLayer)
      }

      return StateReturnType.STATE_CONTINUE
    }
    return status
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferCoord2D(this.m_groupOffset)
    xfer.xferReal(refTo(this, 'm_angle'))
    xfer.xferInt(refTo(this, 'm_framesSleeping'))

    const id = ref<number>(WaypointID.INVALID_WAYPOINT_ID)
    if (this.m_currentWaypoint) {
      id.value = this.m_currentWaypoint.getID()
    }
    xfer.xferUnsignedInt(id)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      this.m_currentWaypoint = G.TheTerrainLogic!.getWaypointByID(id.value)
    }
    id.value = WaypointID.INVALID_WAYPOINT_ID
    if (this.m_priorWaypoint) {
      id.value = this.m_priorWaypoint.getID()
    }
    xfer.xferUnsignedInt(id)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      this.m_priorWaypoint = G.TheTerrainLogic!.getWaypointByID(id.value)
    }

    xfer.xferBool(refTo(this, 'm_appendGoalPosition'))
  }

  computeGoal(_useGroupOffsets: boolean): void {
    if (this.m_currentWaypoint === null) return

    const obj = this.getMachineOwner()!
    const ai = obj.getAI()!
    waypointDest.set(this.m_currentWaypoint.getLocation()!)

    this.m_goalLayer = PathfindLayerEnum.LAYER_GROUND // waypoints are always on the ground.

    if (G.TheAI!.pathfinder()!.isPointOnWall(waypointDest)) {
      // except when they're on the wall.  jba.
      waypointDest.z = G.TheAI!.pathfinder()!.getWallHeight()
      this.m_goalLayer = PathfindLayerEnum.LAYER_WALL
    }

    ai.setPathExtraDistance(this.calcExtraPathDistance())
    if (this.hasNextWaypoint()) {
      // We are in the middle of a path, so don't set the final goal location yet.
      this.setAdjustsDestination(false)
    } else {
      this.setAdjustsDestination(true)
      // urg. hacky. if we are a projectile on the last segment, turn on precise z-pos.
      if (obj.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
        if (ai.getCurLocomotor()) ai.getCurLocomotor()!.setUsePreciseZPos(true)
      }
    }

    this.m_goalPosition.set(waypointDest)
    this.m_goalPosition.x = fround(this.m_goalPosition.x + this.m_groupOffset.x)
    this.m_goalPosition.y = fround(this.m_goalPosition.y + this.m_groupOffset.y)
    if (this.m_goalLayer === PathfindLayerEnum.LAYER_WALL) {
      if (!G.TheAI!.pathfinder()!.isPointOnWall(this.m_goalPosition)) {
        this.m_goalPosition.set(waypointDest)
      }
    } else {
      this.m_goalPosition.z = G.TheTerrainLogic!.getGroundHeight(this.m_goalPosition.x, this.m_goalPosition.y)
    }
    G.TheTerrainLogic!.getMaximumPathfindExtent(pathfindExtent)

    if (!RTS.GENERALS && pathfindExtent.isInRegionNoZ(waypointDest)) {
      // The waypoint is on the map.  Check & see if the adjusted position is off map [8/28/2003]
      if (!pathfindExtent.isInRegionNoZ(this.m_goalPosition)) {
        // clamp to in region. [8/28/2003]
        if (this.m_goalPosition.x < fround(pathfindExtent.lo.x + PATHFIND_CELL_SIZE_F)) {
          this.m_goalPosition.x = fround(pathfindExtent.lo.x + PATHFIND_CELL_SIZE_F)
        }
        if (this.m_goalPosition.y < fround(pathfindExtent.lo.y + PATHFIND_CELL_SIZE_F)) {
          this.m_goalPosition.y = fround(pathfindExtent.lo.y + PATHFIND_CELL_SIZE_F)
        }
        if (this.m_goalPosition.x > fround(pathfindExtent.hi.x - PATHFIND_CELL_SIZE_F)) {
          this.m_goalPosition.x = fround(pathfindExtent.hi.x - PATHFIND_CELL_SIZE_F)
        }
        if (this.m_goalPosition.y > fround(pathfindExtent.hi.y - PATHFIND_CELL_SIZE_F)) {
          this.m_goalPosition.y = fround(pathfindExtent.hi.y - PATHFIND_CELL_SIZE_F)
        }
      }
    }

    if (!pathfindExtent.isInRegionNoZ(this.m_goalPosition)) {
      this.setAdjustsDestination(false) // moving off the map.
      ai.getCurLocomotor()?.setAllowInvalidPosition(true) // allow it to move off the map. The original crashes without a locomotor, here and in the exact state.
      this.m_appendGoalPosition = true // Moving off the map.
    }
  }

  calcExtraPathDistance(): number {
    let extra = fround(PATHFIND_CELL_SIZE_F / 10)
    let curWay = this.m_currentWaypoint
    let limit = 5 // just look ahead 5, in case of circular paths.  jba
    while (curWay && limit > 0) {
      limit--
      const linkCount = curWay.getNumLinks()
      if (linkCount === 0) return extra
      const which = 0
      const nextWay: Waypoint = curWay.getLink(which)!
      pathDelta.x = fround(nextWay.getLocation()!.x - curWay.getLocation()!.x)
      pathDelta.y = fround(nextWay.getLocation()!.y - curWay.getLocation()!.y)
      extra = fround(extra + pathDelta.length())
      curWay = nextWay
    }
    return extra
  }

  getNextWaypoint(): Waypoint | null {
    const linkCount = this.m_currentWaypoint!.getNumLinks()
    const which = GameLogicRandomValue(0, linkCount - 1)
    const nextWay = this.m_currentWaypoint!.getLink(which)
    this.m_priorWaypoint = this.m_currentWaypoint

    this.getMachine()!.setGoalPosition(this.m_currentWaypoint!.getLocation()) // THANKS, JOHN
    return nextWay
  }

  hasNextWaypoint(): boolean {
    return this.m_currentWaypoint!.getNumLinks() > 0
  }
}

/** Follow a waypoint path exactly */
export class AIFollowWaypointPathExactState extends AIInternalMoveToState {
  m_lastWaypoint: Waypoint | null = null
  declare readonly m_moveAsGroup: boolean

  constructor(machine: StateMachine | null, asGroup: boolean) {
    super(machine, 'AIFollowWaypointPathExactState')
    this.m_moveAsGroup = asGroup
  }

  override onEnter(): StateReturnType {
    const currentWaypoint = (this.getMachine() as AIStateMachine).getGoalWaypoint()
    const ai = this.getMachineOwner()!.getAI()!

    if (currentWaypoint === null) return StateReturnType.STATE_FAILURE

    this.getMachine()!.setGoalPosition(currentWaypoint.getLocation())

    const groupOffset = new Coord2D()

    const obj = this.getMachineOwner()!

    let speed: number = FAST_AS_POSSIBLE
    if (this.m_moveAsGroup) {
      const group = ai.getGroup()
      if (group) {
        speed = group.getSpeed()
        group.getCenter(groupCenter)
        groupOffset.x = fround(obj.getPosition()!.x - groupCenter.x)
        groupOffset.y = fround(obj.getPosition()!.y - groupCenter.y)
      }
    }
    ai.setCanPathThroughUnits(true)
    this.setAdjustsDestination(false)
    // set initial movement goal
    const ret = super.onEnter()
    ai.setPathFromWaypoint(currentWaypoint, groupOffset)
    this.m_lastWaypoint = currentWaypoint
    ai.getCurLocomotor()?.setAllowInvalidPosition(true) // allow it to move off the map.

    ai.setDesiredSpeed(speed)

    return ret
  }

  override onExit(status: StateExitType): void {
    super.onExit(status)

    // turn off precision-z-pos when we exit, just in case.
    const ai = this.getMachineOwner()!.getAI()
    if (ai) {
      ai.setCompletedWaypoint(this.m_lastWaypoint)
      ai.setCanPathThroughUnits(false)
      ai.getCurLocomotor()?.setAllowInvalidPosition(false) // turn off allow it to move off the map.
    }
  }

  override update(): StateReturnType {
    const ai = this.getMachineOwner()!.getAI()
    if (ai) ai.setCanPathThroughUnits(true)
    // do movement
    const status = super.update()

    return status
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)
    const id = ref<number>(WaypointID.INVALID_WAYPOINT_ID)
    if (this.m_lastWaypoint) {
      id.value = this.m_lastWaypoint.getID()
    }
    xfer.xferUnsignedInt(id)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      this.m_lastWaypoint = G.TheTerrainLogic!.getWaypointByID(id.value)
    }
  }
}

/** Follow a waypoint path, attacking targets encountered along the way */
export class AIAttackFollowWaypointPathState extends AIFollowWaypointPathState {
  // We can (and want to) use the attack-move-to logic for when to attack and when to do a normal attack.
  m_attackFollowMachine: StateMachine | null = null

  constructor(machine: StateMachine | null, asGroup: boolean) {
    super(machine, asGroup, false)
    this.m_attackFollowMachine = new AIAttackMoveStateMachine(this.getMachineOwner(), 'AIAttackFollowMachine')
    this.m_attackFollowMachine.initDefaultState()
  }

  override destroy(): void {
    this.m_attackFollowMachine?.Release_Ref()
    super.destroy()
  }

  override isAttack(): boolean { return this.m_attackFollowMachine ? this.m_attackFollowMachine.isInAttackState() : false }

  override onEnter(): StateReturnType {
    this.m_attackFollowMachine!.clear()
    this.m_attackFollowMachine!.setState(AIStateType.AI_IDLE)
    return super.onEnter()
  }

  override onExit(status: StateExitType): void {
    this.m_attackFollowMachine!.setState(AIStateType.AI_IDLE)
    super.onExit(status)
  }

  override update(): StateReturnType {
    const owner = this.getMachineOwner()!
    const ai = owner.getAI()!
    const attackFollowMachine = this.m_attackFollowMachine!

    let forceRetargetThisFrame = false
    let shouldRepathThisFrame = false
    if (!attackFollowMachine.isInIdleState()) {
      ai.setLocomotorGoalNone()
      owner.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_MOVING)
      attackFollowMachine.updateStateMachine()

      // if the machine is now idling, then we need to attempt to get a new target
      if (attackFollowMachine.isInIdleState()) {
        forceRetargetThisFrame = true
        shouldRepathThisFrame = true
      } else {
        return StateReturnType.STATE_CONTINUE
      }
    }

    if (attackFollowMachine.isInIdleState()) {
      if (fetchCrate(ai, attackFollowMachine)) return StateReturnType.STATE_CONTINUE

      const nextObjectToAttack = ai.getNextMoodTarget(!forceRetargetThisFrame, false)
      if (nextObjectToAttack !== null) {
        attackFollowMachine.setGoalObject(nextObjectToAttack)
        attackFollowMachine.setState(AIStateType.AI_ATTACK_OBJECT)

        // we don't want an update to take place 'till next frame.
        return StateReturnType.STATE_CONTINUE
      }
    }

    if (shouldRepathThisFrame) {
      // Update the goal waypoint if we've moved along the path.
      this.computeGoal(this.m_moveAsGroup)
      this.computePath()
    }

    return super.update()
  }

  override crc(_xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferSnapshot(this.m_attackFollowMachine)
  }

  override loadPostProcess(): void {}
}

/** Wanders around following a waypoint path. onEnter and update call those of AIInternalMoveToState and leave out the base's in between. */
export class AIWanderState extends AIFollowWaypointPathState {
  m_waitFrames = 0
  m_timer = 0

  constructor(machine: StateMachine | null) { super(machine, false) }

  override onEnter(): StateReturnType {
    this.m_currentWaypoint = (this.getMachine() as AIStateMachine).getGoalWaypoint()

    const ai = this.getMachineOwner()!.getAI()
    this.m_priorWaypoint = null
    if (this.m_currentWaypoint === null || ai === null) return StateReturnType.STATE_FAILURE
    this.m_groupOffset.x = this.m_groupOffset.y = 0
    const curLoco = ai.getCurLocomotor()
    if (curLoco && curLoco.getWanderWidthFactor() > 0) {
      let delta = REAL_TO_INT_FLOOR(fround(curLoco.getWanderWidthFactor() + 0.5))
      if (delta < 1) delta = 1
      this.m_groupOffset.x = fround(GameLogicRandomValue(-delta, delta) * PATHFIND_CELL_SIZE_F)
      this.m_groupOffset.y = fround(GameLogicRandomValue(-delta, delta) * PATHFIND_CELL_SIZE_F)
    }
    this.m_timer = 0
    this.m_waitFrames = 10 + (this.getMachineOwner()!.getID() & 0x7)
    // set initial movement goal
    this.computeGoal(false)
    const ret = AIInternalMoveToState.prototype.onEnter.call(this)
    ai.setPathExtraDistance(this.calcExtraPathDistance())
    return ret
  }

  override update(): StateReturnType {
    // do movement
    const obj = this.getMachineOwner()!
    const status = AIInternalMoveToState.prototype.update.call(this)
    if (obj.isKindOf(KindOfType.KINDOF_CAN_BE_REPULSED)) {
      this.m_timer--
      if (this.m_timer < 0) {
        this.m_timer = this.m_waitFrames
        const enemy = G.TheAI!.findClosestRepulsor(this.getMachineOwner(), obj.getVisionRange())
        if (enemy) {
          return StateReturnType.STATE_FAILURE
        }
      }
    }
    // if move to has finished, move to next point on waypoint path
    if (status !== StateReturnType.STATE_CONTINUE) {
      const ai = obj.getAI()!

      this.m_currentWaypoint = this.getNextWaypoint()
      // if there are no links from this waypoint, we're done
      if (this.m_currentWaypoint === null) {
        /// Trigger "end of waypoint path" scripts (jba)
        ai.setCompletedWaypoint(this.m_priorWaypoint)

        return StateReturnType.STATE_SUCCESS
      }

      const curLoco = ai.getCurLocomotor()
      if (curLoco && curLoco.getWanderWidthFactor() > 0) {
        let delta = REAL_TO_INT_FLOOR(fround(curLoco.getWanderWidthFactor() + 0.5))
        if (delta < 1) delta = 1
        this.m_groupOffset.x = fround(GameLogicRandomValue(-delta, delta) * PATHFIND_CELL_SIZE_F)
        this.m_groupOffset.y = fround(GameLogicRandomValue(-delta, delta) * PATHFIND_CELL_SIZE_F)
      }
      this.computeGoal(false)
      this.computePath()
      return StateReturnType.STATE_CONTINUE
    }
    // Never leave this state until told to.
    return StateReturnType.STATE_CONTINUE
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferInt(refTo(this, 'm_waitFrames'))
    xfer.xferInt(refTo(this, 'm_timer'))
  }
}

/** Wanders around a point. */
export class AIWanderInPlaceState extends AIInternalMoveToState {
  readonly m_origin = new Coord3D() // The point we're wandering around.
  m_waitFrames = 0
  m_timer = 0

  constructor(machine: StateMachine | null) { super(machine, 'AIWanderInPlaceState') }

  override onEnter(): StateReturnType {
    this.m_origin.set(this.getMachineOwner()!.getPosition()!)

    const ai = this.getMachineOwner()!.getAI()!
    ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_WANDER)

    let delta = 3
    if (ai.getCurLocomotor()) {
      delta = REAL_TO_INT_FLOOR(fround(fround(ai.getCurLocomotor()!.getWanderAboutPointRadius() / PATHFIND_CELL_SIZE_F) + 0.5))
    }
    const offsetX = fround(GameLogicRandomValue(-delta, delta) * PATHFIND_CELL_SIZE_F)
    const offsetY = fround(GameLogicRandomValue(-delta, delta) * PATHFIND_CELL_SIZE_F)
    this.m_goalPosition.set(this.m_origin)
    this.m_goalPosition.x = fround(this.m_goalPosition.x + offsetX)
    this.m_goalPosition.y = fround(this.m_goalPosition.y + offsetY)
    this.m_timer = 0
    this.m_waitFrames = 10 + (this.getMachineOwner()!.getID() & 0x7)
    const ret = super.onEnter()
    return ret
  }

  override update(): StateReturnType {
    // do movement
    const status = super.update()

    const obj = this.getMachineOwner()!
    const ai = this.getMachineOwner()!.getAI()
    if (!ai) return StateReturnType.STATE_FAILURE
    if (obj.isKindOf(KindOfType.KINDOF_CAN_BE_REPULSED)) {
      this.m_timer--
      if (this.m_timer < 0) {
        this.m_timer = this.m_waitFrames
        const enemy = G.TheAI!.findClosestRepulsor(this.getMachineOwner(), obj.getVisionRange())
        if (enemy) {
          return StateReturnType.STATE_FAILURE
        }
      }
    }
    // if move to has finished, move to next point on waypoint path
    if (status !== StateReturnType.STATE_CONTINUE) {
      let delta = 3
      if (ai.getCurLocomotor()) {
        delta = REAL_TO_INT_FLOOR(fround(fround(ai.getCurLocomotor()!.getWanderAboutPointRadius() / PATHFIND_CELL_SIZE_F) + 0.5))
      }
      const offsetX = fround(GameLogicRandomValue(-delta, delta) * PATHFIND_CELL_SIZE_F)
      const offsetY = fround(GameLogicRandomValue(-delta, delta) * PATHFIND_CELL_SIZE_F)
      this.m_goalPosition.set(this.m_origin)
      this.m_goalPosition.x = fround(this.m_goalPosition.x + offsetX)
      this.m_goalPosition.y = fround(this.m_goalPosition.y + offsetY)
      super.onEnter()
      return StateReturnType.STATE_CONTINUE
    }
    // Never leave this state until told to.
    return StateReturnType.STATE_CONTINUE
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferCoord3D(this.m_origin)
    xfer.xferInt(refTo(this, 'm_waitFrames'))
    xfer.xferInt(refTo(this, 'm_timer'))
  }
}

/** Runs around screaming following a waypoint path. onEnter, update and onExit call those of AIInternalMoveToState and leave out the base's in between. */
export class AIPanicState extends AIFollowWaypointPathState {
  m_waitFrames = 0
  m_timer = 0

  constructor(machine: StateMachine | null) { super(machine, false) }

  override onEnter(): StateReturnType {
    this.m_currentWaypoint = (this.getMachine() as AIStateMachine).getGoalWaypoint()

    const obj = this.getMachineOwner()!
    const ai = obj.getAI()!
    if (this.m_currentWaypoint === null) return StateReturnType.STATE_FAILURE
    // set initial movement goal
    const curLoco = ai.getCurLocomotor()
    if (curLoco && curLoco.getWanderWidthFactor() > 0) {
      let delta = REAL_TO_INT_FLOOR(fround(curLoco.getWanderWidthFactor() + 0.5))
      if (delta < 1) delta = 1
      this.m_groupOffset.x = fround(GameLogicRandomValue(-delta, delta) * PATHFIND_CELL_SIZE_F)
      this.m_groupOffset.y = fround(GameLogicRandomValue(-delta, delta) * PATHFIND_CELL_SIZE_F)
    }
    this.computeGoal(false)
    const ret = AIInternalMoveToState.prototype.onEnter.call(this)

    this.m_timer = 0
    this.m_waitFrames = 10 + (this.getMachineOwner()!.getID() & 0x7)
    // Update the extra path distance.   AIInternalMoveToState::onEnter resets it.
    ai.setPathExtraDistance(this.calcExtraPathDistance())
    obj.setModelConditionState(ModelConditionFlagType.MODELCONDITION_PANICKING)

    return ret
  }

  override update(): StateReturnType {
    // do movement
    const status = AIInternalMoveToState.prototype.update.call(this)

    const obj = this.getMachineOwner()!
    if (obj.isKindOf(KindOfType.KINDOF_CAN_BE_REPULSED)) {
      this.m_timer--
      if (this.m_timer < 0) {
        this.m_timer = this.m_waitFrames
        const enemy = G.TheAI!.findClosestRepulsor(this.getMachineOwner(), obj.getVisionRange())
        if (enemy) {
          return StateReturnType.STATE_FAILURE
        }
      }
    }

    // if move to has finished, move to next point on waypoint path
    if (status === StateReturnType.STATE_SUCCESS) {
      const ai = obj.getAI()!

      this.m_currentWaypoint = this.getNextWaypoint()
      // if there are no links from this waypoint, we're done
      if (this.m_currentWaypoint === null) {
        /// Trigger "end of waypoint path" scripts (jba)
        ai.setCompletedWaypoint(this.m_priorWaypoint)

        return StateReturnType.STATE_SUCCESS
      }
      const curLoco = ai.getCurLocomotor()
      if (curLoco && curLoco.getWanderWidthFactor() > 0) {
        let delta = REAL_TO_INT_FLOOR(fround(curLoco.getWanderWidthFactor() + 0.5))
        if (delta < 1) delta = 1
        this.m_groupOffset.x = fround(GameLogicRandomValue(-delta, delta) * PATHFIND_CELL_SIZE_F)
        this.m_groupOffset.y = fround(GameLogicRandomValue(-delta, delta) * PATHFIND_CELL_SIZE_F)
      }
      this.computeGoal(false)
      this.computePath()
      return StateReturnType.STATE_CONTINUE
    }
    // Never leave this state until told to.
    return StateReturnType.STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {
    const obj = this.getMachineOwner()!
    obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_PANICKING)
    AIInternalMoveToState.prototype.onExit.call(this, status)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferInt(refTo(this, 'm_waitFrames'))
    xfer.xferInt(refTo(this, 'm_timer'))
  }
}

/** Follow simple list of points. */
export class AIFollowPathState extends AIInternalMoveToState {
  m_index = 0 // current path index
  m_adjustFinal = true
  m_adjustFinalOverride = false
  m_retryCount = 10

  constructor(machine: StateMachine | null, name = 'AIFollowPathState') { super(machine, name) }

  /** Not before the door of a factory: the next ones have to come out. */
  override canSettle(): boolean { return !this.getMachineOwner()!.getAI()!.isComingOut() }

  override onEnter(): StateReturnType {
    const obj = this.getMachineOwner()!
    const ai = obj.getAI()!

    this.m_index = 0
    const pos = ai.friend_getGoalPathPosition(this.m_index)

    if (pos === null) return StateReturnType.STATE_FAILURE

    // set initial movement goal
    this.m_goalPosition.set(pos)
    const nextPos = ai.friend_getGoalPathPosition(this.m_index + 1)
    this.m_adjustFinal = true

    //Assign this value to the AIUpdateInterface so object's can access this value while
    //determine which waypoints to plot in the waypoint renderer.
    ai.friend_setCurrentGoalPathIndex(this.m_index)

    if (this.getID() === AIStateType.AI_FOLLOW_EXITPRODUCTION_PATH) {
      ai.setCanPathThroughUnits(true)
      this.setAdjustsDestination(false)
      this.m_adjustFinal = true
    }
    const ret = super.onEnter()
    if (obj.getFormationID() !== FormationID.NO_FORMATION_ID) {
      const group = ai.getGroup()
      if (group) {
        const speed = group.getSpeed()
        ai.setDesiredSpeed(speed)
      }
    }
    if (nextPos) {
      pathDelta.x = fround(nextPos.x - pos.x)
      pathDelta.y = fround(nextPos.y - pos.y)
      let offset = pathDelta.length()
      const followingPos = ai.friend_getGoalPathPosition(this.m_index + 2)
      if (followingPos) offset = fround(offset + fround(4 * PATHFIND_CELL_SIZE_F))
      ai.setPathExtraDistance(offset)
      // We are in the middle of a path, so don't set the final goal location yet.
      this.setAdjustsDestination(false)
    } else {
      this.setAdjustsDestination(this.m_adjustFinal)
      ai.setPathExtraDistance(0)

      // urg. hacky. if we are a projectile on the last segment, turn on precise z-pos.
      if (obj.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
        if (ai.getCurLocomotor()) ai.getCurLocomotor()!.setUsePreciseZPos(true)
      }
    }
    return ret
  }

  override onExit(status: StateExitType): void {
    super.onExit(status)

    // turn off precision-z-pos when we exit, just in case.
    const ai = this.getMachineOwner()!.getAI()
    if (!ai) return
    ai.setCanPathThroughUnits(false)
    if (ai.getCurLocomotor()) ai.getCurLocomotor()!.setUsePreciseZPos(false)

    //Assign this value to the AIUpdateInterface so object's can access this value while
    //determine which waypoints to plot in the waypoint renderer.
    ai.friend_setCurrentGoalPathIndex(-1)
  }

  override update(): StateReturnType {
    this.getMachine()!.setGoalPosition(this.m_goalPosition)
    // do movement
    const status = super.update()
    // if move to has finished, move to next point on path
    if (status === StateReturnType.STATE_SUCCESS || status === StateReturnType.STATE_FAILURE) {
      const obj = this.getMachineOwner()!
      const ai = obj.getAI()!
      if (status === StateReturnType.STATE_FAILURE && this.m_retryCount > 0) {
        // If we failed, & haven't reached retry limit, try again.  jba.
        this.m_retryCount--
      } else {
        ++this.m_index
      }
      let pos = ai.friend_getGoalPathPosition(this.m_index)

      let tooClose = true
      while (pos && tooClose) {
        const dx = fround(pos.x - obj.getPosition()!.x)
        const dy = fround(pos.y - obj.getPosition()!.y)
        tooClose = false
        if (fround(sqr(dx) + sqr(dy)) < sqr(PATHFIND_CELL_SIZE_F)) {
          tooClose = !(Large.on && ai.isComingOut()) // Somebody may still stand there: then it goes on to a free place.
        }
        if (tooClose) {
          this.m_index++
          pos = ai.friend_getGoalPathPosition(this.m_index)
        }
      }

      //Assign this value to the AIUpdateInterface so object's can access this value while
      //determine which waypoints to plot in the waypoint renderer.
      ai.friend_setCurrentGoalPathIndex(this.m_index)
      ai.ignoreObstacleID(ObjectID.INVALID_ID) // we have exited whatever object we are leaving, if any.  jba.
      if (pos === null) {
        // reached the end of the path
        return StateReturnType.STATE_SUCCESS
      }

      ai.friend_startingMove()
      // set next movement goal
      this.m_goalPosition.set(pos)
      const nextPos = ai.friend_getGoalPathPosition(this.m_index + 1)

      if (nextPos) {
        pathDelta.x = fround(nextPos.x - pos.x)
        pathDelta.y = fround(nextPos.y - pos.y)
        let offset = pathDelta.length()
        const followingPos = ai.friend_getGoalPathPosition(this.m_index + 2)
        if (followingPos) offset = fround(offset + fround(4 * PATHFIND_CELL_SIZE_F))
        ai.setPathExtraDistance(offset)
        // We are in the middle of a path, so don't set the final goal location yet.
        this.setAdjustsDestination(false)
      } else {
        this.setAdjustsDestination(this.m_adjustFinal && (this.m_adjustFinalOverride || ai.isDoingGroundMovement()))
        if (this.getAdjustsDestination()) {
          if (!G.TheAI!.pathfinder()!.adjustDestination(this.getMachineOwner(), ai.getLocomotorSet(), this.m_goalPosition)) {
            return StateReturnType.STATE_FAILURE
          }
          G.TheAI!.pathfinder()!.updateGoal(this.getMachineOwner(), this.m_goalPosition, G.TheTerrainLogic!.getLayerForDestination(this.m_goalPosition))
        }

        // urg. hacky. if we are a projectile on the last segment, turn on precise z-pos.
        if (obj.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
          if (ai.getCurLocomotor()) ai.getCurLocomotor()!.setUsePreciseZPos(true)
        }
      }
      this.computePath()
      return StateReturnType.STATE_CONTINUE
    }

    return status
  }

  setAdjustFinalDestination(b: boolean): void { this.m_adjustFinal = b }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferInt(refTo(this, 'm_index'))
    xfer.xferBool(refTo(this, 'm_adjustFinal'))
    xfer.xferBool(refTo(this, 'm_adjustFinalOverride'))
  }
}

/** Move to and unload transport. */
export class AIMoveAndEvacuateState extends AIInternalMoveToState {
  readonly m_origin = new Coord3D() // current position - set as goal on exit in case we follow with MoveToAndDelete.

  constructor(machine: StateMachine | null) { super(machine, 'AIMoveAndEvacuateState') }

  override onEnter(): StateReturnType {
    const obj = this.getMachineOwner()!

    this.getMachine()!.lock('AIMoveAndEvacuateState::onEnter') // This state is not user interruptable.

    this.m_origin.set(obj.getPosition()!)
    this.setAdjustsDestination(true)

    // if we have a goal object, move to it, otherwise move to goal position
    if (this.getMachine()!.getGoalObject()) this.m_goalPosition.set(this.getMachine()!.getGoalObject()!.getPosition()!)
    else this.m_goalPosition.set(this.getMachine()!.getGoalPosition()!)
    return super.onEnter()
  }

  override onExit(status: StateExitType): void {
    this.getMachine()!.unlock()
    this.getMachine()!.setGoalPosition(this.m_origin) // In case we follow with a AIMoveAndDeleteState.
    super.onExit(status)
  }

  override update(): StateReturnType {
    const obj = this.getMachine()!.getOwner()!
    if (obj.isEffectivelyDead()) {
      return StateReturnType.STATE_FAILURE
    }

    // do movement
    const status = super.update()
    if (status !== StateReturnType.STATE_CONTINUE) {
      const obj = this.getMachineOwner()!
      if (obj.isEffectivelyDead()) {
        return StateReturnType.STATE_FAILURE
      }

      const ai = obj.getAI()!
      ai.aiEvacuate(false, CommandSourceType.CMD_FROM_AI)
      obj.getTeam()!.setActive()
    }

    return status
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferCoord3D(this.m_origin)
  }
}

/** Move to and delete self.  Used for removing reinforcement transports. */
export class AIMoveAndDeleteState extends AIInternalMoveToState {
  m_appendGoalPosition = false

  constructor(machine: StateMachine | null) { super(machine, 'AIMoveAndDeleteState') }

  override onEnter(): StateReturnType {
    this.setAdjustsDestination(false)
    this.getMachine()!.lock('AIMoveAndDeleteState::onEnter')
    // if we have a goal object, move to it, otherwise move to goal position
    if (this.getMachine()!.getGoalObject()) this.m_goalPosition.set(this.getMachine()!.getGoalObject()!.getPosition()!)
    else this.m_goalPosition.set(this.getMachine()!.getGoalPosition()!)
    this.m_appendGoalPosition = true // We may be moving off the map.
    return super.onEnter()
  }

  override onExit(status: StateExitType): void {
    this.getMachine()!.unlock()
    super.onExit(status)
  }

  override update(): StateReturnType {
    const obj = this.getMachine()!.getOwner()!
    if (obj.isEffectivelyDead()) {
      return StateReturnType.STATE_FAILURE
    }
    // do movement
    const ai = obj.getAI()!
    if (ai.getCurLocomotor()) {
      ai.getCurLocomotor()!.setAllowInvalidPosition(true)
    }
    if (this.m_appendGoalPosition) {
      const thePath = ai.getPath()
      if (!ai.isWaitingForPath() && ai.getPath()) {
        this.m_goalPosition.z = G.TheTerrainLogic!.getGroundHeight(this.m_goalPosition.x, this.m_goalPosition.y)
        thePath!.appendNode(this.m_goalPosition, PathfindLayerEnum.LAYER_GROUND)
        this.m_appendGoalPosition = false // just did it.
      }
    }
    const status = super.update()
    if (status !== StateReturnType.STATE_CONTINUE) {
      const obj = this.getMachineOwner()
      G.TheGameLogic!.destroyObject(obj)
    }
    return status
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferBool(refTo(this, 'm_appendGoalPosition'))
  }
}

export class AIAttackAimAtTargetState extends State {
  declare readonly m_isAttackingObject: boolean
  m_canTurnInPlace = false
  m_setLocomotor = false
  declare m_isForceAttacking: boolean
  constructor(machine: StateMachine | null, attackingObject: boolean, forceAttacking: boolean) {
    super(machine, 'AIAttackAimAtTargetState')
    this.m_isAttackingObject = attackingObject
    this.m_isForceAttacking = forceAttacking
  }

  override isAttack(): boolean { return true }

  override onEnter(): StateReturnType {
    // contained by AIAttackState, so no separate timer
    const source = this.getMachineOwner()!
    const weapon = source.getCurrentWeapon()
    const victim = this.getMachineGoalObject()
    const targetPos = this.getMachineGoalPosition()
    const sourceAI = source.getAI()!
    const victimAI = victim ? victim.getAI() : null

    const curLoco = sourceAI.getCurLocomotor()
    this.m_canTurnInPlace = curLoco ? curLoco.getMinSpeed() === 0 : false

    let inFiringRange = false

    //If the object is garrisoning a building, then we want to force the object
    //to move to the best fire point, check if it's in firing range, and if not
    //move it back so another unit with longer range can!
    const containedBy = source.getContainedBy()
    const contain = containedBy ? containedBy.getContain() : null

    if (containedBy && weapon && contain && (RTS.GENERALS || contain.isEnclosingContainerFor(source))) {
      // non enclosing garrison containers do not use firepoints. Lorenzen, 6/11/03
      if (victim) {
        inFiringRange = contain.attemptBestFirePointPosition(source, weapon, victim)
      } else {
        inFiringRange = contain.attemptBestFirePointPosition_Object_Weapon_Coord3D(source, weapon, targetPos)
      }
    } else if (victim && weapon) inFiringRange = weapon.isWithinAttackRange(source, victim)
    else if (weapon) inFiringRange = weapon.isWithinAttackRange_Object_Coord3D(source, targetPos) //See, I can be attacking the ground.  Perfectly valid.
    else return StateReturnType.STATE_FAILURE // can't happen.

    // add ourself as a targeter BEFORE calling isTemporarilyPreventingAimSuccess().
    if (victimAI) victimAI.addTargeter(source.getID(), true)

    if (sourceAI.areTurretsLinked()) {
      //Order all turrets to attack.
      for (let i = 0; i < WhichTurretType.MAX_TURRETS; i++) {
        if (this.m_isAttackingObject) {
          sourceAI.setTurretTargetObject(i as WhichTurretType, victim, this.m_isForceAttacking)
        } else {
          sourceAI.setTurretTargetPosition(i as WhichTurretType, this.getMachineGoalPosition())
        }
      }
    } else {
      const tur = sourceAI.getWhichTurretForCurWeapon()
      if (tur !== WhichTurretType.TURRET_INVALID) {
        //Order specific turret to attack.
        if (this.m_isAttackingObject) {
          sourceAI.setTurretTargetObject(tur, victim, this.m_isForceAttacking)
        } else {
          sourceAI.setTurretTargetPosition(tur, this.getMachineGoalPosition())
        }
      } else {
        // GS moved contact weapon check in here, because Success can never be given to a unit in this state
        // using a turret to attack.  Check out ::update and you will see.

        const preventing = victimAI !== null && victimAI.isTemporarilyPreventingAimSuccess()

        // Contact weapons don't aim.  They just go boom.  jba.
        if (weapon.isContactWeapon() && inFiringRange && !preventing) return StateReturnType.STATE_SUCCESS
      }
    }
    this.m_setLocomotor = false

    source.setStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_IS_AIMING_WEAPON))
    return StateReturnType.STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {
    // Tell the ai we are done moving, if we set the locomotor goal. Otherwise we already have an appropriate goal, and would "wiggle".
    if (this.m_canTurnInPlace) {
      const sourceAI = this.getMachineOwner()!.getAI()
      if (sourceAI && this.m_setLocomotor) sourceAI.setLocomotorGoalNone()
    }

    this.getMachineOwner()!.clearStatus(STATUS_IS_AIMING_WEAPON)
  }

  /** Orient the machine's owner to face towards the given target */
  override update(): StateReturnType {
    const source = this.getMachineOwner()!
    const sourceAI = source.getAI()!

    if (!source.hasAnyWeapon()) return StateReturnType.STATE_FAILURE

    const victim = this.getMachineGoalObject()
    if (this.m_isAttackingObject) {
      if (!victim || victim.isEffectivelyDead()) return StateReturnType.STATE_FAILURE // can't aim at dead things
    }

    const tur = sourceAI.getWhichTurretForCurWeapon()
    if (tur !== WhichTurretType.TURRET_INVALID) {
      if (this.m_isAttackingObject) sourceAI.setTurretTargetObject(tur, victim, this.m_isForceAttacking)
      else sourceAI.setTurretTargetPosition(tur, this.getMachineGoalPosition())
      // if we have a turret, but it is incapable of turning, turn ourself.
      // (gotta do this for units like the Comanche, which have fake "turrets" solely to allow for attacking-on-the-move...)
      // The Body can never return Success if the weapon is on the turret, or else we end up shooting the current weapon in the wrong direction.
      if (sourceAI.getTurretTurnRate(tur) !== 0) return StateReturnType.STATE_CONTINUE
    }

    const relAngle = this.m_isAttackingObject
      ? G.ThePartitionManager!.getRelativeAngle2D(source, victim)
      : G.ThePartitionManager!.getRelativeAngle2D_Object_Coord3D(source, this.getMachineGoalPosition())

    const REL_THRESH = fround(0.035) // about 2 degrees. (getRelativeAngle2D is current only accurate to about 1.25 degrees)

    const weapon = source.getCurrentWeapon()
    let aimDelta = weapon ? weapon.getAimDelta() : 0

    if (aimDelta < REL_THRESH) aimDelta = REL_THRESH

    if (this.m_canTurnInPlace) {
      if (Math.abs(relAngle) > aimDelta) {
        const desiredAngle = fround(source.getOrientation() + relAngle)
        sourceAI.setLocomotorGoalOrientation(desiredAngle)
        this.m_setLocomotor = true
      }
    } else sourceAI.setLocomotorGoalPositionExplicit(this.m_isAttackingObject ? victim!.getPosition()! : this.getMachineGoalPosition()!)

    if (Math.abs(relAngle) < aimDelta) {
      const victimAI = victim ? victim.getAI() : null
      // add ourself as a targeter BEFORE calling isTemporarilyPreventingAimSuccess().
      // we do this every time thru, just in case we get into a squabble with our turret-ai over whether or not we are a targeter... (srj)
      if (victimAI) victimAI.addTargeter(source.getID(), true)
      const preventing = victimAI && victimAI.isTemporarilyPreventingAimSuccess()
      if (preventing) return StateReturnType.STATE_CONTINUE
      else return StateReturnType.STATE_SUCCESS
    }

    if (source.isDisabledByType(DisabledType.DISABLED_HELD)) {
      // We are contained by something (transport, building). This means we can't actually move to the location and if we are firing on a specific target
      // and that target is no longer in range, then we need to abort the state so it can fire on other targets.
      const weapon = source.getCurrentWeapon()

      let inRange = false
      if (RTS.GENERALS && this.m_isAttackingObject) inRange = weapon ? weapon.isWithinAttackRange_Object_Coord3D(source, victim!.getPosition()) : false
      else if (this.m_isAttackingObject) inRange = weapon ? weapon.isWithinAttackRange(source, victim) : false
      else inRange = weapon ? weapon.isWithinAttackRange_Object_Coord3D(source, this.getMachineGoalPosition()) : false

      // We're no longer in range, so exit with failure so we can automatically reacquire a closer target if possible.
      if (!weapon || !inRange) return StateReturnType.STATE_FAILURE
    }

    return StateReturnType.STATE_CONTINUE
  }

  override crc(_xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferBool(refTo(this, 'm_canTurnInPlace'))
    xfer.xferBool(refTo(this, 'm_setLocomotor'))
  }

  override loadPostProcess(): void {}
}

// These are only read, and handed over by value in the C++.
const STATUS_IS_AIMING_WEAPON = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_IS_AIMING_WEAPON)
const STATUS_IS_FIRING_WEAPON = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_IS_FIRING_WEAPON)
const STATUS_IGNORING_STEALTH = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_IGNORING_STEALTH)
const STATUS_IS_ATTACKING = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_IS_ATTACKING)
const STATUS_FIRING_AND_IGNORING_STEALTH = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_IS_FIRING_WEAPON, ObjectStatusTypes.OBJECT_STATUS_IGNORING_STEALTH)
const STATUS_ALL_OF_ATTACK = MAKE_OBJECT_STATUS_MASK(
  ObjectStatusTypes.OBJECT_STATUS_IS_FIRING_WEAPON, ObjectStatusTypes.OBJECT_STATUS_IS_AIMING_WEAPON, ObjectStatusTypes.OBJECT_STATUS_IS_ATTACKING,
  ObjectStatusTypes.OBJECT_STATUS_IGNORING_STEALTH)

/** The slot of the weapon that AIAttackFireWeaponState::update is about to fire. */
const firedSlot = ref<WeaponSlotType>(WeaponSlotType.PRIMARY_WEAPON)

export class AIWaitState extends State {
  constructor(machine: StateMachine | null) { super(machine, 'AIWaitState') }
  override update(): StateReturnType { return StateReturnType.STATE_CONTINUE }
  override crc(xfer: Xfer | null): void {}
  override xfer(xfer: Xfer | null): void {
    const cv = 1
    xfer!.xferVersion(ref<number>(cv), cv)
  }
  override loadPostProcess(): void {}
}

export abstract class NotifyWeaponFiredInterface {
  abstract notifyFired(): void
  abstract notifyNewVictimChosen(victim: Object | null): void
  abstract isWeaponSlotOkToFire(wslot: WeaponSlotType): boolean
  abstract isAttackingObject(): boolean
  abstract getOriginalVictimPos(): Coord3D | null
}

export class AIAttackFireWeaponState extends State {
  declare m_att: NotifyWeaponFiredInterface | null
  constructor(machine: StateMachine | null, att: NotifyWeaponFiredInterface | null) {
    super(machine, 'AIAttackFireWeaponState')
    this.m_att = att
  }
  override isAttack(): boolean { return true }

  /** Fire the owner's weapon once and exit. */
  override update(): StateReturnType {
    const obj = this.getMachineOwner()!
    let victim = this.getMachineGoalObject()

    if (this.m_att!.isAttackingObject()) {
      // if our target is dead, go ahead and stop.
      if (!victim || victim.isEffectivelyDead()) return StateReturnType.STATE_FAILURE
    }
    const weapon = obj.getCurrentWeapon(firedSlot)
    if (!weapon) return StateReturnType.STATE_FAILURE

    const status = weapon.getStatus()
    if (status === WeaponStatus.PRE_ATTACK) return StateReturnType.STATE_CONTINUE
    else if (status !== WeaponStatus.READY_TO_FIRE) return StateReturnType.STATE_FAILURE

    // this is the weird case where we have multi turrets, and turret 'a' wants to fire, but someone has changed the current weapon to be one not on him.
    // rather than addressing the situation, we just punt and wait for it to clear up on its own.
    if (this.m_att && !this.m_att.isWeaponSlotOkToFire(firedSlot.value)) return StateReturnType.STATE_FAILURE

    // A closed fault: see TurretAIAimTurretState. Another weapon may have been taken since the turret has aimed at somebody of its own choice.
    if (Pro.repairs && victim && this.m_att!.isAttackingObject() && victim !== obj.getAI()?.getGoalObject() && !(weapon.getAntiMask() & getVictimAntiMask(victim))) return StateReturnType.STATE_FAILURE

    // A closed fault: whoever drives away while the other one sets off is not harmed, and yet the shot is used up. A car bomb has only the one, and stands there for ever.
    if (Pro.repairs && victim && this.m_att!.isAttackingObject() && !weapon.getTemplate()!.getAutoReloadsClip() && !weapon.getTemplate()!.isLeechRangeWeapon() && !weapon.isWithinAttackRange(obj, victim)) return StateReturnType.STATE_FAILURE

    // must adjust the state BEFORE calling fireWeapon, for FX to work correctly...
    obj.setFiringConditionForCurrentWeapon()

    if (this.m_att!.isAttackingObject()) {
      obj.fireCurrentWeapon(victim)

      // The attack may have been transferred to another object, as from a building to the hole that it leaves.
      if (!RTS.GENERALS && victim !== obj.getAI()!.getCurrentVictim()) this.getMachine()!.setGoalObject(obj.getAI()!.getCurrentVictim())

      // clear this, just in case.
      obj.clearStatus(STATUS_IGNORING_STEALTH)
      const continueRange = weapon.getContinueAttackRange()
      if (
        continueRange > 0 &&
        victim &&
        (victim.isDestroyed() || victim.isEffectivelyDead() || (victim.isKindOf(KindOfType.KINDOF_MINE) && victim.testStatus(ObjectStatusTypes.OBJECT_STATUS_MASKED)))
      ) {
        const originalVictimPos = this.m_att ? this.m_att.getOriginalVictimPos() : null
        if (originalVictimPos) {
          // note that it is important to use getLastCommandSource here; this allows dozers that were ordered to clear mines by the human
          // to continue to autoacquire, but not if they were ordered by ai.
          const ai = obj.getAI()
          const lastCmdSource = ai ? ai.getLastCommandSource() : CommandSourceType.CMD_FROM_AI
          const filterPlayer = new PartitionFilterSamePlayer(victim.getControllingPlayer())
          const filterMapStatus = new PartitionFilterSameMapStatus(obj)
          const filterAttack = new PartitionFilterPossibleToAttack(AbleToAttackType.ATTACK_NEW_TARGET, obj, lastCmdSource)
          const filters = [filterAttack, filterPlayer, filterMapStatus, null]
          // note that we look around originalVictimPos, *not* the current victim's pos.
          victim = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(
            originalVictimPos, continueRange, DistanceCalculationType.FROM_CENTER_2D, filters)
          if (victim) {
            this.getMachine()!.setGoalObject(victim)
            this.m_att!.notifyNewVictimChosen(victim)
          }
        }
      }
    } else {
      if (this.getMachineOwner()!.getAI()!.areTurretsLinked()) {
        // it doesn't matter which weapon slot is locked: we're firing with all barrels
        for (let slot: number = WeaponSlotType.PRIMARY_WEAPON; slot < WeaponSlotType.WEAPONSLOT_COUNT; slot++) {
          const weapon = obj.getWeaponInWeaponSlot(slot as WeaponSlotType)
          if (weapon) {
            if (weapon.fireWeapon_Object_Coord3D_ObjectID(obj, this.getMachineGoalPosition())) // returns 'reloaded'
              obj.releaseWeaponLock(WeaponLockType.LOCKED_TEMPORARILY) // unlock, 'cause we're loaded

            obj.notifyFiringTrackerShotFired(weapon, ObjectID.INVALID_ID)
          }
        }
      } else obj.fireCurrentWeapon_Coord3D(this.getMachineGoalPosition())
      // clear this, just in case.
      obj.clearStatus(STATUS_IGNORING_STEALTH)
    }

    this.m_att!.notifyFired()

    return StateReturnType.STATE_SUCCESS
  }

  override onExit(status: StateExitType): void {
    const obj = this.getMachineOwner()!
    obj.clearStatus(STATUS_FIRING_AND_IGNORING_STEALTH)

    // this can occur if we start a preattack (eg, bayonet) and the target moves out range before we can actually "fire"...
    // leaving us thinking we're still "pre attacking". cancel this state to avoid confusion. (srj)
    const weapon = obj.getCurrentWeapon()
    if (weapon && weapon.getStatus() === WeaponStatus.PRE_ATTACK) weapon.setPreAttackFinishedFrame(0)
  }

  /** Start firing. */
  override onEnter(): StateReturnType {
    const obj = this.getMachineOwner()!
    const ai = obj.getAI()!

    // Passive stuff will approach but not attack, so we check here (after approach is complete)
    const adjust = ai.getMoodMatrixActionAdjustment(MoodMatrixAction.MM_Action_Attack)
    if ((adjust & MoodActionAdjustment.MAA_Action_Ok) === 0) return StateReturnType.STATE_FAILURE
    const victim = this.getMachineGoalObject()

    if (victim && obj.getTeam()!.getPrototype()!.getTemplateInfo()!.m_attackCommonTarget) {
      if (obj.getTeam()!.getTeamTargetObject() === null) obj.getTeam()!.setTeamTargetObject(victim)
    }

    obj.setStatus(STATUS_IS_FIRING_WEAPON)
    obj.preFireCurrentWeapon(this.getMachineGoalObject())
    return StateReturnType.STATE_CONTINUE
  }
  override crc(xfer: Xfer | null): void {}
  override xfer(xfer: Xfer | null): void {
    const cv = 1
    xfer!.xferVersion(ref<number>(cv), cv)
  }
  override loadPostProcess(): void {}
}

export abstract class AttackExitConditionsInterface {
  abstract shouldExit(machine: StateMachine | null): boolean
}

export class AIAttackState extends State implements NotifyWeaponFiredInterface {
  m_attackMachine: AttackStateMachine | null = null
  declare m_attackParameters: AttackExitConditionsInterface | null
  m_victimTeam: Team['m_address'] | null = null
  m_originalVictimPos: Coord3D = new Coord3D()
  m_lockedWeaponOnEnter: Weapon | null = null
  declare m_follow: boolean
  declare m_isAttackingObject: boolean
  declare m_isForceAttacking: boolean
  constructor(machine: StateMachine | null, follow: boolean, attackingObject: boolean, forceAttacking: boolean, attackParameters: AttackExitConditionsInterface | null) {
    super(machine, 'AIAttackState')
    this.m_attackParameters = attackParameters
    this.m_follow = follow
    this.m_isAttackingObject = attackingObject
    this.m_isForceAttacking = forceAttacking
  }
  override destroy(): void {
    if (this.m_attackMachine) {
      this.m_attackMachine.halt()
      this.m_attackMachine.Release_Ref()
    }
    super.destroy()
  }
  override isAttack(): boolean { return true }

  /**
   * Begin an attack on the machine's goal object.
   * To do this complex behavior, instantiate another state machine as a "sub-machine" of the attack state.
   */
  override onEnter(): StateReturnType {
    const source = this.getMachineOwner()!
    const ai = source.getAI()!
    // if we are in sleep mode, we will not attack
    if ((ai.getMoodMatrixActionAdjustment(MoodMatrixAction.MM_Action_Attack) & MoodActionAdjustment.MAA_Action_Ok) === 0) return StateReturnType.STATE_SUCCESS

    // if we've met the conditions specified by m_attackParameters, we consider ourselves "successful."
    if (this.m_attackParameters && this.m_attackParameters.shouldExit(this.getMachine())) return StateReturnType.STATE_SUCCESS

    // Don't allow units under construction to attack! This is an extra check to mitigate cheats.
    if (!RTS.GENERALS && source.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return StateReturnType.STATE_FAILURE

    // if all of our weapons are out of ammo, can't attack.
    // (this can happen for units which never auto-reload, like the Raptor)
    if (source.isOutOfAmmo() && !source.isKindOf(KindOfType.KINDOF_PROJECTILE)) return StateReturnType.STATE_FAILURE

    this.m_attackMachine = new AttackStateMachine(source, this, 'AIAttackMachine', this.m_follow, this.m_isAttackingObject, this.m_isForceAttacking)

    // tell the attack machine who the victim of the attack is
    if (this.m_isAttackingObject) {
      const victim = this.getMachineGoalObject()
      if (victim === null || victim.isEffectivelyDead()) {
        ai.notifyVictimIsDead()
        return StateReturnType.STATE_FAILURE // we have nothing to attack!
      }
      this.m_victimTeam = victim.getTeam()?.m_address ?? null
      this.m_attackMachine.setGoalObject(victim)
      this.m_originalVictimPos.set(victim.getPosition()!)
    } else {
      this.m_attackMachine.setGoalPosition(this.getMachineGoalPosition())
      this.m_originalVictimPos.set(this.getMachineGoalPosition()!)
    }

    // Something can happen to make none of our weapons work.  Return failure, or we will start shooting
    // our Primary (default pick) regardless of legality.
    const weaponPicked = this.chooseWeapon()
    if (!weaponPicked && !RTS.GENERALS) return StateReturnType.STATE_FAILURE

    const curWeapon = source.getCurrentWeapon()
    if (curWeapon) {
      curWeapon.setMaxShotCount(NO_MAX_SHOTS_LIMIT)
      // icky special case for ignoring stealth units we might be targeting, that are currently stealthed. (srj)
      if (curWeapon.getContinueAttackRange() > 0) source.setStatus(STATUS_IGNORING_STEALTH)
    }

    this.m_lockedWeaponOnEnter = source.isCurWeaponLocked() ? curWeapon : null

    const retType = this.m_attackMachine.initDefaultState()
    if (retType === StateReturnType.STATE_CONTINUE) {
      source.setStatus(STATUS_IS_ATTACKING)
      source.setModelConditionState(ModelConditionFlagType.MODELCONDITION_ATTACKING)
    }
    return retType
  }

  override onExit(status: StateExitType): void {
    if (this.m_attackMachine) {
      this.m_attackMachine.Release_Ref()
      this.m_attackMachine = null
    }

    const obj = this.getMachineOwner()!
    obj.clearStatus(STATUS_ALL_OF_ATTACK)
    obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_ATTACKING)

    obj.clearLeechRangeModeForAllWeapons()

    const ai = obj.getAI()
    if (ai) {
      ai.setCurrentVictim(null)
      for (let i = 0; i < WhichTurretType.MAX_TURRETS; ++i) ai.setTurretTargetObject(i as WhichTurretType, null, false)
      ai.friend_setGoalObject(null)
    }
  }

  /** Execute one frame of "attack enemy" behavior. */
  override update(): StateReturnType {
    // if we've met the conditions specified by m_attackParameters, we consider ourselves "successful."
    if (this.m_attackParameters && this.m_attackParameters.shouldExit(this.getMachine())) return StateReturnType.STATE_SUCCESS

    const source = this.getMachineOwner()!

    // if all of our weapons are out of ammo, can't attack.
    // (this can happen for units which never auto-reload, like the Raptor)
    if (source.isOutOfAmmo() && !source.isKindOf(KindOfType.KINDOF_PROJECTILE)) return StateReturnType.STATE_FAILURE

    if (this.m_isAttackingObject) {
      const victim = this.getMachineGoalObject()

      if (victim === null || victim.isEffectivelyDead()) {
        source.getAI()!.notifyVictimIsDead()
        return StateReturnType.STATE_SUCCESS // my, that was easy
      }

      source.getAI()!.setCurrentVictim(victim)

      if ((victim.getTeam()?.m_address ?? null) !== this.m_victimTeam) {
        // If, while I have been attacking my victim, it has lost its ability to attack (a recently de-garrisoned building) I should bail here...
        const ai = source.getAI()
        if (ai) {
          if (!victim.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_CAN_ATTACK)) {
            if (victim.getContain() !== null) {
              if (victim.getContain()!.isGarrisonable() && victim.getContain()!.getContainCount() === 0) {
                if (source.getRelationship(victim) === Relationship.NEUTRAL) {
                  ai.friend_setGoalObject(null)
                  if (victim === source.getTeam()!.getTeamTargetObject()) source.getTeam()!.setTeamTargetObject(null)
                  ai.notifyVictimIsDead() // well, not "dead", but longer attackable
                  return StateReturnType.STATE_FAILURE
                }
              }
            }
          }
        }
        // The team of the victim has changed since we began attacking it. Evaluate whether or not we should keep attacking it.
        // order matters: we want to know if I consider it to be an enemy, not vice versa
        if (source.getRelationship(victim) !== Relationship.ENEMIES) {
          ai!.friend_setGoalObject(null)
          if (victim === source.getTeam()!.getTeamTargetObject()) source.getTeam()!.setTeamTargetObject(null)
          ai!.notifyVictimIsDead() // well, not "dead", but longer attackable
          return StateReturnType.STATE_FAILURE
        }
      }

      if (victim !== this.m_attackMachine!.getGoalObject()) {
        // Our parent machine has changed the goal.  We need to reset to the new goal.  jba.
        this.m_attackMachine!.setGoalObject(victim)
      }
    }

    // re-evaluate our weapon choice every frame, so the sub-states don't have to.
    // Something can happen to make none of our weapons work.  Return failure, or we will start shooting
    // our Primary (default pick) regardless of legality.
    const weaponPicked = this.chooseWeapon()
    if (!weaponPicked && !RTS.GENERALS) return StateReturnType.STATE_FAILURE

    const curWeapon = source.getCurrentWeapon()

    // if we entered with a locked weapon (ie, a special weapon), then we will only keep attacking as long as that weapon remains the cur weapon...
    // if anything ever changes that weapon, we exit attack mode immediately.
    if (this.m_lockedWeaponOnEnter !== null && this.m_lockedWeaponOnEnter !== curWeapon) return StateReturnType.STATE_FAILURE

    // we've shot as many times as we are allowed to
    if (curWeapon === null || curWeapon.getMaxShotCount() <= 0) return StateReturnType.STATE_FAILURE

    // If the attack state machine returns anything other than CONTINUE, it has finished.
    // Note the use of CONVERT_SLEEP_TO_CONTINUE; even if the sub-machine sleeps, we still need to be called every frame.
    return CONVERT_SLEEP_TO_CONTINUE(this.m_attackMachine!.updateStateMachine())
  }
  notifyFired(): void {}
  notifyNewVictimChosen(victim: Object | null): void {
    // do NOT update m_originalVictimPos here. It's a new victim, not the original!
    this.getMachine()!.setGoalObject(victim)
    if (this.m_attackMachine) this.m_attackMachine.setGoalObject(victim)
  }
  getOriginalVictimPos(): Coord3D | null { return this.m_originalVictimPos }
  isWeaponSlotOkToFire(wslot: WeaponSlotType): boolean { return true }
  isAttackingObject(): boolean { return this.m_isAttackingObject }
  override crc(xfer: Xfer | null): void {}
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    const hasMachine = ref(this.m_attackMachine !== null)

    xfer!.xferBool(hasMachine)
    xfer!.xferCoord3D(this.m_originalVictimPos)

    if (hasMachine.value && this.m_attackMachine === null) {
      this.m_attackMachine = new AttackStateMachine(this.getMachineOwner(), this, 'AIAttackMachine', this.m_follow, this.m_isAttackingObject, this.m_isForceAttacking)
    }
    if (hasMachine.value) xfer!.xferSnapshot(this.m_attackMachine)
  }
  override loadPostProcess(): void {
    const victim = this.getMachineGoalObject()
    if (victim) this.m_victimTeam = victim.getTeam()?.m_address ?? null
    const source = this.getMachineOwner()!
    this.m_lockedWeaponOnEnter = source.isCurWeaponLocked() ? source.getCurrentWeapon() : null
  }
  chooseWeapon(): boolean {
    const victim = this.getMachineGoalObject()
    if (this.m_isAttackingObject && !victim) return false

    const source = this.getMachineOwner()!
    const ai = source.getAI()!

    const found = (victim !== null || !RTS.GENERALS) && source.chooseBestWeaponForTarget(victim, WeaponChoiceCriteria.PREFER_MOST_DAMAGE, ai.getLastCommandSource())

    // Check if we need to update because of the weapon choice switch.
    source.adjustModelConditionForWeaponStatus()

    return found
  }
}

class AIAttackThenIdleStateMachine extends StateMachine {
  constructor(owner: Object | null, name: string) {
    super(owner, name)
    // order matters: first state is the default state.
    this.defineState(AIStateType.AI_ATTACK_OBJECT, new AIAttackState(this, false, true, false, null), AIStateType.AI_IDLE, AIStateType.AI_IDLE)
    this.defineState(AIStateType.AI_IDLE, new AIIdleState(this, AIIdleState_AIIdleTargetingType.DO_NOT_LOOK_FOR_TARGETS), AIStateType.AI_IDLE, AIStateType.AI_IDLE)
    this.defineState(AIStateType.AI_PICK_UP_CRATE, new AIPickUpCrateState(this), AIStateType.AI_IDLE, AIStateType.AI_IDLE)
  }
  override crc(xfer: Xfer | null): void { super.crc(xfer!) }
  override xfer(xfer: Xfer | null): void {
    const cv = 1
    xfer!.xferVersion(ref<number>(cv), cv)

    super.xfer(xfer!)
  }
}

export class AIAttackSquadState extends State {
  m_attackSquadMachine: StateMachine | null = null
  constructor(machine: StateMachine | null, attackParameters: AttackExitConditionsInterface | null = null) { super(machine, 'AIAttackSquadState') }
  override destroy(): void {
    if (this.m_attackSquadMachine) {
      this.m_attackSquadMachine.halt()
      this.m_attackSquadMachine.Release_Ref()
    }
    super.destroy()
  }
  override isAttack(): boolean { return this.m_attackSquadMachine ? this.m_attackSquadMachine.isInAttackState() : false }

  /** Begin an attack on the machine's goal team. To do this, we use a sub attack machine. */
  override onEnter(): StateReturnType {
    this.m_attackSquadMachine = new AIAttackThenIdleStateMachine(this.getMachineOwner(), 'AIAttackMachine')

    const victim = this.chooseVictim()
    // tell the attack machine who the victim of the attack is
    this.m_attackSquadMachine.setGoalObject(victim)

    return this.m_attackSquadMachine.initDefaultState()
  }
  override onExit(status: StateExitType): void {
    if (this.m_attackSquadMachine) {
      this.m_attackSquadMachine.Release_Ref()
      this.m_attackSquadMachine = null
    }
  }

  /** Execute one frame of "attack enemy" behavior. */
  override update(): StateReturnType {
    if (!this.m_attackSquadMachine) return StateReturnType.STATE_FAILURE

    // Note the use of CONVERT_SLEEP_TO_CONTINUE; even if the sub-machine sleeps, we still need to be called every frame.
    const attackStatus = CONVERT_SLEEP_TO_CONTINUE(this.m_attackSquadMachine.updateStateMachine())

    // if we're in attack state,
    if (this.m_attackSquadMachine.getCurrentStateID() !== AIStateType.AI_IDLE) return attackStatus

    if (fetchCrate(this.getMachineOwner()!.getAI()!, this.m_attackSquadMachine)) return StateReturnType.STATE_CONTINUE

    // choose a new target and start over.
    const victim = this.chooseVictim()
    if (!victim) return StateReturnType.STATE_SUCCESS

    this.m_attackSquadMachine.setGoalObject(victim)
    this.m_attackSquadMachine.setState(AIStateType.AI_ATTACK_OBJECT)
    return StateReturnType.STATE_CONTINUE
  }
  chooseVictim(): Object | null {
    const victimSquad = (this.getMachine() as AIStateMachine).getGoalSquad()
    if (!victimSquad) return null

    const owner = this.getMachineOwner()!
    const ai = owner.getAI()!
    const moodVal = ai.getMoodMatrixValue()

    if (moodVal & MoodMatrixParameters.MM_Controller_AI) {
      if (moodVal & MoodMatrixParameters.MM_Mood_Sleep) return null

      if (moodVal & MoodMatrixParameters.MM_Mood_Passive) {
        const bmi = owner.getBodyModule()
        if (!bmi) return null

        const di = bmi.getLastDamageInfo()
        if (!di) return null

        return G.TheGameLogic!.findObjectByID(di.in.m_sourceID)
      }
    }

    let difficulty = owner.getControllingPlayer()!.getPlayerDifficulty()
    const cmdSource = ai.getLastCommandSource()

    // if a player did this, we want to always give them the Seek and obliterate method.
    if (cmdSource === CommandSourceType.CMD_FROM_PLAYER) difficulty = GameDifficulty.DIFFICULTY_HARD

    if (G.TheScriptEngine!.getChooseVictimAlwaysUsesNormal()) difficulty = GameDifficulty.DIFFICULTY_NORMAL

    switch (difficulty) {
      case GameDifficulty.DIFFICULTY_EASY: {
        // pick a random unit
        const objects = victimSquad.getLiveObjects()
        const numUnits = objects.length
        if (numUnits === 0) return null

        const unitToAttack = GameLogicRandomValue(0, numUnits - 1)
        return objects[unitToAttack]!
      }

      case GameDifficulty.DIFFICULTY_NORMAL: {
        // pick the closest unit
        const f1 = new PartitionFilterAcceptOnSquad(victimSquad)
        const filterMapStatus = new PartitionFilterSameMapStatus(this.getMachineOwner())
        const filters = [f1, filterMapStatus, null]

        return G.ThePartitionManager!.getClosestObject(this.getMachineOwner(), HUGE_DIST, DistanceCalculationType.FROM_CENTER_2D, filters, null, null)
      }

      case GameDifficulty.DIFFICULTY_HARD: {
        // everyone picks the same unit
        const objects = victimSquad.getLiveObjects()
        if (objects.length > 0) return objects[0]!

        return null
      }
    }

    return null
  }
  override crc(xfer: Xfer | null): void {}
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    const hasMachine = ref(this.m_attackSquadMachine !== null)

    xfer!.xferBool(hasMachine)

    if (hasMachine.value && this.m_attackSquadMachine === null) {
      this.m_attackSquadMachine = new AIAttackThenIdleStateMachine(this.getMachineOwner(), 'AIAttackMachine')
    }

    if (hasMachine.value) xfer!.xferSnapshot(this.m_attackSquadMachine)
  }
  override loadPostProcess(): void {}
}

export class AIDeadState extends State {
  constructor(machine: StateMachine | null) {
    super(machine, 'AIDeadState')
  }

  /** Just sit there, but dead-like. */
  override onEnter(): StateReturnType {
    const obj = this.getMachineOwner()

    if (obj) {
      const M = ModelConditionFlagType
      const nonDyingStuff = new ModelConditionFlags()
      nonDyingStuff.set(M.MODELCONDITION_USING_WEAPON_A)
      nonDyingStuff.set(M.MODELCONDITION_USING_WEAPON_B)
      nonDyingStuff.set(M.MODELCONDITION_USING_WEAPON_C)
      nonDyingStuff.set(M.MODELCONDITION_FIRING_A)
      nonDyingStuff.set(M.MODELCONDITION_FIRING_B)
      nonDyingStuff.set(M.MODELCONDITION_FIRING_C)
      nonDyingStuff.set(M.MODELCONDITION_BETWEEN_FIRING_SHOTS_A)
      nonDyingStuff.set(M.MODELCONDITION_BETWEEN_FIRING_SHOTS_B)
      nonDyingStuff.set(M.MODELCONDITION_BETWEEN_FIRING_SHOTS_C)
      nonDyingStuff.set(M.MODELCONDITION_RELOADING_A)
      nonDyingStuff.set(M.MODELCONDITION_RELOADING_B)
      nonDyingStuff.set(M.MODELCONDITION_RELOADING_C)
      nonDyingStuff.set(M.MODELCONDITION_PREATTACK_A)
      nonDyingStuff.set(M.MODELCONDITION_PREATTACK_B)
      nonDyingStuff.set(M.MODELCONDITION_PREATTACK_C)
      nonDyingStuff.set(M.MODELCONDITION_MOVING)

      // dying objects are NEVER firing, surrendered, etc, so clear 'em all here.
      obj.clearAndSetModelConditionFlags(nonDyingStuff, MAKE_MODELCONDITION_MASK(M.MODELCONDITION_DYING))
      G.TheScriptEngine!.notifyOfObjectCreationOrDestruction()
    }

    return StateReturnType.STATE_CONTINUE
  }

  override update(): StateReturnType {
    const obj = this.getMachineOwner()!
    const ai = obj.getAI()!

    ai.setLocomotorGoalNone()

    // re-mark this every time, just in case our health miraculously heals from 0 to nonzero...
    obj.setEffectivelyDead(true)

    if (obj.isKindOf(KindOfType.KINDOF_INFANTRY)) {
      const phys = obj.getPhysics()
      if (phys) {
        // we want 'em to stop, but looks wonky if they stop dead in their tracks in onEnter.
        // this slows 'em down quickly
        const FACTOR = fround(0.8) // 0.8 ^ 30 == 0.012, so they slow to 4% of speed over 1 sec
        const vel = phys.getVelocityMagnitude()
        phys.scrubVelocity2D(fround(vel * FACTOR))
      }
    }

    return StateReturnType.STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {
    const obj = this.getMachineOwner()!
    obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_DYING)
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const cv = 1
    xfer.xferVersion(ref<number>(cv), cv)
  }

  override loadPostProcess(): void {}
}

export class AIDockState extends State {
  m_dockMachine: StateMachine | null = null
  m_usingPrecisionMovement: boolean = false
  constructor(machine: StateMachine | null) { super(machine, 'AIDockState') }
  override destroy(): void {
    if (this.m_dockMachine) {
      this.m_dockMachine.halt()
      this.m_dockMachine.Release_Ref()
    }
    super.destroy()
  }
  override isAttack(): boolean { return this.m_dockMachine ? this.m_dockMachine.isInAttackState() : false }

  /**
   * Dock with the GoalObject.
   * When we enter the AI_DOCK state, create a docking state machine that implements the details of the docking behavior.
   */
  override onEnter(): StateReturnType {
    // who are we docking with?
    const dockWithMe = this.getMachineGoalObject()
    if (dockWithMe === null) return StateReturnType.STATE_FAILURE // we have nothing to dock with!
    const dock = dockWithMe.getDockUpdateInterface()

    // if we have nothing to dock with, fail
    if (dock === null) return StateReturnType.STATE_FAILURE

    // tell the pathfinder to ignore the object we are docking with, so it doesn't block us
    const ai = this.getMachineOwner()!.getAI()
    if (ai) ai.ignoreObstacle(dockWithMe)

    this.m_dockMachine = new AIDockMachine(this.getMachineOwner())

    // tell the docking machine what it is docking with
    this.m_dockMachine.setGoalObject(dockWithMe)
    // now that essential parameters are set, set the machine's initial state
    return this.m_dockMachine.initDefaultState()
  }

  /** For whatever reason, we are leaving the AI_DOCK state. Destroy the docking sub-machine. */
  override onExit(status: StateExitType): void {
    if (this.m_dockMachine) {
      this.m_dockMachine.halt() // GS, you have to halt before you delete to do cleanup.
      this.m_dockMachine.Release_Ref()
      this.m_dockMachine = null
    }

    // stop ignoring our goal object
    const ai = this.getMachineOwner()!.getAI()
    if (ai) {
      ai.setCanPathThroughUnits(false)
      ai.ignoreObstacle(null)
    }
  }

  /** We are in the AI_DOCK state, execute the docking behavior. */
  override update(): StateReturnType {
    const ai = this.getMachineOwner()!.getAI()
    if (ai) ai.setCanPathThroughUnits(true)
    // Note the use of CONVERT_SLEEP_TO_CONTINUE; even if the sub-machine sleeps, we still need to be called every frame.
    return CONVERT_SLEEP_TO_CONTINUE(this.m_dockMachine!.updateStateMachine())
  }
  override crc(xfer: Xfer | null): void {}
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    const hasMachine = ref(this.m_dockMachine !== null)

    xfer!.xferBool(hasMachine)

    if (hasMachine.value && this.m_dockMachine === null) this.m_dockMachine = new AIDockMachine(this.getMachineOwner())
    if (hasMachine.value) xfer!.xferSnapshot(this.m_dockMachine)
    xfer!.xferBool(refTo(this, 'm_usingPrecisionMovement'))
  }
  override loadPostProcess(): void {}
}

export class AIEnterState extends AIInternalMoveToState {
  m_entryToClear: ObjectID = ObjectID.INVALID_ID
  constructor(machine: StateMachine | null) { super(machine, 'AIEnterState') }
  override crc(xfer: Xfer | null): void { super.crc(xfer!) }
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    super.xfer(xfer!)

    xfer!.xferObjectID(refTo(this, 'm_entryToClear'))
  }
  override onEnter(): StateReturnType {
    this.m_entryToClear = ObjectID.INVALID_ID

    const obj = this.getMachineOwner()!
    const goal = this.getMachineGoalObject()
    if (goal) {
      if (!G.TheActionManager!.canEnterObject(obj, goal, obj.getAI()!.getLastCommandSource(), CanEnterType.CHECK_CAPACITY)) return StateReturnType.STATE_FAILURE

      this.m_goalPosition.set(goal.getPosition()!)

      const contain = goal.getContain()
      if (contain) {
        contain.onObjectWantsToEnterOrExit(obj, ObjectEnterExitType.WANTS_TO_ENTER)
        this.m_entryToClear = goal.getID()
      }
    } else return StateReturnType.STATE_FAILURE

    // tell the pathfinder to ignore the enterable object
    const ai = obj.getAI()!
    ai.ignoreObstacle(this.getMachineGoalObject())
    if (ai.getCurLocomotor()) ai.getCurLocomotor()!.setAllowInvalidPosition(true)
    this.setAdjustsDestination(false)
    return super.onEnter()
  }
  override update(): StateReturnType {
    // update the goal position to coincide with the GoalObject
    const obj = this.getMachineOwner()!
    const goal = this.getMachineGoalObject()
    if (goal) {
      // if our goal is contained by something else, give up. this is for the following bug:
      // -- tell some rangers to enter a humvee
      // -- tell the humvee to enter a chinook
      // -- fly the chinook around; the rangers follow the chinook like dopes
      if (goal.getContainedBy() !== null && goal.isAboveTerrain() && !obj.isAboveTerrain()) return StateReturnType.STATE_FAILURE

      this.m_goalPosition.set(goal.getPosition()!)
      obj.getAI()!.friend_setGoalObject(goal)
      if (!G.TheActionManager!.canEnterObject(obj, goal, obj.getAI()!.getLastCommandSource(), CanEnterType.CHECK_CAPACITY)) {
        // special-case: if it's an enemy, try attacking it instead: units stopped if the building they were trying to garrison was taken by enemy units first. (srj)
        if (obj.getRelationship(goal) === Relationship.ENEMIES && obj.getAI()) {
          const result = G.TheActionManager!.getCanAttackObject(obj, goal, obj.getAI()!.getLastCommandSource(), AbleToAttackType.ATTACK_NEW_TARGET)
          if (result === CanAttackResult.ATTACKRESULT_POSSIBLE || result === CanAttackResult.ATTACKRESULT_POSSIBLE_AFTER_MOVING) {
            obj.getAI()!.aiAttackObject(goal, NO_MAX_SHOTS_LIMIT, obj.getAI()!.getLastCommandSource())
            // weird but true. return state_continue, because if we're here, we're actually an attack state
            // since we just changed the state, it doesn't really matter what we return here.
            return StateReturnType.STATE_CONTINUE
          }
          return StateReturnType.STATE_FAILURE
        }
        return StateReturnType.STATE_FAILURE
      }

      // If we are held, then we must have entered the goal.
      if (this.getMachineOwner()!.isDisabledByType(DisabledType.DISABLED_HELD)) return StateReturnType.STATE_SUCCESS
    } else return StateReturnType.STATE_FAILURE

    let code = super.update()

    // if it's airborne, wait for it to land
    // A closed fault: whoever has just been let out counts as in the air himself for a while and gets back in at any height. What stands on the ground is not waited for, also when it stands higher.
    const isOrdered = Pro.repairs !== 0 && obj.getAI()!.getLastCommandSource() === CommandSourceType.CMD_FROM_PLAYER // A script may send somebody from a roof into something that hovers beside it.
    if (code === StateReturnType.STATE_SUCCESS && goal.isAboveTerrain() && (!obj.isAboveTerrain() || (isOrdered && !areAtOneHeight(goal, obj)))) code = StateReturnType.STATE_CONTINUE

    if (code === StateReturnType.STATE_SUCCESS) {
      // we didn't enter.  See if we're close.
      const dx = fround(obj.getPosition()!.x - goal.getPosition()!.x)
      const dy = fround(obj.getPosition()!.y - goal.getPosition()!.y)
      let radius = goal.getGeometryInfo().getMinorRadius()
      if (goal.getGeometryInfo().getGeomType() !== GeometryType.GEOMETRY_BOX) radius = goal.getGeometryInfo().getMajorRadius()
      const closeEnough = fround(fround(dx * dx) + fround(dy * dy)) < sqr(radius)
      if (closeEnough) {
        // Grab the container and force ourselves into it.
        // This case is primarily to handle transports on the map border for scripted setup.
        // The partition manager doesn't generate collisions in the border area, so we have to add ourselves.  jba.
        const contain = goal.getContain()
        if (contain) contain.addToContain(obj)
      }
    }

    return code
  }
  override onExit(status: StateExitType): void {
    const obj = this.getMachineOwner()!
    super.onExit(status)

    // tell the pathfinder to stop ignoring the object
    const ai = obj.getAI()
    if (ai) {
      ai.ignoreObstacle(null)
      if (ai.getCurLocomotor()) ai.getCurLocomotor()!.setAllowInvalidPosition(false)
    }

    // use this, rather than getMachineGoalObject, in case the goal is killed while we were waiting...
    if (this.m_entryToClear !== ObjectID.INVALID_ID) {
      const goal = G.TheGameLogic!.findObjectByID(this.m_entryToClear)
      if (goal) {
        const contain = goal.getContain()
        if (contain) contain.onObjectWantsToEnterOrExit(obj, ObjectEnterExitType.WANTS_NEITHER)
      }
    }
  }
}

/** hasVerticalOverlap of the reference: does one of the two reach to where the other one is? */
function areAtOneHeight(a: Object, b: Object): boolean {
  const low = a.getPosition()!.z, high = b.getPosition()!.z
  return low + a.getGeometryInfo().getMaxHeightAbovePosition() >= high && low <= high + b.getGeometryInfo().getMaxHeightAbovePosition()
}

export class AIExitState extends State {
  m_entryToClear: ObjectID = ObjectID.INVALID_ID
  constructor(machine: StateMachine | null) { super(machine, 'AIExitState') }
  override crc(xfer: Xfer | null): void {}
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    xfer!.xferObjectID(refTo(this, 'm_entryToClear'))
  }
  override loadPostProcess(): void {}
  override onEnter(): StateReturnType {
    this.m_entryToClear = ObjectID.INVALID_ID

    const obj = this.getMachineOwner()
    const goal = this.getMachineGoalObject()
    if (goal) {
      const contain = goal.getContain()
      if (contain) {
        contain.onObjectWantsToEnterOrExit(obj, ObjectEnterExitType.WANTS_TO_EXIT)
        this.m_entryToClear = goal.getID()
      }
      return StateReturnType.STATE_CONTINUE
    } else return StateReturnType.STATE_FAILURE
  }
  override update(): StateReturnType {
    const obj = this.getMachineOwner()!
    const goal = this.getMachineGoalObject()
    if (goal && !(Pro.repairs && goal.isEffectivelyDead())) { // A closed fault: who is thrown out of what dies goes on leaving it.
      const goalAI = goal.getAI()
      if (goalAI && goalAI.getAiFreeToExit(obj) === AIFreeToExitType.WAIT_TO_EXIT) return StateReturnType.STATE_CONTINUE

      const goalExitInterface = goal.getContain() ? goal.getContain()!.getContainExitInterface() : null
      if (goalExitInterface === null) return StateReturnType.STATE_FAILURE

      if (goalExitInterface.isExitBusy()) return StateReturnType.STATE_CONTINUE // Just wait a sec.

      const exitDoor = goalExitInterface.reserveDoorForExit(obj.getTemplate(), obj)
      if (exitDoor === ExitDoorType.DOOR_NONE_AVAILABLE) return StateReturnType.STATE_FAILURE

      goalExitInterface.exitObjectViaDoor(obj, exitDoor)
      // Not success, because exitViaDoor has changed us to FollowPath, and if we say Success, our machine will think FollowPath succeeded
      if (this.getMachine()!.getCurrentStateID() !== this.getID()) return StateReturnType.STATE_CONTINUE
      else return StateReturnType.STATE_SUCCESS
    } else return StateReturnType.STATE_FAILURE
  }
  override onExit(status: StateExitType): void {
    const obj = this.getMachineOwner()

    // use this, rather than getMachineGoalObject, in case the goal is killed while we were waiting...
    if (this.m_entryToClear !== ObjectID.INVALID_ID) {
      const goal = G.TheGameLogic!.findObjectByID(this.m_entryToClear)
      if (goal) {
        const contain = goal.getContain()
        if (contain) contain.onObjectWantsToEnterOrExit(obj, ObjectEnterExitType.WANTS_NEITHER)
      }
    }
  }
}

export class AIExitInstantlyState extends State {
  m_entryToClear: ObjectID = ObjectID.INVALID_ID
  constructor(machine: StateMachine | null) { super(machine, 'AIExitInstantlyState') }
  override crc(xfer: Xfer | null): void {}
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    xfer!.xferObjectID(refTo(this, 'm_entryToClear'))
  }
  override loadPostProcess(): void {}
  override onEnter(): StateReturnType {
    this.m_entryToClear = ObjectID.INVALID_ID

    const obj = this.getMachineOwner()
    const goal = this.getMachineGoalObject()
    if (goal) {
      const contain = goal.getContain()
      if (contain) {
        contain.onObjectWantsToEnterOrExit(obj, ObjectEnterExitType.WANTS_TO_EXIT)
        this.m_entryToClear = goal.getID()
      }

      const goalExitInterface = goal.getContain() ? goal.getContain()!.getContainExitInterface() : null
      if (goalExitInterface === null) return StateReturnType.STATE_FAILURE

      goalExitInterface.exitObjectViaDoor(obj, ExitDoorType.DOOR_1)

      // Not success, because exitViaDoor has changed us to FollowPath, and if we say Success, our machine will think FollowPath succeeded
      return StateReturnType.STATE_CONTINUE
    } else return StateReturnType.STATE_FAILURE
  }
  override update(): StateReturnType {
    // Not success, because exitViaDoor has changed us to FollowPath, and if we say Success, our machine will think FollowPath succeeded
    if (this.getMachine()!.getCurrentStateID() !== this.getID()) return StateReturnType.STATE_CONTINUE
    return StateReturnType.STATE_SUCCESS
  }
  override onExit(status: StateExitType): void {
    const obj = this.getMachineOwner()

    // use this, rather than getMachineGoalObject, in case the goal is killed while we were waiting...
    if (this.m_entryToClear !== ObjectID.INVALID_ID) {
      const goal = G.TheGameLogic!.findObjectByID(this.m_entryToClear)
      if (goal) {
        const contain = goal.getContain()
        if (contain) contain.onObjectWantsToEnterOrExit(obj, ObjectEnterExitType.WANTS_NEITHER)
      }
    }
  }
}

export class AIGuardState extends State {
  m_guardMachine: AIGuardMachine | null = null
  constructor(machine: StateMachine | null) { super(machine, 'AIGuardState') }
  override destroy(): void {
    if (this.m_guardMachine) {
      this.m_guardMachine.halt()
      this.m_guardMachine.Release_Ref()
    }
    super.destroy()
  }
  /** Is our guard state in an attack sub-state? */
  override isAttack(): boolean {
    if (this.m_guardMachine) return this.m_guardMachine.isInAttackState()
    return false
  }
  /** Is our guard state in guard-idle? */
  override isGuardIdle(): boolean {
    if (this.m_guardMachine) return this.m_guardMachine.isInGuardIdleState()
    return false
  }
  override onEnter(): StateReturnType {
    const obj = this.getMachineOwner()!
    const ai = obj.getAI()!

    this.m_guardMachine = new AIGuardMachine(this.getMachineOwner())

    // tell the guarding machine what it is guarding with
    switch (ai.getGuardTargetType()) {
      case GuardTargetType.GUARDTARGET_LOCATION: this.m_guardMachine.setTargetPositionToGuard(ai.getGuardLocation()); break
      case GuardTargetType.GUARDTARGET_OBJECT: this.m_guardMachine.setTargetToGuard(G.TheGameLogic!.findObjectByID(ai.getGuardObject())); break
      case GuardTargetType.GUARDTARGET_AREA: this.m_guardMachine.setAreaToGuard(ai.getAreaToGuard()); break
    }
    this.m_guardMachine.setGuardMode(ai.getGuardMode())

    // now that essential parameters are set, set the machine's initial state
    if (this.m_guardMachine.initDefaultState() === StateReturnType.STATE_FAILURE) return StateReturnType.STATE_FAILURE
    // A fault of the C++: recordGuardAbilityUsed() stands behind this return, so guarding is never counted.
    return this.m_guardMachine.setState(AI_GUARD_RETURN)
  }
  override onExit(status: StateExitType): void {
    this.m_guardMachine!.Release_Ref()
    this.m_guardMachine = null

    const obj = this.getMachineOwner()!
    obj.getAI()!.clearGuardTargetType()
  }
  override update(): StateReturnType {
    if (this.m_guardMachine === null) return StateReturnType.STATE_FAILURE // We actually already exited.

    // if all of our weapons are out of ammo, can't attack.
    // (this can happen for units which never auto-reload, like the Raptor)
    const owner = this.getMachineOwner()!
    if ((RTS.GENERALS || owner.getAI()!.getJetAIUpdate()) && owner.isOutOfAmmo() && !owner.isKindOf(KindOfType.KINDOF_PROJECTILE) && !owner.getTemplate()!.isEnterGuard()) return StateReturnType.STATE_FAILURE

    this.getMachine()!.lock('AIGuardState::update') // We don't want to switch out of guard during the update.
    const ret = this.m_guardMachine.updateStateMachine()
    this.getMachine()!.unlock()
    return ret
  }
  override crc(xfer: Xfer | null): void {}
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    const hasMachine = ref(this.m_guardMachine !== null)

    xfer!.xferBool(hasMachine)

    if (hasMachine.value && this.m_guardMachine === null) this.m_guardMachine = new AIGuardMachine(this.getMachineOwner())
    if (hasMachine.value) xfer!.xferSnapshot(this.m_guardMachine)
  }
  override loadPostProcess(): void {}
}

export class AIGuardRetaliateState extends State {
  m_guardRetaliateMachine: AIGuardRetaliateMachine | null = null
  constructor(machine: StateMachine | null) { super(machine, 'AIGuardRetaliateState') }
  override destroy(): void {
    if (this.m_guardRetaliateMachine) {
      this.m_guardRetaliateMachine.halt()
      this.m_guardRetaliateMachine.Release_Ref()
    }
    super.destroy()
  }
  /** Is our retaliate state in an attack sub-state? */
  override isAttack(): boolean {
    if (this.m_guardRetaliateMachine) return this.m_guardRetaliateMachine.isInAttackState()
    return false
  }
  override onEnter(): StateReturnType {
    const obj = this.getMachineOwner()!
    const ai = obj.getAI()!

    this.m_guardRetaliateMachine = new AIGuardRetaliateMachine(this.getMachineOwner())
    // tell the guarding machine what it is guarding with
    this.m_guardRetaliateMachine.setTargetPositionToGuard(ai.getGoalPosition())

    const goalObject = ai.getGoalObject()
    if (goalObject) this.m_guardRetaliateMachine.setNemesisID(goalObject.getID())

    // now that essential parameters are set, set the machine's initial state
    return this.m_guardRetaliateMachine.initDefaultState()
  }
  override onExit(status: StateExitType): void {
    this.m_guardRetaliateMachine!.Release_Ref()
    this.m_guardRetaliateMachine = null

    const obj = this.getMachineOwner()!
    obj.getAI()!.clearGuardTargetType()
  }
  override update(): StateReturnType {
    if (this.m_guardRetaliateMachine === null) return StateReturnType.STATE_FAILURE // We actually already exited.

    // if all of our weapons are out of ammo, can't attack.
    // (this can happen for units which never auto-reload, like the Raptor)
    const owner = this.getMachineOwner()!
    if (owner.getAI()!.getJetAIUpdate() && owner.isOutOfAmmo() && !owner.isKindOf(KindOfType.KINDOF_PROJECTILE) && !owner.getTemplate()!.isEnterGuard()) return StateReturnType.STATE_FAILURE

    const ret = this.m_guardRetaliateMachine.updateStateMachine()
    return ret
  }
  override crc(xfer: Xfer | null): void {}
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    const hasMachine = ref(this.m_guardRetaliateMachine !== null)

    xfer!.xferBool(hasMachine)

    if (hasMachine.value && this.m_guardRetaliateMachine === null) this.m_guardRetaliateMachine = new AIGuardRetaliateMachine(this.getMachineOwner())
    if (hasMachine.value) xfer!.xferSnapshot(this.m_guardRetaliateMachine)
  }
  override loadPostProcess(): void {}
}

export class AITunnelNetworkGuardState extends State {
  m_guardMachine: AITNGuardMachine | null = null
  constructor(machine: StateMachine | null) { super(machine, 'AITunnelNetworkGuardState') }
  override destroy(): void {
    if (this.m_guardMachine) {
      this.m_guardMachine.halt()
      this.m_guardMachine.Release_Ref()
    }
    super.destroy()
  }
  /** Is our guard tunnel network state in an attack sub-state? */
  override isAttack(): boolean {
    if (this.m_guardMachine) return this.m_guardMachine.isInAttackState()
    return false
  }
  override onEnter(): StateReturnType {
    const obj = this.getMachineOwner()!
    const ai = obj.getAI()!

    this.m_guardMachine = new AITNGuardMachine(this.getMachineOwner())

    // tell the guarding machine what it is guarding with
    this.m_guardMachine.setTargetPositionToGuard(ai.getGuardLocation())
    this.m_guardMachine.setGuardMode(ai.getGuardMode())

    // now that essential parameters are set, set the machine's initial state
    if (this.m_guardMachine.initDefaultState() === StateReturnType.STATE_FAILURE) return StateReturnType.STATE_FAILURE
    return this.m_guardMachine.setState(AI_GUARD_RETURN)
  }
  override onExit(status: StateExitType): void {
    this.m_guardMachine!.Release_Ref()
    this.m_guardMachine = null

    const obj = this.getMachineOwner()!
    obj.getAI()!.clearGuardTargetType()
  }
  override update(): StateReturnType {
    if (this.m_guardMachine === null) return StateReturnType.STATE_FAILURE // We actually already exited.

    // if all of our weapons are out of ammo, can't attack.
    // (this can happen for units which never auto-reload, like the Raptor)
    const owner = this.getMachineOwner()!
    if (owner.isOutOfAmmo() && !owner.isKindOf(KindOfType.KINDOF_PROJECTILE)) return StateReturnType.STATE_FAILURE

    this.getMachine()!.lock('AITunnelNetworkGuardState::update') // We don't want to switch out of guard during the update.
    const ret = this.m_guardMachine.updateStateMachine()
    this.getMachine()!.unlock()
    return ret
  }
  override crc(xfer: Xfer | null): void {}
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    const hasMachine = ref(this.m_guardMachine !== null)

    xfer!.xferBool(hasMachine)

    if (hasMachine.value && this.m_guardMachine === null) this.m_guardMachine = new AITNGuardMachine(this.getMachineOwner())
    if (hasMachine.value) xfer!.xferSnapshot(this.m_guardMachine)
  }
  override loadPostProcess(): void {}
}

export class AIHuntState extends State {
  m_huntMachine: StateMachine | null = null
  m_nextEnemyScanTime: number = 0
  constructor(machine: StateMachine | null) { super(machine, 'AIHuntState') }
  override destroy(): void {
    if (this.m_huntMachine) {
      this.m_huntMachine.halt()
      this.m_huntMachine.Release_Ref()
    }
    super.destroy()
  }
  /** Is our hunt state in an attack sub-state? */
  override isAttack(): boolean {
    if (this.m_huntMachine) return this.m_huntMachine.isInAttackState()
    return false
  }

  /** Hunt (seek and destroy). */
  override onEnter(): StateReturnType {
    this.m_huntMachine = new AIAttackThenIdleStateMachine(this.getMachineOwner(), 'AIAttackThenIdleStateMachine')

    // first time thru, use a random amount so that everyone doesn't scan on the same frame, to avoid "spikes".
    const sleepTime = GameLogicRandomValue(0, AIHuntState_ENEMY_SCAN_RATE)
    const now = G.TheGameLogic!.getFrame()
    this.m_nextEnemyScanTime = (now + sleepTime) >>> 0

    return this.m_huntMachine.initDefaultState()
  }
  override onExit(status: StateExitType): void {
    this.m_huntMachine!.Release_Ref()
    this.m_huntMachine = null

    const obj = this.getMachineOwner()
    if (obj) obj.releaseWeaponLock(WeaponLockType.LOCKED_TEMPORARILY) // release any temporary locks.
  }
  override update(): StateReturnType {
    // look around for better victims every so often
    const now = G.TheGameLogic!.getFrame()
    if (now >= this.m_nextEnemyScanTime) {
      const owner = this.getMachineOwner()!

      // if all of our weapons are out of ammo, can't hunt.
      // (this can happen for units which never auto-reload, like the Raptor)
      if (owner.isOutOfAmmo() && !owner.isKindOf(KindOfType.KINDOF_PROJECTILE)) return StateReturnType.STATE_FAILURE

      const ai = owner.getAI()!
      if (fetchCrate(ai, this.m_huntMachine!)) return StateReturnType.STATE_CONTINUE

      this.m_nextEnemyScanTime = (now + AIHuntState_ENEMY_SCAN_RATE) >>> 0

      const info = ai.getAttackInfo()

      // Check if team auto targets same victim.
      let teamVictim: Object | null = null
      if (owner.getTeam()!.getPrototype()!.getTemplateInfo()!.m_attackCommonTarget) teamVictim = owner.getTeam()!.getTeamTargetObject()
      let victim: Object | null = null
      if (teamVictim && info === null) victim = teamVictim
      else {
        // do NOT do line of sight check - we want to find everything
        victim = G.TheAI!.findClosestEnemy(owner, fround(9999.9), AI_CAN_ATTACK, info)
        if (victim === null && owner.getControllingPlayer() && owner.getControllingPlayer()!.getUnitsShouldHunt()) {
          // If we are doing an all hunt, try hunting without the attack priority info. jba.
          victim = G.TheAI!.findClosestEnemy(owner, fround(9999.9), AI_CAN_ATTACK, null)
        }
        if (owner.getTeam()!.getPrototype()!.getTemplateInfo()!.m_attackCommonTarget) {
          // Check priorities.
          if (teamVictim && info) {
            if (victim === null) victim = teamVictim
            const teamVictimPriority = info.getPriority(teamVictim.getTemplate())
            const victimPriority = info.getPriority(victim.getTemplate())

            if (teamVictimPriority >= victimPriority) victim = teamVictim
          }
          owner.getTeam()!.setTeamTargetObject(victim)
        }
      }
      this.m_huntMachine!.setGoalObject(victim)

      if (this.m_huntMachine!.getCurrentStateID() === AIStateType.AI_IDLE && victim) this.m_huntMachine!.setState(AIStateType.AI_ATTACK_OBJECT)
      if (owner.getControllingPlayer() && owner.getControllingPlayer()!.getUnitsShouldHunt() === false) {
        // If we are not doing an all hunt, then exit hunt state - no more victims.
        if (this.m_huntMachine!.getCurrentStateID() === AIStateType.AI_IDLE && victim === null) return StateReturnType.STATE_SUCCESS // we killed everything :) jba.
      }
    }

    // The idle state in the sub machine can sometimes acquire targets. It is important to not switch out of this state via a sub machine call. jba.
    this.getMachine()!.lock('AIHuntState::update')
    // Note the use of CONVERT_SLEEP_TO_CONTINUE; even if the sub-machine sleeps, we still need to be called every frame.
    const ret = CONVERT_SLEEP_TO_CONTINUE(this.m_huntMachine!.updateStateMachine())
    this.getMachine()!.unlock()
    return ret
  }
  override crc(xfer: Xfer | null): void {}
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    const hasMachine = ref(this.m_huntMachine !== null)

    xfer!.xferBool(hasMachine)

    if (hasMachine.value && this.m_huntMachine === null) {
      this.m_huntMachine = new AIAttackThenIdleStateMachine(this.getMachineOwner(), 'AIAttackThenIdleStateMachine')
    }
    if (hasMachine.value) xfer!.xferSnapshot(this.m_huntMachine)
    xfer!.xferUnsignedInt(refTo(this, 'm_nextEnemyScanTime'))
  }
  override loadPostProcess(): void {}
}

export class AIAttackAreaState extends State {
  m_attackMachine: StateMachine | null = null
  m_nextEnemyScanTime: number = 0
  constructor(machine: StateMachine | null) { super(machine, 'AIAttackAreaState') }
  override destroy(): void {
    if (this.m_attackMachine) {
      this.m_attackMachine.halt()
      this.m_attackMachine.Release_Ref()
    }
    super.destroy()
  }
  override isAttack(): boolean { return this.m_attackMachine ? this.m_attackMachine.isInAttackState() : false }
  override onEnter(): StateReturnType {
    this.m_attackMachine = new AIAttackThenIdleStateMachine(this.getMachineOwner(), 'AIAttackThenIdleStateMachine')

    // first time thru, use a random amount so that everyone doesn't scan on the same frame, to avoid "spikes".
    const now = G.TheGameLogic!.getFrame()
    this.m_nextEnemyScanTime = (now + GameLogicRandomValue(0, AIAttackAreaState_ENEMY_SCAN_RATE)) >>> 0

    return this.m_attackMachine.initDefaultState()
  }
  override onExit(status: StateExitType): void {
    this.m_attackMachine!.Release_Ref()
    this.m_attackMachine = null
  }
  override update(): StateReturnType {
    // look around for better victims every so often
    const now = G.TheGameLogic!.getFrame()
    if (now >= this.m_nextEnemyScanTime) {
      const owner = this.getMachineOwner()!

      // if all of our weapons are out of ammo, can't hunt.
      // (this can happen for units which never auto-reload, like the Raptor)
      if (owner.isOutOfAmmo() && !owner.isKindOf(KindOfType.KINDOF_PROJECTILE)) return StateReturnType.STATE_FAILURE

      this.m_nextEnemyScanTime = (now + AIAttackAreaState_ENEMY_SCAN_RATE) >>> 0

      const ai = owner.getAI()!
      if (ai.getAreaToGuard() === null) return StateReturnType.STATE_FAILURE

      const info = ai.getAttackInfo()
      const polyFilter = new PartitionFilterPolygonTrigger(ai.getAreaToGuard())

      // do NOT do line of sight check - we want to find everything
      const victim = G.TheAI!.findClosestEnemy(owner, fround(9999.9), AI_CAN_ATTACK, info, polyFilter)
      this.m_attackMachine!.setGoalObject(victim)

      if (this.m_attackMachine!.getCurrentStateID() === AIStateType.AI_IDLE && victim) this.m_attackMachine!.setState(AIStateType.AI_ATTACK_OBJECT)
      if (victim === null) return StateReturnType.STATE_SUCCESS
    }

    // The idle state in the sub machine can sometimes acquire targets. It is important to not switch out of this state via a sub machine call. jba.
    this.getMachine()!.lock('AIAttackAreaState::update')
    // Note the use of CONVERT_SLEEP_TO_CONTINUE; even if the sub-machine sleeps, we still need to be called every frame.
    const ret = CONVERT_SLEEP_TO_CONTINUE(this.m_attackMachine!.updateStateMachine())
    this.getMachine()!.unlock()
    return ret
  }
  override crc(xfer: Xfer | null): void {}
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    const hasMachine = ref(this.m_attackMachine !== null)

    xfer!.xferBool(hasMachine)

    if (hasMachine.value && this.m_attackMachine === null) {
      this.m_attackMachine = new AIAttackThenIdleStateMachine(this.getMachineOwner(), 'AIAttackThenIdleStateMachine')
    }
    if (hasMachine.value) xfer!.xferSnapshot(this.m_attackMachine)
    xfer!.xferUnsignedInt(refTo(this, 'm_nextEnemyScanTime'))
  }
  override loadPostProcess(): void {}
}

export class AIFaceState extends State {
  declare m_obj: boolean
  m_canTurnInPlace: boolean = false
  constructor(machine: StateMachine | null, obj: boolean) {
    super(machine, 'AIFaceState')
    this.m_obj = obj
  }
  override onEnter(): StateReturnType {
    const source = this.getMachineOwner()!

    const ai = source.getAI()!
    const curLoco = ai.getCurLocomotor()
    this.m_canTurnInPlace = curLoco ? curLoco.getMinSpeed() === 0 : false

    const target = this.getMachineGoalObject()
    if (this.m_obj && target === null) return StateReturnType.STATE_FAILURE // Nothing to face...

    return StateReturnType.STATE_CONTINUE
  }
  override onExit(status: StateExitType): void {}
  override update(): StateReturnType {
    const obj = this.getMachineOwner()!
    const ai = obj.getAI()!

    let pos = this.getMachineGoalPosition()
    if (this.m_obj) {
      const target = this.getMachineGoalObject()
      if (!target) return StateReturnType.STATE_FAILURE // Nothing to face.
      pos = target.getPosition()
    }
    const relAngle = G.ThePartitionManager!.getRelativeAngle2D_Object_Coord3D(obj, pos)

    const REL_THRESH = fround(0.035) // about 2 degrees. (getRelativeAngle2D is current only accurate to about 1.25 degrees)
    if (Math.abs(relAngle) < REL_THRESH) return StateReturnType.STATE_SUCCESS

    if (this.m_canTurnInPlace) {
      const desiredAngle = fround(obj.getOrientation() + relAngle)
      ai.setLocomotorGoalOrientation(desiredAngle)
    } else ai.setLocomotorGoalPositionExplicit(pos!)

    return StateReturnType.STATE_CONTINUE
  }
  override crc(xfer: Xfer | null): void {}
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    xfer!.xferBool(refTo(this, 'm_canTurnInPlace'))
  }
  override loadPostProcess(): void {}
}

// State transition conditions

/** Return true if the machine's owner's current weapon's range cannot reach the goalObject. */
export function outOfWeaponRangeObject(thisState: State, userData: unknown): boolean {
  const obj = thisState.getMachineOwner()!
  const victim = thisState.getMachineGoalObject()
  const weapon = obj.getCurrentWeapon()

  if (victim && weapon) {
    let viewBlocked = false
    const ai = obj.getAI()
    let onGround = true
    if (ai) onGround = ai.isDoingGroundMovement()
    if (obj.isKindOf(KindOfType.KINDOF_IMMOBILE)) onGround = true
    // brutal special case for stinger soldiers, who
    // generally don't have locomotors, but are still on the ground.
    if (obj.isKindOf(KindOfType.KINDOF_SPAWNS_ARE_THE_WEAPONS)) onGround = true
    // Contained objects on the ground -- garrisoned buildings for example!
    const containedBy = obj.getContainedBy()
    if (containedBy && (containedBy.isKindOf(KindOfType.KINDOF_STRUCTURE) || !containedBy.isAirborneTarget())) onGround = true
    // srj sez: at tiny ranges, isAttackViewBlockedByObstacle() can return false positives,
    // so just skip it for contact weapons
    if (!weapon.isContactWeapon() && onGround && !victim.isSignificantlyAboveTerrain()) {
      viewBlocked = G.TheAI!.pathfinder()!.isAttackViewBlockedByObstacle(obj, obj.getPosition()!, victim, victim.getPosition()!)
    }
    // A weapon with leech range temporarily has unlimited range and is locked onto its target.
    if (!weapon.hasLeechRange() && viewBlocked) return true
    if (!weapon.hasLeechRange() && !weapon.isWithinAttackRange(obj, victim)) return true
  }

  return false
}

function inWeaponRangeObject(thisState: State, userData: unknown): boolean {
  return !outOfWeaponRangeObject(thisState, userData)
}

export function outOfWeaponRangePosition(thisState: State, userData: unknown): boolean {
  const obj = thisState.getMachineOwner()!
  const pos = thisState.getMachineGoalPosition()
  const weapon = obj.getCurrentWeapon()

  if (weapon && pos) {
    const ai = obj.getAI()
    let onGround = true
    if (ai) onGround = ai.isDoingGroundMovement()
    if (obj.isKindOf(KindOfType.KINDOF_IMMOBILE)) onGround = true
    // brutal special case for stinger soldiers, who
    // generally don't have locomotors, but are still on the ground.
    if (obj.isKindOf(KindOfType.KINDOF_SPAWNS_ARE_THE_WEAPONS)) onGround = true
    // Contained objects on the ground -- garrisoned buildings for example!
    const containedBy = obj.getContainedBy()
    if (containedBy && (containedBy.isKindOf(KindOfType.KINDOF_STRUCTURE) || !containedBy.isAirborneTarget())) onGround = true

    let viewBlocked = false
    if (onGround) viewBlocked = G.TheAI!.pathfinder()!.isAttackViewBlockedByObstacle(obj, obj.getPosition()!, null, pos)
    if (viewBlocked) return true
    if (!weapon.isWithinAttackRange_Object_Coord3D(obj, pos)) return true
  }

  return false
}

export function wantToSquishTarget(thisState: State, userData: unknown): boolean {
  const obj = thisState.getMachineOwner()
  const victim = thisState.getMachineGoalObject()

  if (obj && victim) {
    if (victim.getContainedBy()) return false // can't crush guys in buildings or vehicles.
    if (obj.getAI() && obj.getAI()!.getWhichTurretForCurWeapon() !== WhichTurretType.TURRET_INVALID) {
      // I can only decide to crush-attack if I am attacking with a turreted weapon.
      if (G.TheAI!.getAiData()!.m_aiCrushesInfantry) {
        if (obj.getControllingPlayer() && obj.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_COMPUTER) {
          if (obj.canCrushOrSquish(victim)) {
            if (!obj.isKindOf(KindOfType.KINDOF_DONT_AUTO_CRUSH_INFANTRY)) return true
          }
        }
      }
    }
  }

  return false
}

/** Return true if the machine's owner's cannot attack in any way */
function cannotPossiblyAttackObject(thisState: State, userData: unknown): boolean {
  const attackType = userData as AbleToAttackType
  const obj = thisState.getMachineOwner()
  const victim = thisState.getMachineGoalObject()

  if (obj && victim) {
    if (!obj.isAbleToAttack()) return true
    const result = obj.getAbleToAttackSpecificObject(attackType, victim, obj.getAI()!.getLastCommandSource())
    if (result !== CanAttackResult.ATTACKRESULT_POSSIBLE && result !== CanAttackResult.ATTACKRESULT_POSSIBLE_AFTER_MOVING) return true
  }

  return false
}
