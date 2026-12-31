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

// Translated to TypeScript and changed: PlayerTemplate.h and PlayerTemplate.cpp.

import {
  type FieldParse, G, Handicap, INI, type Image, KEYNAME, MAX_MP_STARTING_UNITS, Money, NAMEKEY, NameKeyType, RGBColor, type Ref, type ScienceType, StaticNameKey, SubsystemInterface,
  TheVeterancyNames, type VeterancyLevel, compareNoCase, ref, theTypeTable,
} from './all.ts'

export class PlayerTemplate {
  m_nameKey: NameKeyType = NameKeyType.NAMEKEY_INVALID
  m_displayName: string = ''
  m_side: string = ''
  m_baseSide: string = ''
  /** initial baseline for Player capabilities */
  m_handicap: Handicap = new Handicap()
  /** starting credits, if any */
  m_money: Money = new Money()
  m_preferredColor: RGBColor = new RGBColor()
  /** template name of our multiplayer start building (con yard, i'd expect) */
  m_startingBuilding: string = ''
  /** template names of our multiplayer start units */
  m_startingUnits: string[] = Array.from({ length: MAX_MP_STARTING_UNITS }, () => '')
  m_productionCostChanges: Map<NameKeyType, number> = new Map()
  m_productionTimeChanges: Map<NameKeyType, number> = new Map()
  m_productionVeterancyLevels: Map<NameKeyType, VeterancyLevel> = new Map()
  /** sciences that this Player will always know */
  m_intrinsicSciences: ScienceType[] = []
  m_purchaseScienceCommandSetRank1: string = ''
  m_purchaseScienceCommandSetRank3: string = ''
  m_purchaseScienceCommandSetRank8: string = ''
  m_specialPowerShortcutCommandSet: string = ''
  m_specialPowerShortcutWinName: string = ''
  m_specialPowerShortcutButtonCount: number = 0
  m_loadScreenMusic: string = ''
  m_scoreScreenMusic: string = ''
  m_tooltip: string = ''
  m_observer: boolean = false
  m_playableSide: boolean = false
  /** Faction existed in the original Generals */
  m_oldFaction: boolean = false
  m_intrinsicSPP: number = 0
  m_scoreScreenImage: string = ''
  m_loadScreenImage: string = ''
  m_headWaterMark: string = ''
  m_flagWaterMark: string = ''
  m_enabledImage: string = ''
  m_sideIconImage: string = ''
  m_generalImage: string = ''
  m_beaconTemplate: string = ''
  m_strGeneralFeatures: string = ''
  m_strMedallionNormal: string = ''
  m_strMedallionHilite: string = ''
  m_strMedallionSelected: string = ''

  setNameKey(namekey: NameKeyType): void { this.m_nameKey = namekey }

  getNameKey(): NameKeyType { return this.m_nameKey }
  getName(): string { return KEYNAME(this.m_nameKey) }

  getDisplayName(): string { return this.m_displayName }

  getSide(): string { return this.m_side }
  getBaseSide(): string { return this.m_baseSide }

  /** return the tech tree for the player. */
  getHandicap(): Handicap | null { return this.m_handicap }

  /** return the money for the player. */
  getMoney(): Money | null { return this.m_money }

  getPreferredColor(): RGBColor | null { return this.m_preferredColor }

  getStartingBuilding(): string { return this.m_startingBuilding }
  getStartingUnit(i: number): string {
    if (i < 0 || i >= MAX_MP_STARTING_UNITS) return ''

    return this.m_startingUnits[i]!
  }

  getProductionCostChanges(): Map<NameKeyType, number> { return this.m_productionCostChanges }
  getProductionTimeChanges(): Map<NameKeyType, number> { return this.m_productionTimeChanges }
  getProductionVeterancyLevels(): Map<NameKeyType, VeterancyLevel> { return this.m_productionVeterancyLevels }
  isObserver(): boolean { return this.m_observer }
  isPlayableSide(): boolean { return this.m_playableSide }

