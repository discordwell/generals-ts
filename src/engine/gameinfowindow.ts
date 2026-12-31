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

// Translated to TypeScript and changed: GameInfoWindow.h and GameInfoWindow.cpp. Only the menus of a local network show this window.

import {
  G, GadgetListBoxReset, GadgetStaticTextSetText, type GameWindow, GameWindowMessage, NAMEKEY, NameKeyType, type Ref, type WindowLayout, WindowMsgHandledType,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

export const GameInfoWindowFile = {
  parent: null as GameWindow | null,
  staticTextGameName: null as GameWindow | null,
  staticTextMapName: null as GameWindow | null,
  listBoxPlayers: null as GameWindow | null,

  gameInfoWindowLayout: null as WindowLayout | null,
}
const file = GameInfoWindowFile

/** Initialize the GameInfoWindow */
export function GameInfoWindowInit(layout: WindowLayout, userData: unknown): void {
  const key = (name: string): NameKeyType => NAMEKEY(`GameInfoWindow.wnd:${name}`)
  const TheWindowManager = G.TheWindowManager!

  const parent = (file.parent = TheWindowManager.winGetWindowFromId(null, key('ParentGameInfo')))
  file.staticTextGameName = TheWindowManager.winGetWindowFromId(parent, key('StaticTextGameName'))
  file.staticTextMapName = TheWindowManager.winGetWindowFromId(parent, key('StaticTextMapName'))
  file.listBoxPlayers = TheWindowManager.winGetWindowFromId(parent, key('ListBoxPlayers'))

  GadgetStaticTextSetText(file.staticTextGameName, '')
  GadgetStaticTextSetText(file.staticTextMapName, '')
  GadgetListBoxReset(file.listBoxPlayers)
}

/** GameInfo window system callback */
export function GameInfoWindowSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
    case GameWindowMessage.GWM_DESTROY:
      return MSG_HANDLED

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true
      return MSG_HANDLED
  }
  return MSG_IGNORED
}
