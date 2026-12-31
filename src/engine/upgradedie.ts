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

// Translated to TypeScript and changed: UpgradeDie.cpp and UpgradeDie.h.

import {
  type DamageInfo, DieModule, DieModuleData, type FieldParse, G, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, type Thing, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('UpgradeDie')

const dataFieldParse: readonly FieldParse<UpgradeDieModuleData>[] = [
  ['UpgradeToRemove', INI.parseAsciiString, null, 'm_upgradeName'],
  [null, null, null, 0],
]

export class UpgradeDieModuleData extends DieModuleData {
  m_upgradeName = ''

  static override buildFieldParse(p: MultiIniFieldParse): void {
    DieModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** When object dies, the parent object is freed of the specified object upgrade field. */
export class UpgradeDie extends DieModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new UpgradeDie(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getUpgradeDieModuleData(): UpgradeDieModuleData { return this.getModuleData() as UpgradeDieModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new UpgradeDieModuleData()
    if (ini) ini.initFromINIMultiProc(data, UpgradeDieModuleData.buildFieldParse)
    return data
  }

  override onDie(damageInfo: DamageInfo | null): void {
    if (!this.isDieApplicable(damageInfo)) return
    // Look for the object that created me.
    const producer = G.TheGameLogic!.findObjectByID(this.getObject()!.getProducerID())
    if (producer) {
      // Okay, we found our parent... now look for the upgrade.
      const upgrade = G.TheUpgradeCenter!.findUpgrade(this.getUpgradeDieModuleData().m_upgradeName)

      if (upgrade) {
        // We found the upgrade, now see if the parent object has it set...
        if (producer.hasUpgrade(upgrade)) {
          // Cool, now remove it.
          producer.removeUpgrade(upgrade)
        }
      }
    }
  }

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
