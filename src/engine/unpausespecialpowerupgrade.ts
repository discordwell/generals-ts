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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/UnpauseSpecialPowerUpgrade.h. Take this line away when the file is translated.

import { INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, SpecialPowerTemplate, Thing, UpgradeModule, UpgradeModuleData, Xfer, untranslated } from './all.ts'

export class UnpauseSpecialPowerUpgradeModuleData extends UpgradeModuleData {
  m_specialPower: SpecialPowerTemplate | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpgradeModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('UnpauseSpecialPowerUpgradeModuleData::buildFieldParse') }
}

export class UnpauseSpecialPowerUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpgradeModule>)); untranslated('UnpauseSpecialPowerUpgrade::UnpauseSpecialPowerUpgrade') }
  override destroy(): void { return untranslated('UnpauseSpecialPowerUpgrade::~UnpauseSpecialPowerUpgrade') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('UnpauseSpecialPowerUpgrade::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('UnpauseSpecialPowerUpgrade::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('UnpauseSpecialPowerUpgrade::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('UnpauseSpecialPowerUpgrade::xfer') }
  override loadPostProcess(): void { return untranslated('UnpauseSpecialPowerUpgrade::loadPostProcess') }
  getUnpauseSpecialPowerUpgradeModuleData(): UnpauseSpecialPowerUpgradeModuleData | null { return untranslated('UnpauseSpecialPowerUpgrade::getUnpauseSpecialPowerUpgradeModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('UnpauseSpecialPowerUpgrade::friend_newModuleData') }
  override upgradeImplementation(): void { return untranslated('UnpauseSpecialPowerUpgrade::upgradeImplementation') }
  override isSubObjectsUpgrade(): boolean { return untranslated('UnpauseSpecialPowerUpgrade::isSubObjectsUpgrade') }
}
