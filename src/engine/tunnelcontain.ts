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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/TunnelContain.h. Take this line away when the file is translated.

import { CreateModuleInterface, DamageInfo, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, OpenContain, OpenContainModuleData, Player, Thing, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class TunnelContainModuleData extends OpenContainModuleData {
  m_framesForFullHeal: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof OpenContainModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('TunnelContainModuleData::buildFieldParse') }
}

export class TunnelContain extends OpenContain implements CreateModuleInterface {
  m_needToRunOnBuildComplete: boolean = false
  m_isCurrentlyRegistered: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof OpenContain>)); untranslated('TunnelContain::TunnelContain') }
  override destroy(): void { return untranslated('TunnelContain::~TunnelContain') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('TunnelContain::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('TunnelContain::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('TunnelContain::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TunnelContain::xfer') }
  override loadPostProcess(): void { return untranslated('TunnelContain::loadPostProcess') }
  getTunnelContainModuleData(): TunnelContainModuleData | null { return untranslated('TunnelContain::getTunnelContainModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('TunnelContain::friend_newModuleData') }
  override getCreate(): CreateModuleInterface | null { return untranslated('TunnelContain::getCreate') }
  static override getInterfaceMask(): number { return untranslated('TunnelContain::getInterfaceMask') }
  override asOpenContain(): OpenContain | null { return untranslated('TunnelContain::asOpenContain') }
  override isGarrisonable(): boolean { return untranslated('TunnelContain::isGarrisonable') }
  override isBustable(): boolean { return untranslated('TunnelContain::isBustable') }
  override isHealContain(): boolean { return untranslated('TunnelContain::isHealContain') }
  override isTunnelContain(): boolean { return untranslated('TunnelContain::isTunnelContain') }
  override isImmuneToClearBuildingAttacks(): boolean { return untranslated('TunnelContain::isImmuneToClearBuildingAttacks') }
  override isSpecialOverlordStyleContainer(): boolean { return untranslated('TunnelContain::isSpecialOverlordStyleContainer') }
  override onContaining(obj: Object | null, wasSelected: boolean): void { return untranslated('TunnelContain::onContaining') }
  override onRemoving(obj: Object | null): void { return untranslated('TunnelContain::onRemoving') }
  override onSelling(): void { return untranslated('TunnelContain::onSelling') }
  override onCapture(oldOwner: Player | null, newOwner: Player | null): void { return untranslated('TunnelContain::onCapture') }
  override isValidContainerFor(obj: Object | null, checkCapacity: boolean): boolean { return untranslated('TunnelContain::isValidContainerFor') }
  override addToContainList(obj: Object | null): void { return untranslated('TunnelContain::addToContainList') }
  override removeFromContain(obj: Object | null, exposeStealthUnits?: boolean): void { return untranslated('TunnelContain::removeFromContain') }
  override removeAllContained(exposeStealthUnits?: boolean): void { return untranslated('TunnelContain::removeAllContained') }
  override harmAndForceExitAllContained(info: DamageInfo | null): void { return untranslated('TunnelContain::harmAndForceExitAllContained') }
  override killAllContained(): void { return untranslated('TunnelContain::killAllContained') }
  override iterateContained(func: ((...args: any[]) => any) | null, userData: void | null, reverse: boolean): void { return untranslated('TunnelContain::iterateContained') }
  override getContainCount(): number { return untranslated('TunnelContain::getContainCount') }
  override getContainMax(): number { return untranslated('TunnelContain::getContainMax') }
  override getContainedItemsList(): (Object | null)[] | null { return untranslated('TunnelContain::getContainedItemsList') }
  override isDisplayedOnControlBar(): boolean { return untranslated('TunnelContain::isDisplayedOnControlBar') }
  override isKickOutOnCapture(): boolean { return untranslated('TunnelContain::isKickOutOnCapture') }
  override onDie(damageInfo: DamageInfo | null): void { return untranslated('TunnelContain::onDie') }
  override onDelete(): void { return untranslated('TunnelContain::onDelete') }
  onCreate(): void { return untranslated('TunnelContain::onCreate') }
  override onObjectCreated(): void { return untranslated('TunnelContain::onObjectCreated') }
  onBuildComplete(): void { return untranslated('TunnelContain::onBuildComplete') }
  shouldDoOnBuildComplete(): boolean { return untranslated('TunnelContain::shouldDoOnBuildComplete') }
  override update(): UpdateSleepTime { return untranslated('TunnelContain::update') }
  override scatterToNearbyPosition(obj: Object | null): void { return untranslated('TunnelContain::scatterToNearbyPosition') }
}
