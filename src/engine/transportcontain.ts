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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/TransportContain.h. Take this line away when the file is translated.

import { ExitDoorType, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, OpenContain, OpenContainModuleData, Player, Thing, ThingTemplate, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class TransportContainModuleData extends OpenContainModuleData {
  m_slotCapacity: number = 0
  m_exitPitchRate: number = 0
  m_exitBone: string = ''
  m_initialPayload: TransportContainModuleData_InitialPayload = blank(() => new TransportContainModuleData_InitialPayload())
  m_healthRegen: number = 0
  m_exitDelay: number = 0
  m_scatterNearbyOnExit: boolean = false
  m_orientLikeContainerOnExit: boolean = false
  m_keepContainerVelocityOnExit: boolean = false
  m_goAggressiveOnExit: boolean = false
  m_armedRidersUpgradeWeaponSet: boolean = false
  m_resetMoodCheckTimeOnExit: boolean = false
  m_destroyRidersWhoAreNotFreeToExit: boolean = false
  m_isDelayExitInAir: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof OpenContainModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('TransportContainModuleData::buildFieldParse') }
  static parseInitialPayload(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('TransportContainModuleData::parseInitialPayload') }
}

export class TransportContainModuleData_InitialPayload {
  name: string = ''
  count: number = 0
}

export class TransportContain extends OpenContain {
  m_payloadCreated: boolean = false
  m_extraSlotsInUse: number = 0
  m_frameExitNotBusy: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof OpenContain>)); untranslated('TransportContain::TransportContain') }
  override destroy(): void { return untranslated('TransportContain::~TransportContain') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('TransportContain::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('TransportContain::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('TransportContain::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TransportContain::xfer') }
  override loadPostProcess(): void { return untranslated('TransportContain::loadPostProcess') }
  getTransportContainModuleData(): TransportContainModuleData | null { return untranslated('TransportContain::getTransportContainModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('TransportContain::friend_newModuleData') }
  override isValidContainerFor(obj: Object | null, checkCapacity: boolean): boolean { return untranslated('TransportContain::isValidContainerFor') }
  override onCapture(oldOwner: Player | null, newOwner: Player | null): void { return untranslated('TransportContain::onCapture') }
  override onContaining(obj: Object | null, wasSelected: boolean): void { return untranslated('TransportContain::onContaining') }
  override onRemoving(obj: Object | null): void { return untranslated('TransportContain::onRemoving') }
  override update(): UpdateSleepTime { return untranslated('TransportContain::update') }
  override isRiderChangeContain(): boolean { return untranslated('TransportContain::isRiderChangeContain') }
  override isSpecialOverlordStyleContainer(): boolean { return untranslated('TransportContain::isSpecialOverlordStyleContainer') }
  override getContainMax(): number { return untranslated('TransportContain::getContainMax') }
  override getExtraSlotsInUse(): number { return untranslated('TransportContain::getExtraSlotsInUse') }
  override isExitBusy(): boolean { return untranslated('TransportContain::isExitBusy') }
  override reserveDoorForExit(objType: ThingTemplate | null, specificObject: Object | null): ExitDoorType { return untranslated('TransportContain::reserveDoorForExit') }
  override unreserveDoorForExit(exitDoor: ExitDoorType): void { return untranslated('TransportContain::unreserveDoorForExit') }
  override isDisplayedOnControlBar(): boolean { return untranslated('TransportContain::isDisplayedOnControlBar') }
  override killRidersWhoAreNotFreeToExit(): void { return untranslated('TransportContain::killRidersWhoAreNotFreeToExit') }
  isSpecificRiderFreeToExit(obj: Object | null): boolean { return untranslated('TransportContain::isSpecificRiderFreeToExit') }
  override isPassengerAllowedToFire(id?: ObjectID): boolean { return untranslated('TransportContain::isPassengerAllowedToFire') }
  createPayload(): void { return untranslated('TransportContain::createPayload') }
  letRidersUpgradeWeaponSet(): void { return untranslated('TransportContain::letRidersUpgradeWeaponSet') }
}
