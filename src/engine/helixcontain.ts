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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/HelixContain.h. Take this line away when the file is translated.

import { BodyDamageType, DamageInfo, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, OpenContain, Player, type Ref, Thing, TransportContain, TransportContainModuleData, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class HelixContainModuleData extends TransportContainModuleData {
  m_payloadTemplateNameData: (string)[] = []
  m_drawPips: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof TransportContainModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('HelixContainModuleData::buildFieldParse') }
  static override parseInitialPayload(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('HelixContainModuleData::parseInitialPayload') }
}

export class HelixContain extends TransportContain {
  m_portableStructureID: ObjectID = 0 as ObjectID
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof TransportContain>)); untranslated('HelixContain::HelixContain') }
  override destroy(): void { return untranslated('HelixContain::~HelixContain') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('HelixContain::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('HelixContain::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('HelixContain::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('HelixContain::xfer') }
  override loadPostProcess(): void { return untranslated('HelixContain::loadPostProcess') }
  getHelixContainModuleData(): HelixContainModuleData | null { return untranslated('HelixContain::getHelixContainModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('HelixContain::friend_newModuleData') }
  override onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('HelixContain::onBodyDamageStateChange') }
  override asOpenContain(): OpenContain | null { return untranslated('HelixContain::asOpenContain') }
  override isHealContain(): boolean { return untranslated('HelixContain::isHealContain') }
  override isTunnelContain(): boolean { return untranslated('HelixContain::isTunnelContain') }
  override isImmuneToClearBuildingAttacks(): boolean { return untranslated('HelixContain::isImmuneToClearBuildingAttacks') }
  override isSpecialOverlordStyleContainer(): boolean { return untranslated('HelixContain::isSpecialOverlordStyleContainer') }
  override onDie(damageInfo: DamageInfo | null): void { return untranslated('HelixContain::onDie') }
  override onDelete(): void { return untranslated('HelixContain::onDelete') }
  override onCapture(oldOwner: Player | null, newOwner: Player | null): void { return untranslated('HelixContain::onCapture') }
  override onObjectCreated(): void { return untranslated('HelixContain::onObjectCreated') }
  override onContaining(obj: Object | null, wasSelected: boolean): void { return untranslated('HelixContain::onContaining') }
  override onRemoving(obj: Object | null): void { return untranslated('HelixContain::onRemoving') }
  override update(): UpdateSleepTime { return untranslated('HelixContain::update') }
  override isValidContainerFor(obj: Object | null, checkCapacity: boolean): boolean { return untranslated('HelixContain::isValidContainerFor') }
  override addToContain(obj: Object | null): void { return untranslated('HelixContain::addToContain') }
  override addToContainList(obj: Object | null): void { return untranslated('HelixContain::addToContainList') }
  override removeFromContain(obj: Object | null, exposeStealthUnits?: boolean): void { return untranslated('HelixContain::removeFromContain') }
  override isEnclosingContainerFor(obj: Object | null): boolean { return untranslated('HelixContain::isEnclosingContainerFor') }
  override isPassengerAllowedToFire(id?: ObjectID): boolean { return untranslated('HelixContain::isPassengerAllowedToFire') }
  override friend_getRider(): Object | null { return untranslated('HelixContain::friend_getRider') }
  override clientVisibleContainedFlashAsSelected(): void { return untranslated('HelixContain::clientVisibleContainedFlashAsSelected') }
  override redeployOccupants(): void { return untranslated('HelixContain::redeployOccupants') }
  override getContainerPipsToShow(numTotal: Ref<number>, numFull: Ref<number>): boolean { return untranslated('HelixContain::getContainerPipsToShow') }
  override createPayload(): void { return untranslated('HelixContain::createPayload') }
  parseInitialPayload(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('HelixContain::parseInitialPayload') }
  getPortableStructure(): Object | null { return untranslated('HelixContain::getPortableStructure') }
}
