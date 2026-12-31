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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/RiderChangeContain.h. Take this line away when the file is translated.

import { ExitDoorType, INI, LocomotorSetType, ModelConditionFlagType, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, Player, type Ref, Thing, ThingTemplate, TransportContain, TransportContainModuleData, UpdateSleepTime, WeaponSetType, Xfer, blank, untranslated } from './all.ts'

export class RiderInfo {
  m_templateName: string = ''
  m_weaponSetFlag: WeaponSetType = 0 as WeaponSetType
  m_modelConditionFlagType: ModelConditionFlagType = 0 as ModelConditionFlagType
  m_objectStatusType: unknown = null
  m_commandSet: string = ''
  m_locomotorSetType: LocomotorSetType = 0 as LocomotorSetType
}

export class RiderChangeContainModuleData extends TransportContainModuleData {
  m_riders: (RiderInfo)[] = Array.from({ length: 8 }, () => blank(() => new RiderInfo()))
  m_scuttleFrames: number = 0
  m_scuttleState: ModelConditionFlagType = 0 as ModelConditionFlagType
  constructor() { super(...([] as unknown as ConstructorParameters<typeof TransportContainModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('RiderChangeContainModuleData::buildFieldParse') }
  static parseRiderInfo(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('RiderChangeContainModuleData::parseRiderInfo') }
}

export class RiderChangeContain extends TransportContain {
  m_extraSlotsInUse_RiderChangeContain: number = 0
  m_frameExitNotBusy_RiderChangeContain: number = 0
  m_scuttledOnFrame: number = 0
  m_containing: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof TransportContain>)); untranslated('RiderChangeContain::RiderChangeContain') }
  override destroy(): void { return untranslated('RiderChangeContain::~RiderChangeContain') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('RiderChangeContain::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('RiderChangeContain::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('RiderChangeContain::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('RiderChangeContain::xfer') }
  override loadPostProcess(): void { return untranslated('RiderChangeContain::loadPostProcess') }
  getRiderChangeContainModuleData(): RiderChangeContainModuleData | null { return untranslated('RiderChangeContain::getRiderChangeContainModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('RiderChangeContain::friend_newModuleData') }
  override isValidContainerFor(obj: Object | null, checkCapacity: boolean): boolean { return untranslated('RiderChangeContain::isValidContainerFor') }
  override onCapture(oldOwner: Player | null, newOwner: Player | null): void { return untranslated('RiderChangeContain::onCapture') }
  override onContaining(obj: Object | null, wasSelected: boolean): void { return untranslated('RiderChangeContain::onContaining') }
  override onRemoving(obj: Object | null): void { return untranslated('RiderChangeContain::onRemoving') }
  override update(): UpdateSleepTime { return untranslated('RiderChangeContain::update') }
  override isRiderChangeContain(): boolean { return untranslated('RiderChangeContain::isRiderChangeContain') }
  override friend_getRider(): Object | null { return untranslated('RiderChangeContain::friend_getRider') }
  override getContainMax(): number { return untranslated('RiderChangeContain::getContainMax') }
  override getExtraSlotsInUse(): number { return untranslated('RiderChangeContain::getExtraSlotsInUse') }
  override isExitBusy(): boolean { return untranslated('RiderChangeContain::isExitBusy') }
  override reserveDoorForExit(objType: ThingTemplate | null, specificObject: Object | null): ExitDoorType { return untranslated('RiderChangeContain::reserveDoorForExit') }
  override unreserveDoorForExit(exitDoor: ExitDoorType): void { return untranslated('RiderChangeContain::unreserveDoorForExit') }
  override isDisplayedOnControlBar(): boolean { return untranslated('RiderChangeContain::isDisplayedOnControlBar') }
  override getContainerPipsToShow(numTotal: Ref<number>, numFull: Ref<number>): boolean { return untranslated('RiderChangeContain::getContainerPipsToShow') }
  override killRidersWhoAreNotFreeToExit(): void { return untranslated('RiderChangeContain::killRidersWhoAreNotFreeToExit') }
  override isSpecificRiderFreeToExit(obj: Object | null): boolean { return untranslated('RiderChangeContain::isSpecificRiderFreeToExit') }
  override createPayload(): void { return untranslated('RiderChangeContain::createPayload') }
}
