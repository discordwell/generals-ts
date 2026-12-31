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

// Translated to TypeScript and changed: GeneralsExpPoints.cpp. Used to show and hide the generals exp screen.

import { G, GadgetGameMessage, type GameWindow, GameWindowMessage, KeyDefType, type Ref, StaticNameKey, WindowMsgHandledType } from './all.ts'

const buttonExitID = new StaticNameKey('GeneralsExpPoints.wnd:ButtonExit')

export function GeneralsExpPointsInput(window: GameWindow | null, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_MOUSE_ENTERING:
      //Get rid of any building placement mode!
      if (G.TheInGameUI) G.TheInGameUI.placeBuildAvailable(null, null)
      break

    case GameWindowMessage.GWM_CHAR:
      if (((mData1 as number) & 0xff) === KeyDefType.KEY_ESC) G.TheControlBar!.hidePurchaseScience()
      break
  }

  return WindowMsgHandledType.MSG_HANDLED
}

export function GeneralsExpPointsSystem(window: GameWindow | null, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GadgetGameMessage.GGM_FOCUS_CHANGE:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're given the opportunity to take the keyboard focus we must say we don't want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = false
      break

    case GadgetGameMessage.GBM_SELECTED: {
      const control = mData1 as GameWindow
      if (control.winGetWindowId() === buttonExitID.key()) G.TheControlBar!.hidePurchaseScience()
      else G.TheControlBar!.processContextSensitiveButtonClick(control, msg)
      break
    }

    default:
      return WindowMsgHandledType.MSG_IGNORED
  }

  return WindowMsgHandledType.MSG_HANDLED
}
