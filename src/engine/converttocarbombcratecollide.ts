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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/ConvertToCarBombCrateCollide.h. Take this line away when the file is translated.

import { CrateCollide, CrateCollideModuleData, FXList, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, Thing, Xfer, untranslated } from './all.ts'

export class ConvertToCarBombCrateCollideModuleData extends CrateCollideModuleData {
  m_rangeOfEffect: number = 0
  m_fxList: FXList | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof CrateCollideModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('ConvertToCarBombCrateCollideModuleData::buildFieldParse') }
}

export class ConvertToCarBombCrateCollide extends CrateCollide {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof CrateCollide>)); untranslated('ConvertToCarBombCrateCollide::ConvertToCarBombCrateCollide') }
  override destroy(): void { return untranslated('ConvertToCarBombCrateCollide::~ConvertToCarBombCrateCollide') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('ConvertToCarBombCrateCollide::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('ConvertToCarBombCrateCollide::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('ConvertToCarBombCrateCollide::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ConvertToCarBombCrateCollide::xfer') }
  override loadPostProcess(): void { return untranslated('ConvertToCarBombCrateCollide::loadPostProcess') }
  getConvertToCarBombCrateCollideModuleData(): ConvertToCarBombCrateCollideModuleData | null { return untranslated('ConvertToCarBombCrateCollide::getConvertToCarBombCrateCollideModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('ConvertToCarBombCrateCollide::friend_newModuleData') }
  override isValidToExecute(other: Object | null): boolean { return untranslated('ConvertToCarBombCrateCollide::isValidToExecute') }
  override executeCrateBehavior(other: Object | null): boolean { return untranslated('ConvertToCarBombCrateCollide::executeCrateBehavior') }
  override isRailroad(): boolean { return untranslated('ConvertToCarBombCrateCollide::isRailroad') }
  override isCarBombCrateCollide(): boolean { return untranslated('ConvertToCarBombCrateCollide::isCarBombCrateCollide') }
}
