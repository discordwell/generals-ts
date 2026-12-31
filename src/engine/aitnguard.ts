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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/AITNGuard.h. Take this line away when the file is translated.

import { AIAttackState, AIEnterState, AIPickUpCrateState, AttackExitConditionsInterface, Coord3D, GuardMode, Object, ObjectID, State, StateExitType, StateMachine, StateReturnType, Xfer, blank, untranslated } from './all.ts'

export class TunnelNetworkExitConditions extends AttackExitConditionsInterface {
  m_attackGiveUpFrame: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof AttackExitConditionsInterface>));  }
  override shouldExit(machine: StateMachine | null): boolean { return untranslated('TunnelNetworkExitConditions::shouldExit') }
}

export class AITNGuardMachine extends StateMachine {
  m_positionToGuard: Coord3D = blank(() => new Coord3D())
  m_nemesisToAttack: ObjectID = 0 as ObjectID
  m_guardMode: GuardMode = 0 as GuardMode
  constructor(owner: Object | null) { super(...([] as unknown as ConstructorParameters<typeof StateMachine>)); untranslated('AITNGuardMachine::AITNGuardMachine') }
  override destroy(): void { return untranslated('AITNGuardMachine::~AITNGuardMachine') }
  override crc(xfer: Xfer | null): void { return untranslated('AITNGuardMachine::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AITNGuardMachine::xfer') }
  override loadPostProcess(): void { return untranslated('AITNGuardMachine::loadPostProcess') }
  getPositionToGuard(): Coord3D | null { return untranslated('AITNGuardMachine::getPositionToGuard') }
  setTargetPositionToGuard(pos: Coord3D | null): void { return untranslated('AITNGuardMachine::setTargetPositionToGuard') }
  setNemesisID(id: ObjectID): void { return untranslated('AITNGuardMachine::setNemesisID') }
  getNemesisID(): ObjectID { return untranslated('AITNGuardMachine::getNemesisID') }
  getGuardMode(): GuardMode { return untranslated('AITNGuardMachine::getGuardMode') }
  setGuardMode(guardMode: GuardMode): void { return untranslated('AITNGuardMachine::setGuardMode') }
  lookForInnerTarget(): boolean { return untranslated('AITNGuardMachine::lookForInnerTarget') }
  static getStdGuardRange(obj: Object | null): number { return untranslated('AITNGuardMachine::getStdGuardRange') }
}

export class AITNGuardInnerState extends State {
  m_exitConditions: TunnelNetworkExitConditions = blank(() => new TunnelNetworkExitConditions())
  m_scanForEnemy: boolean = false
  m_attackState: AIAttackState | null = null
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AITNGuardInnerState::AITNGuardInnerState') }
  override destroy(): void { return untranslated('AITNGuardInnerState::~AITNGuardInnerState') }
  override onEnter(): StateReturnType { return untranslated('AITNGuardInnerState::onEnter') }
  override update(): StateReturnType { return untranslated('AITNGuardInnerState::update') }
  override onExit(status: StateExitType): void { return untranslated('AITNGuardInnerState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('AITNGuardInnerState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AITNGuardInnerState::xfer') }
  override loadPostProcess(): void { return untranslated('AITNGuardInnerState::loadPostProcess') }
  getGuardMachine(): AITNGuardMachine | null { return untranslated('AITNGuardInnerState::getGuardMachine') }
}

export class AITNGuardIdleState extends State {
  m_nextEnemyScanTime: number = 0
  m_guardeePos: Coord3D = blank(() => new Coord3D())
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AITNGuardIdleState::AITNGuardIdleState') }
  override destroy(): void { return untranslated('AITNGuardIdleState::~AITNGuardIdleState') }
  override onEnter(): StateReturnType { return untranslated('AITNGuardIdleState::onEnter') }
  override update(): StateReturnType { return untranslated('AITNGuardIdleState::update') }
  override onExit(status: StateExitType): void { return untranslated('AITNGuardIdleState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('AITNGuardIdleState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AITNGuardIdleState::xfer') }
  override loadPostProcess(): void { return untranslated('AITNGuardIdleState::loadPostProcess') }
  getGuardMachine(): AITNGuardMachine | null { return untranslated('AITNGuardIdleState::getGuardMachine') }
}

export class AITNGuardOuterState extends State {
  m_exitConditions: TunnelNetworkExitConditions = blank(() => new TunnelNetworkExitConditions())
  m_attackState: AIAttackState | null = null
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AITNGuardOuterState::AITNGuardOuterState') }
  override destroy(): void { return untranslated('AITNGuardOuterState::~AITNGuardOuterState') }
  override onEnter(): StateReturnType { return untranslated('AITNGuardOuterState::onEnter') }
  override update(): StateReturnType { return untranslated('AITNGuardOuterState::update') }
  override onExit(status: StateExitType): void { return untranslated('AITNGuardOuterState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('AITNGuardOuterState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AITNGuardOuterState::xfer') }
  override loadPostProcess(): void { return untranslated('AITNGuardOuterState::loadPostProcess') }
  getGuardMachine(): AITNGuardMachine | null { return untranslated('AITNGuardOuterState::getGuardMachine') }
}

export class AITNGuardReturnState extends AIEnterState {
  m_nextReturnScanTime: number = 0
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIEnterState>)); untranslated('AITNGuardReturnState::AITNGuardReturnState') }
  override destroy(): void { return untranslated('AITNGuardReturnState::~AITNGuardReturnState') }
  getGuardMachine(): AITNGuardMachine | null { return untranslated('AITNGuardReturnState::getGuardMachine') }
  override onEnter(): StateReturnType { return untranslated('AITNGuardReturnState::onEnter') }
  override update(): StateReturnType { return untranslated('AITNGuardReturnState::update') }
  override onExit(status: StateExitType): void { return untranslated('AITNGuardReturnState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('AITNGuardReturnState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AITNGuardReturnState::xfer') }
  override loadPostProcess(): void { return untranslated('AITNGuardReturnState::loadPostProcess') }
}

export class AITNGuardPickUpCrateState extends AIPickUpCrateState {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIPickUpCrateState>)); untranslated('AITNGuardPickUpCrateState::AITNGuardPickUpCrateState') }
  override destroy(): void { return untranslated('AITNGuardPickUpCrateState::~AITNGuardPickUpCrateState') }
  override onEnter(): StateReturnType { return untranslated('AITNGuardPickUpCrateState::onEnter') }
  override update(): StateReturnType { return untranslated('AITNGuardPickUpCrateState::update') }
  override onExit(status: StateExitType): void { return untranslated('AITNGuardPickUpCrateState::onExit') }
}

export class AITNGuardAttackAggressorState extends State {
  m_exitConditions: TunnelNetworkExitConditions = blank(() => new TunnelNetworkExitConditions())
  m_attackState: AIAttackState | null = null
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AITNGuardAttackAggressorState::AITNGuardAttackAggressorState') }
  override destroy(): void { return untranslated('AITNGuardAttackAggressorState::~AITNGuardAttackAggressorState') }
  override onEnter(): StateReturnType { return untranslated('AITNGuardAttackAggressorState::onEnter') }
  override update(): StateReturnType { return untranslated('AITNGuardAttackAggressorState::update') }
  override onExit(status: StateExitType): void { return untranslated('AITNGuardAttackAggressorState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('AITNGuardAttackAggressorState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AITNGuardAttackAggressorState::xfer') }
  override loadPostProcess(): void { return untranslated('AITNGuardAttackAggressorState::loadPostProcess') }
  getGuardMachine(): AITNGuardMachine | null { return untranslated('AITNGuardAttackAggressorState::getGuardMachine') }
}
