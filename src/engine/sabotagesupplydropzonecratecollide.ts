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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SabotageSupplyDropzoneCrateCollide.h. Take this line away when the file is translated.

import { CrateCollide, CrateCollideModuleData, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, Thing, Xfer, untranslated } from './all.ts'

export class SabotageSupplyDropzoneCrateCollideModuleData extends CrateCollideModuleData {
  m_stealCashAmount: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof CrateCollideModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SabotageSupplyDropzoneCrateCollideModuleData::buildFieldParse') }
}

export class SabotageSupplyDropzoneCrateCollide extends CrateCollide {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof CrateCollide>)); untranslated('SabotageSupplyDropzoneCrateCollide::SabotageSupplyDropzoneCrateCollide') }
  override destroy(): void { return untranslated('SabotageSupplyDropzoneCrateCollide::~SabotageSupplyDropzoneCrateCollide') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SabotageSupplyDropzoneCrateCollide::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SabotageSupplyDropzoneCrateCollide::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SabotageSupplyDropzoneCrateCollide::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SabotageSupplyDropzoneCrateCollide::xfer') }
  override loadPostProcess(): void { return untranslated('SabotageSupplyDropzoneCrateCollide::loadPostProcess') }
  getSabotageSupplyDropzoneCrateCollideModuleData(): SabotageSupplyDropzoneCrateCollideModuleData | null { return untranslated('SabotageSupplyDropzoneCrateCollide::getSabotageSupplyDropzoneCrateCollideModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SabotageSupplyDropzoneCrateCollide::friend_newModuleData') }
  override isValidToExecute(other: Object | null): boolean { return untranslated('SabotageSupplyDropzoneCrateCollide::isValidToExecute') }
  override executeCrateBehavior(other: Object | null): boolean { return untranslated('SabotageSupplyDropzoneCrateCollide::executeCrateBehavior') }
  override isSabotageBuildingCrateCollide(): boolean { return untranslated('SabotageSupplyDropzoneCrateCollide::isSabotageBuildingCrateCollide') }
}
