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

// Translated to TypeScript and changed: Upgrade.h and Upgrade.cpp.

import {
  AcademyClassificationType, AudioEventRTS, type FieldParse, G, INI, type Image, LOGICFRAMES_PER_SECOND, NAMEKEY, NameKeyType, type Player, REAL_TO_INT, Snapshot, SubsystemInterface,
  TheAcademyClassificationTypeNames, TheUpgradeTypeNames, TheVeterancyNames, UpgradeMaskType, UpgradeStatusType, UpgradeType, VeterancyLevel, type Xfer, XferType, ref, refTo,
} from './all.ts'

const fround = Math.fround

export const TEST_UPGRADE_MASK = (m: UpgradeMaskType, index: number): boolean => m.test(index)
export const TEST_UPGRADE_MASK_ANY = (m: UpgradeMaskType, mask: UpgradeMaskType): boolean => m.anyIntersectionWith(mask)
export const TEST_UPGRADE_MASK_MULTI = (m: UpgradeMaskType, mustBeSet: UpgradeMaskType, mustBeClear: UpgradeMaskType): boolean => m.testSetAndClear(mustBeSet, mustBeClear)
export const UPGRADE_MASK_ANY_SET = (m: UpgradeMaskType): boolean => m.any()
export const CLEAR_UPGRADE_MASK = (m: UpgradeMaskType): void => m.clear()
export function SET_ALL_UPGRADE_MASK_BITS(m: UpgradeMaskType): void {
  m.clear()
  m.flip()
}
export const FLIP_UPGRADE_MASK = (m: UpgradeMaskType): void => m.flip()

/** A single upgrade *INSTANCE* */
export class Upgrade extends Snapshot {
  /** template this upgrade instance is based on */
  m_template: UpgradeTemplate | null
  /** status of upgrade */
  m_status: UpgradeStatusType = UpgradeStatusType.UPGRADE_STATUS_INVALID
  m_next: Upgrade | null = null
  m_prev: Upgrade | null = null

  constructor(upgradeTemplate: UpgradeTemplate | null) {
    super()
    this.m_template = upgradeTemplate
  }

  /** get the upgrade template for this instance */
  getTemplate(): UpgradeTemplate | null { return this.m_template }

  getStatus(): UpgradeStatusType { return this.m_status }
  setStatus(status: UpgradeStatusType): void { this.m_status = status }

  friend_setNext(next: Upgrade | null): void { this.m_next = next }
  friend_setPrev(prev: Upgrade | null): void { this.m_prev = prev }
  friend_getNext(): Upgrade | null { return this.m_next }
  friend_getPrev(): Upgrade | null { return this.m_prev }

  override crc(xfer: Xfer): void {}

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // status
    xfer.xferUser_Ref(refTo(this, 'm_status'), XferType.Enum)
  }

  override loadPostProcess(): void {}
}

/** A single upgrade template definition */
export class UpgradeTemplate {
  /** upgrade type (PLAYER or OBJECT) */
  m_type: UpgradeType = UpgradeType.UPGRADE_TYPE_PLAYER
  m_name: string = ''
  m_nameKey: NameKeyType = NameKeyType.NAMEKEY_INVALID
  /** String manager label for UI display name */
  m_displayNameLabel: string = ''
  /** database # for how long it takes to "build" this */
  m_buildTime: number = 0
  /** cost for production */
  m_cost: number = 0
  /** Unique bitmask for this upgrade template */
  readonly m_upgradeMask: UpgradeMaskType = new UpgradeMaskType()
  /** Sound played when upgrade researched. */
  readonly m_researchSound: AudioEventRTS = new AudioEventRTS()
  /** Secondary sound played when upgrade researched. */
  readonly m_unitSpecificSound: AudioEventRTS = new AudioEventRTS()
  /** A value used by the academy to evaluate advice based on what players do. */
  m_academyClassificationType: AcademyClassificationType = AcademyClassificationType.ACT_NONE

  m_next: UpgradeTemplate | null = null
  m_prev: UpgradeTemplate | null = null

  /** "Queue" images to show in the build queue */
  m_buttonImageName: string = ''
  m_buttonImage: Image | null = null

  static readonly m_upgradeFieldParseTable: readonly FieldParse<UpgradeTemplate>[] = [
    ['DisplayName', INI.parseAsciiString, null, 'm_displayNameLabel'],
    ['Type', INI.parseIndexList, TheUpgradeTypeNames, 'm_type'],
    ['BuildTime', INI.parseReal, null, 'm_buildTime'],
    ['BuildCost', INI.parseInt, null, 'm_cost'],
    ['ButtonImage', INI.parseAsciiString, null, 'm_buttonImageName'],
    ['ResearchSound', INI.parseAudioEventRTS, null, 'm_researchSound'],
    ['UnitSpecificSound', INI.parseAudioEventRTS, null, 'm_unitSpecificSound'],
    ['AcademyClassify', INI.parseIndexList, TheAcademyClassificationTypeNames, 'm_academyClassificationType'],
    [null, null, null, 0], // keep this last
  ]

