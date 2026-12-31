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

// Translated to TypeScript and changed: MessageBox.cpp and MessageBox.h, and what GUICallbacks.h declares of MessageBox.cpp.

import {
  G, type GameWinMsgBoxFunc, type GameWindow, GameWindowMessage, GadgetGameMessage, MSG_BOX_CANCEL, MSG_BOX_NO, MSG_BOX_OK, MSG_BOX_YES, type Ref, StaticNameKey, type WindowMessageBoxData, type WindowMsgData,
  WindowMsgHandledType,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

/** convenience function for displaying a Message box with Yes and No buttons */
export function MessageBoxYesNo(titleString: string, bodyString: string, yesCallback: GameWinMsgBoxFunc | null, noCallback: GameWinMsgBoxFunc | null): GameWindow | null {
  return G.TheWindowManager!.gogoMessageBox(-1, -1, -1, -1, MSG_BOX_NO | MSG_BOX_YES, titleString, bodyString, yesCallback, noCallback, null, null)
}

/** convenience function for displaying a Message box with Yes and No buttons */
export function QuitMessageBoxYesNo(titleString: string, bodyString: string, yesCallback: GameWinMsgBoxFunc | null, noCallback: GameWinMsgBoxFunc | null): GameWindow | null {
  return G.TheWindowManager!.gogoMessageBox_Int_Int_Int_Int_UnsignedShort_UnicodeString_UnicodeString_GameWinMsgBoxFunc_GameWinMsgBoxFunc_GameWinMsgBoxFunc_GameWinMsgBoxFunc_Bool(
    -1, -1, -1, -1, MSG_BOX_NO | MSG_BOX_YES, titleString, bodyString, yesCallback, noCallback, null, null, true,
  )
}

/** convenience function for displaying a Message box with Yes,No and Cancel buttons */
export function MessageBoxYesNoCancel(titleString: string, bodyString: string, yesCallback: GameWinMsgBoxFunc | null, noCallback: GameWinMsgBoxFunc | null, cancelCallback: GameWinMsgBoxFunc | null): GameWindow | null {
  return G.TheWindowManager!.gogoMessageBox(-1, -1, -1, -1, MSG_BOX_NO | MSG_BOX_YES | MSG_BOX_CANCEL, titleString, bodyString, yesCallback, noCallback, null, cancelCallback)
}

/** convenience function for displaying a Message box with Ok and Cancel buttons */
export function MessageBoxOkCancel(titleString: string, bodyString: string, okCallback: GameWinMsgBoxFunc | null, cancelCallback: GameWinMsgBoxFunc | null): GameWindow | null {
  return G.TheWindowManager!.gogoMessageBox(-1, -1, -1, -1, MSG_BOX_OK | MSG_BOX_CANCEL, titleString, bodyString, null, null, okCallback, cancelCallback)
}

/** convenience function for displaying a Message box with Ok button */
export function MessageBoxOk(titleString: string, bodyString: string, okCallback: GameWinMsgBoxFunc | null): GameWindow | null {
  return G.TheWindowManager!.gogoMessageBox(-1, -1, -1, -1, MSG_BOX_OK, titleString, bodyString, null, null, okCallback, null)
}

/** convenience function for displaying a Message box with Cancel button */
export function MessageBoxCancel(titleString: string, bodyString: string, cancelCallback: GameWinMsgBoxFunc | null): GameWindow | null {
  return G.TheWindowManager!.gogoMessageBox(-1, -1, -1, -1, MSG_BOX_CANCEL, titleString, bodyString, null, null, null, cancelCallback)
}

interface ButtonKeys {
  readonly ok: StaticNameKey
  readonly yes: StaticNameKey
  readonly no: StaticNameKey
  readonly cancel: StaticNameKey
}
const buttonsOf = (file: string): ButtonKeys => ({
  ok: new StaticNameKey(`${file}:ButtonOk`),
  yes: new StaticNameKey(`${file}:ButtonYes`),
  no: new StaticNameKey(`${file}:ButtonNo`),
  cancel: new StaticNameKey(`${file}:ButtonCancel`),
})
const messageBoxButtons = buttonsOf('MessageBox.wnd')
const quitMessageBoxButtons = buttonsOf('QuitMessageBox.wnd')

/** The C++ has this body twice, once for each file of windows. */
function boxSystem(buttons: ButtonKeys, window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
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
      const callbacks = window.winGetUserData() as WindowMessageBoxData

      // simple enough,if we have a callback, call it, if not, then just destroy the window
      let callback: GameWinMsgBoxFunc | null
      if (controlID === buttons.ok.key()) callback = callbacks.okCallback
      else if (controlID === buttons.yes.key()) callback = callbacks.yesCallback
      else if (controlID === buttons.no.key()) callback = callbacks.noCallback
      else if (controlID === buttons.cancel.key()) callback = callbacks.cancelCallback
      else break
      callback?.()
      G.TheWindowManager!.winDestroy(window)
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

/** Message Box window system callback */
export function MessageBoxSystem(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  return boxSystem(messageBoxButtons, window, msg, mData1, mData2)
}

/** Message Box window system callback */
export function QuitMessageBoxSystem(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  return boxSystem(quitMessageBoxButtons, window, msg, mData1, mData2)
}
