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

// Translated to TypeScript and changed: SalvageCrateCollide.cpp and SalvageCrateCollide.h.

import {
  ArmorSetType, Coord3D, CrateCollide, CrateCollideModuleData, type FieldParse, G, GameMakeColor, GetGameLogicRandomValue, GetGameLogicRandomValueReal, INI, KindOfType, ModelConditionFlagType,
  type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, StaticNameKey, type Thing, VeterancyLevel, WeaponSetType, type Xfer, format, ref,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('SalvageCrateCollide')

const dataFieldParse: readonly FieldParse<SalvageCrateCollideModuleData>[] = [
  ['WeaponChance', INI.parsePercentToReal, null, 'm_weaponChance'],
  ['LevelChance', INI.parsePercentToReal, null, 'm_levelChance'],
  ['MoneyChance', INI.parsePercentToReal, null, 'm_moneyChance'],
  ['MinMoney', INI.parseInt, null, 'm_minimumMoney'],
  ['MaxMoney', INI.parseInt, null, 'm_maximumMoney'],
  [null, null, null, 0],
]

export class SalvageCrateCollideModuleData extends CrateCollideModuleData {
  /** Chance to get a weapon upgrade, if possible */
  m_weaponChance = 1
  /** Chance to get a level, if weaponChance fails */
  m_levelChance = 0.25
  /** Chance to get money, if weaponChance fails */
  m_moneyChance = 0.75
  /** How much, if we get money */
  m_minimumMoney = 25
  /** How much, if we get money */
  m_maximumMoney = 75

  static override buildFieldParse(p: MultiIniFieldParse): void {
    CrateCollideModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** The salvage system can give a Weaponset bonus, a level, or money. Salvagers create them by killing marked units, and only WeaponSalvagers can get the WeaponSet bonus */
export class SalvageCrateCollide extends CrateCollide {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SalvageCrateCollide(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getSalvageCrateCollideModuleData(): SalvageCrateCollideModuleData { return this.getModuleData() as SalvageCrateCollideModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SalvageCrateCollideModuleData()
    if (ini) ini.initFromINIMultiProc(data, SalvageCrateCollideModuleData.buildFieldParse)
    return data
  }

  override isSalvageCrateCollide(): boolean { return true }

  override isValidToExecute(other: Object | null): boolean {
    if (!super.isValidToExecute(other)) return false

    // Only salvage units can pick up a Salvage crate
    if (!other!.getTemplate()!.isKindOf(KindOfType.KINDOF_SALVAGER)) return false

    return true
  }

  override executeCrateBehavior(other: Object): boolean {
    // No percent chance on this one, if you can get it, you get it.
    if (this.eligibleForArmorSet(other)) {
      this.doArmorSet(other)

      // Play the salvage installation crate pickup sound.
      const soundToPlay = G.TheAudio!.getMiscAudio()!.m_crateSalvage.clone()
      soundToPlay.setObjectID(other.getID())
      G.TheAudio!.addAudioEvent(soundToPlay)
    } else if (this.eligibleForWeaponSet(other) && this.testWeaponChance()) {
      this.doWeaponSet(other)

      // Play the salvage installation crate pickup sound.
      const soundToPlay = G.TheAudio!.getMiscAudio()!.m_crateSalvage.clone()
      soundToPlay.setObjectID(other.getID())
      G.TheAudio!.addAudioEvent(soundToPlay)
    } else if (this.eligibleForLevel(other) && this.testLevelChance()) {
      this.doLevelGain(other)
    } else {
      // just assume the testMoneyChance
      this.doMoney(other)
      const soundToPlay = G.TheAudio!.getMiscAudio()!.m_crateMoney.clone()
      soundToPlay.setObjectID(other.getID())
      G.TheAudio!.addAudioEvent(soundToPlay)
    }

    other.getControllingPlayer()!.getAcademyStats()!.recordSalvageCollected()

    return true
  }

  eligibleForWeaponSet(other: Object | null): boolean {
    if (other === null) return false

    // A kindof marks eligibility, and you must not be fully upgraded
    if (!other.isKindOf(KindOfType.KINDOF_WEAPON_SALVAGER)) return false
    if (other.testWeaponSetFlag(WeaponSetType.WEAPONSET_CRATEUPGRADE_TWO)) return false

    return true
  }

  eligibleForArmorSet(other: Object | null): boolean {
    if (other === null) return false

    // A kindof marks eligibility, and you must not be fully upgraded
    if (!other.isKindOf(KindOfType.KINDOF_ARMOR_SALVAGER)) return false
    if (other.testArmorSetFlag(ArmorSetType.ARMORSET_CRATE_UPGRADE_TWO)) return false

    return true
  }

  eligibleForLevel(other: Object | null): boolean {
    if (other === null) return false

    // Sorry, you are max level
    if (other.getExperienceTracker()!.getVeterancyLevel() === VeterancyLevel.LEVEL_HEROIC) return false

    // Sorry, you can't gain levels
    if (!other.getExperienceTracker()!.isTrainable()) return false

    return true
  }

  testWeaponChance(): boolean {
    const md = this.getSalvageCrateCollideModuleData()
    if (md.m_weaponChance === 1) return true // don't waste a random number for a 100%

    const randomNumber = GetGameLogicRandomValueReal(0, 1)
    if (randomNumber < md.m_weaponChance) return true

    return false
  }

  testLevelChance(): boolean {
    const md = this.getSalvageCrateCollideModuleData()
    if (md.m_levelChance === 1) return true // don't waste a random number for a 100%

    const randomNumber = GetGameLogicRandomValueReal(0, 1)
    if (randomNumber < md.m_levelChance) return true

    return false
  }

  doWeaponSet(other: Object): void {
    if (other.testWeaponSetFlag(WeaponSetType.WEAPONSET_CRATEUPGRADE_ONE)) {
      other.clearWeaponSetFlag(WeaponSetType.WEAPONSET_CRATEUPGRADE_ONE)
      other.setWeaponSetFlag(WeaponSetType.WEAPONSET_CRATEUPGRADE_TWO)
    } else {
      other.setWeaponSetFlag(WeaponSetType.WEAPONSET_CRATEUPGRADE_ONE)
    }
  }

  doArmorSet(other: Object): void {
    if (other.testArmorSetFlag(ArmorSetType.ARMORSET_CRATE_UPGRADE_ONE)) {
      other.clearArmorSetFlag(ArmorSetType.ARMORSET_CRATE_UPGRADE_ONE)
      other.setArmorSetFlag(ArmorSetType.ARMORSET_CRATE_UPGRADE_TWO)

      other.clearAndSetModelConditionState(ModelConditionFlagType.MODELCONDITION_ARMORSET_CRATEUPGRADE_ONE, ModelConditionFlagType.MODELCONDITION_ARMORSET_CRATEUPGRADE_TWO)
    } else {
      other.setArmorSetFlag(ArmorSetType.ARMORSET_CRATE_UPGRADE_ONE)

      other.setModelConditionState(ModelConditionFlagType.MODELCONDITION_ARMORSET_CRATEUPGRADE_ONE)
    }
  }

  doLevelGain(other: Object): void {
    other.getExperienceTracker()!.gainExpForLevel(1)
  }

  doMoney(other: Object): void {
    const md = this.getSalvageCrateCollideModuleData()

    let money: number
    // Random value doesn't like to get a constant range
    if (md.m_minimumMoney !== md.m_maximumMoney) money = GetGameLogicRandomValue(md.m_minimumMoney, md.m_maximumMoney)
    else money = md.m_minimumMoney

    if (money > 0) {
      other.getControllingPlayer()!.getMoney()!.deposit(money)
      other.getControllingPlayer()!.getScoreKeeper()!.addMoneyEarned(money)

      // Display cash income floating over the crate.  Position is me, everything else is them.
      const moneyString = format(G.TheGameText!.fetch('GUI:AddCash'), money)
      const pos = new Coord3D()
      pos.set(this.getObject()!.getPosition()!)
      pos.z = fround(pos.z + 10) // add a little z to make it show up above the unit.
      const color = other.getControllingPlayer()!.getPlayerColor() | GameMakeColor(0, 0, 0, 230)
      G.TheInGameUI!.addFloatingText(moneyString, pos, color)
    }
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
