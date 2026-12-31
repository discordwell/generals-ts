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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SabotageSuperweaponCrateCollide.h. Take this line away when the file is translated.

import { CrateCollide, CrateCollideModuleData, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, Thing, Xfer, untranslated } from './all.ts'

export class SabotageSuperweaponCrateCollideModuleData extends CrateCollideModuleData {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof CrateCollideModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SabotageSuperweaponCrateCollideModuleData::buildFieldParse') }
}

export class SabotageSuperweaponCrateCollide extends CrateCollide {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof CrateCollide>)); untranslated('SabotageSuperweaponCrateCollide::SabotageSuperweaponCrateCollide') }
  override destroy(): void { return untranslated('SabotageSuperweaponCrateCollide::~SabotageSuperweaponCrateCollide') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SabotageSuperweaponCrateCollide::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SabotageSuperweaponCrateCollide::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SabotageSuperweaponCrateCollide::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SabotageSuperweaponCrateCollide::xfer') }
  override loadPostProcess(): void { return untranslated('SabotageSuperweaponCrateCollide::loadPostProcess') }
  getSabotageSuperweaponCrateCollideModuleData(): SabotageSuperweaponCrateCollideModuleData | null { return untranslated('SabotageSuperweaponCrateCollide::getSabotageSuperweaponCrateCollideModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SabotageSuperweaponCrateCollide::friend_newModuleData') }
  override isValidToExecute(other: Object | null): boolean { return untranslated('SabotageSuperweaponCrateCollide::isValidToExecute') }
  override executeCrateBehavior(other: Object | null): boolean { return untranslated('SabotageSuperweaponCrateCollide::executeCrateBehavior') }
  override isSabotageBuildingCrateCollide(): boolean { return untranslated('SabotageSuperweaponCrateCollide::isSabotageBuildingCrateCollide') }
}
