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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/HackInternetAIUpdate.h. Take this line away when the file is translated.

import { AICommandParms, AICommandParmsStorage, AIStateMachine, AIUpdateInterface, AIUpdateModuleData, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, State, StateExitType, StateMachine, StateReturnType, Thing, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class HackInternetStateMachine extends AIStateMachine {
  constructor(owner: Object | null, name: string) { super(...([] as unknown as ConstructorParameters<typeof AIStateMachine>)); untranslated('HackInternetStateMachine::HackInternetStateMachine') }
  override destroy(): void { return untranslated('HackInternetStateMachine::~HackInternetStateMachine') }
}

export class HackInternetState extends State {
  m_framesRemaining: number = 0
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('HackInternetState::HackInternetState') }
  override destroy(): void { return untranslated('HackInternetState::~HackInternetState') }
  override update(): StateReturnType { return untranslated('HackInternetState::update') }
  override onEnter(): StateReturnType { return untranslated('HackInternetState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('HackInternetState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('HackInternetState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('HackInternetState::xfer') }
  override loadPostProcess(): void { return untranslated('HackInternetState::loadPostProcess') }
}

export class PackingState extends State {
  m_framesRemaining: number = 0
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('PackingState::PackingState') }
  override destroy(): void { return untranslated('PackingState::~PackingState') }
  override update(): StateReturnType { return untranslated('PackingState::update') }
  override onEnter(): StateReturnType { return untranslated('PackingState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('PackingState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('PackingState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('PackingState::xfer') }
  override loadPostProcess(): void { return untranslated('PackingState::loadPostProcess') }
}

export class UnpackingState extends State {
  m_framesRemaining: number = 0
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('UnpackingState::UnpackingState') }
  override destroy(): void { return untranslated('UnpackingState::~UnpackingState') }
  override update(): StateReturnType { return untranslated('UnpackingState::update') }
  override onEnter(): StateReturnType { return untranslated('UnpackingState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('UnpackingState::onExit') }
  override crc(xfer: Xfer | null): void { return untranslated('UnpackingState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('UnpackingState::xfer') }
  override loadPostProcess(): void { return untranslated('UnpackingState::loadPostProcess') }
}

export class HackInternetAIUpdateModuleData extends AIUpdateModuleData {
  m_unpackTime: number = 0
  m_packTime: number = 0
  m_cashUpdateDelay: number = 0
  m_cashUpdateDelayFast: number = 0
  m_regularCashAmount: number = 0
  m_veteranCashAmount: number = 0
  m_eliteCashAmount: number = 0
  m_heroicCashAmount: number = 0
  m_xpPerCashUpdate: number = 0
  m_packUnpackVariationFactor: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof AIUpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('HackInternetAIUpdateModuleData::buildFieldParse') }
}

export class HackInternetAIInterface {
  isHacking(): boolean { return untranslated('HackInternetAIInterface::isHacking = 0') }
  isHackingPackingOrUnpacking(): boolean { return untranslated('HackInternetAIInterface::isHackingPackingOrUnpacking = 0') }
}

export class HackInternetAIUpdate extends AIUpdateInterface implements HackInternetAIInterface {
  m_pendingCommand: AICommandParmsStorage = blank(() => new AICommandParmsStorage())
  m_hasPendingCommand: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof AIUpdateInterface>)); untranslated('HackInternetAIUpdate::HackInternetAIUpdate') }
  override destroy(): void { return untranslated('HackInternetAIUpdate::~HackInternetAIUpdate') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('HackInternetAIUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('HackInternetAIUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('HackInternetAIUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('HackInternetAIUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('HackInternetAIUpdate::loadPostProcess') }
  getHackInternetAIUpdateModuleData(): HackInternetAIUpdateModuleData | null { return untranslated('HackInternetAIUpdate::getHackInternetAIUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('HackInternetAIUpdate::friend_newModuleData') }
  override aiDoCommand(parms: AICommandParms | null): void { return untranslated('HackInternetAIUpdate::aiDoCommand') }
  getPackUnpackVariationFactor(): number { return untranslated('HackInternetAIUpdate::getPackUnpackVariationFactor') }
  getUnpackTime(): number { return untranslated('HackInternetAIUpdate::getUnpackTime') }
  getPackTime(): number { return untranslated('HackInternetAIUpdate::getPackTime') }
  getCashUpdateDelay(): number { return untranslated('HackInternetAIUpdate::getCashUpdateDelay') }
  getRegularCashAmount(): number { return untranslated('HackInternetAIUpdate::getRegularCashAmount') }
  getVeteranCashAmount(): number { return untranslated('HackInternetAIUpdate::getVeteranCashAmount') }
  getEliteCashAmount(): number { return untranslated('HackInternetAIUpdate::getEliteCashAmount') }
  getHeroicCashAmount(): number { return untranslated('HackInternetAIUpdate::getHeroicCashAmount') }
  getXpPerCashUpdate(): number { return untranslated('HackInternetAIUpdate::getXpPerCashUpdate') }
  hackInternet(): void { return untranslated('HackInternetAIUpdate::hackInternet') }
  override update(): UpdateSleepTime { return untranslated('HackInternetAIUpdate::update') }
  override isIdle(): boolean { return untranslated('HackInternetAIUpdate::isIdle') }
  override getHackInternetAIInterface(): HackInternetAIInterface | null { return untranslated('HackInternetAIUpdate::getHackInternetAIInterface') }
  isHacking(): boolean { return untranslated('HackInternetAIUpdate::isHacking') }
  isHackingPackingOrUnpacking(): boolean { return untranslated('HackInternetAIUpdate::isHackingPackingOrUnpacking') }
  override makeStateMachine(): AIStateMachine | null { return untranslated('HackInternetAIUpdate::makeStateMachine') }
}
