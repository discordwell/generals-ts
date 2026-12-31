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

import { AIAttackApproachTargetState_MIN_RECOMPUTE_TIME, AIAttackAreaState_ENEMY_SCAN_RATE, AIAttackMoveToState_ATTACK_CLOSE_ENOUGH_CELLS, AIAttackMoveToState_ATTACK_RETRY_COUNT, AIAttackPursueTargetState_MIN_RECOMPUTE_TIME, AIDockMachine, AIFreeToExitType, AIGroup, AIGuardMachine, AIGuardRetaliateMachine, AIHuntState_ENEMY_SCAN_RATE, AIIdleState_AIIdleTargetingType, AIStateType, AITNGuardMachine, AI_CAN_ATTACK, AI_GUARD_RETURN, AbleToAttackType, CONVERT_SLEEP_TO_CONTINUE, CanAttackResult, CanEnterType, CommandSourceType, Coord2D, Coord3D, DisabledType, DistanceCalculationType, ExitDoorType, FAST_AS_POSSIBLE, FormationID, G, GameDifficulty, GameLogicRandomValue, GeometryType, GuardTargetType, HUGE_DIST, KindOfType, LOGICFRAMES_PER_SECOND, LocomotorSetType, MAKE_OBJECT_STATUS_MASK, ModelConditionFlagType, MoodActionAdjustment, MoodMatrixAction, MoodMatrixParameters, NO_MAX_SHOTS_LIMIT, Object, ObjectEnterExitType, ObjectID, ObjectStatusTypes, PATHFIND_CELL_SIZE_F, PartitionFilterAcceptOnSquad, PartitionFilterPolygonTrigger, PartitionFilterPossibleToAttack, PartitionFilterSameMapStatus, PartitionFilterSamePlayer, PathfindLayerEnum, PlayerType, REAL_TO_INT_FLOOR, Region3D, Relationship, Squad, State, StateExitType, StateMachine, StateReturnType, Team, Waypoint, WaypointID, Weapon, WeaponChoiceCriteria, WeaponLockType, WeaponSlotType, WeaponStatus, WhichTurretType, Xfer, XferMode, blank, ref, refTo, sqr, untranslated } from './all.ts'

const fround = Math.fround

export class AIStateMachine extends StateMachine {
  m_goalPath: (Coord3D)[] = []
  m_goalWaypoint: Waypoint | null = null
  m_goalSquad: Squad | null = null
  m_temporaryState: State | null = null
  m_temporaryStateFramEnd: number = 0
  constructor(owner: Object | null, name: string) { super(...([] as unknown as ConstructorParameters<typeof StateMachine>)); untranslated('AIStateMachine::AIStateMachine') }
  override destroy(): void { return untranslated('AIStateMachine::~AIStateMachine') }
  override clear(): void { return untranslated('AIStateMachine::clear') }
  override resetToDefaultState(): StateReturnType { return untranslated('AIStateMachine::resetToDefaultState') }
  override setState(newStateID: number): StateReturnType { return untranslated('AIStateMachine::setState') }
  setGoalPath(path: (Coord3D)[] | null): void { return untranslated('AIStateMachine::setGoalPath') }
  addToGoalPath(pathPoint: Coord3D | null): void { return untranslated('AIStateMachine::addToGoalPath') }
  getGoalPathPosition(i: number): Coord3D | null { return untranslated('AIStateMachine::getGoalPathPosition') }
  getGoalPathSize(): number { return untranslated('AIStateMachine::getGoalPathSize') }
  setGoalWaypoint(way: Waypoint | null): void { return untranslated('AIStateMachine::setGoalWaypoint') }
  getGoalWaypoint(): Waypoint | null { return untranslated('AIStateMachine::getGoalWaypoint') }
  setGoalTeam(team: Team | null): void { return untranslated('AIStateMachine::setGoalTeam') }
  setGoalSquad(squad: Squad | null): void { return untranslated('AIStateMachine::setGoalSquad') }
  setGoalAIGroup(group: AIGroup | null): void { return untranslated('AIStateMachine::setGoalAIGroup') }
  getGoalSquad(): Squad | null { return untranslated('AIStateMachine::getGoalSquad') }
  setTemporaryState(newStateID: number, frameLimitCoount: number): StateReturnType { return untranslated('AIStateMachine::setTemporaryState') }
  getTemporaryState(): number { return untranslated('AIStateMachine::getTemporaryState') }
  override updateStateMachine(): StateReturnType { return untranslated('AIStateMachine::updateStateMachine') }
  override crc(xfer: Xfer | null): void { return untranslated('AIStateMachine::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIStateMachine::xfer') }
  override loadPostProcess(): void { return untranslated('AIStateMachine::loadPostProcess') }
}

