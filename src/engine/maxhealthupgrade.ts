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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/MaxHealthUpgrade.h. Take this line away when the file is translated.

import { INI, MaxHealthChangeType, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpgradeModule, UpgradeModuleData, Xfer, untranslated } from './all.ts'

export class MaxHealthUpgradeModuleData extends UpgradeModuleData {
  m_addMaxHealth: number = 0
  m_maxHealthChangeType: MaxHealthChangeType = 0 as MaxHealthChangeType
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpgradeModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('MaxHealthUpgradeModuleData::buildFieldParse') }
}

export class MaxHealthUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpgradeModule>)); untranslated('MaxHealthUpgrade::MaxHealthUpgrade') }
  override destroy(): void { return untranslated('MaxHealthUpgrade::~MaxHealthUpgrade') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('MaxHealthUpgrade::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('MaxHealthUpgrade::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('MaxHealthUpgrade::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('MaxHealthUpgrade::xfer') }
  override loadPostProcess(): void { return untranslated('MaxHealthUpgrade::loadPostProcess') }
  getMaxHealthUpgradeModuleData(): MaxHealthUpgradeModuleData | null { return untranslated('MaxHealthUpgrade::getMaxHealthUpgradeModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('MaxHealthUpgrade::friend_newModuleData') }
  override upgradeImplementation(): void { return untranslated('MaxHealthUpgrade::upgradeImplementation') }
  override isSubObjectsUpgrade(): boolean { return untranslated('MaxHealthUpgrade::isSubObjectsUpgrade') }
}
