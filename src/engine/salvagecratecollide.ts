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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SalvageCrateCollide.h. Take this line away when the file is translated.

import { CrateCollide, CrateCollideModuleData, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, Thing, Xfer, untranslated } from './all.ts'

export class SalvageCrateCollideModuleData extends CrateCollideModuleData {
  m_weaponChance: number = 0
  m_levelChance: number = 0
  m_moneyChance: number = 0
  m_minimumMoney: number = 0
  m_maximumMoney: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof CrateCollideModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SalvageCrateCollideModuleData::buildFieldParse') }
}

export class SalvageCrateCollide extends CrateCollide {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof CrateCollide>)); untranslated('SalvageCrateCollide::SalvageCrateCollide') }
  override destroy(): void { return untranslated('SalvageCrateCollide::~SalvageCrateCollide') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SalvageCrateCollide::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SalvageCrateCollide::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SalvageCrateCollide::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SalvageCrateCollide::xfer') }
  override loadPostProcess(): void { return untranslated('SalvageCrateCollide::loadPostProcess') }
  getSalvageCrateCollideModuleData(): SalvageCrateCollideModuleData | null { return untranslated('SalvageCrateCollide::getSalvageCrateCollideModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SalvageCrateCollide::friend_newModuleData') }
  override isSalvageCrateCollide(): boolean { return untranslated('SalvageCrateCollide::isSalvageCrateCollide') }
  override isValidToExecute(other: Object | null): boolean { return untranslated('SalvageCrateCollide::isValidToExecute') }
  override executeCrateBehavior(other: Object | null): boolean { return untranslated('SalvageCrateCollide::executeCrateBehavior') }
  eligibleForWeaponSet(other: Object | null): boolean { return untranslated('SalvageCrateCollide::eligibleForWeaponSet') }
  eligibleForArmorSet(other: Object | null): boolean { return untranslated('SalvageCrateCollide::eligibleForArmorSet') }
  eligibleForLevel(other: Object | null): boolean { return untranslated('SalvageCrateCollide::eligibleForLevel') }
  testWeaponChance(): boolean { return untranslated('SalvageCrateCollide::testWeaponChance') }
  testLevelChance(): boolean { return untranslated('SalvageCrateCollide::testLevelChance') }
  doWeaponSet(other: Object | null): void { return untranslated('SalvageCrateCollide::doWeaponSet') }
  doArmorSet(other: Object | null): void { return untranslated('SalvageCrateCollide::doArmorSet') }
  doLevelGain(other: Object | null): void { return untranslated('SalvageCrateCollide::doLevelGain') }
  doMoney(other: Object | null): void { return untranslated('SalvageCrateCollide::doMoney') }
}
