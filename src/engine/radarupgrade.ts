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

// Translated to TypeScript and changed: RadarUpgrade.cpp and RadarUpgrade.h.

import {
  type FieldParse, INI, type Module, type ModuleData, type MultiIniFieldParse, NAMEKEY, type NameKeyType, type Player, type RadarUpdate, StaticNameKey, type Thing, UpgradeModule,
  UpgradeModuleData, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('RadarUpgrade')

const dataFieldParse: readonly FieldParse<RadarUpgradeModuleData>[] = [
  ['DisableProof', INI.parseBool, null, 'm_isDisableProof'],
  [null, null, null, 0],
]

export class RadarUpgradeModuleData extends UpgradeModuleData {
  /** Super radar, ignores radarDisabled checks */
  m_isDisableProof = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpgradeModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** The Radar upgrade module */
export class RadarUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new RadarUpgrade(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getRadarUpgradeModuleData(): RadarUpgradeModuleData { return this.getModuleData() as RadarUpgradeModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new RadarUpgradeModuleData()
    if (ini) ini.initFromINIMultiProc(data, RadarUpgradeModuleData.buildFieldParse)
    return data
  }

  override isSubObjectsUpgrade(): boolean { return false }

  getIsDisableProof(): boolean { return this.getRadarUpgradeModuleData().m_isDisableProof }

  override onDelete(): void {
    const md = this.getRadarUpgradeModuleData()

    // if we haven't been upgraded there is nothing to clean up
    if (!this.isAlreadyUpgraded()) return

    // If we're currently disabled, we shouldn't do anything, because we've already done it.
    if (this.getObject()!.isDisabled()) return

    // remove the radar from the player
    const player = this.getObject()!.getControllingPlayer()
    if (player) player.removeRadar(md.m_isDisableProof)

    // this upgrade module is now "not upgraded"
    this.setUpgradeExecuted(false)
  }

  override onCapture(oldOwner: Player | null, newOwner: Player | null): void {
    const md = this.getRadarUpgradeModuleData()

    // do nothing if we haven't upgraded yet
    if (!this.isAlreadyUpgraded()) return

    // If we're currently disabled, we shouldn't do anything, because we've already done it.
    if (this.getObject()!.isDisabled()) return

    // remove radar from old player and add to new player
    if (oldOwner) {
      oldOwner.removeRadar(md.m_isDisableProof)
      this.setUpgradeExecuted(false)
    }
    if (newOwner) {
      newOwner.addRadar(md.m_isDisableProof)
      this.setUpgradeExecuted(true)
    }
  }

  override upgradeImplementation(): void {
    const md = this.getRadarUpgradeModuleData()
    const player = this.getObject()!.getControllingPlayer()

    // update the player with another radar facility
    player!.addRadar(md.m_isDisableProof)

    // find the radar update module of this object
    const radarUpdateKey = NAMEKEY('RadarUpdate')
    const radarUpdate = this.getObject()!.findUpdateModule(radarUpdateKey) as RadarUpdate | null
    if (radarUpdate) radarUpdate.extendRadar()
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
