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

// Translated to TypeScript and changed: ActiveShroudUpgrade.cpp and ActiveShroudUpgrade.h.

import { type FieldParse, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, type Thing, UpgradeModule, UpgradeModuleData, type Xfer, ref } from './all.ts'

const nk = new StaticNameKey('ActiveShroudUpgrade')

export class ActiveShroudUpgradeModuleData extends UpgradeModuleData {
  m_newShroudRange = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpgradeModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<ActiveShroudUpgradeModuleData>[] = [
  ['NewShroudRange', INI.parseReal, null, 'm_newShroudRange'],
  [null, null, null, 0],
]

/** An upgrade that modifies the object's ShroudRange */
export class ActiveShroudUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new ActiveShroudUpgrade(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getActiveShroudUpgradeModuleData(): ActiveShroudUpgradeModuleData | null { return this.getModuleData() as ActiveShroudUpgradeModuleData | null }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new ActiveShroudUpgradeModuleData()
    if (ini) ini.initFromINIMultiProc(data, ActiveShroudUpgradeModuleData.buildFieldParse)
    return data
  }

  override upgradeImplementation(): void {
    // Set my object's ability to actively shroud.
    const data = this.getActiveShroudUpgradeModuleData()
    if (data) {
      this.getObject()!.setShroudRange(data.m_newShroudRange)
      this.getObject()!.handlePartitionCellMaintenance() // To shroud where I am without waiting.
    }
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
