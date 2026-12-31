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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/StateMachine.h. Take this line away when the file is translated.

import { Coord3D, Object, ObjectID, Snapshot, StateExitType, StateReturnType, Xfer, blank, untranslated } from './all.ts'

export class StateConditionInfo {
  test: ((...args: any[]) => any) | null = null
  toStateID: number = 0
  userData: void | null = null
  constructor(t: ((...args: any[]) => any) | null, id: number, ud: void | null) { untranslated('StateConditionInfo::StateConditionInfo') }
}

export class State extends Snapshot {
  m_ID: number = 0
  m_successStateID: number = 0
  m_failureStateID: number = 0
  m_transitions: (State_TransitionInfo)[] = []
  m_machine: StateMachine | null = null
  constructor(machine: StateMachine | null, name: string) { super(...([] as unknown as ConstructorParameters<typeof Snapshot>)); untranslated('State::State') }
  override destroy(): void { return untranslated('State::~State') }
  onEnter(): StateReturnType { return untranslated('State::onEnter') }
  onExit(status: StateExitType): void { return untranslated('State::onExit') }
  update(): StateReturnType { return untranslated('State::update = 0') }
  isIdle(): boolean { return untranslated('State::isIdle') }
  isAttack(): boolean { return untranslated('State::isAttack') }
  isGuardIdle(): boolean { return untranslated('State::isGuardIdle') }
  isBusy(): boolean { return untranslated('State::isBusy') }
  getMachine(): StateMachine | null { return untranslated('State::getMachine') }
  getID(): number { return untranslated('State::getID') }
  getMachineOwner(): Object | null { return untranslated('State::getMachineOwner') }
  getMachineGoalObject(): Object | null { return untranslated('State::getMachineGoalObject') }
  getMachineGoalPosition(): Coord3D | null { return untranslated('State::getMachineGoalPosition') }
  friend_setID(id: number): void { return untranslated('State::friend_setID') }
  friend_onSuccess(toStateID: number): void { return untranslated('State::friend_onSuccess') }
  friend_onFailure(toStateID: number): void { return untranslated('State::friend_onFailure') }
  friend_onCondition(test: ((...args: any[]) => any) | null, toStateID: number, userData: void | null, description?: string | null): void { return untranslated('State::friend_onCondition') }
  friend_checkForTransitions(status: StateReturnType): StateReturnType { return untranslated('State::friend_checkForTransitions') }
  friend_checkForSleepTransitions(status: StateReturnType): StateReturnType { return untranslated('State::friend_checkForSleepTransitions') }
  override crc(xfer: Xfer | null): void { return untranslated('State::crc = 0') }
  override xfer(xfer: Xfer | null): void { return untranslated('State::xfer = 0') }
  override loadPostProcess(): void { return untranslated('State::loadPostProcess = 0') }
}

export class State_TransitionInfo {
  test: ((...args: any[]) => any) | null = null
  toStateID: number = 0
  userData: void | null = null
  constructor(t: ((...args: any[]) => any) | null, id: number, ud: void | null, desc: string | null) { untranslated('State::TransitionInfo::State::TransitionInfo') }
}

