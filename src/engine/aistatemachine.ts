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

import { AIAttackAreaState_ENEMY_SCAN_RATE, AIDockMachine, AIFreeToExitType, AIGroup, AIGuardMachine, AIGuardRetaliateMachine, AIHuntState_ENEMY_SCAN_RATE, AIIdleState_AIIdleTargetingType, AIStateType, AITNGuardMachine, AI_CAN_ATTACK, AI_GUARD_RETURN, AbleToAttackType, CONVERT_SLEEP_TO_CONTINUE, CanAttackResult, CanEnterType, CommandSourceType, Coord2D, Coord3D, DisabledType, DistanceCalculationType, ExitDoorType, G, GameDifficulty, GameLogicRandomValue, GeometryType, GuardTargetType, HUGE_DIST, KindOfType, MAKE_OBJECT_STATUS_MASK, ModelConditionFlagType, MoodActionAdjustment, MoodMatrixAction, MoodMatrixParameters, NO_MAX_SHOTS_LIMIT, Object, ObjectEnterExitType, ObjectID, ObjectStatusTypes, PartitionFilterAcceptOnSquad, PartitionFilterPolygonTrigger, PartitionFilterPossibleToAttack, PartitionFilterSameMapStatus, PartitionFilterSamePlayer, PathfindLayerEnum, Relationship, Squad, State, StateExitType, StateMachine, StateReturnType, Team, Waypoint, Weapon, WeaponChoiceCriteria, WeaponLockType, WeaponSlotType, WeaponStatus, WhichTurretType, Xfer, blank, ref, refTo, sqr, untranslated } from './all.ts'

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
  override onEnter(): StateReturnType { return untranslated('AIAttackApproachTargetState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIAttackApproachTargetState::onExit') }
  override update(): StateReturnType { return untranslated('AIAttackApproachTargetState::update') }
  override computePath(): boolean { return untranslated('AIAttackApproachTargetState::computePath') }
  override crc(xfer: Xfer | null): void { return untranslated('AIAttackApproachTargetState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIAttackApproachTargetState::xfer') }
  override loadPostProcess(): void { return untranslated('AIAttackApproachTargetState::loadPostProcess') }
  updateInternal(): StateReturnType { return untranslated('AIAttackApproachTargetState::updateInternal') }
}

export class AIAttackPursueTargetState extends AIInternalMoveToState {
  m_prevVictimPos: Coord3D = blank(() => new Coord3D())
  m_approachTimestamp: number = 0
  m_follow: boolean = false
  m_isAttackingObject: boolean = false
  m_stopIfInRange: boolean = false
  m_isInitialApproach: boolean = false
  m_isForceAttacking: boolean = false
  constructor(machine: StateMachine | null, follow: boolean, attackingObject: boolean, forceAttacking: boolean) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIAttackPursueTargetState::AIAttackPursueTargetState') }
  override destroy(): void { return untranslated('AIAttackPursueTargetState::~AIAttackPursueTargetState') }
  override isAttack(): boolean { return untranslated('AIAttackPursueTargetState::isAttack') }
  override onEnter(): StateReturnType { return untranslated('AIAttackPursueTargetState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIAttackPursueTargetState::onExit') }
  override update(): StateReturnType { return untranslated('AIAttackPursueTargetState::update') }
  override computePath(): boolean { return untranslated('AIAttackPursueTargetState::computePath') }
  override crc(xfer: Xfer | null): void { return untranslated('AIAttackPursueTargetState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIAttackPursueTargetState::xfer') }
  override loadPostProcess(): void { return untranslated('AIAttackPursueTargetState::loadPostProcess') }
  updateInternal(): StateReturnType { return untranslated('AIAttackPursueTargetState::updateInternal') }
}

export class AIPickUpCrateState extends AIInternalMoveToState {
  m_delayCounter: number = 0
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIPickUpCrateState::AIPickUpCrateState') }
  override destroy(): void { return untranslated('AIPickUpCrateState::~AIPickUpCrateState') }
  override onEnter(): StateReturnType { return untranslated('AIPickUpCrateState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIPickUpCrateState::onExit') }
  override update(): StateReturnType { return untranslated('AIPickUpCrateState::update') }
  override computePath(): boolean { return untranslated('AIPickUpCrateState::computePath') }
  override crc(xfer: Xfer | null): void { return untranslated('AIPickUpCrateState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIPickUpCrateState::xfer') }
  override loadPostProcess(): void { return untranslated('AIPickUpCrateState::loadPostProcess') }
}

