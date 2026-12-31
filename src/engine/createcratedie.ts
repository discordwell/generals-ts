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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/CreateCrateDie.h. Take this line away when the file is translated.

import { CrateTemplate, DamageInfo, DieModule, DieModuleData, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, Thing, Xfer, untranslated } from './all.ts'

export class CreateCrateDieModuleData extends DieModuleData {
  m_crateNameList: (string)[] = []
  constructor() { super(...([] as unknown as ConstructorParameters<typeof DieModuleData>));  }
  override destroy(): void { return untranslated('CreateCrateDieModuleData::~CreateCrateDieModuleData') }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('CreateCrateDieModuleData::buildFieldParse') }
  static parseCrateData(ini: INI | null, instance: void | null, arg2: void | null, arg3: void | null): void { return untranslated('CreateCrateDieModuleData::parseCrateData') }
}

export class CreateCrateDie extends DieModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof DieModule>)); untranslated('CreateCrateDie::CreateCrateDie') }
  override destroy(): void { return untranslated('CreateCrateDie::~CreateCrateDie') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('CreateCrateDie::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('CreateCrateDie::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('CreateCrateDie::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('CreateCrateDie::xfer') }
  override loadPostProcess(): void { return untranslated('CreateCrateDie::loadPostProcess') }
  getCreateCrateDieModuleData(): CreateCrateDieModuleData | null { return untranslated('CreateCrateDie::getCreateCrateDieModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('CreateCrateDie::friend_newModuleData') }
  override onDie(damageInfo: DamageInfo | null): void { return untranslated('CreateCrateDie::onDie') }
  testCreationChance(currentCrateData: CrateTemplate | null): boolean { return untranslated('CreateCrateDie::testCreationChance') }
  testVeterancyLevel(currentCrateData: CrateTemplate | null): boolean { return untranslated('CreateCrateDie::testVeterancyLevel') }
  testKillerType(currentCrateData: CrateTemplate | null, killer: Object | null): boolean { return untranslated('CreateCrateDie::testKillerType') }
  testKillerScience(currentCrateData: CrateTemplate | null, killer: Object | null): boolean { return untranslated('CreateCrateDie::testKillerScience') }
  createCrate(currentCrateData: CrateTemplate | null): Object | null { return untranslated('CreateCrateDie::createCrate') }
}
