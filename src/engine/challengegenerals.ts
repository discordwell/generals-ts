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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/ChallengeGenerals.h. Take this line away when the file is translated.

import { type FieldParse, GameDifficulty, INI, Image, blank, untranslated } from './all.ts'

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
  constructor() {  }
  isStartingEnabled(): boolean { return untranslated('GeneralPersona::isStartingEnabled') }
  getBioName(): string { return untranslated('GeneralPersona::getBioName') }
  getBioDOB(): string { return untranslated('GeneralPersona::getBioDOB') }
  getBioBirthplace(): string { return untranslated('GeneralPersona::getBioBirthplace') }
  getBioStrategy(): string { return untranslated('GeneralPersona::getBioStrategy') }
  getBioRank(): string { return untranslated('GeneralPersona::getBioRank') }
  getBioClassNumber(): string { return untranslated('GeneralPersona::getBioClassNumber') }
  getBioBranch(): string { return untranslated('GeneralPersona::getBioBranch') }
  getBioPortraitSmall(): Image | null { return untranslated('GeneralPersona::getBioPortraitSmall') }
  getBioPortraitLarge(): Image | null { return untranslated('GeneralPersona::getBioPortraitLarge') }
  getPortraitMovieLeftName(): string { return untranslated('GeneralPersona::getPortraitMovieLeftName') }
  getPortraitMovieRightName(): string { return untranslated('GeneralPersona::getPortraitMovieRightName') }
  getCampaign(): string { return untranslated('GeneralPersona::getCampaign') }
  getPlayerTemplateName(): string { return untranslated('GeneralPersona::getPlayerTemplateName') }
  getImageDefeated(): Image | null { return untranslated('GeneralPersona::getImageDefeated') }
  getImageVictorious(): Image | null { return untranslated('GeneralPersona::getImageVictorious') }
  getStringDefeated(): string { return untranslated('GeneralPersona::getStringDefeated') }
  getStringVictorious(): string { return untranslated('GeneralPersona::getStringVictorious') }
  getSelectionSound(): string { return untranslated('GeneralPersona::getSelectionSound') }
  getRandomTauntSound(): string { return untranslated('GeneralPersona::getRandomTauntSound') }
  getWinSound(): string { return untranslated('GeneralPersona::getWinSound') }
  getLossSound(): string { return untranslated('GeneralPersona::getLossSound') }
  getPreviewSound(): string { return untranslated('GeneralPersona::getPreviewSound') }
  getNameSound(): string { return untranslated('GeneralPersona::getNameSound') }
}

export class ChallengeGenerals {
  m_position: (GeneralPersona)[] = Array.from({ length: 12 }, () => blank(() => new GeneralPersona()))
  m_PlayerTemplateNum: number = 0
  m_currentDifficulty: GameDifficulty = 0 as GameDifficulty
  static s_fieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  constructor() {  }
  static parseGeneralPersona(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('ChallengeGenerals::parseGeneralPersona') }
  destroy(): void { return untranslated('ChallengeGenerals::~ChallengeGenerals') }
  init(): void { return untranslated('ChallengeGenerals::init') }
  getChallengeGenerals(): GeneralPersona | null { return untranslated('ChallengeGenerals::getChallengeGenerals') }
  getFieldParse(): FieldParse | null { return untranslated('ChallengeGenerals::getFieldParse') }
  getPlayerGeneralByCampaignName(name: string): GeneralPersona | null { return untranslated('ChallengeGenerals::getPlayerGeneralByCampaignName') }
  getGeneralByGeneralName(name: string): GeneralPersona | null { return untranslated('ChallengeGenerals::getGeneralByGeneralName') }
  getGeneralByTemplateName(name: string): GeneralPersona | null { return untranslated('ChallengeGenerals::getGeneralByTemplateName') }
  setCurrentPlayerTemplateNum(playerTemplateNum: number): void { return untranslated('ChallengeGenerals::setCurrentPlayerTemplateNum') }
  getCurrentPlayerTemplateNum(): number { return untranslated('ChallengeGenerals::getCurrentPlayerTemplateNum') }
  setCurrentDifficulty(diff: GameDifficulty): void { return untranslated('ChallengeGenerals::setCurrentDifficulty') }
  getCurrentDifficulty(): GameDifficulty { return untranslated('ChallengeGenerals::getCurrentDifficulty') }
}

export function createChallengeGenerals(): ChallengeGenerals | null { return untranslated('createChallengeGenerals') }
