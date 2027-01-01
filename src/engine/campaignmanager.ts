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

// Translated to TypeScript and changed: CampaignManager.h and CampaignManager.cpp.

import {
  AudioEventRTS, CampaignManager_INVALID_MISSION_NUMBER, type FieldParse, G, GameDifficulty, INI, INILoadType, MAX_DISPLAYED_UNITS, MAX_OBJECTIVE_LINES, type Ref, SkirmishGameInfo, Snapshot, type Xfer,
  XferMode, XferType, ref, refTo, theTypeTable, toLower, RTS,
} from './all.ts'

export class Mission {
  m_name: string = ''
  m_mapName: string = ''
  m_nextMission: string = ''
  m_movieLabel: string = ''
  readonly m_missionObjectivesLabel: string[] = Array.from({ length: MAX_OBJECTIVE_LINES }, () => '')
  readonly m_briefingVoice = new AudioEventRTS()
  m_locationNameLabel: string = ''
  readonly m_unitNames: string[] = Array.from({ length: MAX_DISPLAYED_UNITS }, () => '')
  m_voiceLength: number = 0
  m_generalName: string = ''

  destroy(): void {}
}

/** Not in the C++: a campaign of a pack (docs/campaigns.md) says itself where it goes on, and shows itself what stands before a mission. */
export interface Story {
  /** The mission is won or lost, and all that is in it is still there. */
  ends(isWon: boolean): void
  /** Which one comes now. Null: the campaign is over. */
  next(): Mission | null
  /** Shows what stands before the mission that is current, and calls `begin` when the player has read it. */
  before(begin: () => void): void
}

export class Campaign {
  m_story: Story | null = null
  m_name: string = ''
  m_firstMission: string = ''
  /** campaign name label from string manager */
  m_campaignNameLabel: string = ''
  m_missions: Mission[] = []
  m_finalMovieName: string = ''
  m_isChallengeCampaign: boolean = false
  m_playerFactionName: string = ''

  destroy(): void {
    for (const mission of this.m_missions.splice(0)) mission.destroy()
  }

  getFinalVictoryMovie(): string { return this.m_finalMovieName }

  newMission(name: string): Mission {
    name = toLower(name)
    for (const [it, mission] of this.m_missions.entries()) {
      if (mission.m_name === name) {
        this.m_missions.splice(it, 1)
        mission.destroy()
        break
      }
    }
    const newMission = new Mission()
    newMission.m_name = name
    this.m_missions.push(newMission)
    return newMission
  }

  getMission(missionName: string): Mission | null {
    if (missionName === '') return null
    for (const mission of this.m_missions) {
      if (mission.m_name === missionName) return mission
    }
    return null
  }

  getNextMission(current: Mission | null): Mission | null {
    //if passed a Null pointer, load the first mission
    const name = toLower(current ? current.m_nextMission : this.m_firstMission)
    // we've reached the end of the campaign
    if (name === '') return null
    for (const mission of this.m_missions) {
      if (mission.m_name === name) return mission
    }
    return null
  }

  isChallengeCampaign(): boolean { return this.m_isChallengeCampaign }
}

const myFieldParse: readonly FieldParse<Mission>[] = [
  ['Map', INI.parseAsciiString, null, 'm_mapName'],
  ['NextMission', INI.parseAsciiString, null, 'm_nextMission'],
  ['IntroMovie', INI.parseAsciiString, null, 'm_movieLabel'],
  ['ObjectiveLine0', INI.parseAsciiString, null, 'm_missionObjectivesLabel.0'],
  ['ObjectiveLine1', INI.parseAsciiString, null, 'm_missionObjectivesLabel.1'],
  ['ObjectiveLine2', INI.parseAsciiString, null, 'm_missionObjectivesLabel.2'],
  ['ObjectiveLine3', INI.parseAsciiString, null, 'm_missionObjectivesLabel.3'],
  ['ObjectiveLine4', INI.parseAsciiString, null, 'm_missionObjectivesLabel.4'],
  ['BriefingVoice', INI.parseAudioEventRTS, null, 'm_briefingVoice'],
  ['UnitNames0', INI.parseAsciiString, null, 'm_unitNames.0'],
  ['UnitNames1', INI.parseAsciiString, null, 'm_unitNames.1'],
  ['UnitNames2', INI.parseAsciiString, null, 'm_unitNames.2'],
  ['GeneralName', INI.parseAsciiString, null, 'm_generalName'],
  ['LocationNameLabel', INI.parseAsciiString, null, 'm_locationNameLabel'],
  ['VoiceLength', INI.parseInt, null, 'm_voiceLength'],

  [null, null, null, 0], // keep this last
]

