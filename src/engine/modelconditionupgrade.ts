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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/ModelConditionUpgrade.h. Take this line away when the file is translated.

import { INI, ModelConditionFlagType, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, UpgradeModule, UpgradeModuleData, Xfer, untranslated } from './all.ts'

export class ModelConditionUpgradeModuleData extends UpgradeModuleData {
  m_conditionFlag: ModelConditionFlagType = 0 as ModelConditionFlagType
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpgradeModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('ModelConditionUpgradeModuleData::buildFieldParse') }
}

export class ModelConditionUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpgradeModule>)); untranslated('ModelConditionUpgrade::ModelConditionUpgrade') }
  override destroy(): void { return untranslated('ModelConditionUpgrade::~ModelConditionUpgrade') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('ModelConditionUpgrade::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('ModelConditionUpgrade::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('ModelConditionUpgrade::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ModelConditionUpgrade::xfer') }
  override loadPostProcess(): void { return untranslated('ModelConditionUpgrade::loadPostProcess') }
  getModelConditionUpgradeModuleData(): ModelConditionUpgradeModuleData | null { return untranslated('ModelConditionUpgrade::getModelConditionUpgradeModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('ModelConditionUpgrade::friend_newModuleData') }
  override upgradeImplementation(): void { return untranslated('ModelConditionUpgrade::upgradeImplementation') }
  override isSubObjectsUpgrade(): boolean { return untranslated('ModelConditionUpgrade::isSubObjectsUpgrade') }
}
