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

// Translated to TypeScript and changed: ChallengeGenerals.h and ChallengeGenerals.cpp.

import { type FieldParse, G, GameDifficulty, INI, INILoadType, type Image, NUM_GENERALS, type Ref, compareNoCase, rand, theTypeTable } from './all.ts'

export class GeneralPersona {
  m_bStartsEnabled: boolean = false
  m_strBioName: string = ''
  m_strBioDOB: string = ''
  m_strBioBirthplace: string = ''
  m_strBioStrategy: string = ''
  m_strBioRank: string = ''
  m_strBioBranch: string = ''
  m_strBioClassNumber: string = ''
  m_imageBioPortraitSmall: Image | null = null
  m_imageBioPortraitLarge: Image | null = null
  m_strCampaign: string = ''
  m_strPlayerTemplateName: string = ''
  m_strPortraitMovieLeftName: string = ''
  m_strPortraitMovieRightName: string = ''
  m_imageDefeated: Image | null = null
  m_imageVictorious: Image | null = null
  m_strDefeated: string = ''
  m_strVictorious: string = ''
  m_strSelectionSound: string = ''
  m_strTauntSound1: string = ''
  m_strTauntSound2: string = ''
  m_strTauntSound3: string = ''
  m_strWinSound: string = ''
  m_strLossSound: string = ''
  m_strPreviewSound: string = ''
  m_strNameSound: string = ''

  isStartingEnabled(): boolean { return this.m_bStartsEnabled }
  getBioName(): string { return this.m_strBioName }
  getBioDOB(): string { return this.m_strBioDOB }
  getBioBirthplace(): string { return this.m_strBioBirthplace }
  getBioStrategy(): string { return this.m_strBioStrategy }
  getBioRank(): string { return this.m_strBioRank }
  getBioClassNumber(): string { return this.m_strBioClassNumber }
  getBioBranch(): string { return this.m_strBioBranch }
  getBioPortraitSmall(): Image | null { return this.m_imageBioPortraitSmall }
  getBioPortraitLarge(): Image | null { return this.m_imageBioPortraitLarge }
  getPortraitMovieLeftName(): string { return this.m_strPortraitMovieLeftName }
  getPortraitMovieRightName(): string { return this.m_strPortraitMovieRightName }
  getCampaign(): string { return this.m_strCampaign }
  /** template name, as parsed in from ini */
  getPlayerTemplateName(): string { return this.m_strPlayerTemplateName }
  getImageDefeated(): Image | null { return this.m_imageDefeated }
  getImageVictorious(): Image | null { return this.m_imageVictorious }
  getStringDefeated(): string { return this.m_strDefeated }
  getStringVictorious(): string { return this.m_strVictorious }
  getSelectionSound(): string { return this.m_strSelectionSound }
  getRandomTauntSound(): string {
    switch (rand() % 3) { // don't care about distribution or exactly how random this is
      case 0: return this.m_strTauntSound1
      case 1: return this.m_strTauntSound2
    }
    return this.m_strTauntSound3
  }
  getWinSound(): string { return this.m_strWinSound }
  getLossSound(): string { return this.m_strLossSound }
  getPreviewSound(): string { return this.m_strPreviewSound }
  getNameSound(): string { return this.m_strNameSound }
}

const dataFieldParse: readonly FieldParse<GeneralPersona>[] = [
  ['StartsEnabled', INI.parseBool, null, 'm_bStartsEnabled'],
  ['BioNameString', INI.parseAsciiString, null, 'm_strBioName'],
  ['BioDOBString', INI.parseAsciiString, null, 'm_strBioDOB'],
  ['BioBirthplaceString', INI.parseAsciiString, null, 'm_strBioBirthplace'],
  ['BioStrategyString', INI.parseAsciiString, null, 'm_strBioStrategy'],
  ['BioRankString', INI.parseAsciiString, null, 'm_strBioRank'],
  ['BioBranchString', INI.parseAsciiString, null, 'm_strBioBranch'],
  ['BioClassNumberString', INI.parseAsciiString, null, 'm_strBioClassNumber'],
  ['BioPortraitSmall', INI.parseMappedImage, null, 'm_imageBioPortraitSmall'],
  ['BioPortraitLarge', INI.parseMappedImage, null, 'm_imageBioPortraitLarge'],
  ['Campaign', INI.parseAsciiString, null, 'm_strCampaign'],
  ['PlayerTemplate', INI.parseAsciiString, null, 'm_strPlayerTemplateName'],
  ['PortraitMovieLeftName', INI.parseAsciiString, null, 'm_strPortraitMovieLeftName'],
  ['PortraitMovieRightName', INI.parseAsciiString, null, 'm_strPortraitMovieRightName'],
  ['DefeatedImage', INI.parseMappedImage, null, 'm_imageDefeated'],
  ['VictoriousImage', INI.parseMappedImage, null, 'm_imageVictorious'],
  ['DefeatedString', INI.parseAsciiString, null, 'm_strDefeated'],
  ['VictoriousString', INI.parseAsciiString, null, 'm_strVictorious'],
  ['SelectionSound', INI.parseAsciiString, null, 'm_strSelectionSound'],
  ['TauntSound1', INI.parseAsciiString, null, 'm_strTauntSound1'],
  ['TauntSound2', INI.parseAsciiString, null, 'm_strTauntSound2'],
  ['TauntSound3', INI.parseAsciiString, null, 'm_strTauntSound3'],
  ['WinSound', INI.parseAsciiString, null, 'm_strWinSound'],
  ['LossSound', INI.parseAsciiString, null, 'm_strLossSound'],
  ['PreviewSound', INI.parseAsciiString, null, 'm_strPreviewSound'],
  ['NameSound', INI.parseAsciiString, null, 'm_strNameSound'],
  [null, null, null, 0],
]

