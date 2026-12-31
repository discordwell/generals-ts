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

// Translated to TypeScript and changed: W3DMOTD.cpp.

import { GadgetGameMessage, type GameWindow, GameWindowMessage, NAMEKEY, NameKeyType, WindowMsgHandledType } from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

export const W3DMOTDFile = {
  closeButtonID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
}

/** Message of the day */
export function MOTDSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
      // load id's needed
      W3DMOTDFile.closeButtonID = NAMEKEY('MOTD.wnd:CloseMOTD')
      break

    case GameWindowMessage.GWM_DESTROY:
      break

    case GadgetGameMessage.GBM_SELECTED:
      if ((mData1 as GameWindow).winGetWindowId() === W3DMOTDFile.closeButtonID) window.winHide(!window.winIsHidden())
      break

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}
