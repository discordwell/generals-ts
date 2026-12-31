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

// Translated to TypeScript and changed: CashHackSpecialPower.cpp and CashHackSpecialPower.h.

import {
  Coord3D, type FieldParse, G, GameMakeColor, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, type Ref, ScienceType, SpecialPowerModule,
  SpecialPowerModuleData, StaticNameKey, type Thing, type Xfer, format, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('CashHackSpecialPower')

function parseCashHackUpgradePair(ini: INI, instance: unknown, store: Ref<CashHackSpecialPowerModuleData_Upgrades[]>, userData: unknown): void {
  const up = new CashHackSpecialPowerModuleData_Upgrades()

  INI.parseScience(ini, null, refTo(up, 'm_science'), null)
  INI.parseInt(ini, null, refTo(up, 'm_amountToSteal'), null)

  store.value.push(up)
}

const dataFieldParse: readonly FieldParse<CashHackSpecialPowerModuleData>[] = [
  ['UpgradeMoneyAmount', parseCashHackUpgradePair, null, 'm_upgrades'],
  ['MoneyAmount', INI.parseInt, null, 'm_defaultAmountToSteal'],
  [null, null, null, 0],
]

export class CashHackSpecialPowerModuleData extends SpecialPowerModuleData {
  m_upgrades: CashHackSpecialPowerModuleData_Upgrades[] = []
  /** the amount of money that we will steal */
  m_defaultAmountToSteal: number = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    SpecialPowerModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export class CashHackSpecialPowerModuleData_Upgrades {
  m_science: ScienceType = ScienceType.SCIENCE_INVALID
  m_amountToSteal: number = 0
}

/** The Cash Hack will steal money from an enemy player */
export class CashHackSpecialPower extends SpecialPowerModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new CashHackSpecialPower(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getCashHackSpecialPowerModuleData(): CashHackSpecialPowerModuleData { return this.getModuleData() as CashHackSpecialPowerModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new CashHackSpecialPowerModuleData()
    if (ini) ini.initFromINIMultiProc(data, CashHackSpecialPowerModuleData.buildFieldParse)
    return data
  }

  override doSpecialPowerAtLocation(loc: Coord3D | null, angle: number, commandOptions: number): void {
    // only allowed at objects
  }

  findAmountToSteal(): number {
    const d = this.getCashHackSpecialPowerModuleData()
    const controller = this.getObject()!.getControllingPlayer()
    if (controller !== null) {
      for (const it of d.m_upgrades) {
        if (controller.hasScience(it.m_science)) return it.m_amountToSteal
      }
    }
    return d.m_defaultAmountToSteal
  }

  override doSpecialPowerAtObject(victim: Object | null, commandOptions: number): void {
    if (this.getObject()!.isDisabled()) return

    // sanity
    if (!victim) return

    // call the base class action cause we are *EXTENDING* functionality
    super.doSpecialPowerAtObject(victim, commandOptions)

    const self = this.getObject()!

    // Steal a thousand cash from the other team!
    const targetMoney = victim.getControllingPlayer()!.getMoney()
    const selfMoney = self.getControllingPlayer()!.getMoney()
    if (targetMoney && selfMoney) {
      let cash = targetMoney.countMoney()
      const desiredAmount = this.findAmountToSteal() >>> 0
      // Check to see if they have 1000 cash, otherwise, take the remainder!
      cash = Math.min(desiredAmount, cash)
      if (cash > 0) {
        // Steal the cash
        targetMoney.withdraw(cash)
        selfMoney.deposit(cash)
        self.getControllingPlayer()!.getScoreKeeper()!.addMoneyEarned(cash)

        // Display cash income floating over the blacklotus
        let moneyString = format(G.TheGameText!.fetch('GUI:AddCash'), cash)
        const pos = new Coord3D()
        pos.add(self.getPosition()!)
        pos.z = fround(pos.z + 20) // add a little z to make it show up above the unit.
        G.TheInGameUI!.addFloatingText(moneyString, pos, GameMakeColor(0, 255, 0, 255))

        // Display cash lost floating over the target
        moneyString = format(G.TheGameText!.fetch('GUI:LoseCash'), cash)
        pos.zero()
        pos.add(victim.getPosition()!)
        pos.z = fround(pos.z + 30) // add a little z to make it show up above the unit.
        G.TheInGameUI!.addFloatingText(moneyString, pos, GameMakeColor(255, 0, 0, 255))
      }
    }
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  /** Version 1: Initial version */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
