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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/EstablishConnectionsMenu.h. Take this line away when the file is translated.

import { EstablishConnectionsMenuStateType, NATConnectionState, untranslated } from './all.ts'

export class EstablishConnectionsMenu {
  m_menuState: EstablishConnectionsMenuStateType = 0 as EstablishConnectionsMenuStateType
  static m_playerReadyControlNames: (string | null)[] = Array.from({ length: 8 }, () => null)
  static m_playerNameControlNames: (string | null)[] = Array.from({ length: 8 }, () => null)
  static m_playerStatusControlNames: (string | null)[] = Array.from({ length: 8 }, () => null)
  constructor() {  }
  destroy(): void { return untranslated('EstablishConnectionsMenu::~EstablishConnectionsMenu') }
  initMenu(): void { return untranslated('EstablishConnectionsMenu::initMenu') }
  endMenu(): void { return untranslated('EstablishConnectionsMenu::endMenu') }
  abortGame(): void { return untranslated('EstablishConnectionsMenu::abortGame') }
  setPlayerName(slot: number, name: string): void { return untranslated('EstablishConnectionsMenu::setPlayerName') }
  setPlayerStatus(slot: number, state: NATConnectionState): void { return untranslated('EstablishConnectionsMenu::setPlayerStatus') }
}
