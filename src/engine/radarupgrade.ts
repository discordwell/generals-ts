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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/RadarUpgrade.h. Take this line away when the file is translated.

import { INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Player, Thing, UpgradeModule, UpgradeModuleData, Xfer, untranslated } from './all.ts'

export class RadarUpgradeModuleData extends UpgradeModuleData {
  m_isDisableProof: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpgradeModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('RadarUpgradeModuleData::buildFieldParse') }
}

export class RadarUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpgradeModule>)); untranslated('RadarUpgrade::RadarUpgrade') }
  override destroy(): void { return untranslated('RadarUpgrade::~RadarUpgrade') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('RadarUpgrade::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('RadarUpgrade::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('RadarUpgrade::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('RadarUpgrade::xfer') }
  override loadPostProcess(): void { return untranslated('RadarUpgrade::loadPostProcess') }
  getRadarUpgradeModuleData(): RadarUpgradeModuleData | null { return untranslated('RadarUpgrade::getRadarUpgradeModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('RadarUpgrade::friend_newModuleData') }
  override onDelete(): void { return untranslated('RadarUpgrade::onDelete') }
  override onCapture(oldOwner: Player | null, newOwner: Player | null): void { return untranslated('RadarUpgrade::onCapture') }
  getIsDisableProof(): boolean { return untranslated('RadarUpgrade::getIsDisableProof') }
  override upgradeImplementation(): void { return untranslated('RadarUpgrade::upgradeImplementation') }
  override isSubObjectsUpgrade(): boolean { return untranslated('RadarUpgrade::isSubObjectsUpgrade') }
}