  destroy(): void {}

  /** operator= */
  set(that: UpgradeTemplate): this {
    this.m_type = that.m_type
    this.m_name = that.m_name
    this.m_nameKey = that.m_nameKey
    this.m_displayNameLabel = that.m_displayNameLabel
    this.m_buildTime = that.m_buildTime
    this.m_cost = that.m_cost
    this.m_upgradeMask.assign(that.m_upgradeMask)
    this.m_researchSound.set(that.m_researchSound)
    this.m_unitSpecificSound.set(that.m_unitSpecificSound)
    this.m_academyClassificationType = that.m_academyClassificationType
    this.m_next = that.m_next
    this.m_prev = that.m_prev
    this.m_buttonImageName = that.m_buttonImageName
    this.m_buttonImage = that.m_buttonImage
    return this
  }

  /** Calculate the time it takes (in logic frames) for a player to build this UpgradeTemplate */
  calcTimeToBuild(player: Player | null): number {
    return REAL_TO_INT(fround(this.m_buildTime * LOGICFRAMES_PER_SECOND))
  }

  /** Calculate the cost takes this player to build this upgrade */
  calcCostToBuild(player: Player | null): number {
    return this.m_cost
  }

  setUpgradeName(name: string): void { this.m_name = name }
  getUpgradeName(): string { return this.m_name }
  setUpgradeNameKey(key: NameKeyType): void { this.m_nameKey = key }
  getUpgradeNameKey(): NameKeyType { return this.m_nameKey }
  getDisplayNameLabel(): string { return this.m_displayNameLabel }
  /** The mask itself, as in the reference, and no copy: clone() it before you change it. */
  getUpgradeMask(): UpgradeMaskType { return this.m_upgradeMask }
  getUpgradeType(): UpgradeType { return this.m_type }
  getResearchCompleteSound(): AudioEventRTS { return this.m_researchSound }
  getUnitSpecificSound(): AudioEventRTS { return this.m_unitSpecificSound }
  getAcademyClassificationType(): AcademyClassificationType { return this.m_academyClassificationType }

  cacheButtonImage(): void {
    if (this.m_buttonImageName !== '') {
      this.m_buttonImage = G.TheMappedImageCollection!.findImageByName(this.m_buttonImageName)
      this.m_buttonImageName = '' // we're done with this, so nuke it
    }
  }
  getButtonImage(): Image | null { return this.m_buttonImage }

  getFieldParse(): readonly FieldParse<UpgradeTemplate>[] { return UpgradeTemplate.m_upgradeFieldParseTable }

  // friend access methods for the UpgradeCenter ONLY
  friend_setNext(next: UpgradeTemplate | null): void { this.m_next = next }
  friend_setPrev(prev: UpgradeTemplate | null): void { this.m_prev = prev }
  friend_getNext(): UpgradeTemplate | null { return this.m_next }
  friend_getPrev(): UpgradeTemplate | null { return this.m_prev }
  friend_setUpgradeMask(mask: UpgradeMaskType): void { this.m_upgradeMask.assign(mask) }

  friend_makeVeterancyUpgrade(v: VeterancyLevel): void {
    this.m_type = UpgradeType.UPGRADE_TYPE_OBJECT // veterancy "upgrades" are always per-object, not per-player
    this.m_name = getVetUpgradeName(v)
    this.m_nameKey = G.TheNameKeyGenerator!.nameToKey(this.m_name)
    this.m_displayNameLabel = '' // should never be displayed
    this.m_buildTime = 0
    this.m_cost = 0
  }
}

const getVetUpgradeName = (v: VeterancyLevel): string => `Upgrade_Veterancy_${(TheVeterancyNames as readonly (string | null)[])[v]}`

/** The upgrade center keeps some basic information about the possible upgrades */
export class UpgradeCenter extends SubsystemInterface {
  /** list of all upgrades we can have */
  m_upgradeList: UpgradeTemplate | null = null
  /** Each instantiated UpgradeTemplate will be given a bit as an identifier */
  m_nextTemplateMaskBit: number = 0
  buttonImagesCached: boolean = false

  override destroy(): void {
    // delete all the upgrades loaded from the INI database
    while (this.m_upgradeList) {
      const next: UpgradeTemplate | null = this.m_upgradeList.friend_getNext()
      this.m_upgradeList.destroy()
      this.m_upgradeList = next
    }
    super.destroy()
  }

  override init(): void {
    // name will be overridden by friend_makeVeterancyUpgrade

    // no, there ISN'T an upgrade for LEVEL_REGULAR...

    let up = this.newUpgrade('')
    up.friend_makeVeterancyUpgrade(VeterancyLevel.LEVEL_VETERAN)

    up = this.newUpgrade('')
    up.friend_makeVeterancyUpgrade(VeterancyLevel.LEVEL_ELITE)

    up = this.newUpgrade('')
    up.friend_makeVeterancyUpgrade(VeterancyLevel.LEVEL_HEROIC)
  }