/** The flow of the campaigns are stored up in here! */
export class CampaignManager extends Snapshot {
  /** the parse table */
  static readonly m_campaignFieldParseTable: readonly FieldParse<Campaign>[] = [
    ['Mission', CampaignManager.parseMissionPart, null, 0],
    ['FirstMission', INI.parseAsciiString, null, 'm_firstMission'],
    ['CampaignNameLabel', INI.parseAsciiString, null, 'm_campaignNameLabel'],
    ['FinalVictoryMovie', INI.parseAsciiString, null, 'm_finalMovieName'],
    ['IsChallengeCampaign', INI.parseBool, null, 'm_isChallengeCampaign'],
    ['PlayerFaction', INI.parseAsciiString, null, 'm_playerFactionName'],

    [null, null, null, 0], // keep this last
  ]

  m_campaignList: Campaign[] = []
  m_currentCampaign: Campaign | null = null
  m_currentMission: Mission | null = null
  m_victorious: boolean = false
  m_currentRankPoints: number = 0
  m_difficulty: GameDifficulty = GameDifficulty.DIFFICULTY_NORMAL
  /** Need a place to stick this naughty singleton's important bit. */
  m_xferChallengeGeneralsPlayerTemplateNum: number = 0

  override destroy(): void {
    this.m_currentCampaign = null
    this.m_currentMission = null

    for (const campaign of this.m_campaignList.splice(0)) campaign.destroy()
    super.destroy()
  }

  init(): void {
    const ini = new INI()
    // Read from INI all the CampaignManager
    ini.load('Data\\INI\\Campaign.ini', INILoadType.INI_LOAD_OVERWRITE, null)
  }

  getCurrentCampaign(): Campaign | null { return this.m_currentCampaign }
  getCurrentMission(): Mission | null { return this.m_currentMission }

  /** Set the next mission as the current Mission, and returns a point to it */
  gotoNextMission(): Mission | null {
    if (!this.m_currentCampaign || !this.m_currentMission) return null
    if (this.m_currentCampaign.m_story) return this.m_currentMission = this.m_currentCampaign.m_story.next()
    this.m_currentMission = this.m_currentCampaign.getNextMission(this.m_currentMission)
    return this.m_currentMission
  }

  /** Sets the campaing and Mission we're on */
  setCampaignAndMission(campaign: string, mission: string): void {
    if (mission === '') {
      this.setCampaign(campaign)
      return
    }
    campaign = toLower(campaign)
    for (const camp of this.m_campaignList) {
      if (camp.m_name === campaign) {
        this.m_currentCampaign = camp
        this.m_currentMission = camp.getMission(mission)
        return
      }
    }
  }

  /** sets the campaign and set's it's first mission */
  setCampaign(campaign: string): void {
    campaign = toLower(campaign)
    for (const camp of this.m_campaignList) {
      if (camp.m_name === campaign) {
        this.m_currentCampaign = camp
        this.m_currentMission = camp.getNextMission(null)
        return
      }
    }
    // could not find the mission. we are resetting the missions to nothing.
    this.m_currentCampaign = null
    this.m_currentMission = null
    this.m_currentRankPoints = 0
    this.m_difficulty = GameDifficulty.DIFFICULTY_NORMAL
  }

  /** Get the map located in m_currentMission; */
  getCurrentMap(): string {
    if (!this.m_currentMission) return ''

    return this.m_currentMission.m_mapName
  }

  /** Return the 0 based mission number */
  getCurrentMissionNumber(): number {
    let number: number = CampaignManager_INVALID_MISSION_NUMBER

    if (this.m_currentCampaign) {
      for (const it of this.m_currentCampaign.m_missions) {
        number++
        if (it === this.m_currentMission) return number
      }
    }

    // a mission that is not in the list has the number of the last one
    return number
  }

  getFieldParse(): readonly FieldParse<Campaign>[] { return CampaignManager.m_campaignFieldParseTable }

  /** Parse the Mission Part */
  static parseMissionPart(ini: INI, instance: Campaign, store: Ref<unknown>, userData: unknown): void {
    const name = ini.getNextToken()

    const mission = instance.newMission(name)
    ini.initFromINI(mission, myFieldParse)
  }

  newCampaign(name: string): Campaign {
    name = toLower(name)
    for (const [it, campaign] of this.m_campaignList.entries()) {
      if (campaign.m_name === name) {
        this.m_campaignList.splice(it, 1)
        campaign.destroy()
        break
      }
    }
    const newCampaign = new Campaign()
    newCampaign.m_name = name
    this.m_campaignList.push(newCampaign)
    return newCampaign
  }

