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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/MobNexusContain.h. Take this line away when the file is translated.

import { ExitDoorType, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, OpenContain, OpenContainModuleData, Thing, ThingTemplate, TransportPassengerInterface, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class MobNexusContainModuleData extends OpenContainModuleData {
  m_slotCapacity: number = 0
  m_exitPitchRate: number = 0
  m_scatterNearbyOnExit: boolean = false
  m_orientLikeContainerOnExit: boolean = false
  m_keepContainerVelocityOnExit: boolean = false
  m_exitBone: string = ''
  m_initialPayload: MobNexusContainModuleData_InitialPayload = blank(() => new MobNexusContainModuleData_InitialPayload())
  m_healthRegen: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof OpenContainModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('MobNexusContainModuleData::buildFieldParse') }
  static parseInitialPayload(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('MobNexusContainModuleData::parseInitialPayload') }
}

export class MobNexusContainModuleData_InitialPayload {
  name: string = ''
  count: number = 0
}

export class MobNexusContain extends OpenContain implements TransportPassengerInterface {
  m_extraSlotsInUse: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof OpenContain>)); untranslated('MobNexusContain::MobNexusContain') }
  override destroy(): void { return untranslated('MobNexusContain::~MobNexusContain') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('MobNexusContain::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('MobNexusContain::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('MobNexusContain::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('MobNexusContain::xfer') }
  override loadPostProcess(): void { return untranslated('MobNexusContain::loadPostProcess') }
  getMobNexusContainModuleData(): MobNexusContainModuleData | null { return untranslated('MobNexusContain::getMobNexusContainModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('MobNexusContain::friend_newModuleData') }
  override getTransportPassengerInterface(): TransportPassengerInterface | null { return untranslated('MobNexusContain::getTransportPassengerInterface') }
  override isValidContainerFor(obj: Object | null, checkCapacity: boolean): boolean { return untranslated('MobNexusContain::isValidContainerFor') }
  override onContaining(obj: Object | null, wasSelected: boolean): void { return untranslated('MobNexusContain::onContaining') }
  override onRemoving(obj: Object | null): void { return untranslated('MobNexusContain::onRemoving') }
  override update(): UpdateSleepTime { return untranslated('MobNexusContain::update') }
  override getContainMax(): number { return untranslated('MobNexusContain::getContainMax') }
  override onObjectCreated(): void { return untranslated('MobNexusContain::onObjectCreated') }
  override getExtraSlotsInUse(): number { return untranslated('MobNexusContain::getExtraSlotsInUse') }
  override reserveDoorForExit(objType: ThingTemplate | null, specificObject: Object | null): ExitDoorType { return untranslated('MobNexusContain::reserveDoorForExit') }
  override unreserveDoorForExit(exitDoor: ExitDoorType): void { return untranslated('MobNexusContain::unreserveDoorForExit') }
  tryToEvacuate(exposeStealthedUnits: boolean): boolean { return untranslated('MobNexusContain::tryToEvacuate') }
}
