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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/AIGuard.h. Take this line away when the file is translated.

import { AIAttackState, AIEnterState, AIInternalMoveToState, AIPickUpCrateState, AttackExitConditionsInterface, Coord3D, GuardMode, Object, ObjectID, PolygonTrigger, State, StateExitType, StateMachine, StateReturnType, Xfer, blank, untranslated } from './all.ts'

export class ExitConditions extends AttackExitConditionsInterface {
  m_conditionsToConsider: number = 0
  m_center: Coord3D = blank(() => new Coord3D())
  m_radiusSqr: number = 0
  m_attackGiveUpFrame: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof AttackExitConditionsInterface>));  }
  override shouldExit(machine: StateMachine | null): boolean { return untranslated('ExitConditions::shouldExit') }
}

export class AIGuardMachine extends StateMachine {
  m_targetToGuard: ObjectID = 0 as ObjectID
  m_areaToGuard: PolygonTrigger | null = null
  m_positionToGuard: Coord3D = blank(() => new Coord3D())
  m_nemesisToAttack: ObjectID = 0 as ObjectID
  m_guardMode: GuardMode = 0 as GuardMode
  constructor(owner: Object | null) { super(...([] as unknown as ConstructorParameters<typeof StateMachine>)); untranslated('AIGuardMachine::AIGuardMachine') }
  override destroy(): void { return untranslated('AIGuardMachine::~AIGuardMachine') }
  override crc(xfer: Xfer | null): void { return untranslated('AIGuardMachine::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIGuardMachine::xfer') }
  override loadPostProcess(): void { return untranslated('AIGuardMachine::loadPostProcess') }
  findTargetToGuardByID(): Object | null { return untranslated('AIGuardMachine::findTargetToGuardByID') }
  setTargetToGuard(object: Object | null): void { return untranslated('AIGuardMachine::setTargetToGuard') }
  getPositionToGuard(): Coord3D | null { return untranslated('AIGuardMachine::getPositionToGuard') }
  setTargetPositionToGuard(pos: Coord3D | null): void { return untranslated('AIGuardMachine::setTargetPositionToGuard') }
  getAreaToGuard(): PolygonTrigger | null { return untranslated('AIGuardMachine::getAreaToGuard') }
  setAreaToGuard(area: PolygonTrigger | null): void { return untranslated('AIGuardMachine::setAreaToGuard') }
  setNemesisID(id: ObjectID): void { return untranslated('AIGuardMachine::setNemesisID') }
  getNemesisID(): ObjectID { return untranslated('AIGuardMachine::getNemesisID') }
  getGuardMode(): GuardMode { return untranslated('AIGuardMachine::getGuardMode') }
  setGuardMode(guardMode: GuardMode): void { return untranslated('AIGuardMachine::setGuardMode') }
  lookForInnerTarget(): boolean { return untranslated('AIGuardMachine::lookForInnerTarget') }
  static getStdGuardRange(obj: Object | null): number { return untranslated('AIGuardMachine::getStdGuardRange') }
}

