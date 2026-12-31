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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/AIGuardRetaliate.h. Take this line away when the file is translated.

import { AIAttackState, AIEnterState, AIInternalMoveToState, AIPickUpCrateState, AttackExitConditionsInterface, Coord3D, Object, ObjectID, State, StateExitType, StateMachine, StateReturnType, Xfer, blank, untranslated } from './all.ts'

export class GuardRetaliateExitConditions extends AttackExitConditionsInterface {
  m_conditionsToConsider: number = 0
  m_center: Coord3D = blank(() => new Coord3D())
  m_radiusSqr: number = 0
  m_attackGiveUpFrame: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof AttackExitConditionsInterface>));  }
  override shouldExit(machine: StateMachine | null): boolean { return untranslated('GuardRetaliateExitConditions::shouldExit') }
}

export class AIGuardRetaliateMachine extends StateMachine {
  m_positionToGuard: Coord3D = blank(() => new Coord3D())
  m_nemesisToAttack: ObjectID = 0 as ObjectID
  constructor(owner: Object | null) { super(...([] as unknown as ConstructorParameters<typeof StateMachine>)); untranslated('AIGuardRetaliateMachine::AIGuardRetaliateMachine') }
  override destroy(): void { return untranslated('AIGuardRetaliateMachine::~AIGuardRetaliateMachine') }
  override crc(xfer: Xfer | null): void { return untranslated('AIGuardRetaliateMachine::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIGuardRetaliateMachine::xfer') }
  override loadPostProcess(): void { return untranslated('AIGuardRetaliateMachine::loadPostProcess') }
  isIdle(): boolean { return untranslated('AIGuardRetaliateMachine::isIdle') }
  getPositionToGuard(): Coord3D | null { return untranslated('AIGuardRetaliateMachine::getPositionToGuard') }
  setTargetPositionToGuard(pos: Coord3D | null): void { return untranslated('AIGuardRetaliateMachine::setTargetPositionToGuard') }
  setNemesisID(id: ObjectID): void { return untranslated('AIGuardRetaliateMachine::setNemesisID') }
  getNemesisID(): ObjectID { return untranslated('AIGuardRetaliateMachine::getNemesisID') }
  lookForInnerTarget(): boolean { return untranslated('AIGuardRetaliateMachine::lookForInnerTarget') }
  static getStdGuardRange(obj: Object | null): number { return untranslated('AIGuardRetaliateMachine::getStdGuardRange') }
}

