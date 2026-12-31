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

// Translated to TypeScript and changed: SkirmishBattleHonors.h and SkirmishBattleHonors.cpp.
//
// The two functions at the end stand in the header, and their bodies in PopupPlayerInfo.cpp. They have no text and ResetBattleHonorInsertion is left out: the C++ no longer adds the text.

import {
  BATTLE_HONOR_AIR_WING, BATTLE_HONOR_APOCALYPSE, BATTLE_HONOR_BATTLE_TANK, BATTLE_HONOR_BLITZ10, BATTLE_HONOR_BLITZ5, BATTLE_HONOR_CAMPAIGN_CHINA, BATTLE_HONOR_CAMPAIGN_GLA,
  BATTLE_HONOR_CAMPAIGN_USA, BATTLE_HONOR_CHALLENGE, BATTLE_HONOR_CHALLENGE_MODE, BATTLE_HONOR_DOMINATION, BATTLE_HONOR_DOMINATION_ONLINE, BATTLE_HONOR_ENDURANCE, BATTLE_HONOR_FAIR_PLAY,
  BATTLE_HONOR_GLOBAL_GENERAL, BATTLE_HONOR_LOYALTY_CHINA, BATTLE_HONOR_LOYALTY_GLA, BATTLE_HONOR_LOYALTY_USA, BATTLE_HONOR_NOT_GAINED, BATTLE_HONOR_OFFICERSCLUB, BATTLE_HONOR_STREAK,
  BATTLE_HONOR_STREAK_ONLINE, BATTLE_HONOR_ULTIMATE, G, GadgetListBoxAddEntryImage_GameWindow_Image_Int_Int_Int_Int_Bool_Color, GadgetListBoxGetEntryBasedOnXY, GadgetListBoxGetItemData,
  GadgetListBoxGetNumColumns, GadgetListBoxSetItemData, type GameDifficulty, GameMakeColor, type GameWindow, HILONGTOSHORT, type Image, LOLONGTOSHORT, MAX_BATTLE_HONOR_IMAGE_HEIGHT,
  MAX_BATTLE_HONOR_IMAGE_WIDTH, type Ref, UserPreferences, type WinInstanceData, ref, toInt, RTS,
} from './all.ts'

const fround = Math.fround

/** Of the reference: the key has backslashes, whatever the map's path has. */
const getEnduranceMedalKey = (mapName: string, difficulty: number): string => `${mapName.replaceAll('/', '\\')}_${difficulty}`

/** Saving/Loading of skirmish battle honors info */
export class SkirmishBattleHonors extends UserPreferences {
  constructor() {
    super()
    this.load('SkirmishStats.ini')
  }

  setWins(val: number): void { this.setInt('Wins', val) }
  getWins(): number { return this.getInt('Wins', 0) }

  setLosses(val: number): void { this.setInt('Losses', val) }
  getLosses(): number { return this.getInt('Losses', 0) }

  setWinStreak(val: number): void { this.setInt('WinStreak', val) }
  getWinStreak(): number { return this.getInt('WinStreak', 0) }

  setBestWinStreak(val: number): void { this.setInt('BestWinStreak', val) }
  getBestWinStreak(): number { return this.getInt('BestWinStreak', 0) }

  setChallengeMedals(val: number): void { this.setInt('Challenge', val) }
  getChallengeMedals(): number { return this.getInt('Challenge', 0) }

  setBuiltSCUD(): void { this.setBool('SCUD', true) }
  builtSCUD(): boolean { return this.getBool('SCUD', false) }

  setBuiltParticleCannon(): void { this.setBool('PPC', true) }
  builtParticleCannon(): boolean { return this.getBool('PPC', false) }

  setBuiltNuke(): void { this.setBool('Nuke', true) }
  builtNuke(): boolean { return this.getBool('Nuke', false) }

  setHonors(which: number): void {
    const honors = this.getInt('Honors', 0)
    this.setInt('Honors', honors | which)
  }
  getHonors(): number { return this.getInt('Honors', 0) }

  setEnduranceMedal(mapName: string, difficulty: number, numAIs: number): void { this.setInt(getEnduranceMedalKey(mapName, difficulty), numAIs) }
  getEnduranceMedal(mapName: string, difficulty: number): number { return this.getInt(getEnduranceMedalKey(mapName, difficulty), 0) }

  setLastGeneral(val: string): void { this.setAsciiString('LastHouse', val) }
  getLastGeneral(): string { return this.getAsciiString('LastHouse', '') }

  setNumGamesLoyal(val: number): void { this.setInt('LoyalGames', val) }
  getNumGamesLoyal(): number { return this.getInt('LoyalGames', 0) }

  setUSACampaignComplete(difficulty: GameDifficulty): void { this.setInt(`USACampaign_${difficulty}`, 1) }
  getUSACampaignComplete(difficulty: GameDifficulty): boolean { return this.getInt(`USACampaign_${difficulty}`, 0) !== 0 }

  setCHINACampaignComplete(difficulty: GameDifficulty): void { this.setInt(`CHINACampaign_${difficulty}`, 1) }
  getCHINACampaignComplete(difficulty: GameDifficulty): boolean { return this.getInt(`CHINACampaign_${difficulty}`, 0) !== 0 }

  setGLACampaignComplete(difficulty: GameDifficulty): void { this.setInt(`GLACampaign_${difficulty}`, 1) }
  getGLACampaignComplete(difficulty: GameDifficulty): boolean { return this.getInt(`GLACampaign_${difficulty}`, 0) !== 0 }