  getScoreScreen(): string { return this.m_scoreScreenImage }
  getLoadScreen(): string { return this.m_loadScreenImage }
  getBeaconTemplate(): string { return this.m_beaconTemplate }

  getHeadWaterMarkImage(): Image | null { return G.TheMappedImageCollection!.findImageByName(this.m_headWaterMark) }
  getFlagWaterMarkImage(): Image | null { return G.TheMappedImageCollection!.findImageByName(this.m_flagWaterMark) }
  getSideIconImage(): Image | null { return G.TheMappedImageCollection!.findImageByName(this.m_sideIconImage) }
  getGeneralImage(): Image | null { return G.TheMappedImageCollection!.findImageByName(this.m_generalImage) }
  getEnabledImage(): Image | null { return G.TheMappedImageCollection!.findImageByName(this.m_enabledImage) }
  getTooltip(): string { return this.m_tooltip }
  getGeneralFeatures(): string { return this.m_strGeneralFeatures }

  getMedallionNormal(): string { return this.m_strMedallionNormal }
  getMedallionHilite(): string { return this.m_strMedallionHilite }
  getMedallionSelected(): string { return this.m_strMedallionSelected }

  getIntrinsicSciences(): ScienceType[] { return this.m_intrinsicSciences }
  getIntrinsicSciencePurchasePoints(): number { return this.m_intrinsicSPP }
  getPurchaseScienceCommandSetRank1(): string { return this.m_purchaseScienceCommandSetRank1 }
  getPurchaseScienceCommandSetRank3(): string { return this.m_purchaseScienceCommandSetRank3 }
  getPurchaseScienceCommandSetRank8(): string { return this.m_purchaseScienceCommandSetRank8 }

  getSpecialPowerShortcutCommandSet(): string { return this.m_specialPowerShortcutCommandSet }
  getSpecialPowerShortcutWinName(): string { return this.m_specialPowerShortcutWinName }
  getSpecialPowerShortcutButtonCount(): number { return this.m_specialPowerShortcutButtonCount }

  getLoadScreenMusic(): string { return this.m_loadScreenMusic }
  getScoreScreenMusic(): string { return this.m_scoreScreenMusic }

  isOldFaction(): boolean { return this.m_oldFaction }

  static getFieldParse(): readonly FieldParse<PlayerTemplate>[] { return TheFieldParseTable }

  /** This is is a Template, and a percent change to the cost of producing it. */
  static parseProductionCostChange(ini: INI, self: PlayerTemplate): void {
    const buildTemplateKey = NAMEKEY(ini.getNextToken())
    const percentChange = INI.scanPercentToReal(ini.getNextToken())

    self.m_productionCostChanges.set(buildTemplateKey, percentChange)
  }

  static parseProductionTimeChange(ini: INI, self: PlayerTemplate): void {
    const buildTemplateKey = NAMEKEY(ini.getNextToken())
    const percentChange = INI.scanPercentToReal(ini.getNextToken())

    self.m_productionTimeChanges.set(buildTemplateKey, percentChange)
  }

  /** Format is ThingTemplatename VeterancyName */
  static parseProductionVeterancyLevel(ini: INI, self: PlayerTemplate): void {
    const buildTemplateKey = NAMEKEY(ini.getNextToken())

    const startLevel = INI.scanIndexList(ini.getNextToken(), TheVeterancyNames) as VeterancyLevel
    self.m_productionVeterancyLevels.set(buildTemplateKey, startLevel)
  }

  /**
   * Parse integer money and put it into m_money.
   * The original deposits it, which asks ThePlayerList and so ends the program: that list is made later. The reference sets the amount, and so does this.
   */
  static parseStartMoney(ini: INI, instance: PlayerTemplate, store: Ref<Money>): void {
    const money = ref(0)

    // parse the money as a regular "FIELD = <integer>"
    INI.parseInt(ini, instance, money, null)

    const theMoney = store.value
    theMoney.init()
    theMoney.m_money = money.value >>> 0
  }
}

