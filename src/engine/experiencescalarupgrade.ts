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

// Translated to TypeScript and changed: ExperienceScalarUpgrade.cpp and ExperienceScalarUpgrade.h.

import { type FieldParse, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, type Thing, UpgradeModule, UpgradeModuleData, type Xfer, ref } from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('ExperienceScalarUpgrade')

export class ExperienceScalarUpgradeModuleData extends UpgradeModuleData {
  m_addXPScalar = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpgradeModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<ExperienceScalarUpgradeModuleData>[] = [
  ['AddXPScalar', INI.parseReal, null, 'm_addXPScalar'],
  [null, null, null, 0],
]

/** UpgradeModule that adds a scalar to the object's experience gain */
export class ExperienceScalarUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new ExperienceScalarUpgrade(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getExperienceScalarUpgradeModuleData(): ExperienceScalarUpgradeModuleData { return this.getModuleData() as ExperienceScalarUpgradeModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new ExperienceScalarUpgradeModuleData()
    if (ini) ini.initFromINIMultiProc(data, ExperienceScalarUpgradeModuleData.buildFieldParse)
    return data
  }

  override upgradeImplementation(): void {
    const data = this.getExperienceScalarUpgradeModuleData()

    //Simply add the xp scalar to the xp tracker!
    const obj = this.getObject()!
    const xpTracker = obj.getExperienceTracker()
    if (xpTracker) {
      xpTracker.setExperienceScalar(fround(xpTracker.getExperienceScalar() + data.m_addXPScalar))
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
