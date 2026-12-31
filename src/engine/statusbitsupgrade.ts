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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/StatusBitsUpgrade.h. Take this line away when the file is translated.

import { INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, ObjectStatusMaskType, Thing, UpgradeModule, UpgradeModuleData, Xfer, untranslated } from './all.ts'

export class StatusBitsUpgradeModuleData extends UpgradeModuleData {
  m_statusToSet: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  m_statusToClear: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpgradeModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('StatusBitsUpgradeModuleData::buildFieldParse') }
}

export class StatusBitsUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpgradeModule>)); untranslated('StatusBitsUpgrade::StatusBitsUpgrade') }
  override destroy(): void { return untranslated('StatusBitsUpgrade::~StatusBitsUpgrade') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('StatusBitsUpgrade::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('StatusBitsUpgrade::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('StatusBitsUpgrade::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('StatusBitsUpgrade::xfer') }
  override loadPostProcess(): void { return untranslated('StatusBitsUpgrade::loadPostProcess') }
  getStatusBitsUpgradeModuleData(): StatusBitsUpgradeModuleData | null { return untranslated('StatusBitsUpgrade::getStatusBitsUpgradeModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('StatusBitsUpgrade::friend_newModuleData') }
  override upgradeImplementation(): void { return untranslated('StatusBitsUpgrade::upgradeImplementation') }
  override isSubObjectsUpgrade(): boolean { return untranslated('StatusBitsUpgrade::isSubObjectsUpgrade') }
}
