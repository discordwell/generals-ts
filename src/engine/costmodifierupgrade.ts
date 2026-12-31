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

// Translated to TypeScript and changed: CostModifierUpgrade.cpp and CostModifierUpgrade.h.

import {
  type FieldParse, INI, KINDOFMASK_NONE, KindOfMaskType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Player, StaticNameKey, type Thing,
  UpgradeModule, UpgradeModuleData, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('CostModifierUpgrade')

export class CostModifierUpgradeModuleData extends UpgradeModuleData {
  m_percentage = 0
  m_kindOf: KindOfMaskType = KINDOFMASK_NONE.clone()

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpgradeModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<CostModifierUpgradeModuleData>[] = [
  ['EffectKindOf', KindOfMaskType.parseFromINI, null, 'm_kindOf'],
  ['Percentage', INI.parsePercentToReal, null, 'm_percentage'],
  [null, null, null, 0],
]

/** Upgrade that modifies the cost by a certain percentage */
export class CostModifierUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new CostModifierUpgrade(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getCostModifierUpgradeModuleData(): CostModifierUpgradeModuleData { return this.getModuleData() as CostModifierUpgradeModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new CostModifierUpgradeModuleData()
    if (ini) ini.initFromINIMultiProc(data, CostModifierUpgradeModuleData.buildFieldParse)
    return data
  }

  override onDelete(): void {
    // if we haven't been upgraded there is nothing to clean up
    if (this.isAlreadyUpgraded() === false) return

    const player = this.getObject()!.getControllingPlayer()
    const data = this.getCostModifierUpgradeModuleData()
    if (player) player.removeKindOfProductionCostChange(data.m_kindOf, data.m_percentage)

    // this upgrade module is now "not upgraded"
    this.setUpgradeExecuted(false)
  }

  override onCapture(oldOwner: Player | null, newOwner: Player | null): void {
    // do nothing if we haven't upgraded yet
    if (this.isAlreadyUpgraded() === false) return

    const data = this.getCostModifierUpgradeModuleData()
    if (oldOwner) {
      oldOwner.removeKindOfProductionCostChange(data.m_kindOf, data.m_percentage)
      this.setUpgradeExecuted(false)
    }
    if (newOwner) {
      newOwner.addKindOfProductionCostChange(data.m_kindOf, data.m_percentage)
      this.setUpgradeExecuted(true)
    }
  }

  override upgradeImplementation(): void {
    const player = this.getObject()!.getControllingPlayer()!

    // update the player with another TypeOfProductionCostChange
    const data = this.getCostModifierUpgradeModuleData()
    player.addKindOfProductionCostChange(data.m_kindOf, data.m_percentage)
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
