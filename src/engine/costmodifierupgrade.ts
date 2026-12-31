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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/CostModifierUpgrade.h. Take this line away when the file is translated.

import { INI, KindOfMaskType, Module, ModuleData, MultiIniFieldParse, NameKeyType, Player, Thing, UpgradeModule, UpgradeModuleData, Xfer, untranslated } from './all.ts'

export class CostModifierUpgradeModuleData extends UpgradeModuleData {
  m_percentage: number = 0
  m_kindOf: KindOfMaskType = null as unknown as KindOfMaskType
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpgradeModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('CostModifierUpgradeModuleData::buildFieldParse') }
}

export class CostModifierUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpgradeModule>)); untranslated('CostModifierUpgrade::CostModifierUpgrade') }
  override destroy(): void { return untranslated('CostModifierUpgrade::~CostModifierUpgrade') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('CostModifierUpgrade::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('CostModifierUpgrade::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('CostModifierUpgrade::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('CostModifierUpgrade::xfer') }
  override loadPostProcess(): void { return untranslated('CostModifierUpgrade::loadPostProcess') }
  getCostModifierUpgradeModuleData(): CostModifierUpgradeModuleData | null { return untranslated('CostModifierUpgrade::getCostModifierUpgradeModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('CostModifierUpgrade::friend_newModuleData') }
  override onDelete(): void { return untranslated('CostModifierUpgrade::onDelete') }
  override onCapture(oldOwner: Player | null, newOwner: Player | null): void { return untranslated('CostModifierUpgrade::onCapture') }
  override upgradeImplementation(): void { return untranslated('CostModifierUpgrade::upgradeImplementation') }
  override isSubObjectsUpgrade(): boolean { return untranslated('CostModifierUpgrade::isSubObjectsUpgrade') }
}
