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

// Translated in part to TypeScript and changed: what LoadScreen.cpp, Diplomacy.cpp and InGameChat.cpp ask of GameSpy, the service behind the games over the internet, which is gone.
// Nobody sets G.TheGameSpyInfo. What is asked without it does here what the C++ does then: BuddyControlSystem and InitBuddyControls of WOLBuddyOverlay.cpp, getQR2HostingStatus and isThreadHosting.
// The rest throws Untranslated: StagingRoomGameInfo.h, PersistentStorageThread.h, PeerDefs.h, RankPointValue.h, PopupPlayerInfo.cpp, WOLLobbyMenu.cpp and WOLBuddyOverlay.cpp.

import { G, GameSlot, type GameWindow, type Image, WindowMsgHandledType, untranslated } from './all.ts'

export class GameSpyGameSlot extends GameSlot {
  m_profileID: number = 0
  getProfileID(): number { return this.m_profileID }
}

/** The key is the number of a player's template. */
export type PerGeneralMap = Map<number, number>

export interface PSPlayerStats {
  id: number
  wins: PerGeneralMap
  losses: PerGeneralMap
  discons: PerGeneralMap
  desyncs: PerGeneralMap
}

export interface GameSpyPSMessageQueueInterface {
  findPlayerStatsByID(id: number): PSPlayerStats
}

export interface GameSpyInfoInterface {
  getLocalProfileID(): number
  didPlayerPreorder(profileID: number): boolean
}

export function CalculateRank(stats: PSPlayerStats): number { return untranslated('CalculateRank') }
export function GetFavoriteSide(stats: PSPlayerStats): number { return untranslated('GetFavoriteSide') }
export function LookupSmallRankImage(side: number, rankPoints: number): Image | null { return untranslated('LookupSmallRankImage') }
export function GetAdditionalDisconnectsFromUserFile(playerID: number): number { return untranslated('GetAdditionalDisconnectsFromUserFile') }

export function InitBuddyControls(type: number): void {
  if (!G.TheGameSpyInfo) return
  return untranslated('InitBuddyControls')
}

export function BuddyControlSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  if (!G.TheGameSpyInfo) return WindowMsgHandledType.MSG_IGNORED
  return untranslated('BuddyControlSystem')
}

export function updateBuddyInfo(): void { return untranslated('updateBuddyInfo') }
export function PopulateOldBuddyMessages(): void { return untranslated('PopulateOldBuddyMessages') }

/** No game is ever announced. */
export const getQR2HostingStatus = (): number => 0
export const isThreadHosting = 0