export class AttackStateMachine extends StateMachine {
  constructor(owner: Object | null, att: AIAttackState | null, name: string, follow: boolean, attackingObject: boolean, forceAttacking: boolean) { super(...([] as unknown as ConstructorParameters<typeof StateMachine>)); untranslated('AttackStateMachine::AttackStateMachine') }
  override destroy(): void { return untranslated('AttackStateMachine::~AttackStateMachine') }
  override crc(xfer: Xfer | null): void { return untranslated('AttackStateMachine::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AttackStateMachine::xfer') }
  override loadPostProcess(): void { return untranslated('AttackStateMachine::loadPostProcess') }
}

export class AIIdleState extends State {
  m_initialSleepOffset: number = 0
  m_shouldLookForTargets: boolean = false
  m_inited: boolean = false
  constructor(machine: StateMachine | null, shouldLookForTargets: AIIdleState_AIIdleTargetingType) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIIdleState::AIIdleState') }
  override destroy(): void { return untranslated('AIIdleState::~AIIdleState') }
  doInitIdleState(): void { return untranslated('AIIdleState::doInitIdleState') }
  override isIdle(): boolean { return untranslated('AIIdleState::isIdle') }
  override onEnter(): StateReturnType { return untranslated('AIIdleState::onEnter') }
  override update(): StateReturnType { return untranslated('AIIdleState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('AIIdleState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIIdleState::xfer') }
  override loadPostProcess(): void { return untranslated('AIIdleState::loadPostProcess') }
}

export class AIInternalMoveToState extends State {
  m_goalPosition: Coord3D = blank(() => new Coord3D())
  m_goalLayer: PathfindLayerEnum = 0 as PathfindLayerEnum
  m_pathGoalPosition: Coord3D = blank(() => new Coord3D())
  m_ambientPlayingHandle: number = 0
  m_pathTimestamp: number = 0
  m_blockedRepathTimestamp: number = 0
  m_adjustDestinations: boolean = false
  m_waitingForPath: boolean = false
  m_tryOneMoreRepath: boolean = false
  constructor(machine: StateMachine | null, name: string) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIInternalMoveToState::AIInternalMoveToState') }
  override destroy(): void { return untranslated('AIInternalMoveToState::~AIInternalMoveToState') }
  override onEnter(): StateReturnType { return untranslated('AIInternalMoveToState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIInternalMoveToState::onExit') }
  override update(): StateReturnType { return untranslated('AIInternalMoveToState::update') }
  setAdjustsDestination(b: boolean): void { return untranslated('AIInternalMoveToState::setAdjustsDestination') }
  getAdjustsDestination(): boolean { return untranslated('AIInternalMoveToState::getAdjustsDestination') }
  setGoalPos(pos: Coord3D | null): void { return untranslated('AIInternalMoveToState::setGoalPos') }
  getGoalPos(): Coord3D | null { return untranslated('AIInternalMoveToState::getGoalPos') }
  computePath(): boolean { return untranslated('AIInternalMoveToState::computePath') }
  forceRepath(): void { return untranslated('AIInternalMoveToState::forceRepath') }
  startMoveSound(): void { return untranslated('AIInternalMoveToState::startMoveSound') }
  override crc(xfer: Xfer | null): void { return untranslated('AIInternalMoveToState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIInternalMoveToState::xfer') }
  override loadPostProcess(): void { return untranslated('AIInternalMoveToState::loadPostProcess') }
}

export class AIRappelState extends State {
  m_rappelRate: number = 0
  m_destZ: number = 0
  m_targetIsBldg: boolean = false
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIRappelState::AIRappelState') }
  override destroy(): void { return untranslated('AIRappelState::~AIRappelState') }
  override crc(xfer: Xfer | null): void { return untranslated('AIRappelState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIRappelState::xfer') }
  override loadPostProcess(): void { return untranslated('AIRappelState::loadPostProcess') }
  override onEnter(): StateReturnType { return untranslated('AIRappelState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIRappelState::onExit') }
  override update(): StateReturnType { return untranslated('AIRappelState::update') }
}

export class AIBusyState extends State {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIBusyState::AIBusyState') }
  override destroy(): void { return untranslated('AIBusyState::~AIBusyState') }
  override onEnter(): StateReturnType { return untranslated('AIBusyState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIBusyState::onExit') }
  override update(): StateReturnType { return untranslated('AIBusyState::update') }
  override isBusy(): boolean { return untranslated('AIBusyState::isBusy') }
  override crc(xfer: Xfer | null): void { return untranslated('AIBusyState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIBusyState::xfer') }
  override loadPostProcess(): void { return untranslated('AIBusyState::loadPostProcess') }
}

export class AIMoveToState extends AIInternalMoveToState {
  m_isMoveTo: boolean = false
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIMoveToState::AIMoveToState') }
  override destroy(): void { return untranslated('AIMoveToState::~AIMoveToState') }
  override onEnter(): StateReturnType { return untranslated('AIMoveToState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIMoveToState::onExit') }
  override update(): StateReturnType { return untranslated('AIMoveToState::update') }
}

export class AIMoveOutOfTheWayState extends AIInternalMoveToState {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIMoveOutOfTheWayState::AIMoveOutOfTheWayState') }
  override destroy(): void { return untranslated('AIMoveOutOfTheWayState::~AIMoveOutOfTheWayState') }
  override onEnter(): StateReturnType { return untranslated('AIMoveOutOfTheWayState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIMoveOutOfTheWayState::onExit') }
  override update(): StateReturnType { return untranslated('AIMoveOutOfTheWayState::update') }
  override computePath(): boolean { return untranslated('AIMoveOutOfTheWayState::computePath') }
}

export class AIMoveAndTightenState extends AIInternalMoveToState {
  m_okToRepathTimes: number = 0
  m_checkForPath: boolean = false
  /** The C++ has others: (StateMachine *, const char *) */
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIMoveAndTightenState::AIMoveAndTightenState') }
  override destroy(): void { return untranslated('AIMoveAndTightenState::~AIMoveAndTightenState') }
  override onEnter(): StateReturnType { return untranslated('AIMoveAndTightenState::onEnter') }
  override update(): StateReturnType { return untranslated('AIMoveAndTightenState::update') }
  override computePath(): boolean { return untranslated('AIMoveAndTightenState::computePath') }
  override crc(xfer: Xfer | null): void { return untranslated('AIMoveAndTightenState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIMoveAndTightenState::xfer') }
  override loadPostProcess(): void { return untranslated('AIMoveAndTightenState::loadPostProcess') }
}

export class AIMoveAwayFromRepulsorsState extends AIMoveAndTightenState {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIMoveAndTightenState>)); untranslated('AIMoveAwayFromRepulsorsState::AIMoveAwayFromRepulsorsState') }
  override destroy(): void { return untranslated('AIMoveAwayFromRepulsorsState::~AIMoveAwayFromRepulsorsState') }
  override onEnter(): StateReturnType { return untranslated('AIMoveAwayFromRepulsorsState::onEnter') }
  override update(): StateReturnType { return untranslated('AIMoveAwayFromRepulsorsState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIMoveAwayFromRepulsorsState::onExit') }
  override computePath(): boolean { return untranslated('AIMoveAwayFromRepulsorsState::computePath') }
}

