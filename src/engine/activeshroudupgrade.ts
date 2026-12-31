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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/ActiveShroudUpgrade.h. Take this line away when the file is translated.

import { INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpgradeModule, UpgradeModuleData, Xfer, untranslated } from './all.ts'

export class ActiveShroudUpgradeModuleData extends UpgradeModuleData {
  m_newShroudRange: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpgradeModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('ActiveShroudUpgradeModuleData::buildFieldParse') }
}

export class ActiveShroudUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpgradeModule>)); untranslated('ActiveShroudUpgrade::ActiveShroudUpgrade') }
  override destroy(): void { return untranslated('ActiveShroudUpgrade::~ActiveShroudUpgrade') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('ActiveShroudUpgrade::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('ActiveShroudUpgrade::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('ActiveShroudUpgrade::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ActiveShroudUpgrade::xfer') }
  override loadPostProcess(): void { return untranslated('ActiveShroudUpgrade::loadPostProcess') }
  getActiveShroudUpgradeModuleData(): ActiveShroudUpgradeModuleData | null { return untranslated('ActiveShroudUpgrade::getActiveShroudUpgradeModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('ActiveShroudUpgrade::friend_newModuleData') }
  override upgradeImplementation(): void { return untranslated('ActiveShroudUpgrade::upgradeImplementation') }
  override isSubObjectsUpgrade(): boolean { return untranslated('ActiveShroudUpgrade::isSubObjectsUpgrade') }
}
