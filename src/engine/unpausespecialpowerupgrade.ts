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

// Translated to TypeScript and changed: UnpauseSpecialPowerUpgrade.cpp and UnpauseSpecialPowerUpgrade.h.

import {
  type FieldParse, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type SpecialPowerTemplate, StaticNameKey, type Thing, UpgradeModule, UpgradeModuleData, type Xfer,
  ref,
} from './all.ts'

const nk = new StaticNameKey('UnpauseSpecialPowerUpgrade')

const dataFieldParse: readonly FieldParse<UnpauseSpecialPowerUpgradeModuleData>[] = [
  ['SpecialPowerTemplate', INI.parseSpecialPowerTemplate, null, 'm_specialPower'],
  [null, null, null, 0],
]

export class UnpauseSpecialPowerUpgradeModuleData extends UpgradeModuleData {
  m_specialPower: SpecialPowerTemplate | null = null

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpgradeModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/**
 * An upgrade that starts the timer on a Special Power module, so you can have them dependent on upgrades on the logic side,
 * like NEED_UPGRADE does on the client side by disabling the button.
 */
export class UnpauseSpecialPowerUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new UnpauseSpecialPowerUpgrade(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getUnpauseSpecialPowerUpgradeModuleData(): UnpauseSpecialPowerUpgradeModuleData { return this.getModuleData() as UnpauseSpecialPowerUpgradeModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new UnpauseSpecialPowerUpgradeModuleData()
    if (ini) ini.initFromINIMultiProc(data, UnpauseSpecialPowerUpgradeModuleData.buildFieldParse)
    return data
  }

  override isSubObjectsUpgrade(): boolean { return false }

  override upgradeImplementation(): void {
    for (const m of this.getObject()!.getBehaviorModules()) {
      const sp = m.getSpecialPower()
      if (!sp) continue

      if (sp.getSpecialPowerTemplate() === this.getUnpauseSpecialPowerUpgradeModuleData().m_specialPower) sp.pauseCountdown(false)
    }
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