export class AIAttackApproachTargetState extends AIInternalMoveToState {
  m_prevVictimPos: Coord3D = blank(() => new Coord3D())
  m_approachTimestamp: number = 0
  m_follow: boolean = false
  m_isAttackingObject: boolean = false
  m_stopIfInRange: boolean = false
  m_isInitialApproach: boolean = false
  m_isForceAttacking: boolean = false
  constructor(machine: StateMachine | null, follow: boolean, attackingObject: boolean, forceAttacking: boolean) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIAttackApproachTargetState::AIAttackApproachTargetState') }
  override destroy(): void { return untranslated('AIAttackApproachTargetState::~AIAttackApproachTargetState') }
  override isAttack(): boolean { return untranslated('AIAttackApproachTargetState::isAttack') }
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
        } else {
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
    } else {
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
  override computePath(): boolean { return untranslated('AIAttackApproachTargetState::computePath') }
  override crc(xfer: Xfer): void {
    super.crc(xfer)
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
  override loadPostProcess(): void {
    super.loadPostProcess()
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
      if (source.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_COMPUTER) {
        const hunt = ai.getCurrentStateID() === AIStateType.AI_HUNT
        // Computer player.  Don't chase aircraft unless hunting. jba [8/27/2003]
        if (!hunt && victim.isKindOf(KindOfType.KINDOF_AIRCRAFT) && victim.isAirborneTarget()) {
          return StateReturnType.STATE_FAILURE
        }
      }
      if (
        victim.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) &&
        !victim.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) &&
        !victim.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED)
      ) {
        return StateReturnType.STATE_FAILURE // If obj is stealthed, can no longer approach.
      }
      ai.setCurrentVictim(victim)
      // Attacking an object.
      if (weapon && weapon.isContactWeapon() && weapon.isWithinAttackRange(source, victim)) {
        return StateReturnType.STATE_SUCCESS
      }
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

