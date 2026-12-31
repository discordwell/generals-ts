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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/CaveContain.h. Take this line away when the file is translated.

import { CaveInterface, CreateModuleInterface, DamageInfo, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, OpenContain, OpenContainModuleData, Team, Thing, Xfer, untranslated } from './all.ts'

export class CaveContainModuleData extends OpenContainModuleData {
  m_caveIndexData: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof OpenContainModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('CaveContainModuleData::buildFieldParse') }
}

export class CaveContain extends OpenContain implements CreateModuleInterface, CaveInterface {
  m_needToRunOnBuildComplete: boolean = false
  m_caveIndex: number = 0
  m_originalTeam: Team | null = null
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof OpenContain>)); untranslated('CaveContain::CaveContain') }
  override destroy(): void { return untranslated('CaveContain::~CaveContain') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('CaveContain::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('CaveContain::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('CaveContain::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('CaveContain::xfer') }
  override loadPostProcess(): void { return untranslated('CaveContain::loadPostProcess') }
  getCaveContainModuleData(): CaveContainModuleData | null { return untranslated('CaveContain::getCaveContainModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('CaveContain::friend_newModuleData') }
  override getCreate(): CreateModuleInterface | null { return untranslated('CaveContain::getCreate') }
  override getCaveInterface(): CaveInterface | null { return untranslated('CaveContain::getCaveInterface') }
  static override getInterfaceMask(): number { return untranslated('CaveContain::getInterfaceMask') }
  override asOpenContain(): OpenContain | null { return untranslated('CaveContain::asOpenContain') }
  override isGarrisonable(): boolean { return untranslated('CaveContain::isGarrisonable') }
  override isBustable(): boolean { return untranslated('CaveContain::isBustable') }
  override isHealContain(): boolean { return untranslated('CaveContain::isHealContain') }
  override onContaining(obj: Object | null, wasSelected: boolean): void { return untranslated('CaveContain::onContaining') }
  override onRemoving(obj: Object | null): void { return untranslated('CaveContain::onRemoving') }
  override isValidContainerFor(obj: Object | null, checkCapacity: boolean): boolean { return untranslated('CaveContain::isValidContainerFor') }
  override addToContainList(obj: Object | null): void { return untranslated('CaveContain::addToContainList') }
  override removeFromContain(obj: Object | null, exposeStealthUnits?: boolean): void { return untranslated('CaveContain::removeFromContain') }
  override removeAllContained(exposeStealthUnits?: boolean): void { return untranslated('CaveContain::removeAllContained') }
  override recalcApparentControllingPlayer(): void { return untranslated('CaveContain::recalcApparentControllingPlayer') }
  override iterateContained(func: ((...args: any[]) => any) | null, userData: void | null, reverse: boolean): void { return untranslated('CaveContain::iterateContained') }
  override getContainCount(): number { return untranslated('CaveContain::getContainCount') }
  override getContainMax(): number { return untranslated('CaveContain::getContainMax') }
  override getContainedItemsList(): (Object | null)[] | null { return untranslated('CaveContain::getContainedItemsList') }
  override isKickOutOnCapture(): boolean { return untranslated('CaveContain::isKickOutOnCapture') }
  override onDie(damageInfo: DamageInfo | null): void { return untranslated('CaveContain::onDie') }
  onCreate(): void { return untranslated('CaveContain::onCreate') }
  onBuildComplete(): void { return untranslated('CaveContain::onBuildComplete') }
  shouldDoOnBuildComplete(): boolean { return untranslated('CaveContain::shouldDoOnBuildComplete') }
  tryToSetCaveIndex(newIndex: number): void { return untranslated('CaveContain::tryToSetCaveIndex') }
  setOriginalTeam(oldTeam: Team | null): void { return untranslated('CaveContain::setOriginalTeam') }
  changeTeamOnAllConnectedCaves(newTeam: Team | null, setOriginalTeams: boolean): void { return untranslated('CaveContain::changeTeamOnAllConnectedCaves') }
}
