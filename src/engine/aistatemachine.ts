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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/AIStateMachine.h. Take this line away when the file is translated.

import { AIGroup, AIGuardMachine, AIGuardRetaliateMachine, AIIdleState_AIIdleTargetingType, AITNGuardMachine, type Bool, CommandSourceType, Coord2D, Coord3D, Object, ObjectID, PathfindLayerEnum, Squad, State, StateExitType, StateMachine, StateReturnType, Team, Waypoint, Weapon, WeaponSlotType, Xfer, blank, untranslated } from './all.ts'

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
  override onExit(status: StateExitType): void { return untranslated('AIAttackAimAtTargetState::onExit') }
  override update(): StateReturnType { return untranslated('AIAttackAimAtTargetState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('AIAttackAimAtTargetState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIAttackAimAtTargetState::xfer') }
  override loadPostProcess(): void { return untranslated('AIAttackAimAtTargetState::loadPostProcess') }
}

export class AIWaitState extends State {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIWaitState::AIWaitState') }
  override destroy(): void { return untranslated('AIWaitState::~AIWaitState') }
  override update(): StateReturnType { return untranslated('AIWaitState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('AIWaitState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIWaitState::xfer') }
  override loadPostProcess(): void { return untranslated('AIWaitState::loadPostProcess') }
}

export class NotifyWeaponFiredInterface {
  notifyFired(): void { return untranslated('NotifyWeaponFiredInterface::notifyFired = 0') }
  notifyNewVictimChosen(victim: Object | null): void { return untranslated('NotifyWeaponFiredInterface::notifyNewVictimChosen = 0') }
  isWeaponSlotOkToFire(wslot: WeaponSlotType): boolean { return untranslated('NotifyWeaponFiredInterface::isWeaponSlotOkToFire = 0') }
  isAttackingObject(): boolean { return untranslated('NotifyWeaponFiredInterface::isAttackingObject = 0') }
  getOriginalVictimPos(): Coord3D | null { return untranslated('NotifyWeaponFiredInterface::getOriginalVictimPos = 0') }
}

export class AIAttackFireWeaponState extends State {
  m_att: NotifyWeaponFiredInterface | null = null
  constructor(machine: StateMachine | null, att: NotifyWeaponFiredInterface | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIAttackFireWeaponState::AIAttackFireWeaponState') }
  override destroy(): void { return untranslated('AIAttackFireWeaponState::~AIAttackFireWeaponState') }
  override isAttack(): boolean { return untranslated('AIAttackFireWeaponState::isAttack') }
  override update(): StateReturnType { return untranslated('AIAttackFireWeaponState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIAttackFireWeaponState::onExit') }
  override onEnter(): StateReturnType { return untranslated('AIAttackFireWeaponState::onEnter') }
  override crc(xfer: Xfer | null): void { return untranslated('AIAttackFireWeaponState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIAttackFireWeaponState::xfer') }
  override loadPostProcess(): void { return untranslated('AIAttackFireWeaponState::loadPostProcess') }
}

export class AttackExitConditionsInterface {
  shouldExit(machine: StateMachine | null): boolean { return untranslated('AttackExitConditionsInterface::shouldExit = 0') }
}

export class AIAttackState extends State implements NotifyWeaponFiredInterface {
  m_attackMachine: AttackStateMachine | null = null
  m_attackParameters: AttackExitConditionsInterface | null = null
  m_victimTeam: Team | null = null
  m_originalVictimPos: Coord3D = blank(() => new Coord3D())
  m_lockedWeaponOnEnter: Weapon | null = null
  m_follow: boolean = false
  m_isAttackingObject: boolean = false
  m_isForceAttacking: boolean = false
  constructor(machine: StateMachine | null, follow: boolean, attackingObject: boolean, forceAttacking: boolean, attackParameters: AttackExitConditionsInterface | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIAttackState::AIAttackState') }
  override destroy(): void { return untranslated('AIAttackState::~AIAttackState') }
  override isAttack(): boolean { return untranslated('AIAttackState::isAttack') }
  override onEnter(): StateReturnType { return untranslated('AIAttackState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIAttackState::onExit') }
  override update(): StateReturnType { return untranslated('AIAttackState::update') }
  notifyFired(): void { return untranslated('AIAttackState::notifyFired') }
  notifyNewVictimChosen(victim: Object | null): void { return untranslated('AIAttackState::notifyNewVictimChosen') }
  getOriginalVictimPos(): Coord3D | null { return untranslated('AIAttackState::getOriginalVictimPos') }
  isWeaponSlotOkToFire(wslot: WeaponSlotType): boolean { return untranslated('AIAttackState::isWeaponSlotOkToFire') }
  isAttackingObject(): boolean { return untranslated('AIAttackState::isAttackingObject') }
  isForceAttacking(): boolean { return untranslated('AIAttackState::isForceAttacking') }
  override crc(xfer: Xfer | null): void { return untranslated('AIAttackState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIAttackState::xfer') }
  override loadPostProcess(): void { return untranslated('AIAttackState::loadPostProcess') }
  chooseWeapon(): boolean { return untranslated('AIAttackState::chooseWeapon') }
}

export class AIAttackSquadState extends State {
  m_attackSquadMachine: StateMachine | null = null
  constructor(machine: StateMachine | null, attackParameters?: AttackExitConditionsInterface | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIAttackSquadState::AIAttackSquadState') }
  override destroy(): void { return untranslated('AIAttackSquadState::~AIAttackSquadState') }
  override isAttack(): boolean { return untranslated('AIAttackSquadState::isAttack') }
  override onEnter(): StateReturnType { return untranslated('AIAttackSquadState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIAttackSquadState::onExit') }
  override update(): StateReturnType { return untranslated('AIAttackSquadState::update') }
  chooseVictim(): Object | null { return untranslated('AIAttackSquadState::chooseVictim') }
  override crc(xfer: Xfer | null): void { return untranslated('AIAttackSquadState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIAttackSquadState::xfer') }
  override loadPostProcess(): void { return untranslated('AIAttackSquadState::loadPostProcess') }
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
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIDockState::AIDockState') }
  override destroy(): void { return untranslated('AIDockState::~AIDockState') }
  override isAttack(): boolean { return untranslated('AIDockState::isAttack') }
  override onEnter(): StateReturnType { return untranslated('AIDockState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIDockState::onExit') }
  override update(): StateReturnType { return untranslated('AIDockState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('AIDockState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIDockState::xfer') }
  override loadPostProcess(): void { return untranslated('AIDockState::loadPostProcess') }
}

export class AIEnterState extends AIInternalMoveToState {
  m_entryToClear: ObjectID = 0 as ObjectID
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIEnterState::AIEnterState') }
  override destroy(): void { return untranslated('AIEnterState::~AIEnterState') }
  override crc(xfer: Xfer | null): void { return untranslated('AIEnterState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIEnterState::xfer') }
  override loadPostProcess(): void { return untranslated('AIEnterState::loadPostProcess') }
  override onEnter(): StateReturnType { return untranslated('AIEnterState::onEnter') }
  override update(): StateReturnType { return untranslated('AIEnterState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIEnterState::onExit') }
}

export class AIExitState extends State {
  m_entryToClear: ObjectID = 0 as ObjectID
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIExitState::AIExitState') }
  override destroy(): void { return untranslated('AIExitState::~AIExitState') }
  override crc(xfer: Xfer | null): void { return untranslated('AIExitState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIExitState::xfer') }
  override loadPostProcess(): void { return untranslated('AIExitState::loadPostProcess') }
  override onEnter(): StateReturnType { return untranslated('AIExitState::onEnter') }
  override update(): StateReturnType { return untranslated('AIExitState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIExitState::onExit') }
}

export class AIExitInstantlyState extends State {
  m_entryToClear: ObjectID = 0 as ObjectID
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIExitInstantlyState::AIExitInstantlyState') }
  override destroy(): void { return untranslated('AIExitInstantlyState::~AIExitInstantlyState') }
  override crc(xfer: Xfer | null): void { return untranslated('AIExitInstantlyState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIExitInstantlyState::xfer') }
  override loadPostProcess(): void { return untranslated('AIExitInstantlyState::loadPostProcess') }
  override onEnter(): StateReturnType { return untranslated('AIExitInstantlyState::onEnter') }
  override update(): StateReturnType { return untranslated('AIExitInstantlyState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIExitInstantlyState::onExit') }
}

export class AIGuardState extends State {
  m_guardMachine: AIGuardMachine | null = null
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIGuardState::AIGuardState') }
  override destroy(): void { return untranslated('AIGuardState::~AIGuardState') }
  override isAttack(): boolean { return untranslated('AIGuardState::isAttack') }
  override isGuardIdle(): boolean { return untranslated('AIGuardState::isGuardIdle') }
  override onEnter(): StateReturnType { return untranslated('AIGuardState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIGuardState::onExit') }
  override update(): StateReturnType { return untranslated('AIGuardState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('AIGuardState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIGuardState::xfer') }
  override loadPostProcess(): void { return untranslated('AIGuardState::loadPostProcess') }
}

export class AIGuardRetaliateState extends State {
  m_guardRetaliateMachine: AIGuardRetaliateMachine | null = null
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIGuardRetaliateState::AIGuardRetaliateState') }
  override destroy(): void { return untranslated('AIGuardRetaliateState::~AIGuardRetaliateState') }
  override isAttack(): boolean { return untranslated('AIGuardRetaliateState::isAttack') }
  override onEnter(): StateReturnType { return untranslated('AIGuardRetaliateState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIGuardRetaliateState::onExit') }
  override update(): StateReturnType { return untranslated('AIGuardRetaliateState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('AIGuardRetaliateState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIGuardRetaliateState::xfer') }
  override loadPostProcess(): void { return untranslated('AIGuardRetaliateState::loadPostProcess') }
}

export class AITunnelNetworkGuardState extends State {
  m_guardMachine: AITNGuardMachine | null = null
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AITunnelNetworkGuardState::AITunnelNetworkGuardState') }
  override destroy(): void { return untranslated('AITunnelNetworkGuardState::~AITunnelNetworkGuardState') }
  override isAttack(): boolean { return untranslated('AITunnelNetworkGuardState::isAttack') }
  override onEnter(): StateReturnType { return untranslated('AITunnelNetworkGuardState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AITunnelNetworkGuardState::onExit') }
  override update(): StateReturnType { return untranslated('AITunnelNetworkGuardState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('AITunnelNetworkGuardState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AITunnelNetworkGuardState::xfer') }
  override loadPostProcess(): void { return untranslated('AITunnelNetworkGuardState::loadPostProcess') }
}

export class AIHuntState extends State {
  m_huntMachine: StateMachine | null = null
  m_nextEnemyScanTime: number = 0
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIHuntState::AIHuntState') }
  override destroy(): void { return untranslated('AIHuntState::~AIHuntState') }
  override isAttack(): boolean { return untranslated('AIHuntState::isAttack') }
  override onEnter(): StateReturnType { return untranslated('AIHuntState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIHuntState::onExit') }
  override update(): StateReturnType { return untranslated('AIHuntState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('AIHuntState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIHuntState::xfer') }
  override loadPostProcess(): void { return untranslated('AIHuntState::loadPostProcess') }
}

export class AIAttackAreaState extends State {
  m_attackMachine: StateMachine | null = null
  m_nextEnemyScanTime: number = 0
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIAttackAreaState::AIAttackAreaState') }
  override destroy(): void { return untranslated('AIAttackAreaState::~AIAttackAreaState') }
  override isAttack(): boolean { return untranslated('AIAttackAreaState::isAttack') }
  override onEnter(): StateReturnType { return untranslated('AIAttackAreaState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIAttackAreaState::onExit') }
  override update(): StateReturnType { return untranslated('AIAttackAreaState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('AIAttackAreaState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIAttackAreaState::xfer') }
  override loadPostProcess(): void { return untranslated('AIAttackAreaState::loadPostProcess') }
}

export class AIFaceState extends State {
  m_obj: boolean = false
  m_canTurnInPlace: boolean = false
  constructor(machine: StateMachine | null, obj: boolean) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIFaceState::AIFaceState') }
  override destroy(): void { return untranslated('AIFaceState::~AIFaceState') }
  override onEnter(): StateReturnType { return untranslated('AIFaceState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIFaceState::onExit') }
  override update(): StateReturnType { return untranslated('AIFaceState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('AIFaceState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIFaceState::xfer') }
  override loadPostProcess(): void { return untranslated('AIFaceState::loadPostProcess') }
}

export function outOfWeaponRangeObject(thisState: State | null, userData: void | null): boolean { return untranslated('outOfWeaponRangeObject') }

export function outOfWeaponRangePosition(thisState: State | null, userData: void | null): boolean { return untranslated('outOfWeaponRangePosition') }

export function wantToSquishTarget(thisState: State | null, userData: void | null): boolean { return untranslated('wantToSquishTarget') }
