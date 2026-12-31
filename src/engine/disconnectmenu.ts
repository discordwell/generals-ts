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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/DisconnectMenu.h. Take this line away when the file is translated.

import { DisconnectMenuStateType, untranslated } from './all.ts'

export class DisconnectMenu {
  m_disconnectManager: unknown = null
  m_menuState: DisconnectMenuStateType = 0 as DisconnectMenuStateType
  static m_playerNameTextControlNames: (string | null)[] = Array.from({ length: 8 }, () => null)
  static m_playerTimeoutTextControlNames: (string | null)[] = Array.from({ length: 8 }, () => null)
  static m_playerVoteButtonControlNames: (string | null)[] = Array.from({ length: 8 }, () => null)
  static m_playerVoteCountControlNames: (string | null)[] = Array.from({ length: 8 }, () => null)
  static m_packetRouterTimeoutControlName: string | null = null
  static m_packetRouterTimeoutLabelControlName: string | null = null
  static m_textDisplayControlName: string | null = null
  constructor() {  }
  destroy(): void { return untranslated('DisconnectMenu::~DisconnectMenu') }
  init(): void { return untranslated('DisconnectMenu::init') }
  attachDisconnectManager(disconnectManager: unknown): void { return untranslated('DisconnectMenu::attachDisconnectManager') }
  showScreen(): void { return untranslated('DisconnectMenu::showScreen') }
  hideScreen(): void { return untranslated('DisconnectMenu::hideScreen') }
  isScreenVisible(): boolean { return untranslated('DisconnectMenu::isScreenVisible') }
  showPlayerControls(slot: number): void { return untranslated('DisconnectMenu::showPlayerControls') }
  hidePlayerControls(slot: number): void { return untranslated('DisconnectMenu::hidePlayerControls') }
  showPacketRouterTimeout(): void { return untranslated('DisconnectMenu::showPacketRouterTimeout') }
  hidePacketRouterTimeout(): void { return untranslated('DisconnectMenu::hidePacketRouterTimeout') }
  setPlayerName(playerNum: number, name: string): void { return untranslated('DisconnectMenu::setPlayerName') }
  setPlayerTimeoutTime(playerNum: number, newTime: number): void { return untranslated('DisconnectMenu::setPlayerTimeoutTime') }
  setPacketRouterTimeoutTime(newTime: number): void { return untranslated('DisconnectMenu::setPacketRouterTimeoutTime') }
  sendChat(text: string): void { return untranslated('DisconnectMenu::sendChat') }
  showChat(text: string): void { return untranslated('DisconnectMenu::showChat') }
  quitGame(): void { return untranslated('DisconnectMenu::quitGame') }
  removePlayer(slot: number, playerName: string): void { return untranslated('DisconnectMenu::removePlayer') }
  voteForPlayer(slot: number): void { return untranslated('DisconnectMenu::voteForPlayer') }
  updateVotes(slot: number, votes: number): void { return untranslated('DisconnectMenu::updateVotes') }
}