export class AIGuardRetaliateInnerState extends State {
  m_exitConditions: GuardRetaliateExitConditions = blank(() => new GuardRetaliateExitConditions())
  m_attackState: AIAttackState | null = null
  m_enterState: AIEnterState | null = null
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIGuardRetaliateInnerState::AIGuardRetaliateInnerState') }
  override destroy(): void { return untranslated('AIGuardRetaliateInnerState::~AIGuardRetaliateInnerState') }
  override onEnter(): StateReturnType { return untranslated('AIGuardRetaliateInnerState::onEnter') }
  override update(): StateReturnType { return untranslated('AIGuardRetaliateInnerState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIGuardRetaliateInnerState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('AIGuardRetaliateInnerState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIGuardRetaliateInnerState::xfer') }
  override loadPostProcess(): void { return untranslated('AIGuardRetaliateInnerState::loadPostProcess') }
  getGuardMachine(): AIGuardRetaliateMachine | null { return untranslated('AIGuardRetaliateInnerState::getGuardMachine') }
}

export class AIGuardRetaliateIdleState extends State {
  m_nextEnemyScanTime: number = 0
  m_guardeePos: Coord3D = blank(() => new Coord3D())
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIGuardRetaliateIdleState::AIGuardRetaliateIdleState') }
  override destroy(): void { return untranslated('AIGuardRetaliateIdleState::~AIGuardRetaliateIdleState') }
  override onEnter(): StateReturnType { return untranslated('AIGuardRetaliateIdleState::onEnter') }
  override update(): StateReturnType { return untranslated('AIGuardRetaliateIdleState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIGuardRetaliateIdleState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('AIGuardRetaliateIdleState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIGuardRetaliateIdleState::xfer') }
  override loadPostProcess(): void { return untranslated('AIGuardRetaliateIdleState::loadPostProcess') }
  getGuardMachine(): AIGuardRetaliateMachine | null { return untranslated('AIGuardRetaliateIdleState::getGuardMachine') }
}

export class AIGuardRetaliateOuterState extends State {
  m_exitConditions: GuardRetaliateExitConditions = blank(() => new GuardRetaliateExitConditions())
  m_attackState: AIAttackState | null = null
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIGuardRetaliateOuterState::AIGuardRetaliateOuterState') }
  override destroy(): void { return untranslated('AIGuardRetaliateOuterState::~AIGuardRetaliateOuterState') }
  override onEnter(): StateReturnType { return untranslated('AIGuardRetaliateOuterState::onEnter') }
  override update(): StateReturnType { return untranslated('AIGuardRetaliateOuterState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIGuardRetaliateOuterState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('AIGuardRetaliateOuterState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIGuardRetaliateOuterState::xfer') }
  override loadPostProcess(): void { return untranslated('AIGuardRetaliateOuterState::loadPostProcess') }
  getGuardMachine(): AIGuardRetaliateMachine | null { return untranslated('AIGuardRetaliateOuterState::getGuardMachine') }
}

export class AIGuardRetaliateReturnState extends AIInternalMoveToState {
  m_nextReturnScanTime: number = 0
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIGuardRetaliateReturnState::AIGuardRetaliateReturnState') }
  override destroy(): void { return untranslated('AIGuardRetaliateReturnState::~AIGuardRetaliateReturnState') }
  getGuardMachine(): AIGuardRetaliateMachine | null { return untranslated('AIGuardRetaliateReturnState::getGuardMachine') }
  override onEnter(): StateReturnType { return untranslated('AIGuardRetaliateReturnState::onEnter') }
  override update(): StateReturnType { return untranslated('AIGuardRetaliateReturnState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIGuardRetaliateReturnState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('AIGuardRetaliateReturnState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIGuardRetaliateReturnState::xfer') }
  override loadPostProcess(): void { return untranslated('AIGuardRetaliateReturnState::loadPostProcess') }
}

export class AIGuardRetaliatePickUpCrateState extends AIPickUpCrateState {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIPickUpCrateState>)); untranslated('AIGuardRetaliatePickUpCrateState::AIGuardRetaliatePickUpCrateState') }
  override destroy(): void { return untranslated('AIGuardRetaliatePickUpCrateState::~AIGuardRetaliatePickUpCrateState') }
  override onEnter(): StateReturnType { return untranslated('AIGuardRetaliatePickUpCrateState::onEnter') }
  override update(): StateReturnType { return untranslated('AIGuardRetaliatePickUpCrateState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIGuardRetaliatePickUpCrateState::onExit') }
}

export class AIGuardRetaliateAttackAggressorState extends State {
  m_exitConditions: GuardRetaliateExitConditions = blank(() => new GuardRetaliateExitConditions())
  m_attackState: AIAttackState | null = null
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIGuardRetaliateAttackAggressorState::AIGuardRetaliateAttackAggressorState') }
  override destroy(): void { return untranslated('AIGuardRetaliateAttackAggressorState::~AIGuardRetaliateAttackAggressorState') }
  override onEnter(): StateReturnType { return untranslated('AIGuardRetaliateAttackAggressorState::onEnter') }
  override update(): StateReturnType { return untranslated('AIGuardRetaliateAttackAggressorState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIGuardRetaliateAttackAggressorState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('AIGuardRetaliateAttackAggressorState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIGuardRetaliateAttackAggressorState::xfer') }
  override loadPostProcess(): void { return untranslated('AIGuardRetaliateAttackAggressorState::loadPostProcess') }
  getGuardMachine(): AIGuardRetaliateMachine | null { return untranslated('AIGuardRetaliateAttackAggressorState::getGuardMachine') }
}