const TheFieldParseTable: readonly FieldParse<PlayerTemplate>[] = [
  ['Side', INI.parseAsciiString, null, 'm_side'],
  ['BaseSide', INI.parseAsciiString, null, 'm_baseSide'],
  ['PlayableSide', INI.parseBool, null, 'm_playableSide'],
  ['DisplayName', INI.parseAndTranslateLabel, null, 'm_displayName'],
  ['StartMoney', PlayerTemplate.parseStartMoney, null, 'm_money'],
  ['PreferredColor', INI.parseRGBColor, null, 'm_preferredColor'],
  ['StartingBuilding', INI.parseAsciiString, null, 'm_startingBuilding'],
  ['StartingUnit0', INI.parseAsciiString, null, 'm_startingUnits.0'],
  ['StartingUnit1', INI.parseAsciiString, null, 'm_startingUnits.1'],
  ['StartingUnit2', INI.parseAsciiString, null, 'm_startingUnits.2'],
  ['StartingUnit3', INI.parseAsciiString, null, 'm_startingUnits.3'],
  ['StartingUnit4', INI.parseAsciiString, null, 'm_startingUnits.4'],
  ['StartingUnit5', INI.parseAsciiString, null, 'm_startingUnits.5'],
  ['StartingUnit6', INI.parseAsciiString, null, 'm_startingUnits.6'],
  ['StartingUnit7', INI.parseAsciiString, null, 'm_startingUnits.7'],
  ['StartingUnit8', INI.parseAsciiString, null, 'm_startingUnits.8'],
  ['StartingUnit9', INI.parseAsciiString, null, 'm_startingUnits.9'],
  ['ProductionCostChange', PlayerTemplate.parseProductionCostChange, null, 0],
  ['ProductionTimeChange', PlayerTemplate.parseProductionTimeChange, null, 0],
  ['ProductionVeterancyLevel', PlayerTemplate.parseProductionVeterancyLevel, null, 0],
  ['IntrinsicSciences', INI.parseScienceVector, null, 'm_intrinsicSciences'],
  ['PurchaseScienceCommandSetRank1', INI.parseAsciiString, null, 'm_purchaseScienceCommandSetRank1'],
  ['PurchaseScienceCommandSetRank3', INI.parseAsciiString, null, 'm_purchaseScienceCommandSetRank3'],
  ['PurchaseScienceCommandSetRank8', INI.parseAsciiString, null, 'm_purchaseScienceCommandSetRank8'],
  ['SpecialPowerShortcutCommandSet', INI.parseAsciiString, null, 'm_specialPowerShortcutCommandSet'],
  ['SpecialPowerShortcutWinName', INI.parseAsciiString, null, 'm_specialPowerShortcutWinName'],
  ['SpecialPowerShortcutButtonCount', INI.parseInt, null, 'm_specialPowerShortcutButtonCount'],
  ['IsObserver', INI.parseBool, null, 'm_observer'],
  ['OldFaction', INI.parseBool, null, 'm_oldFaction'],
  ['IntrinsicSciencePurchasePoints', INI.parseInt, null, 'm_intrinsicSPP'],
  ['ScoreScreenImage', INI.parseAsciiString, null, 'm_scoreScreenImage'],
  ['LoadScreenImage', INI.parseAsciiString, null, 'm_loadScreenImage'],
  ['LoadScreenMusic', INI.parseAsciiString, null, 'm_loadScreenMusic'],
  ['ScoreScreenMusic', INI.parseAsciiString, null, 'm_scoreScreenMusic'],
  ['HeadWaterMark', INI.parseAsciiString, null, 'm_headWaterMark'],
  ['FlagWaterMark', INI.parseAsciiString, null, 'm_flagWaterMark'],
  ['EnabledImage', INI.parseAsciiString, null, 'm_enabledImage'],
  ['SideIconImage', INI.parseAsciiString, null, 'm_sideIconImage'],
  ['GeneralImage', INI.parseAsciiString, null, 'm_generalImage'],
  ['BeaconName', INI.parseAsciiString, null, 'm_beaconTemplate'],
  ['ArmyTooltip', INI.parseAsciiString, null, 'm_tooltip'],
  ['Features', INI.parseAsciiString, null, 'm_strGeneralFeatures'],
  ['MedallionRegular', INI.parseAsciiString, null, 'm_strMedallionNormal'],
  ['MedallionHilite', INI.parseAsciiString, null, 'm_strMedallionHilite'],
  ['MedallionSelect', INI.parseAsciiString, null, 'm_strMedallionSelected'],
  [null, null, null, 0],
]

