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
// The three functions at the end stand in the header, and their bodies in PopupPlayerInfo.cpp.

import { type GameDifficulty, GameWindow, Image, type Ref, UserPreferences, WinInstanceData, untranslated } from './all.ts'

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

export function ResetBattleHonorInsertion(): void { return untranslated('ResetBattleHonorInsertion') }

export function InsertBattleHonor(list: GameWindow | null, image: Image | null, enabled: boolean, itemData: number, row: Ref<number>, column: Ref<number>, text?: string, extra?: number): void { return untranslated('InsertBattleHonor') }

export function BattleHonorTooltip(window: GameWindow | null, instData: WinInstanceData | null, mouse: number): void { return untranslated('BattleHonorTooltip') }
