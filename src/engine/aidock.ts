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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/AIDock.h. Take this line away when the file is translated.

import { AIInternalMoveToState, Object, ObjectID, State, StateExitType, StateMachine, StateReturnType, Xfer, untranslated } from './all.ts'

export class AIDockMachine extends StateMachine {
  m_approachPosition: number = 0
  constructor(owner: Object | null) { super(...([] as unknown as ConstructorParameters<typeof StateMachine>)); untranslated('AIDockMachine::AIDockMachine') }
  override destroy(): void { return untranslated('AIDockMachine::~AIDockMachine') }
  static ableToAdvance(thisState: State | null, userData: void | null): boolean { return untranslated('AIDockMachine::ableToAdvance') }
  override halt(): void { return untranslated('AIDockMachine::halt') }
  override crc(xfer: Xfer | null): void { return untranslated('AIDockMachine::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIDockMachine::xfer') }
  override loadPostProcess(): void { return untranslated('AIDockMachine::loadPostProcess') }
}

export class AIDockApproachState extends AIInternalMoveToState {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIDockApproachState::AIDockApproachState') }
  override destroy(): void { return untranslated('AIDockApproachState::~AIDockApproachState') }
  override onEnter(): StateReturnType { return untranslated('AIDockApproachState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIDockApproachState::onExit') }
  override update(): StateReturnType { return untranslated('AIDockApproachState::update') }
  override crc(xfer: Xfer | null): void { return untranslated('AIDockApproachState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIDockApproachState::xfer') }
  override loadPostProcess(): void { return untranslated('AIDockApproachState::loadPostProcess') }
}

export class AIDockWaitForClearanceState extends State {
  m_enterFrame: number = 0
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIDockWaitForClearanceState::AIDockWaitForClearanceState') }
  override destroy(): void { return untranslated('AIDockWaitForClearanceState::~AIDockWaitForClearanceState') }
  override onEnter(): StateReturnType { return untranslated('AIDockWaitForClearanceState::onEnter') }
  override update(): StateReturnType { return untranslated('AIDockWaitForClearanceState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIDockWaitForClearanceState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('AIDockWaitForClearanceState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIDockWaitForClearanceState::xfer') }
  override loadPostProcess(): void { return untranslated('AIDockWaitForClearanceState::loadPostProcess') }
}

export class AIDockAdvancePositionState extends AIInternalMoveToState {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIDockAdvancePositionState::AIDockAdvancePositionState') }
  override destroy(): void { return untranslated('AIDockAdvancePositionState::~AIDockAdvancePositionState') }
  override onEnter(): StateReturnType { return untranslated('AIDockAdvancePositionState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIDockAdvancePositionState::onExit') }
  override update(): StateReturnType { return untranslated('AIDockAdvancePositionState::update') }
}

export class AIDockMoveToEntryState extends AIInternalMoveToState {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIDockMoveToEntryState::AIDockMoveToEntryState') }
  override destroy(): void { return untranslated('AIDockMoveToEntryState::~AIDockMoveToEntryState') }
  override onEnter(): StateReturnType { return untranslated('AIDockMoveToEntryState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIDockMoveToEntryState::onExit') }
  override update(): StateReturnType { return untranslated('AIDockMoveToEntryState::update') }
}

export class AIDockMoveToDockState extends AIInternalMoveToState {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIDockMoveToDockState::AIDockMoveToDockState') }
  override destroy(): void { return untranslated('AIDockMoveToDockState::~AIDockMoveToDockState') }
  override onEnter(): StateReturnType { return untranslated('AIDockMoveToDockState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIDockMoveToDockState::onExit') }
  override update(): StateReturnType { return untranslated('AIDockMoveToDockState::update') }
}

export class AIDockMoveToRallyState extends AIInternalMoveToState {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIDockMoveToRallyState::AIDockMoveToRallyState') }
  override destroy(): void { return untranslated('AIDockMoveToRallyState::~AIDockMoveToRallyState') }
  override onEnter(): StateReturnType { return untranslated('AIDockMoveToRallyState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIDockMoveToRallyState::onExit') }
  override update(): StateReturnType { return untranslated('AIDockMoveToRallyState::update') }
}

export class AIDockProcessDockState extends State {
  m_nextDockActionFrame: number = 0
  m_droneID: ObjectID = 0 as ObjectID
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIDockProcessDockState::AIDockProcessDockState') }
  override destroy(): void { return untranslated('AIDockProcessDockState::~AIDockProcessDockState') }
  override onEnter(): StateReturnType { return untranslated('AIDockProcessDockState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIDockProcessDockState::onExit') }
  override update(): StateReturnType { return untranslated('AIDockProcessDockState::update') }
  setNextDockActionFrame(): void { return untranslated('AIDockProcessDockState::setNextDockActionFrame') }
  findMyDrone(): Object | null { return untranslated('AIDockProcessDockState::findMyDrone') }
  override crc(xfer: Xfer | null): void { return untranslated('AIDockProcessDockState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIDockProcessDockState::xfer') }
  override loadPostProcess(): void { return untranslated('AIDockProcessDockState::loadPostProcess') }
}

export class AIDockMoveToExitState extends AIInternalMoveToState {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIDockMoveToExitState::AIDockMoveToExitState') }
  override destroy(): void { return untranslated('AIDockMoveToExitState::~AIDockMoveToExitState') }
  override onEnter(): StateReturnType { return untranslated('AIDockMoveToExitState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('AIDockMoveToExitState::onExit') }
  override update(): StateReturnType { return untranslated('AIDockMoveToExitState::update') }
}
