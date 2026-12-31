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

// Translated to TypeScript and changed: GrantUpgradeCreate.cpp and GrantUpgradeCreate.h.

import {
  CreateModule, CreateModuleData, type FieldParse, G, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ObjectStatusMaskType, ObjectStatusTypes, StaticNameKey, type Thing,
  UpgradeStatusType, UpgradeType, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('GrantUpgradeCreate')

const dataFieldParse: readonly FieldParse<GrantUpgradeCreateModuleData>[] = [
  ['UpgradeToGrant', INI.parseAsciiString, null, 'm_upgradeName'],
  ['ExemptStatus', ObjectStatusMaskType.parseFromINI, null, 'm_exemptStatus'],
  [null, null, null, 0],
]

export class GrantUpgradeCreateModuleData extends CreateModuleData {
  /** name of the upgrade to be granted. */
  m_upgradeName: string = ''
  /** do not execute if this status is set in the object */
  m_exemptStatus: ObjectStatusMaskType = new ObjectStatusMaskType()

  static override buildFieldParse(p: MultiIniFieldParse): void {
    CreateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** The GrantUpgrade create module */
export class GrantUpgradeCreate extends CreateModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new GrantUpgradeCreate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getGrantUpgradeCreateModuleData(): GrantUpgradeCreateModuleData { return this.getModuleData() as GrantUpgradeCreateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new GrantUpgradeCreateModuleData()
    if (ini) ini.initFromINIMultiProc(data, GrantUpgradeCreateModuleData.buildFieldParse)
    return data
  }

  override onCreate(): void {
    // The reference returns here while a saved game is loaded. The original does not: a player's upgrade then goes to the neutral player, who owns each object until its data is read.
    const exemptStatus = this.getGrantUpgradeCreateModuleData().m_exemptStatus
    const currentStatus = this.getObject()!.getStatusBits()
    if (exemptStatus.test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) {
      if (!currentStatus.test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) {
        const upgradeTemplate = G.TheUpgradeCenter!.findUpgrade(this.getGrantUpgradeCreateModuleData().m_upgradeName)
        if (!upgradeTemplate) return

        const player = this.getObject()!.getControllingPlayer()
        if (upgradeTemplate.getUpgradeType() === UpgradeType.UPGRADE_TYPE_PLAYER) {
          // get the player
          player!.addUpgrade(upgradeTemplate, UpgradeStatusType.UPGRADE_STATUS_COMPLETE)
        } else {
          this.getObject()!.giveUpgrade(upgradeTemplate)
        }

        player!.getAcademyStats()!.recordUpgrade(upgradeTemplate, true)
      }
    }
  }

  override onBuildComplete(): void {
    if (!this.shouldDoOnBuildComplete()) return

    super.onBuildComplete() // extend

    const upgradeTemplate = G.TheUpgradeCenter!.findUpgrade(this.getGrantUpgradeCreateModuleData().m_upgradeName)
    if (!upgradeTemplate) return

    if (upgradeTemplate.getUpgradeType() === UpgradeType.UPGRADE_TYPE_PLAYER) {
      // get the player
      const player = this.getObject()!.getControllingPlayer()
      player!.addUpgrade(upgradeTemplate, UpgradeStatusType.UPGRADE_STATUS_COMPLETE)
    } else {
      this.getObject()!.giveUpgrade(upgradeTemplate)
    }
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  /** Version Info: 1: Initial version */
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
