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

// Translated to TypeScript and changed: ModelConditionUpgrade.cpp and ModelConditionUpgrade.h.

import {
  type FieldParse, type INI, ModelConditionFlags, ModelConditionFlagType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey,
  type Thing, UpgradeModule, UpgradeModuleData, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('ModelConditionUpgrade')

export class ModelConditionUpgradeModuleData extends UpgradeModuleData {
  m_conditionFlag: ModelConditionFlagType = ModelConditionFlagType.MODELCONDITION_INVALID

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpgradeModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<ModelConditionUpgradeModuleData>[] = [
  ['ConditionFlag', ModelConditionFlags.parseSingleBitFromINI, null, 'm_conditionFlag'],
  [null, null, null, 0],
]

/** UpgradeModule that sets a modelcondition flag */
export class ModelConditionUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new ModelConditionUpgrade(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getModelConditionUpgradeModuleData(): ModelConditionUpgradeModuleData { return this.getModuleData() as ModelConditionUpgradeModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new ModelConditionUpgradeModuleData()
    if (ini) ini.initFromINIMultiProc(data, ModelConditionUpgradeModuleData.buildFieldParse)
    return data
  }

  override upgradeImplementation(): void {
    const data = this.getModelConditionUpgradeModuleData()

    const me = this.getObject()!

    if (data.m_conditionFlag !== ModelConditionFlagType.MODELCONDITION_INVALID) me.setModelConditionState(data.m_conditionFlag)
  }

  override isSubObjectsUpgrade(): boolean { return false }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
