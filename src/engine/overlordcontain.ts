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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/OverlordContain.h. Take this line away when the file is translated.

import { BodyDamageType, ContainModuleInterface, DamageInfo, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, OpenContain, Player, type Ref, Thing, TransportContain, TransportContainModuleData, Xfer, untranslated } from './all.ts'

export class OverlordContainModuleData extends TransportContainModuleData {
  m_payloadTemplateNameData: (string)[] = []
  m_experienceSinkForRider: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof TransportContainModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('OverlordContainModuleData::buildFieldParse') }
  static override parseInitialPayload(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('OverlordContainModuleData::parseInitialPayload') }
}

export class OverlordContain extends TransportContain {
  m_redirectionActivated: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof TransportContain>)); untranslated('OverlordContain::OverlordContain') }
  override destroy(): void { return untranslated('OverlordContain::~OverlordContain') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('OverlordContain::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('OverlordContain::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('OverlordContain::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('OverlordContain::xfer') }
  override loadPostProcess(): void { return untranslated('OverlordContain::loadPostProcess') }
  getOverlordContainModuleData(): OverlordContainModuleData | null { return untranslated('OverlordContain::getOverlordContainModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('OverlordContain::friend_newModuleData') }
  override onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('OverlordContain::onBodyDamageStateChange') }
  override asOpenContain(): OpenContain | null { return untranslated('OverlordContain::asOpenContain') }
  override isGarrisonable(): boolean { return untranslated('OverlordContain::isGarrisonable') }
  override isBustable(): boolean { return untranslated('OverlordContain::isBustable') }
  override isHealContain(): boolean { return untranslated('OverlordContain::isHealContain') }
  override isTunnelContain(): boolean { return untranslated('OverlordContain::isTunnelContain') }
  override isImmuneToClearBuildingAttacks(): boolean { return untranslated('OverlordContain::isImmuneToClearBuildingAttacks') }
  override isSpecialOverlordStyleContainer(): boolean { return untranslated('OverlordContain::isSpecialOverlordStyleContainer') }
  override isPassengerAllowedToFire(id?: ObjectID): boolean { return untranslated('OverlordContain::isPassengerAllowedToFire') }
  override onDie(damageInfo: DamageInfo | null): void { return untranslated('OverlordContain::onDie') }
  override onDelete(): void { return untranslated('OverlordContain::onDelete') }
  override onCapture(oldOwner: Player | null, newOwner: Player | null): void { return untranslated('OverlordContain::onCapture') }
  override onObjectCreated(): void { return untranslated('OverlordContain::onObjectCreated') }
  override onContaining(obj: Object | null, wasSelected: boolean): void { return untranslated('OverlordContain::onContaining') }
  override onRemoving(obj: Object | null): void { return untranslated('OverlordContain::onRemoving') }
  override isValidContainerFor(obj: Object | null, checkCapacity: boolean): boolean { return untranslated('OverlordContain::isValidContainerFor') }
  override addToContain(obj: Object | null): void { return untranslated('OverlordContain::addToContain') }
  override addToContainList(obj: Object | null): void { return untranslated('OverlordContain::addToContainList') }
  override removeFromContain(obj: Object | null, exposeStealthUnits?: boolean): void { return untranslated('OverlordContain::removeFromContain') }
  override removeAllContained(exposeStealthUnits?: boolean): void { return untranslated('OverlordContain::removeAllContained') }
  override isEnclosingContainerFor(obj: Object | null): boolean { return untranslated('OverlordContain::isEnclosingContainerFor') }
  override isDisplayedOnControlBar(): boolean { return untranslated('OverlordContain::isDisplayedOnControlBar') }
  override isKickOutOnCapture(): boolean { return untranslated('OverlordContain::isKickOutOnCapture') }
  override killAllContained(): void { return untranslated('OverlordContain::killAllContained') }
  override iterateContained(func: ((...args: any[]) => any) | null, userData: void | null, reverse: boolean): void { return untranslated('OverlordContain::iterateContained') }
  override getContainCount(): number { return untranslated('OverlordContain::getContainCount') }
  override getContainMax(): number { return untranslated('OverlordContain::getContainMax') }
  override getContainedItemsList(): (Object | null)[] | null { return untranslated('OverlordContain::getContainedItemsList') }
  override friend_getRider(): Object | null { return untranslated('OverlordContain::friend_getRider') }
  override clientVisibleContainedFlashAsSelected(): void { return untranslated('OverlordContain::clientVisibleContainedFlashAsSelected') }
  override getContainerPipsToShow(numTotal: Ref<number>, numFull: Ref<number>): boolean { return untranslated('OverlordContain::getContainerPipsToShow') }
  override createPayload(): void { return untranslated('OverlordContain::createPayload') }
  getRedirectedContain(): ContainModuleInterface | null { return untranslated('OverlordContain::getRedirectedContain') }
  activateRedirectedContain(): void { return untranslated('OverlordContain::activateRedirectedContain') }
  deactivateRedirectedContain(): void { return untranslated('OverlordContain::deactivateRedirectedContain') }
  parseInitialPayload(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('OverlordContain::parseInitialPayload') }
}