export class AIGuardInnerState extends State {
  m_exitConditions: ExitConditions = blank(() => new ExitConditions())
  m_attackState: AIAttackState | null = null
  m_enterState: AIEnterState | null = null
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIGuardInnerState::AIGuardInnerState') }
  override destroy(): void { return untranslated('AIGuardInnerState::~AIGuardInnerState') }
  override isAttack(): boolean { return untranslated('AIGuardInnerState::isAttack') }
  override onEnter(): StateReturnType { return untranslated('AIGuardInnerState::onEnter') }
  override update(): StateReturnType { return untranslated('AIGuardInnerState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIGuardInnerState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('AIGuardInnerState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIGuardInnerState::xfer') }
  override loadPostProcess(): void { return untranslated('AIGuardInnerState::loadPostProcess') }
  getGuardMachine(): AIGuardMachine | null { return untranslated('AIGuardInnerState::getGuardMachine') }
}

export class AIGuardIdleState extends State {
  m_nextEnemyScanTime: number = 0
  m_guardeePos: Coord3D = blank(() => new Coord3D())
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIGuardIdleState::AIGuardIdleState') }
  override destroy(): void { return untranslated('AIGuardIdleState::~AIGuardIdleState') }
  override isAttack(): boolean { return untranslated('AIGuardIdleState::isAttack') }
  override isGuardIdle(): boolean { return untranslated('AIGuardIdleState::isGuardIdle') }
  override onEnter(): StateReturnType { return untranslated('AIGuardIdleState::onEnter') }
  override update(): StateReturnType { return untranslated('AIGuardIdleState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIGuardIdleState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('AIGuardIdleState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIGuardIdleState::xfer') }
  override loadPostProcess(): void { return untranslated('AIGuardIdleState::loadPostProcess') }
  getGuardMachine(): AIGuardMachine | null { return untranslated('AIGuardIdleState::getGuardMachine') }
}

export class AIGuardOuterState extends State {
  m_exitConditions: ExitConditions = blank(() => new ExitConditions())
  m_attackState: AIAttackState | null = null
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIGuardOuterState::AIGuardOuterState') }
  override destroy(): void { return untranslated('AIGuardOuterState::~AIGuardOuterState') }
  override isAttack(): boolean { return untranslated('AIGuardOuterState::isAttack') }
  override onEnter(): StateReturnType { return untranslated('AIGuardOuterState::onEnter') }
  override update(): StateReturnType { return untranslated('AIGuardOuterState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIGuardOuterState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('AIGuardOuterState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIGuardOuterState::xfer') }
  override loadPostProcess(): void { return untranslated('AIGuardOuterState::loadPostProcess') }
  getGuardMachine(): AIGuardMachine | null { return untranslated('AIGuardOuterState::getGuardMachine') }
}

export class AIGuardReturnState extends AIInternalMoveToState {
  m_nextReturnScanTime: number = 0
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIInternalMoveToState>)); untranslated('AIGuardReturnState::AIGuardReturnState') }
  override destroy(): void { return untranslated('AIGuardReturnState::~AIGuardReturnState') }
  getGuardMachine(): AIGuardMachine | null { return untranslated('AIGuardReturnState::getGuardMachine') }
  override isAttack(): boolean { return untranslated('AIGuardReturnState::isAttack') }
  override onEnter(): StateReturnType { return untranslated('AIGuardReturnState::onEnter') }
  override update(): StateReturnType { return untranslated('AIGuardReturnState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIGuardReturnState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('AIGuardReturnState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIGuardReturnState::xfer') }
  override loadPostProcess(): void { return untranslated('AIGuardReturnState::loadPostProcess') }
}

export class AIGuardPickUpCrateState extends AIPickUpCrateState {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof AIPickUpCrateState>)); untranslated('AIGuardPickUpCrateState::AIGuardPickUpCrateState') }
  override destroy(): void { return untranslated('AIGuardPickUpCrateState::~AIGuardPickUpCrateState') }
  override isAttack(): boolean { return untranslated('AIGuardPickUpCrateState::isAttack') }
  override onEnter(): StateReturnType { return untranslated('AIGuardPickUpCrateState::onEnter') }
  override update(): StateReturnType { return untranslated('AIGuardPickUpCrateState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIGuardPickUpCrateState::onExit') }
}

export class AIGuardAttackAggressorState extends State {
  m_exitConditions: ExitConditions = blank(() => new ExitConditions())
  m_attackState: AIAttackState | null = null
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('AIGuardAttackAggressorState::AIGuardAttackAggressorState') }
  override destroy(): void { return untranslated('AIGuardAttackAggressorState::~AIGuardAttackAggressorState') }
  override isAttack(): boolean { return untranslated('AIGuardAttackAggressorState::isAttack') }
  override onEnter(): StateReturnType { return untranslated('AIGuardAttackAggressorState::onEnter') }
  override update(): StateReturnType { return untranslated('AIGuardAttackAggressorState::update') }
  override onExit(status: StateExitType): void { return untranslated('AIGuardAttackAggressorState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('AIGuardAttackAggressorState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AIGuardAttackAggressorState::xfer') }
  override loadPostProcess(): void { return untranslated('AIGuardAttackAggressorState::loadPostProcess') }
  getGuardMachine(): AIGuardMachine | null { return untranslated('AIGuardAttackAggressorState::getGuardMachine') }
}
