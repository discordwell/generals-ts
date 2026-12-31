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

// Translated to TypeScript and changed: AutoDepositUpdate.cpp and AutoDepositUpdate.h.

import {
  CONSTRUCTION_COMPLETE, Coord3D, type FieldParse, G, GameClientRandomValue, GameMakeColor, INI, KindOfType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ObjectStatusTypes, type Player, type Ref, StaticNameKey,
  type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, type UpgradeTemplate, type Xfer, format, ref, refTo, stricmp, toInt, RTS,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('AutoDepositUpdate')

/** The variable that the C++ keeps in getUpgradedSupplyBoost. undefined: nobody has looked for the upgrade yet. */
export const AutoDepositUpdateFile = {
  upgradeTemplate: undefined as UpgradeTemplate | null | undefined,
}

export class upgradePair {
  type: string = ''
  amount: number = 0
}

export function parseUpgradePair(ini: INI, instance: unknown, store: Ref<upgradePair[]>, userData: unknown): void {
  const info = new upgradePair()

  let token = ini.getNextToken(ini.getSepsColon())

  if (stricmp(token, 'UpgradeType') === 0) {
    token = ini.getNextToken(ini.getSepsColon())
    info.type = token
  } else throw new Error('INI_INVALID_DATA')

  token = ini.getNextToken(ini.getSepsColon())
  if (stricmp(token, 'Boost') === 0) info.amount = INI.scanInt(ini.getNextToken(ini.getSepsColon()))
  else throw new Error('INI_INVALID_DATA')

  // Insert the info into the upgrade list
  store.value.push(info)
}

const dataFieldParse: readonly FieldParse<AutoDepositUpdateModuleData>[] = [
  ['DepositTiming', INI.parseDurationUnsignedInt, null, 'm_depositFrame'],
  ['DepositAmount', INI.parseInt, null, 'm_depositAmount'],
  ['InitialCaptureBonus', INI.parseInt, null, 'm_initialCaptureBonus'],
  ['ActualMoney', INI.parseBool, null, 'm_isActualMoney'],
  ['UpgradedBoost', parseUpgradePair, null, 'm_upgradeBoost'],
  [null, null, null, 0],
]

export class AutoDepositUpdateModuleData extends UpdateModuleData {
  m_depositFrame: number = 0
  m_depositAmount: number = 0
  m_initialCaptureBonus: number = 0
  m_isActualMoney: boolean = true
  m_upgradeBoost: upgradePair[] = []

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export class AutoDepositUpdate extends UpdateModule {
  declare m_depositOnFrame: number
  m_awardInitialCaptureBonus: boolean = false
  m_initialized: boolean = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_depositOnFrame = (G.TheGameLogic!.getFrame() + this.getAutoDepositUpdateModuleData().m_depositFrame) >>> 0
  }

  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new AutoDepositUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getAutoDepositUpdateModuleData(): AutoDepositUpdateModuleData { return this.getModuleData() as AutoDepositUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new AutoDepositUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, AutoDepositUpdateModuleData.buildFieldParse)
    return data
  }

  /** Test and award the initial capture bonus */
  awardInitialCaptureBonus(player: Player | null): void {
    const modData = this.getAutoDepositUpdateModuleData()
    this.m_depositOnFrame = (G.TheGameLogic!.getFrame() + modData.m_depositFrame) >>> 0
    if (!player || !this.m_awardInitialCaptureBonus || modData.m_initialCaptureBonus <= 0) return

    player.getMoney()!.deposit(modData.m_initialCaptureBonus)
    player.getScoreKeeper()!.addMoneyEarned(modData.m_initialCaptureBonus)

    // Display cash income floating over the blacklotus
    if (modData.m_initialCaptureBonus > 0) {
      const moneyString = format(G.TheGameText!.fetch('GUI:AddCash'), modData.m_initialCaptureBonus)
      const pos = new Coord3D()
      pos.set(this.getObject()!.getPosition()!)
      pos.z = fround(pos.z + 10) // add a little z to make it show up above the unit.
      const color = player.getPlayerColor() | GameMakeColor(0, 0, 0, 230)
      G.TheInGameUI!.addFloatingText(moneyString, pos, color)
    }

    this.m_awardInitialCaptureBonus = false
  }

  override update(): UpdateSleepTime {
    const modData = this.getAutoDepositUpdateModuleData()
    if (G.TheGameLogic!.getFrame() >= this.m_depositOnFrame) {
      if (!this.m_initialized) {
        // Note - we have to set these in update, because during load the team is set, and we don't want to award initial bonus on load.
        this.m_awardInitialCaptureBonus = true
        this.m_initialized = true
      }
      this.m_depositOnFrame = (G.TheGameLogic!.getFrame() + modData.m_depositFrame) >>> 0

      const owner = this.getObject()!
      if (owner.isNeutralControlled() || modData.m_depositAmount <= 0) return UpdateSleepTime.UPDATE_SLEEP_NONE

      // makes sure that buildings under construction do not get a bonus CCB
      if (owner.getConstructionPercent() !== CONSTRUCTION_COMPLETE) return UpdateSleepTime.UPDATE_SLEEP_NONE

      const moneyAmount = (modData.m_depositAmount + this.getUpgradedSupplyBoost()) | 0

      if (modData.m_isActualMoney) {
        owner.getControllingPlayer()!.getMoney()!.deposit(moneyAmount >>> 0)
        // The score does not count the boost.
        owner.getControllingPlayer()!.getScoreKeeper()!.addMoneyEarned(modData.m_depositAmount)
      }

      let displayMoney = moneyAmount > 0
      if (!RTS.GENERALS && owner.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED)) {
        // OY LOOK!  I AM USING LOCAL PLAYER.  Do not put anything other than TheInGameUI->addFloatingText in the block this controls!!!
        if (!owner.isLocallyControlled() && !owner.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED)) displayMoney = false
      }

      if (displayMoney) {
        // OY LOOK!  I AM USING LOCAL PLAYER.  Do not put anything other than TheInGameUI->addFloatingText in the block this controls!!!
        const moneyString = format(G.TheGameText!.fetch('GUI:AddCash'), moneyAmount)
        const pos = new Coord3D()
        pos.set(owner.getPosition()!)
        pos.z = fround(pos.z + 10) // add a little z to make it show up above the unit.

        if (!RTS.GENERALS && owner.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
          const width = fround(owner.getGeometryInfo().getMajorRadius() * fround(0.3))
          const depth = fround(owner.getGeometryInfo().getMinorRadius() * fround(0.3))
          // The function takes whole numbers.
          pos.x = fround(pos.x + GameClientRandomValue(toInt(-width), toInt(width)))
          pos.y = fround(pos.y + GameClientRandomValue(toInt(-depth), toInt(depth)))
        }

        const color = owner.getControllingPlayer()!.getPlayerColor() | GameMakeColor(0, 0, 0, 230)
        G.TheInGameUI!.addFloatingText(moneyString, pos, color)
      }
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /**
   * A fault of the C++ that stays: its variable for the upgrade is static, so the first line UpgradedBoost that is ever looked at
   * decides which upgrade counts, for each line, each kind of building and each later game.
   */
  getUpgradedSupplyBoost(): number {
    const player = this.getObject()!.getControllingPlayer()
    if (!player) return 0

    // Loop through the upgrade pairs and see if an upgrade is present that adds supply boost
    for (const info of this.getAutoDepositUpdateModuleData().m_upgradeBoost) {
      // Check if the player has the desired upgrade. If so return the boost
      if (AutoDepositUpdateFile.upgradeTemplate === undefined) AutoDepositUpdateFile.upgradeTemplate = G.TheUpgradeCenter!.findUpgrade(info.type)
      const upgradeTemplate = AutoDepositUpdateFile.upgradeTemplate
      if (upgradeTemplate && player.hasUpgradeComplete(upgradeTemplate)) return info.amount
    }

    return 0
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  /** Version 1: the initial version. 2: m_initialized. */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 2
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    // deposit on frame
    xfer!.xferUnsignedInt(refTo(this, 'm_depositOnFrame'))

    // award initial capture bonus
    xfer!.xferBool(refTo(this, 'm_awardInitialCaptureBonus'))
    if (version.value > 1) xfer!.xferBool(refTo(this, 'm_initialized'))
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
