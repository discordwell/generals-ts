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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/SkirmishBattleHonors.h. Take this line away when the file is translated.

import { GameDifficulty, GameWindow, Image, type Ref, UserPreferences, WinInstanceData, untranslated } from './all.ts'

export class SkirmishBattleHonors extends UserPreferences {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UserPreferences>));  }
  override destroy(): void { return untranslated('SkirmishBattleHonors::~SkirmishBattleHonors') }
  setWins(val: number): void { return untranslated('SkirmishBattleHonors::setWins') }
  getWins(): number { return untranslated('SkirmishBattleHonors::getWins') }
  setLosses(val: number): void { return untranslated('SkirmishBattleHonors::setLosses') }
  getLosses(): number { return untranslated('SkirmishBattleHonors::getLosses') }
  setWinStreak(val: number): void { return untranslated('SkirmishBattleHonors::setWinStreak') }
  getWinStreak(): number { return untranslated('SkirmishBattleHonors::getWinStreak') }
  setBestWinStreak(val: number): void { return untranslated('SkirmishBattleHonors::setBestWinStreak') }
  getBestWinStreak(): number { return untranslated('SkirmishBattleHonors::getBestWinStreak') }
  setChallengeMedals(val: number): void { return untranslated('SkirmishBattleHonors::setChallengeMedals') }
  getChallengeMedals(): number { return untranslated('SkirmishBattleHonors::getChallengeMedals') }
  setBuiltSCUD(): void { return untranslated('SkirmishBattleHonors::setBuiltSCUD') }
  builtSCUD(): boolean { return untranslated('SkirmishBattleHonors::builtSCUD') }
  setBuiltParticleCannon(): void { return untranslated('SkirmishBattleHonors::setBuiltParticleCannon') }
  builtParticleCannon(): boolean { return untranslated('SkirmishBattleHonors::builtParticleCannon') }
  setBuiltNuke(): void { return untranslated('SkirmishBattleHonors::setBuiltNuke') }
  builtNuke(): boolean { return untranslated('SkirmishBattleHonors::builtNuke') }
  setHonors(mask: number): void { return untranslated('SkirmishBattleHonors::setHonors') }
  getHonors(): number { return untranslated('SkirmishBattleHonors::getHonors') }
  setEnduranceMedal(mapName: string, difficulty: number, numAIs: number): void { return untranslated('SkirmishBattleHonors::setEnduranceMedal') }
  getEnduranceMedal(mapName: string, difficulty: number): number { return untranslated('SkirmishBattleHonors::getEnduranceMedal') }
  setLastGeneral(val: string): void { return untranslated('SkirmishBattleHonors::setLastGeneral') }
  getLastGeneral(): string { return untranslated('SkirmishBattleHonors::getLastGeneral') }
  setNumGamesLoyal(val: number): void { return untranslated('SkirmishBattleHonors::setNumGamesLoyal') }
  getNumGamesLoyal(): number { return untranslated('SkirmishBattleHonors::getNumGamesLoyal') }
  setUSACampaignComplete(difficulty: GameDifficulty): void { return untranslated('SkirmishBattleHonors::setUSACampaignComplete') }
  getUSACampaignComplete(difficulty: GameDifficulty): boolean { return untranslated('SkirmishBattleHonors::getUSACampaignComplete') }
  setCHINACampaignComplete(difficulty: GameDifficulty): void { return untranslated('SkirmishBattleHonors::setCHINACampaignComplete') }
  getCHINACampaignComplete(difficulty: GameDifficulty): boolean { return untranslated('SkirmishBattleHonors::getCHINACampaignComplete') }
  setGLACampaignComplete(difficulty: GameDifficulty): void { return untranslated('SkirmishBattleHonors::setGLACampaignComplete') }
  getGLACampaignComplete(difficulty: GameDifficulty): boolean { return untranslated('SkirmishBattleHonors::getGLACampaignComplete') }
  setChallengeCampaignComplete(challenge: number, difficulty: GameDifficulty): void { return untranslated('SkirmishBattleHonors::setChallengeCampaignComplete') }
  getChallengeCampaignComplete(challenge: number, difficulty: GameDifficulty): boolean { return untranslated('SkirmishBattleHonors::getChallengeCampaignComplete') }
}

export function ResetBattleHonorInsertion(): void { return untranslated('ResetBattleHonorInsertion') }

export function InsertBattleHonor(list: GameWindow | null, image: Image | null, enabled: boolean, itemData: number, row: Ref<number>, column: Ref<number>, text?: string, extra?: number): void { return untranslated('InsertBattleHonor') }

export function BattleHonorTooltip(window: GameWindow | null, instData: WinInstanceData | null, mouse: number): void { return untranslated('BattleHonorTooltip') }