// These three belong to part 1 of AIStates.cpp: take the declarations out when both parts are joined.
declare function canPursue(source: Object, weapon: Weapon, victim: Object): boolean
declare function isSamePosition(ourPos: Coord3D, prevTargetPos: Coord3D, curTargetPos: Coord3D): boolean
declare class AIAttackMoveStateMachine extends StateMachine {}

export class AIAttackPursueTargetState extends AIInternalMoveToState {
  readonly m_prevVictimPos = new Coord3D() // Where we think our victim is
  m_approachTimestamp = 0 // When we last computed an approach goal
  m_follow: boolean // If true, follow object until it dies
  m_isAttackingObject: boolean // If false, attacking position
  m_stopIfInRange = false // If true, we check and stop as soon we can fire.  Used when we have to path to the object instead of to a firing position.
  m_isInitialApproach = true // If true, we can attack other units along the way.
  m_isForceAttacking: boolean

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

  override crc(xfer: Xfer): void {
    super.crc(xfer)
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

  override loadPostProcess(): void {
    super.loadPostProcess()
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

/** Pick up an upgrade crate after a kill. */
export class AIPickUpCrateState extends AIInternalMoveToState {
  m_delayCounter = 0

  constructor(machine: StateMachine | null) { super(machine, 'AIAttackPickUpCrateState') }

  override onEnter(): StateReturnType {
    const goalObj = this.getMachineGoalObject()
    if (!goalObj) {
      return StateReturnType.STATE_FAILURE
    }
    this.setAdjustsDestination(true)
    this.m_goalPosition.set(goalObj.getPosition()!)
    this.m_delayCounter = 3
    return StateReturnType.STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {
    super.onExit(status)
  }

  override update(): StateReturnType {
    if (this.m_delayCounter) {
      this.m_delayCounter--
      if (this.m_delayCounter === 0) {
        return super.onEnter()
      }
      return StateReturnType.STATE_CONTINUE
    }
    // do movement
    const status = super.update()

    return status
  }

  override computePath(): boolean {
    return super.computePath()
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferInt(refTo(this, 'm_delayCounter'))
    xfer.xferCoord3D(this.m_goalPosition)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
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
    if (jetAI && jetAI.isOutOfSpecialReloadAmmo()) {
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
      // Check to see if we have created a crate we need to pick up.
      const crate = ai.checkForCrateToPickup()
      if (crate) {
        attackMoveMachine.setGoalObject(crate)
        attackMoveMachine.setState(AIStateType.AI_PICK_UP_CRATE)
        return StateReturnType.STATE_CONTINUE
      }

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
    if (ret !== StateReturnType.STATE_CONTINUE) {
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
  readonly m_moveAsGroup: boolean
  // this is necessary because we derive from FollowWaypointPathState, but we do not want to incur the
  // expense of checking RTTI to determine whether we are actually a FollowWaypointPathState or not
  readonly m_isFollowWaypointPathState: boolean // derived classes should set this false.

  constructor(machine: StateMachine | null, asGroup: boolean, isFollow = true) {
    super(machine, 'AIFollowWaypointPathState')
    this.m_isFollowWaypointPathState = isFollow
    this.m_moveAsGroup = asGroup
  }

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

  override crc(xfer: Xfer): void {
    super.crc(xfer)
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

  override loadPostProcess(): void {
    super.loadPostProcess()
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

    if (pathfindExtent.isInRegionNoZ(waypointDest)) {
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
      ai.getCurLocomotor()!.setAllowInvalidPosition(true) // allow it to move off the map.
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
  readonly m_moveAsGroup: boolean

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
    ai.getCurLocomotor()!.setAllowInvalidPosition(true) // allow it to move off the map.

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
      ai.getCurLocomotor()!.setAllowInvalidPosition(false) // turn off allow it to move off the map.
    }
  }

  override update(): StateReturnType {
    const ai = this.getMachineOwner()!.getAI()
    if (ai) ai.setCanPathThroughUnits(true)
    // do movement
    const status = super.update()

    return status
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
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

  override loadPostProcess(): void {
    super.loadPostProcess()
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
      // Check to see if we have created a crate we need to pick up.
      const crate = ai.checkForCrateToPickup()
      if (crate) {
        attackFollowMachine.setGoalObject(crate)
        attackFollowMachine.setState(AIStateType.AI_PICK_UP_CRATE)
        return StateReturnType.STATE_CONTINUE
      }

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

  override onExit(status: StateExitType): void {
    super.onExit(status)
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

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferInt(refTo(this, 'm_waitFrames'))
    xfer.xferInt(refTo(this, 'm_timer'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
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

  override onExit(status: StateExitType): void {
    super.onExit(status)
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

  override crc(xfer: Xfer): void {
    super.crc(xfer)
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

  override loadPostProcess(): void {
    super.loadPostProcess()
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

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferInt(refTo(this, 'm_waitFrames'))
    xfer.xferInt(refTo(this, 'm_timer'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}

/** Follow simple list of points. */
export class AIFollowPathState extends AIInternalMoveToState {
  m_index = 0 // current path index
  m_adjustFinal = true
  m_adjustFinalOverride = false
  m_retryCount = 10

  constructor(machine: StateMachine | null, name = 'AIFollowPathState') { super(machine, name) }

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
          tooClose = true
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

  getCurPathIndex(): number { return this.m_index }
  setAdjustFinalDestination(b: boolean): void { this.m_adjustFinal = b }
  setAdjustFinalDestinationEvenIfNotDoingGroundMovement(b: boolean): void { this.m_adjustFinalOverride = b }
  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferInt(refTo(this, 'm_index'))
    xfer.xferBool(refTo(this, 'm_adjustFinal'))
    xfer.xferBool(refTo(this, 'm_adjustFinalOverride'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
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

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferCoord3D(this.m_origin)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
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

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferBool(refTo(this, 'm_appendGoalPosition'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}

export class AIAttackAimAtTargetState extends State {
  readonly m_isAttackingObject: boolean
  m_canTurnInPlace = false
  m_setLocomotor = false
  m_isForceAttacking: boolean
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

    if (containedBy && weapon && contain && contain.isEnclosingContainerFor(source)) {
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
      if (this.m_isAttackingObject) inRange = weapon ? weapon.isWithinAttackRange(source, victim) : false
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
  override destroy(): void { super.destroy() }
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
  m_att: NotifyWeaponFiredInterface | null
  constructor(machine: StateMachine | null, att: NotifyWeaponFiredInterface | null) {
    super(machine, 'AIAttackFireWeaponState')
    this.m_att = att
  }
  override destroy(): void { super.destroy() }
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

    // must adjust the state BEFORE calling fireWeapon, for FX to work correctly...
    obj.setFiringConditionForCurrentWeapon()

    if (this.m_att!.isAttackingObject()) {
      obj.fireCurrentWeapon(victim)

      // The attack may have been transferred to another object, as from a building to the hole that it leaves.
      if (victim !== obj.getAI()!.getCurrentVictim()) this.getMachine()!.setGoalObject(obj.getAI()!.getCurrentVictim())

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
  m_attackParameters: AttackExitConditionsInterface | null
  m_victimTeam: Team | null = null
  m_originalVictimPos: Coord3D = new Coord3D()
  m_lockedWeaponOnEnter: Weapon | null = null
  m_follow: boolean
  m_isAttackingObject: boolean
  m_isForceAttacking: boolean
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
    if (source.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return StateReturnType.STATE_FAILURE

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
      this.m_victimTeam = victim.getTeam()
      this.m_attackMachine.setGoalObject(victim)
      this.m_originalVictimPos.set(victim.getPosition()!)
    } else {
      this.m_attackMachine.setGoalPosition(this.getMachineGoalPosition())
      this.m_originalVictimPos.set(this.getMachineGoalPosition()!)
    }

    // Something can happen to make none of our weapons work.  Return failure, or we will start shooting
    // our Primary (default pick) regardless of legality.
    const weaponPicked = this.chooseWeapon()
    if (!weaponPicked) return StateReturnType.STATE_FAILURE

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

      if (victim.getTeam() !== this.m_victimTeam) {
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
    if (!weaponPicked) return StateReturnType.STATE_FAILURE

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
  isForceAttacking(): boolean { return this.m_isForceAttacking }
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
    if (victim) this.m_victimTeam = victim.getTeam()
    const source = this.getMachineOwner()!
    this.m_lockedWeaponOnEnter = source.isCurWeaponLocked() ? source.getCurrentWeapon() : null
  }
  chooseWeapon(): boolean {
    const victim = this.getMachineGoalObject()
    if (this.m_isAttackingObject && !victim) return false

    const source = this.getMachineOwner()!
    const ai = source.getAI()!

    const found = source.chooseBestWeaponForTarget(victim, WeaponChoiceCriteria.PREFER_MOST_DAMAGE, ai.getLastCommandSource())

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
    this.defineState(AIStateType.AI_PICK_UP_CRATE, new AIPickUpCrateState(this), AIStateType.AI_IDLE, AIStateType.AI_IDLE)
    this.defineState(AIStateType.AI_IDLE, new AIIdleState(this, AIIdleState_AIIdleTargetingType.DO_NOT_LOOK_FOR_TARGETS), AIStateType.AI_IDLE, AIStateType.AI_IDLE)
  }
  override destroy(): void { super.destroy() }
  override crc(xfer: Xfer | null): void { super.crc(xfer!) }
  override xfer(xfer: Xfer | null): void {
    const cv = 1
    xfer!.xferVersion(ref<number>(cv), cv)

    super.xfer(xfer!)
  }
  override loadPostProcess(): void { super.loadPostProcess() }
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

    // Check to see if we have created a crate we need to pick up.
    const ai = this.getMachineOwner()!.getAI()!
    const crate = ai.checkForCrateToPickup()
    if (crate) {
      this.m_attackSquadMachine.setGoalObject(crate)
      this.m_attackSquadMachine.setState(AIStateType.AI_PICK_UP_CRATE)
      return StateReturnType.STATE_CONTINUE
    }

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
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIDeadState::AIDeadState') }
  override destroy(): void { return untranslated('AIDeadState::~AIDeadState') }
  override onEnter(): StateReturnType { return untranslated('AIDeadState::onEnter') }
  override update(): StateReturnType { return untranslated('AIDeadState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIDeadState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('AIDeadState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIDeadState::xfer') }
  override loadPostProcess(): void { return untranslated('AIDeadState::loadPostProcess') }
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
  override destroy(): void { super.destroy() }
  override crc(xfer: Xfer | null): void { super.crc(xfer!) }
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref<number>(currentVersion), currentVersion)

    super.xfer(xfer!)

    xfer!.xferObjectID(refTo(this, 'm_entryToClear'))
  }
  override loadPostProcess(): void { super.loadPostProcess() }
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
    if (code === StateReturnType.STATE_SUCCESS && goal.isAboveTerrain() && !obj.isAboveTerrain()) code = StateReturnType.STATE_CONTINUE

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

export class AIExitState extends State {
  m_entryToClear: ObjectID = ObjectID.INVALID_ID
  constructor(machine: StateMachine | null) { super(machine, 'AIExitState') }
  override destroy(): void { super.destroy() }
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
    if (goal) {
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
  override destroy(): void { super.destroy() }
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
    if (owner.getAI()!.getJetAIUpdate() && owner.isOutOfAmmo() && !owner.isKindOf(KindOfType.KINDOF_PROJECTILE) && !owner.getTemplate()!.isEnterGuard()) return StateReturnType.STATE_FAILURE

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

      // Check to see if we have created a crate we need to pick up.
      const ai = owner.getAI()!
      const crate = ai.checkForCrateToPickup()
      if (crate) {
        this.m_huntMachine!.setGoalObject(crate)
        this.m_huntMachine!.setState(AIStateType.AI_PICK_UP_CRATE)
        return StateReturnType.STATE_CONTINUE
      }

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
  m_obj: boolean
  m_canTurnInPlace: boolean = false
  constructor(machine: StateMachine | null, obj: boolean) {
    super(machine, 'AIFaceState')
    this.m_obj = obj
  }
  override destroy(): void { super.destroy() }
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

export function outOfWeaponRangeObject(thisState: State | null, userData: void | null): boolean { return untranslated('outOfWeaponRangeObject') }

export function outOfWeaponRangePosition(thisState: State | null, userData: void | null): boolean { return untranslated('outOfWeaponRangePosition') }

export function wantToSquishTarget(thisState: State | null, userData: void | null): boolean { return untranslated('wantToSquishTarget') }
