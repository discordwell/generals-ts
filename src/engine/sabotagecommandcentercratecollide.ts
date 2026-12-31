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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SabotageCommandCenterCrateCollide.h. Take this line away when the file is translated.

import { CrateCollide, CrateCollideModuleData, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, Thing, Xfer, untranslated } from './all.ts'

export class SabotageCommandCenterCrateCollideModuleData extends CrateCollideModuleData {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof CrateCollideModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SabotageCommandCenterCrateCollideModuleData::buildFieldParse') }
}

export class SabotageCommandCenterCrateCollide extends CrateCollide {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof CrateCollide>)); untranslated('SabotageCommandCenterCrateCollide::SabotageCommandCenterCrateCollide') }
  override destroy(): void { return untranslated('SabotageCommandCenterCrateCollide::~SabotageCommandCenterCrateCollide') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SabotageCommandCenterCrateCollide::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SabotageCommandCenterCrateCollide::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SabotageCommandCenterCrateCollide::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SabotageCommandCenterCrateCollide::xfer') }
  override loadPostProcess(): void { return untranslated('SabotageCommandCenterCrateCollide::loadPostProcess') }
  getSabotageCommandCenterCrateCollideModuleData(): SabotageCommandCenterCrateCollideModuleData | null { return untranslated('SabotageCommandCenterCrateCollide::getSabotageCommandCenterCrateCollideModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SabotageCommandCenterCrateCollide::friend_newModuleData') }
  override isValidToExecute(other: Object | null): boolean { return untranslated('SabotageCommandCenterCrateCollide::isValidToExecute') }
  override executeCrateBehavior(other: Object | null): boolean { return untranslated('SabotageCommandCenterCrateCollide::executeCrateBehavior') }
  override isSabotageBuildingCrateCollide(): boolean { return untranslated('SabotageCommandCenterCrateCollide::isSabotageBuildingCrateCollide') }
}