  setChallengeCampaignComplete(challenge: number, difficulty: GameDifficulty): void { this.setInt(`ChallengeCampaign${challenge}_${difficulty}`, 1) }
  getChallengeCampaignComplete(challenge: number, difficulty: GameDifficulty): boolean { return this.getInt(`ChallengeCampaign${challenge}_${difficulty}`, 0) !== 0 }
}

const enabledColor = -1
const disabledColor = GameMakeColor(80, 80, 80, 255)

export function InsertBattleHonor(list: GameWindow | null, image: Image | null, enabled: boolean, itemData: number, row: Ref<number>, column: Ref<number>, extra = 0): void {
  const width = toInt(fround((RTS.GENERALS ? 50 : MAX_BATTLE_HONOR_IMAGE_WIDTH) * fround(G.TheDisplay!.getUILayoutWidth() / 800)))
  const height = toInt(fround((RTS.GENERALS ? 51 : MAX_BATTLE_HONOR_IMAGE_HEIGHT) * fround(G.TheDisplay!.getHeight() / 600)))

  if (!enabled) itemData |= BATTLE_HONOR_NOT_GAINED

  GadgetListBoxAddEntryImage_GameWindow_Image_Int_Int_Int_Int_Bool_Color(list, image, row.value, column.value, height, width, true, enabled ? enabledColor : disabledColor)
  GadgetListBoxSetItemData(list, itemData, row.value, column.value)
  GadgetListBoxSetItemData(list, extra, row.value - 1, column.value)

  if (++column.value >= GadgetListBoxGetNumColumns(list)) {
    column.value = 0
    row.value++
  }
}

const honorTooltips: readonly [honor: number, name: string][] = [
  [BATTLE_HONOR_LOYALTY_USA, 'LoyaltyUSA'], [BATTLE_HONOR_LOYALTY_CHINA, 'LoyaltyChina'], [BATTLE_HONOR_LOYALTY_GLA, 'LoyaltyGLA'], [BATTLE_HONOR_BATTLE_TANK, 'BattleTank'],
  [BATTLE_HONOR_AIR_WING, 'AirWing'], [BATTLE_HONOR_ENDURANCE, 'Endurance'], [BATTLE_HONOR_CAMPAIGN_USA, 'CampaignUSA'], [BATTLE_HONOR_CAMPAIGN_CHINA, 'CampaignChina'],
  [BATTLE_HONOR_CAMPAIGN_GLA, 'CampaignGLA'], [BATTLE_HONOR_BLITZ5, 'Blitz5'], [BATTLE_HONOR_BLITZ10, 'Blitz10'], [BATTLE_HONOR_FAIR_PLAY, 'FairPlay'], [BATTLE_HONOR_APOCALYPSE, 'Apocalypse'],
  [BATTLE_HONOR_OFFICERSCLUB, 'OfficersClub'], [BATTLE_HONOR_CHALLENGE_MODE, 'CampaignChallenge'], [BATTLE_HONOR_ULTIMATE, 'Ultimate'], [BATTLE_HONOR_GLOBAL_GENERAL, 'GlobalGeneral'],
  [BATTLE_HONOR_CHALLENGE, 'Challenge'], [BATTLE_HONOR_STREAK, 'Streak'], [BATTLE_HONOR_STREAK_ONLINE, 'Streak'], [BATTLE_HONOR_DOMINATION, 'Domination'],
  [BATTLE_HONOR_DOMINATION_ONLINE, 'Domination'],
]

/** What is added to the name of an honor that comes in steps, or 'Disabled' below the first step. */
const step = (value: number, steps: readonly number[]): string | number => steps.find(least => value >= least) ?? 'Disabled'

function honorTooltip(battleHonor: number, name: string, extraValue: number): string {
  const online = battleHonor & (BATTLE_HONOR_STREAK_ONLINE | BATTLE_HONOR_DOMINATION_ONLINE) ? 'Online' : ''
  let suffix: string | number = ''
  if (battleHonor & BATTLE_HONOR_NOT_GAINED) suffix = RTS.GENERALS && name === 'Streak' ? '3Disabled' : 'Disabled'
  else if (name === 'Streak') suffix = step(extraValue, RTS.GENERALS ? [25, 10, 3] : [1000, 500, 100, 25, 10, 3])
  else if (name === 'Domination') suffix = step(extraValue, [10000, 1000, 500, 100])

  if (suffix === 'Disabled') return `TOOLTIP:BattleHonor${name === 'Blitz10' && !RTS.GENERALS ? 'Blitz' : name}${online}Disabled`
  return `TOOLTIP:BattleHonor${name}${suffix}${online}`
}

export function BattleHonorTooltip(window: GameWindow, instData: WinInstanceData, mouse: number): void {
  const row = ref(0)
  const col = ref(0)
  GadgetListBoxGetEntryBasedOnXY(window, LOLONGTOSHORT(mouse), HILONGTOSHORT(mouse), row, col)

  const nowhere = row.value === -1 || col.value === -1
  const battleHonor = nowhere ? 0 : ((GadgetListBoxGetItemData(window, row.value, col.value) ?? 0) as number)
  if (battleHonor === 0) {
    G.TheMouse!.setCursorTooltip(G.TheGameText!.fetch('TOOLTIP:BattleHonors'))
    return
  }
  const extraValue = (GadgetListBoxGetItemData(window, row.value - 1, col.value) ?? 0) as number

  const honor = honorTooltips.find(([which]) => battleHonor & which)
  if (honor) G.TheMouse!.setCursorTooltip(G.TheGameText!.fetch(honorTooltip(battleHonor, honor[1], extraValue)), -1, null, 1.5)
}