  override reset(): void {
    if (G.TheMappedImageCollection && !this.buttonImagesCached) {
      for (let upgrade = this.m_upgradeList; upgrade; upgrade = upgrade.friend_getNext()) upgrade.cacheButtonImage()
      this.buttonImagesCached = true
    }
  }

  override update(): void {}

  /** Return the first upgrade template */
  firstUpgradeTemplate(): UpgradeTemplate | null {
    return this.m_upgradeList
  }

  findVeterancyUpgrade(level: VeterancyLevel): UpgradeTemplate | null {
    const tmp = getVetUpgradeName(level)
    return this.findUpgrade(tmp)
  }

  /** Find upgrade matching name key */
  findNonConstUpgradeByKey(key: NameKeyType): UpgradeTemplate | null {
    for (let upgrade = this.m_upgradeList; upgrade; upgrade = upgrade.friend_getNext()) if (upgrade.getUpgradeNameKey() === key) return upgrade

    // item not found
    return null
  }

  /** Find upgrade matching name key */
  findUpgradeByKey(key: NameKeyType): UpgradeTemplate | null {
    for (let upgrade = this.m_upgradeList; upgrade; upgrade = upgrade.friend_getNext()) if (upgrade.getUpgradeNameKey() === key) return upgrade

    // item not found
    return null
  }

  /** Find upgrade matching name */
  findUpgrade(name: string): UpgradeTemplate | null {
    return this.findUpgradeByKey(G.TheNameKeyGenerator!.nameToKey(name))
  }

  /** Allocate a new upgrade template */
  newUpgrade(name: string): UpgradeTemplate {
    const newUpgrade = new UpgradeTemplate()

    // copy data from the default upgrade
    const defaultUpgrade = this.findUpgrade('DefaultUpgrade')
    if (defaultUpgrade) newUpgrade.set(defaultUpgrade)

    // assign name and starting data
    newUpgrade.setUpgradeName(name)
    newUpgrade.setUpgradeNameKey(G.TheNameKeyGenerator!.nameToKey(name))

    // Make a unique bitmask for this new template by keeping track of what bits have been assigned
    const newMask = new UpgradeMaskType()
    newMask.set(this.m_nextTemplateMaskBit)
    this.m_nextTemplateMaskBit++
    newUpgrade.friend_setUpgradeMask(newMask)

    // link upgrade
    this.linkUpgrade(newUpgrade)

    // return new upgrade
    return newUpgrade
  }

  /** Link an upgrade to our list */
  linkUpgrade(upgrade: UpgradeTemplate | null): void {
    // sanity
    if (upgrade === null) return

    // link
    upgrade.friend_setPrev(null)
    upgrade.friend_setNext(this.m_upgradeList)
    if (this.m_upgradeList) this.m_upgradeList.friend_setPrev(upgrade)
    this.m_upgradeList = upgrade
  }

  /** Unlink an upgrade from our list */
  unlinkUpgrade(upgrade: UpgradeTemplate | null): void {
    // sanity
    if (upgrade === null) return

    if (upgrade.friend_getNext()) upgrade.friend_getNext()!.friend_setPrev(upgrade.friend_getPrev())
    if (upgrade.friend_getPrev()) upgrade.friend_getPrev()!.friend_setNext(upgrade.friend_getNext())
    else this.m_upgradeList = upgrade.friend_getNext()
  }

  /** does this player have all the necessary things to make this upgrade */
  canAffordUpgrade(player: Player | null, upgradeTemplate: UpgradeTemplate | null, displayReason = false): boolean {
    // sanity
    if (player === null || upgradeTemplate === null) return false

    // money check. The money is an UnsignedInt, so the cost is taken for one as well.
    const money = player.getMoney()!
    if (money.countMoney() < upgradeTemplate.calcCostToBuild(player) >>> 0) {
      // Post reason why we can't make upgrade!
      if (displayReason) G.TheInGameUI!.message_AsciiString('GUI:NotEnoughMoneyToUpgrade')
      return false
    }

    return true // all is well
  }

  /** generate a list of upgrade names for WorldBuilder */
  getUpgradeNames(): string[] {
    const upgradeNames: string[] = []
    for (let upgrade = this.m_upgradeList; upgrade; upgrade = upgrade.friend_getNext()) upgradeNames.push(upgrade.getUpgradeName())
    return upgradeNames
  }

  /** Parse an upgrade definition */
  static parseUpgradeDefinition(ini: INI): void {
    // read the name
    const name = ini.getNextToken()

    // find existing item if present
    let upgrade = G.TheUpgradeCenter!.findNonConstUpgradeByKey(NAMEKEY(name))
    if (upgrade === null) {
      // allocate a new item
      upgrade = G.TheUpgradeCenter!.newUpgrade(name)
    }

    // parse the ini definition
    ini.initFromINI(upgrade, upgrade.getFieldParse())
  }
}