  isVictorious(): boolean { return this.m_victorious }
  /** What a script has said. Not in the C++, which sets the flag there. */
  endMission(victory: boolean): void {
    this.SetVictorious(victory)
    this.m_currentCampaign?.m_story?.ends(victory)
  }
  SetVictorious(victory: boolean): void { this.m_victorious = victory }

  setRankPoints(rankPoints: number): void { this.m_currentRankPoints = rankPoints }
  /**
   * All campaign missions, regular and generals' challenge now start each map at rank 0.
   * This is because they weren't designed with rank persistence in mind, and were primarily
   * tested in a debug context, with no notion of previous rank.
   * NOTE: the assumption is being made that this method will never be used for any purpose
   * other than setting initial starting rank on map load, as it is currently.  08/09/03
   */
  getRankPoints(): number { return RTS.GENERALS ? this.m_currentRankPoints : 0 }

  getGameDifficulty(): GameDifficulty { return this.m_difficulty }
  setGameDifficulty(d: GameDifficulty): void { this.m_difficulty = d }

  override crc(xfer: Xfer): void {}

  /**
   * Xfer method
   * Version Info
   * 1: Initial version
   * 2: Added RankPoints Saving
   * 4: Need to have Challenge info in Mission saves as well as normal saves
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = RTS.GENERALS ? 3 : 5
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // current campaign
    const currentCampaign = ref('')
    if (this.m_currentCampaign) currentCampaign.value = this.m_currentCampaign.m_name
    xfer.xferAsciiString(currentCampaign)

    // current mission
    const currentMission = ref('')
    if (this.m_currentMission) currentMission.value = this.m_currentMission.m_name
    xfer.xferAsciiString(currentMission)

    // version 2 and above has rank points!
    if (version.value >= 2) xfer.xferInt(refTo(this, 'm_currentRankPoints'))

    if (version.value >= 3) xfer.xferUser_Ref<number>(refTo(this, 'm_difficulty') as Ref<number>, XferType.Enum)

    // when loading, need to set the current campaign and mission
    if (xfer.getXferMode() === XferMode.XFER_LOAD) this.setCampaignAndMission(currentCampaign.value, currentMission.value)

    if (version.value >= 4) {
      // The saving of SkirmishInfo in GameStateMap is in the "wrong" place, but I can't move it.
      // We need to ensure this is saved in a mission save as well as a normal save.
      // Singletons are bad.  THis is here because a) it is one of two blocks in a Mission Save
      // b) It is not the block that is loaded for every save to get desc's in populating the saveload window.
      // So it is here.  <sob> I've got nowhere else to go!
      const isChallengeCampaign = ref(this.m_currentCampaign ? this.m_currentCampaign.m_isChallengeCampaign : false)
      xfer.xferBool(isChallengeCampaign)

      if (isChallengeCampaign.value) {
        if (G.TheChallengeGameInfo === null) {
          G.TheChallengeGameInfo = new SkirmishGameInfo()
          G.TheChallengeGameInfo.init()
          G.TheChallengeGameInfo.clearSlotList()
          G.TheChallengeGameInfo.reset()
        }
        xfer.xferSnapshot(G.TheChallengeGameInfo)
      } else {
        if (G.TheChallengeGameInfo) {
          G.TheChallengeGameInfo.destroy()
          G.TheChallengeGameInfo = null
        }
      }
    }

    if (version.value >= 5) {
      // Even more singleton goodness. TheChallengeGenerals is not a subsystem, nor even a snapshot.
      // I need to know what side I am for use by The Continue and Play Again buttons.  I can only just
      // reach in and save it here.
      const playerTemplateNum = ref(G.TheChallengeGenerals!.getCurrentPlayerTemplateNum())
      xfer.xferInt(playerTemplateNum)
      this.m_xferChallengeGeneralsPlayerTemplateNum = playerTemplateNum.value
    }
  }

  override loadPostProcess(): void {
    if (G.TheChallengeGenerals === null) return

    G.TheChallengeGenerals.setCurrentPlayerTemplateNum(this.m_xferChallengeGeneralsPlayerTemplateNum)
  }
}

/** INI::parseCampaignDefinition */
export function parseCampaignDefinition(ini: INI): void {
  // read the name
  const name = ini.getNextToken()

  // find existing item if present
  if (!G.TheCampaignManager) return

  // If we have a previously allocated Campaign
  const campaign = G.TheCampaignManager.newCampaign(name)

  // parse the ini definition
  ini.initFromINI(campaign, G.TheCampaignManager.getFieldParse())
}
theTypeTable.Campaign = parseCampaignDefinition
