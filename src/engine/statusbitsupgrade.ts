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

// Translated to TypeScript and changed: StatusBitsUpgrade.cpp and StatusBitsUpgrade.h.

import {
  type FieldParse, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ObjectStatusMaskType, StaticNameKey, type Thing, UpgradeModule, UpgradeModuleData, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('StatusBitsUpgrade')

const dataFieldParse: readonly FieldParse<StatusBitsUpgradeModuleData>[] = [
  ['StatusToSet', ObjectStatusMaskType.parseFromINI, null, 'm_statusToSet'],
  ['StatusToClear', ObjectStatusMaskType.parseFromINI, null, 'm_statusToClear'],
  [null, null, null, 0],
]

export class StatusBitsUpgradeModuleData extends UpgradeModuleData {
  m_statusToSet = new ObjectStatusMaskType()
  m_statusToClear = new ObjectStatusMaskType()

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpgradeModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Sets and clears status bits of the object. */
export class StatusBitsUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new StatusBitsUpgrade(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getStatusBitsUpgradeModuleData(): StatusBitsUpgradeModuleData { return this.getModuleData() as StatusBitsUpgradeModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new StatusBitsUpgradeModuleData()
    if (ini) ini.initFromINIMultiProc(data, StatusBitsUpgradeModuleData.buildFieldParse)
    return data
  }

  override isSubObjectsUpgrade(): boolean { return false }

  override upgradeImplementation(): void {
    const obj = this.getObject()!
    obj.setStatus(this.getStatusBitsUpgradeModuleData().m_statusToSet)
    obj.clearStatus(this.getStatusBitsUpgradeModuleData().m_statusToClear)
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
