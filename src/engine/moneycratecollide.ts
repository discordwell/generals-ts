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

// Translated to TypeScript and changed: MoneyCrateCollide.cpp and MoneyCrateCollide.h.

import {
  CrateCollide, CrateCollideModuleData, type FieldParse, G, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, StaticNameKey, type Thing, type UpgradeTemplate, type Xfer, parseUpgradePair, ref,
  type upgradePair,
} from './all.ts'

const nk = new StaticNameKey('MoneyCrateCollide')

/** The static variable of getUpgradedSupplyBoost, undefined until its first use. */
export const MoneyCrateCollideFile = {
  upgradeTemplate: undefined as UpgradeTemplate | null | undefined,
}

const dataFieldParse: readonly FieldParse<MoneyCrateCollideModuleData>[] = [
  ['MoneyProvided', INI.parseUnsignedInt, null, 'm_moneyProvided'],
  ['UpgradedBoost', parseUpgradePair, null, 'm_upgradeBoost'],
  [null, null, null, 0],
]

export class MoneyCrateCollideModuleData extends CrateCollideModuleData {
  m_moneyProvided = 0
  m_upgradeBoost: upgradePair[] = []

  static override buildFieldParse(p: MultiIniFieldParse): void {
    CrateCollideModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** A crate that gives x money to the collider */
export class MoneyCrateCollide extends CrateCollide {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(thing, moduleData) }
  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new MoneyCrateCollide(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getMoneyCrateCollideModuleData(): MoneyCrateCollideModuleData { return this.getModuleData() as MoneyCrateCollideModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new MoneyCrateCollideModuleData()
    if (ini) ini.initFromINIMultiProc(data, MoneyCrateCollideModuleData.buildFieldParse)
    return data
  }

  override executeCrateBehavior(other: Object | null): boolean {
    let money = this.getMoneyCrateCollideModuleData().m_moneyProvided

    money = (money + this.getUpgradedSupplyBoost(other)) >>> 0

    other!.getControllingPlayer()!.getMoney()!.deposit(money)
    other!.getControllingPlayer()!.getScoreKeeper()!.addMoneyEarned(money | 0)

    // Play a crate pickup sound.
    const soundToPlay = G.TheAudio!.getMiscAudio()!.m_crateMoney.clone()
    soundToPlay.setObjectID(other!.getID())
    G.TheAudio!.addAudioEvent(soundToPlay)

    return true
  }

  getUpgradedSupplyBoost(other: Object | null): number {
    const player = other!.getControllingPlayer()
    if (!player) return 0

    // Loop through the upgrade pairs and see if an upgrade is present that adds supply boost
    for (const info of this.getMoneyCrateCollideModuleData().m_upgradeBoost) {
      // A fault of the original: the variable is static, so the first upgrade that any crate looks up stands for all of them.
      if (MoneyCrateCollideFile.upgradeTemplate === undefined) MoneyCrateCollideFile.upgradeTemplate = G.TheUpgradeCenter!.findUpgrade(info.type)
      const upgradeTemplate = MoneyCrateCollideFile.upgradeTemplate
      if (upgradeTemplate && player.hasUpgradeComplete(upgradeTemplate)) return info.amount
    }

    return 0
  }

  override crc(xfer: Xfer | null): void { super.crc(xfer) }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void { super.loadPostProcess() }
}
