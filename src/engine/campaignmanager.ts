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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/CampaignManager.h. Take this line away when the file is translated.

import { type AudioEventRTS, type FieldParse, GameDifficulty, INI, Snapshot, Xfer, untranslated } from './all.ts'

export class Mission {
  m_name: string = ''
  m_mapName: string = ''
  m_nextMission: string = ''
  m_movieLabel: string = ''
  m_missionObjectivesLabel: (string)[] = Array.from({ length: 5 }, () => '')
  m_briefingVoice: AudioEventRTS = null as unknown as AudioEventRTS
  m_locationNameLabel: string = ''
  m_unitNames: (string)[] = Array.from({ length: 3 }, () => '')
  m_voiceLength: number = 0
  m_generalName: string = ''
  constructor() {  }
  destroy(): void { return untranslated('Mission::~Mission') }
}

export class Campaign {
  m_name: string = ''
  m_firstMission: string = ''
  m_campaignNameLabel: string = ''
  m_missions: (Mission | null)[] = []
  m_finalMovieName: string = ''
  m_isChallengeCampaign: boolean = false
  m_playerFactionName: string = ''
  constructor() {  }
  destroy(): void { return untranslated('Campaign::~Campaign') }
  newMission(name: string): Mission | null { return untranslated('Campaign::newMission') }
  getNextMission(current: Mission | null): Mission | null { return untranslated('Campaign::getNextMission') }
  getMission(missionName: string): Mission | null { return untranslated('Campaign::getMission') }
  getFinalVictoryMovie(): string { return untranslated('Campaign::getFinalVictoryMovie') }
  isChallengeCampaign(): boolean { return untranslated('Campaign::isChallengeCampaign') }
}

export class CampaignManager extends Snapshot {
  static m_campaignFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  m_campaignList: (Campaign | null)[] = []
  m_currentCampaign: Campaign | null = null
  m_currentMission: Mission | null = null
  m_victorious: boolean = false
  m_currentRankPoints: number = 0
  m_difficulty: GameDifficulty = 0 as GameDifficulty
  m_xferChallengeGeneralsPlayerTemplateNum: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('CampaignManager::~CampaignManager') }
  override crc(xfer: Xfer | null): void { return untranslated('CampaignManager::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('CampaignManager::xfer') }
  override loadPostProcess(): void { return untranslated('CampaignManager::loadPostProcess') }
  init(): void { return untranslated('CampaignManager::init') }
  getCurrentCampaign(): Campaign | null { return untranslated('CampaignManager::getCurrentCampaign') }
  getCurrentMission(): Mission | null { return untranslated('CampaignManager::getCurrentMission') }
  gotoNextMission(): Mission | null { return untranslated('CampaignManager::gotoNextMission') }
  setCampaignAndMission(campaign: string, mission: string): void { return untranslated('CampaignManager::setCampaignAndMission') }
  setCampaign(campaign: string): void { return untranslated('CampaignManager::setCampaign') }
  getCurrentMap(): string { return untranslated('CampaignManager::getCurrentMap') }
  getCurrentMissionNumber(): number { return untranslated('CampaignManager::getCurrentMissionNumber') }
  getFieldParse(): FieldParse | null { return untranslated('CampaignManager::getFieldParse') }
  static parseMissionPart(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('CampaignManager::parseMissionPart') }
  newCampaign(name: string): Campaign | null { return untranslated('CampaignManager::newCampaign') }
  isVictorious(): boolean { return untranslated('CampaignManager::isVictorious') }
  SetVictorious(victory: boolean): void { return untranslated('CampaignManager::SetVictorious') }
  setRankPoints(rankPoints: number): void { return untranslated('CampaignManager::setRankPoints') }
  getRankPoints(): number { return untranslated('CampaignManager::getRankPoints') }
  getGameDifficulty(): GameDifficulty { return untranslated('CampaignManager::getGameDifficulty') }
  setGameDifficulty(d: GameDifficulty): void { return untranslated('CampaignManager::setGameDifficulty') }
}
