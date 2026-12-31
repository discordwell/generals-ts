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

// Translated to TypeScript and changed: GrantScienceUpgrade.cpp and GrantScienceUpgrade.h.

import {
  type FieldParse, G, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ScienceType, StaticNameKey, type Thing, UpgradeModule,
  UpgradeModuleData, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('GrantScienceUpgrade')

export class GrantScienceUpgradeModuleData extends UpgradeModuleData {
  m_grantScienceName = ''

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpgradeModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<GrantScienceUpgradeModuleData>[] = [
  ['GrantScience', INI.parseAsciiString, null, 'm_grantScienceName'],
  [null, null, null, 0],
]

/** Grants specified science once requirements met (typically an upgrade) */
export class GrantScienceUpgrade extends UpgradeModule {
  m_scienceType: ScienceType = ScienceType.SCIENCE_INVALID

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new GrantScienceUpgrade(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getGrantScienceUpgradeModuleData(): GrantScienceUpgradeModuleData { return this.getModuleData() as GrantScienceUpgradeModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new GrantScienceUpgradeModuleData()
    if (ini) ini.initFromINIMultiProc(data, GrantScienceUpgradeModuleData.buildFieldParse)
    return data
  }

  override upgradeImplementation(): void {
    if (this.m_scienceType === ScienceType.SCIENCE_INVALID) {
      const data = this.getGrantScienceUpgradeModuleData()
      this.m_scienceType = G.TheScienceStore!.getScienceFromInternalName(data.m_grantScienceName)
    }

    const obj = this.getObject()!
    const player = obj.getControllingPlayer()
    if (player) {
      player.grantScience(this.m_scienceType)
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