/** Factions of old maps. The first of each line stands for the others. */
const oldFactions = [
  ['FactionAmerica', 'FactionAmericaChooseAGeneral', 'FactionAmericaTankCommand', 'FactionAmericaSpecialForces', 'FactionAmericaAirForce'],
  ['FactionChina', 'FactionChinaChooseAGeneral', 'FactionChinaRedArmy', 'FactionChinaSpecialWeapons', 'FactionChinaSecretPolice'],
  ['FactionGLA', 'FactionGLAChooseAGeneral', 'FactionGLATerrorCell', 'FactionGLABiowarCommand', 'FactionGLAWarlordCommand'],
].map(names => names.map(name => new StaticNameKey(name)))

/** This is a singleton class that maintains the list of PlayerTemplates. */
export class PlayerTemplateStore extends SubsystemInterface {
  m_playerTemplates: PlayerTemplate[] = []

  override destroy(): void { super.destroy() }

  override init(): void {
    this.m_playerTemplates.length = 0
  }

  /** don't reset this list here; we want to retain this info. */
  override reset(): void {}

  override update(): void {}

  getPlayerTemplateCount(): number { return this.m_playerTemplates.length }

  getTemplateNumByName(name: string): number {
    for (let num = 0; num < this.m_playerTemplates.length; num++) {
      if (compareNoCase(this.m_playerTemplates[num]!.getName(), name) === 0) return num
    }
    return -1
  }

  findPlayerTemplate(namekey: NameKeyType): PlayerTemplate | null {
    // begin ugly, hokey code to quietly load old maps...
    // All of these names get their numbers at the first call, in this order.
    for (const faction of oldFactions) for (const name of faction) name.key()

    for (const faction of oldFactions) {
      if (faction.some(name => name.key() === namekey)) {
        namekey = faction[0]!.key()
        break
      }
    }
    // end ugly, hokey code to quietly load old maps...

    for (const it of this.m_playerTemplates) {
      if (it.getNameKey() === namekey) return it
    }
    return null
  }

  getNthPlayerTemplate(i: number): PlayerTemplate | null {
    if (i >= 0 && i < this.m_playerTemplates.length) return this.m_playerTemplates[i]!

    return null
  }

  /** Adds all the sides found in all the templates to outStringList, each once. */
  getAllSideStrings(outStringList: string[] | null): void {
    if (!outStringList) return

    const tmpList: string[] = []

    const numTemplates = this.getPlayerTemplateCount()
    for (let i = 0; i < numTemplates; ++i) {
      const pt = this.getNthPlayerTemplate(i)
      // Sanity
      if (!pt) continue

      if (!tmpList.includes(pt.getSide())) tmpList.push(pt.getSide())
    }

    outStringList.push(...tmpList)
  }

  /** Also INI::parsePlayerTemplateDefinition. */
  static parsePlayerTemplateDefinition(ini: INI): void {
    const c = ini.getNextToken()
    const namekey = NAMEKEY(c)

    const pt = G.ThePlayerTemplateStore!.findPlayerTemplate(namekey)
    if (pt) {
      ini.initFromINI(pt, PlayerTemplate.getFieldParse())
      pt.setNameKey(namekey)
    } else {
      const npt = new PlayerTemplate()
      ini.initFromINI(npt, PlayerTemplate.getFieldParse())
      npt.setNameKey(namekey)
      G.ThePlayerTemplateStore!.m_playerTemplates.push(npt)
    }
  }
}

theTypeTable.PlayerTemplate = PlayerTemplateStore.parsePlayerTemplateDefinition