/** The data of the Generals' Challenge personas and related GUI. */
export class ChallengeGenerals {
  readonly m_position: readonly GeneralPersona[] = Array.from({ length: NUM_GENERALS }, () => new GeneralPersona())
  /** the template number as ThePlayerTemplateStore has it */
  m_PlayerTemplateNum: number = 0
  /** the last selected game difficulty for the challenge generals. The constructor leaves it as the memory is, 0; MainMenu.cpp sets it before the menu that reads it opens. */
  m_currentDifficulty: GameDifficulty = GameDifficulty.DIFFICULTY_EASY

  static readonly s_fieldParseTable: readonly FieldParse<ChallengeGenerals>[] = [
    ['GeneralPersona0', ChallengeGenerals.parseGeneralPersona, null, 'm_position.0'],
    ['GeneralPersona1', ChallengeGenerals.parseGeneralPersona, null, 'm_position.1'],
    ['GeneralPersona2', ChallengeGenerals.parseGeneralPersona, null, 'm_position.2'],
    ['GeneralPersona3', ChallengeGenerals.parseGeneralPersona, null, 'm_position.3'],
    ['GeneralPersona4', ChallengeGenerals.parseGeneralPersona, null, 'm_position.4'],
    ['GeneralPersona5', ChallengeGenerals.parseGeneralPersona, null, 'm_position.5'],
    ['GeneralPersona6', ChallengeGenerals.parseGeneralPersona, null, 'm_position.6'],
    ['GeneralPersona7', ChallengeGenerals.parseGeneralPersona, null, 'm_position.7'],
    ['GeneralPersona8', ChallengeGenerals.parseGeneralPersona, null, 'm_position.8'],
    ['GeneralPersona9', ChallengeGenerals.parseGeneralPersona, null, 'm_position.9'],
    ['GeneralPersona10', ChallengeGenerals.parseGeneralPersona, null, 'm_position.10'],
    ['GeneralPersona11', ChallengeGenerals.parseGeneralPersona, null, 'm_position.11'],
    [null, null, null, 0],
  ]

  destroy(): void {}

  init(): void {
    const ini = new INI()
    ini.load('Data\\INI\\ChallengeMode.ini', INILoadType.INI_LOAD_OVERWRITE, null)
  }

  static parseGeneralPersona(ini: INI, instance: unknown, store: Ref<GeneralPersona>, userData: unknown): void {
    ini.initFromINI(store.value, dataFieldParse)
  }

  getChallengeGenerals(): readonly GeneralPersona[] { return this.m_position }
  getFieldParse(): readonly FieldParse<ChallengeGenerals>[] { return ChallengeGenerals.s_fieldParseTable }

  getPlayerGeneralByCampaignName(name: string): GeneralPersona | null {
    for (let i = 0; i < NUM_GENERALS; i++) {
      const campaignName = this.m_position[i]!.getCampaign()
      if (compareNoCase(campaignName, name) === 0) return this.m_position[i]!
    }
    return null
  }

  getGeneralByGeneralName(name: string): GeneralPersona | null {
    for (let i = 0; i < NUM_GENERALS; i++) {
      const generalName = this.m_position[i]!.getBioName()
      if (compareNoCase(generalName, name) === 0) return this.m_position[i]!
    }
    return null
  }

  getGeneralByTemplateName(name: string): GeneralPersona | null {
    for (let i = 0; i < NUM_GENERALS; i++) {
      const templateName = this.m_position[i]!.getPlayerTemplateName()
      if (compareNoCase(templateName, name) === 0) return this.m_position[i]!
    }
    return null
  }

  setCurrentPlayerTemplateNum(playerTemplateNum: number): void { this.m_PlayerTemplateNum = playerTemplateNum }
  getCurrentPlayerTemplateNum(): number { return this.m_PlayerTemplateNum }
  setCurrentDifficulty(diff: GameDifficulty): void { this.m_currentDifficulty = diff }
  getCurrentDifficulty(): GameDifficulty { return this.m_currentDifficulty }
}

export function createChallengeGenerals(): ChallengeGenerals {
  return new ChallengeGenerals()
}

/** INI::parseChallengeModeDefinition. Parse Gen Challenge entries */
export function parseChallengeModeDefinition(ini: INI): void {
  if (G.TheChallengeGenerals) {
    ini.initFromINI(G.TheChallengeGenerals, G.TheChallengeGenerals.getFieldParse())
  }
}
theTypeTable.ChallengeGenerals = parseChallengeModeDefinition
