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

// Translated to TypeScript and changed: ExtendedMessageBox.cpp and ExtendedMessageBox.h.

import { G, GadgetGameMessage, type GameWindow, GameWindowMessage, MessageBoxReturnType, type Ref, StaticNameKey, type WindowMsgData, WindowMsgHandledType } from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

export type MessageBoxFunc = (userData: unknown) => MessageBoxReturnType

export class WindowExMessageBoxData {
  yesCallback: MessageBoxFunc | null = null
  noCallback: MessageBoxFunc | null = null
  okCallback: MessageBoxFunc | null = null
  cancelCallback: MessageBoxFunc | null = null
  userData: unknown = null
}

const buttonOkID = new StaticNameKey('MessageBox.wnd:ButtonOk')
const buttonYesID = new StaticNameKey('MessageBox.wnd:ButtonYes')
const buttonNoID = new StaticNameKey('MessageBox.wnd:ButtonNo')
const buttonCancelID = new StaticNameKey('MessageBox.wnd:ButtonCancel')

/** Message Box window system callback */
export function ExtendedMessageBoxSystem(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_DESTROY:
      window.winSetUserData(null)
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true
      break

    case GadgetGameMessage.GBM_SELECTED: {
      const controlID = (mData1 as GameWindow).winGetWindowId()
      const callbacks = window.winGetUserData() as WindowExMessageBoxData

      let callback: MessageBoxFunc | null = null
      if (controlID === buttonOkID.key()) callback = callbacks.okCallback
      else if (controlID === buttonYesID.key()) callback = callbacks.yesCallback
      else if (controlID === buttonNoID.key()) callback = callbacks.noCallback
      else if (controlID === buttonCancelID.key()) callback = callbacks.cancelCallback

      const ret = callback ? callback(callbacks.userData) : MessageBoxReturnType.MB_RETURN_CLOSE
      if (ret === MessageBoxReturnType.MB_RETURN_CLOSE) G.TheWindowManager!.winDestroy(window)
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}