export class AIAttackMoveToState extends AIMoveToState {
  m_commandSrc: CommandSourceType = 0 as CommandSourceType
  m_attackMoveMachine: StateMachine | null = null
  m_frameToSleepUntil: number = 0
  m_retryCount: number = 0
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIMoveToState>)); untranslated('AIAttackMoveToState::AIAttackMoveToState') }
  override destroy(): void { return untranslated('AIAttackMoveToState::~AIAttackMoveToState') }
  override isAttack(): boolean { return untranslated('AIAttackMoveToState::isAttack') }
  override onEnter(): StateReturnType { return untranslated('AIAttackMoveToState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIAttackMoveToState::onExit') }
  override update(): StateReturnType { return untranslated('AIAttackMoveToState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('AIAttackMoveToState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIAttackMoveToState::xfer') }
  override loadPostProcess(): void { return untranslated('AIAttackMoveToState::loadPostProcess') }
}

export class AIFollowWaypointPathState extends AIInternalMoveToState {
  m_groupOffset: Coord2D = blank(() => new Coord2D())
  m_angle: number = 0
  m_framesSleeping: number = 0
  m_currentWaypoint: Waypoint | null = null
  m_priorWaypoint: Waypoint | null = null
  m_appendGoalPosition: boolean = false
  m_moveAsGroup: boolean = false
  m_isFollowWaypointPathState: boolean = false
  /** The C++ has others: (StateMachine *, Bool, Bool) */
  constructor(machine: StateMachine | null, asGroup: boolean) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIFollowWaypointPathState::AIFollowWaypointPathState') }
  override destroy(): void { return untranslated('AIFollowWaypointPathState::~AIFollowWaypointPathState') }
  override onEnter(): StateReturnType { return untranslated('AIFollowWaypointPathState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIFollowWaypointPathState::onExit') }
  override update(): StateReturnType { return untranslated('AIFollowWaypointPathState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('AIFollowWaypointPathState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIFollowWaypointPathState::xfer') }
  override loadPostProcess(): void { return untranslated('AIFollowWaypointPathState::loadPostProcess') }
  computeGoal(useGroupOffsets: boolean): void { return untranslated('AIFollowWaypointPathState::computeGoal') }
  calcExtraPathDistance(): number { return untranslated('AIFollowWaypointPathState::calcExtraPathDistance') }
  getNextWaypoint(): Waypoint | null { return untranslated('AIFollowWaypointPathState::getNextWaypoint') }
  hasNextWaypoint(): boolean { return untranslated('AIFollowWaypointPathState::hasNextWaypoint') }
}

export class AIFollowWaypointPathExactState extends AIInternalMoveToState {
  m_lastWaypoint: Waypoint | null = null
  m_moveAsGroup: boolean = false
  constructor(machine: StateMachine | null, asGroup: boolean) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIFollowWaypointPathExactState::AIFollowWaypointPathExactState') }
  override destroy(): void { return untranslated('AIFollowWaypointPathExactState::~AIFollowWaypointPathExactState') }
  override onEnter(): StateReturnType { return untranslated('AIFollowWaypointPathExactState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIFollowWaypointPathExactState::onExit') }
  override update(): StateReturnType { return untranslated('AIFollowWaypointPathExactState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('AIFollowWaypointPathExactState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIFollowWaypointPathExactState::xfer') }
  override loadPostProcess(): void { return untranslated('AIFollowWaypointPathExactState::loadPostProcess') }
}

export class AIAttackFollowWaypointPathState extends AIFollowWaypointPathState {
  m_attackFollowMachine: StateMachine | null = null
  constructor(machine: StateMachine | null, asGroup: boolean) { super(...([] as unknown as ConstructorParameters<typeof AIFollowWaypointPathState>)); untranslated('AIAttackFollowWaypointPathState::AIAttackFollowWaypointPathState') }
  override destroy(): void { return untranslated('AIAttackFollowWaypointPathState::~AIAttackFollowWaypointPathState') }
  override isAttack(): boolean { return untranslated('AIAttackFollowWaypointPathState::isAttack') }
  override onEnter(): StateReturnType { return untranslated('AIAttackFollowWaypointPathState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIAttackFollowWaypointPathState::onExit') }
  override update(): StateReturnType { return untranslated('AIAttackFollowWaypointPathState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('AIAttackFollowWaypointPathState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIAttackFollowWaypointPathState::xfer') }
  override loadPostProcess(): void { return untranslated('AIAttackFollowWaypointPathState::loadPostProcess') }
}

export class AIWanderState extends AIFollowWaypointPathState {
  m_waitFrames: number = 0
  m_timer: number = 0
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIFollowWaypointPathState>)); untranslated('AIWanderState::AIWanderState') }
  override destroy(): void { return untranslated('AIWanderState::~AIWanderState') }
  override onEnter(): StateReturnType { return untranslated('AIWanderState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIWanderState::onExit') }
  override update(): StateReturnType { return untranslated('AIWanderState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('AIWanderState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIWanderState::xfer') }
  override loadPostProcess(): void { return untranslated('AIWanderState::loadPostProcess') }
}

export class AIWanderInPlaceState extends AIInternalMoveToState {
  m_origin: Coord3D = blank(() => new Coord3D())
  m_waitFrames: number = 0
  m_timer: number = 0
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIWanderInPlaceState::AIWanderInPlaceState') }
  override destroy(): void { return untranslated('AIWanderInPlaceState::~AIWanderInPlaceState') }
  override onEnter(): StateReturnType { return untranslated('AIWanderInPlaceState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIWanderInPlaceState::onExit') }
  override update(): StateReturnType { return untranslated('AIWanderInPlaceState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('AIWanderInPlaceState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIWanderInPlaceState::xfer') }
  override loadPostProcess(): void { return untranslated('AIWanderInPlaceState::loadPostProcess') }
  computeWanderGoal(): void { return untranslated('AIWanderInPlaceState::computeWanderGoal') }
}

export class AIPanicState extends AIFollowWaypointPathState {
  m_waitFrames: number = 0
  m_timer: number = 0
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIFollowWaypointPathState>)); untranslated('AIPanicState::AIPanicState') }
  override destroy(): void { return untranslated('AIPanicState::~AIPanicState') }
  override onEnter(): StateReturnType { return untranslated('AIPanicState::onEnter') }
  override update(): StateReturnType { return untranslated('AIPanicState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIPanicState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('AIPanicState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIPanicState::xfer') }
  override loadPostProcess(): void { return untranslated('AIPanicState::loadPostProcess') }
}

export class AIFollowPathState extends AIInternalMoveToState {
  m_index: number = 0
  m_adjustFinal: boolean = false
  m_adjustFinalOverride: boolean = false
  m_retryCount: number = 0
  constructor(machine: StateMachine | null, name?: string) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIFollowPathState::AIFollowPathState') }
  override destroy(): void { return untranslated('AIFollowPathState::~AIFollowPathState') }
  override onEnter(): StateReturnType { return untranslated('AIFollowPathState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIFollowPathState::onExit') }
  override update(): StateReturnType { return untranslated('AIFollowPathState::update') }
  getCurPathIndex(): number { return untranslated('AIFollowPathState::getCurPathIndex') }
  setAdjustFinalDestination(b: boolean): void { return untranslated('AIFollowPathState::setAdjustFinalDestination') }
  setAdjustFinalDestinationEvenIfNotDoingGroundMovement(b: boolean): void { return untranslated('AIFollowPathState::setAdjustFinalDestinationEvenIfNotDoingGroundMovement') }
  override crc(xfer: Xfer | null): void { return untranslated('AIFollowPathState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIFollowPathState::xfer') }
  override loadPostProcess(): void { return untranslated('AIFollowPathState::loadPostProcess') }
}

export class AIMoveAndEvacuateState extends AIInternalMoveToState {
  m_origin: Coord3D = blank(() => new Coord3D())
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIMoveAndEvacuateState::AIMoveAndEvacuateState') }
  override destroy(): void { return untranslated('AIMoveAndEvacuateState::~AIMoveAndEvacuateState') }
  override onEnter(): StateReturnType { return untranslated('AIMoveAndEvacuateState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIMoveAndEvacuateState::onExit') }
  override update(): StateReturnType { return untranslated('AIMoveAndEvacuateState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('AIMoveAndEvacuateState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIMoveAndEvacuateState::xfer') }
  override loadPostProcess(): void { return untranslated('AIMoveAndEvacuateState::loadPostProcess') }
}

export class AIMoveAndDeleteState extends AIInternalMoveToState {
  m_appendGoalPosition: boolean = false
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIMoveAndDeleteState::AIMoveAndDeleteState') }
  override destroy(): void { return untranslated('AIMoveAndDeleteState::~AIMoveAndDeleteState') }
  override onEnter(): StateReturnType { return untranslated('AIMoveAndDeleteState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIMoveAndDeleteState::onExit') }
  override update(): StateReturnType { return untranslated('AIMoveAndDeleteState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('AIMoveAndDeleteState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIMoveAndDeleteState::xfer') }
  override loadPostProcess(): void { return untranslated('AIMoveAndDeleteState::loadPostProcess') }
}

export class AIAttackAimAtTargetState extends State {
  m_isAttackingObject: boolean = false
  m_canTurnInPlace: boolean = false
  m_setLocomotor: boolean = false
  m_isForceAttacking: boolean = false
  constructor(machine: StateMachine | null, attackingObject: boolean, forceAttacking: boolean) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIAttackAimAtTargetState::AIAttackAimAtTargetState') }
  override destroy(): void { return untranslated('AIAttackAimAtTargetState::~AIAttackAimAtTargetState') }
  override isAttack(): boolean { return untranslated('AIAttackAimAtTargetState::isAttack') }
  override onEnter(): StateReturnType { return untranslated('AIAttackAimAtTargetState::onEnter') }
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
  override crc(xfer: Xfer | null): void { return untranslated('AIAttackAimAtTargetState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIAttackAimAtTargetState::xfer') }
  override loadPostProcess(): void { return untranslated('AIAttackAimAtTargetState::loadPostProcess') }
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
