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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SupplyTruckAIUpdate.h. Take this line away when the file is translated.

import { AIStateMachine, AIUpdateInterface, AIUpdateModuleData, type AudioEventRTS, CommandSourceType, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, State, StateExitType, StateMachine, StateReturnType, Thing, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class SupplyTruckStateMachine extends StateMachine {
  constructor(owner: Object | null) { super(...([] as unknown as ConstructorParameters<typeof StateMachine>)); untranslated('SupplyTruckStateMachine::SupplyTruckStateMachine') }
  override destroy(): void { return untranslated('SupplyTruckStateMachine::~SupplyTruckStateMachine') }
  static ownerDocking(thisState: State | null, userData: void | null): boolean { return untranslated('SupplyTruckStateMachine::ownerDocking') }
  static ownerIdle(thisState: State | null, userData: void | null): boolean { return untranslated('SupplyTruckStateMachine::ownerIdle') }
  static ownerAvailableForSupplying(thisState: State | null, userData: void | null): boolean { return untranslated('SupplyTruckStateMachine::ownerAvailableForSupplying') }
  static ownerNotDockingOrIdle(thisState: State | null, userData: void | null): boolean { return untranslated('SupplyTruckStateMachine::ownerNotDockingOrIdle') }
  static isForcedIntoWantingState(thisState: State | null, userData: void | null): boolean { return untranslated('SupplyTruckStateMachine::isForcedIntoWantingState') }
  static isForcedIntoBusyState(thisState: State | null, userData: void | null): boolean { return untranslated('SupplyTruckStateMachine::isForcedIntoBusyState') }
  static ownerPlayerCommanded(thisState: State | null, userData: void | null): boolean { return untranslated('SupplyTruckStateMachine::ownerPlayerCommanded') }
  override crc(xfer: Xfer | null): void { return untranslated('SupplyTruckStateMachine::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SupplyTruckStateMachine::xfer') }
  override loadPostProcess(): void { return untranslated('SupplyTruckStateMachine::loadPostProcess') }
}

export class SupplyTruckWantsToPickUpOrDeliverBoxesState extends State {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('SupplyTruckWantsToPickUpOrDeliverBoxesState::SupplyTruckWantsToPickUpOrDeliverBoxesState') }
  override destroy(): void { return untranslated('SupplyTruckWantsToPickUpOrDeliverBoxesState::~SupplyTruckWantsToPickUpOrDeliverBoxesState') }
  override crc(xfer: Xfer | null): void { return untranslated('SupplyTruckWantsToPickUpOrDeliverBoxesState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SupplyTruckWantsToPickUpOrDeliverBoxesState::xfer') }
  override loadPostProcess(): void { return untranslated('SupplyTruckWantsToPickUpOrDeliverBoxesState::loadPostProcess') }
  override update(): StateReturnType { return untranslated('SupplyTruckWantsToPickUpOrDeliverBoxesState::update') }
  override onEnter(): StateReturnType { return untranslated('SupplyTruckWantsToPickUpOrDeliverBoxesState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('SupplyTruckWantsToPickUpOrDeliverBoxesState::onExit') }
}

export class RegroupingState extends State {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('RegroupingState::RegroupingState') }
  override destroy(): void { return untranslated('RegroupingState::~RegroupingState') }
  override crc(xfer: Xfer | null): void { return untranslated('RegroupingState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('RegroupingState::xfer') }
  override loadPostProcess(): void { return untranslated('RegroupingState::loadPostProcess') }
  override update(): StateReturnType { return untranslated('RegroupingState::update') }
  override onEnter(): StateReturnType { return untranslated('RegroupingState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('RegroupingState::onExit') }
}

export class DockingState extends State {
  constructor(machine: StateMachine | null) { super(...([] as unknown as ConstructorParameters<typeof State>)); untranslated('DockingState::DockingState') }
  override destroy(): void { return untranslated('DockingState::~DockingState') }
  override crc(xfer: Xfer | null): void { return untranslated('DockingState::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('DockingState::xfer') }
  override loadPostProcess(): void { return untranslated('DockingState::loadPostProcess') }
  override update(): StateReturnType { return untranslated('DockingState::update') }
  override onEnter(): StateReturnType { return untranslated('DockingState::onEnter') }
  override onExit(status: StateExitType): void { return untranslated('DockingState::onExit') }
}

export class SupplyTruckAIUpdateModuleData extends AIUpdateModuleData {
  m_maxBoxesData: number = 0
  m_centerDelay: number = 0
  m_warehouseDelay: number = 0
  m_warehouseScanDistance: number = 0
  m_suppliesDepletedVoice: AudioEventRTS = null as unknown as AudioEventRTS
  constructor() { super(...([] as unknown as ConstructorParameters<typeof AIUpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SupplyTruckAIUpdateModuleData::buildFieldParse') }
}

export class SupplyTruckAIInterface {
  getNumberBoxes(): number { return untranslated('SupplyTruckAIInterface::getNumberBoxes = 0') }
  loseOneBox(): boolean { return untranslated('SupplyTruckAIInterface::loseOneBox = 0') }
  gainOneBox(remainingStock: number): boolean { return untranslated('SupplyTruckAIInterface::gainOneBox = 0') }
  isAvailableForSupplying(): boolean { return untranslated('SupplyTruckAIInterface::isAvailableForSupplying = 0') }
  isCurrentlyFerryingSupplies(): boolean { return untranslated('SupplyTruckAIInterface::isCurrentlyFerryingSupplies = 0') }
  getWarehouseScanDistance(): number { return untranslated('SupplyTruckAIInterface::getWarehouseScanDistance = 0') }
  setForceWantingState(v: boolean): void { return untranslated('SupplyTruckAIInterface::setForceWantingState = 0') }
  isForcedIntoWantingState(): boolean { return untranslated('SupplyTruckAIInterface::isForcedIntoWantingState = 0') }
  setForceBusyState(v: boolean): void { return untranslated('SupplyTruckAIInterface::setForceBusyState = 0') }
  isForcedIntoBusyState(): boolean { return untranslated('SupplyTruckAIInterface::isForcedIntoBusyState = 0') }
  getPreferredDockID(): ObjectID { return untranslated('SupplyTruckAIInterface::getPreferredDockID = 0') }
  getActionDelayForDock(dock: Object | null): number { return untranslated('SupplyTruckAIInterface::getActionDelayForDock = 0') }
  getUpgradedSupplyBoost(): number { return untranslated('SupplyTruckAIInterface::getUpgradedSupplyBoost = 0') }
}

export class SupplyTruckAIUpdate extends AIUpdateInterface implements SupplyTruckAIInterface {
  m_supplyTruckStateMachine: SupplyTruckStateMachine | null = null
  m_preferredDock: ObjectID = 0 as ObjectID
  m_numberBoxes: number = 0
  m_forcePending: boolean = false
  m_forcedBusyPending: boolean = false
  m_suppliesDepletedVoice: AudioEventRTS = null as unknown as AudioEventRTS
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof AIUpdateInterface>)); untranslated('SupplyTruckAIUpdate::SupplyTruckAIUpdate') }
  override destroy(): void { return untranslated('SupplyTruckAIUpdate::~SupplyTruckAIUpdate') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SupplyTruckAIUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SupplyTruckAIUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SupplyTruckAIUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SupplyTruckAIUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('SupplyTruckAIUpdate::loadPostProcess') }
  getSupplyTruckAIUpdateModuleData(): SupplyTruckAIUpdateModuleData | null { return untranslated('SupplyTruckAIUpdate::getSupplyTruckAIUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SupplyTruckAIUpdate::friend_newModuleData') }
  override getSupplyTruckAIInterface(): SupplyTruckAIInterface | null { return untranslated('SupplyTruckAIUpdate::getSupplyTruckAIInterface') }
  getNumberBoxes(): number { return untranslated('SupplyTruckAIUpdate::getNumberBoxes') }
  loseOneBox(): boolean { return untranslated('SupplyTruckAIUpdate::loseOneBox') }
  gainOneBox(remainingStock: number): boolean { return untranslated('SupplyTruckAIUpdate::gainOneBox') }
  isAvailableForSupplying(): boolean { return untranslated('SupplyTruckAIUpdate::isAvailableForSupplying') }
  isCurrentlyFerryingSupplies(): boolean { return untranslated('SupplyTruckAIUpdate::isCurrentlyFerryingSupplies') }
  getWarehouseScanDistance(): number { return untranslated('SupplyTruckAIUpdate::getWarehouseScanDistance') }
  setForceWantingState(v: boolean): void { return untranslated('SupplyTruckAIUpdate::setForceWantingState') }
  isForcedIntoWantingState(): boolean { return untranslated('SupplyTruckAIUpdate::isForcedIntoWantingState') }
  setForceBusyState(v: boolean): void { return untranslated('SupplyTruckAIUpdate::setForceBusyState') }
  isForcedIntoBusyState(): boolean { return untranslated('SupplyTruckAIUpdate::isForcedIntoBusyState') }
  getPreferredDockID(): ObjectID { return untranslated('SupplyTruckAIUpdate::getPreferredDockID') }
  getActionDelayForDock(dock: Object | null): number { return untranslated('SupplyTruckAIUpdate::getActionDelayForDock') }
  getUpgradedSupplyBoost(): number { return untranslated('SupplyTruckAIUpdate::getUpgradedSupplyBoost') }
  override update(): UpdateSleepTime { return untranslated('SupplyTruckAIUpdate::update') }
  override makeStateMachine(): AIStateMachine | null { return untranslated('SupplyTruckAIUpdate::makeStateMachine') }
  override privateDock(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('SupplyTruckAIUpdate::privateDock') }
  override privateIdle(cmdSource: CommandSourceType): void { return untranslated('SupplyTruckAIUpdate::privateIdle') }
}