export class StateMachine extends Snapshot {
  m_stateMap: Map<number, State | null> = new Map()
  m_owner: Object | null = null
  m_sleepTill: number = 0
  m_defaultStateID: number = 0
  m_currentState: State | null = null
  m_goalObjectID: ObjectID = 0 as ObjectID
  m_goalPosition: Coord3D = blank(() => new Coord3D())
  m_locked: boolean = false
  m_defaultStateInited: boolean = false
  /** From the reference: a machine that is deleted during its own update lives until that is over. The C++'s deleteInstance( machine ) is machine.Release_Ref(). */
  m_refCount: number = 1
  constructor(owner: Object | null, name: string) { super(...([] as unknown as ConstructorParameters<typeof Snapshot>)); untranslated('StateMachine::StateMachine') }
  override destroy(): void { return untranslated('StateMachine::~StateMachine') }
  updateStateMachine(): StateReturnType { return untranslated('StateMachine::updateStateMachine') }
  clear(): void { return untranslated('StateMachine::clear') }
  resetToDefaultState(): StateReturnType { return untranslated('StateMachine::resetToDefaultState') }
  initDefaultState(): StateReturnType { return untranslated('StateMachine::initDefaultState') }
  setState(newStateID: number): StateReturnType { return untranslated('StateMachine::setState') }
  Add_Ref(): void { ++this.m_refCount }
  Release_Ref(): void { if (--this.m_refCount === 0) this.destroy() }
  getCurrentStateID(): number { return untranslated('StateMachine::getCurrentStateID') }
  isInIdleState(): boolean { return untranslated('StateMachine::isInIdleState') }
  isInAttackState(): boolean { return untranslated('StateMachine::isInAttackState') }
  isInForceAttackState(): boolean { return untranslated('StateMachine::isInForceAttackState') }
  isInGuardIdleState(): boolean { return untranslated('StateMachine::isInGuardIdleState') }
  isInBusyState(): boolean { return untranslated('StateMachine::isInBusyState') }
  lock(msg: string | null): void { return untranslated('StateMachine::lock') }
  unlock(): void { return untranslated('StateMachine::unlock') }
  isLocked(): boolean { return untranslated('StateMachine::isLocked') }
  getOwner(): Object | null { return untranslated('StateMachine::getOwner') }
  setGoalObject(obj: Object | null): void { return untranslated('StateMachine::setGoalObject') }
  getGoalObject(): Object | null { return untranslated('StateMachine::getGoalObject') }
  setGoalPosition(pos: Coord3D | null): void { return untranslated('StateMachine::setGoalPosition') }
  getGoalPosition(): Coord3D | null { return untranslated('StateMachine::getGoalPosition') }
  isGoalObjectDestroyed(): boolean { return untranslated('StateMachine::isGoalObjectDestroyed') }
  halt(): void { return untranslated('StateMachine::halt') }
  internalSetState(newStateID: number): StateReturnType { return untranslated('StateMachine::internalSetState') }
  getWantsDebugOutput(): boolean { return untranslated('StateMachine::getWantsDebugOutput') }
  getCurrentStateName(): string { return untranslated('StateMachine::getCurrentStateName') }
  override crc(xfer: Xfer | null): void { return untranslated('StateMachine::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('StateMachine::xfer') }
  override loadPostProcess(): void { return untranslated('StateMachine::loadPostProcess') }
  defineState(id: number, state: State | null, successID: number, failureID: number, conditions?: StateConditionInfo[] | null): void { return untranslated('StateMachine::defineState') }
  internalGetState(id: number): State | null { return untranslated('StateMachine::internalGetState') }
  internalClear(): void { return untranslated('StateMachine::internalClear') }
  internalSetGoalObject(obj: Object | null): void { return untranslated('StateMachine::internalSetGoalObject') }
  internalSetGoalPosition(pos: Coord3D | null): void { return untranslated('StateMachine::internalSetGoalPosition') }
}

export class SuccessState extends State {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('SuccessState::SuccessState') }
  override destroy(): void { return untranslated('SuccessState::~SuccessState') }
  override onEnter(): StateReturnType { return untranslated('SuccessState::onEnter') }
  override update(): StateReturnType { return untranslated('SuccessState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('SuccessState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SuccessState::xfer') }
  override loadPostProcess(): void { return untranslated('SuccessState::loadPostProcess') }
}

export class FailureState extends State {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('FailureState::FailureState') }
  override destroy(): void { return untranslated('FailureState::~FailureState') }
  override onEnter(): StateReturnType { return untranslated('FailureState::onEnter') }
  override update(): StateReturnType { return untranslated('FailureState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('FailureState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('FailureState::xfer') }
  override loadPostProcess(): void { return untranslated('FailureState::loadPostProcess') }
}

export class ContinueState extends State {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('ContinueState::ContinueState') }
  override destroy(): void { return untranslated('ContinueState::~ContinueState') }
  override onEnter(): StateReturnType { return untranslated('ContinueState::onEnter') }
  override update(): StateReturnType { return untranslated('ContinueState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('ContinueState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ContinueState::xfer') }
  override loadPostProcess(): void { return untranslated('ContinueState::loadPostProcess') }
}

export class SleepState extends State {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('SleepState::SleepState') }
  override destroy(): void { return untranslated('SleepState::~SleepState') }
  override onEnter(): StateReturnType { return untranslated('SleepState::onEnter') }
  override update(): StateReturnType { return untranslated('SleepState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('SleepState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SleepState::xfer') }
  override loadPostProcess(): void { return untranslated('SleepState::loadPostProcess') }
}

export function CONVERT_SLEEP_TO_CONTINUE(s: StateReturnType): StateReturnType { return untranslated('CONVERT_SLEEP_TO_CONTINUE') }

export function MIN_SLEEP(encloserSleep: number, encloseeResult: StateReturnType): StateReturnType { return untranslated('MIN_SLEEP') }
