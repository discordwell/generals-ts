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

import {
  G, GadgetGameMessage, GadgetStaticTextSetText, type GameWindow, GameWindowMessage, MSG_BOX_CANCEL, MSG_BOX_NO, MSG_BOX_OK, MSG_BOX_YES, MessageBoxReturnType, type Ref, StaticNameKey, type WindowMsgData,
  WindowMsgHandledType, ref, toInt,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType
const fround = Math.fround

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

/** Create an extended Modal Message Box */
function gogoExMessageBox(
  x: number, y: number, width: number, height: number, buttonFlags: number, titleString: string, bodyString: string, userData: unknown,
  yesCallback: MessageBoxFunc | null, noCallback: MessageBoxFunc | null, okCallback: MessageBoxFunc | null, cancelCallback: MessageBoxFunc | null,
): GameWindow | null {
  // first check to make sure we have some buttons to display
  if (buttonFlags === 0) return null

  const manager = G.TheWindowManager!
  const parent = manager.winCreateFromScript('Menus/MessageBox.wnd')!
  manager.winSetModal(parent)
  manager.winSetFocus(null) // make sure we lose focus from other windows even if we refuse focus ourselves
  manager.winSetFocus(parent)

  // If the user wants the size to be different then the default
  if (width > 0 && height > 0) {
    const tempX = ref(0)
    const tempY = ref(0)
    // First grab the percent increase/decrease compaired to the default size
    parent.winGetSize(tempX, tempY)
    const ratioX = fround(fround(width) / fround(tempX.value))
    const ratioY = fround(fround(height) / fround(tempY.value))
    // Set the window's new size
    parent.winSetSize(width, height)

    // Resize/reposition all the children windows based off the ratio
    for (let child = parent.winGetChild(); child; child = child.winGetNext()) {
      child.winGetSize(tempX, tempY)
      child.winSetSize(toInt(fround(fround(tempX.value) * ratioX)), toInt(fround(fround(tempY.value) * ratioY)))

      child.winGetPosition(tempX, tempY)
      child.winSetPosition(toInt(fround(fround(tempX.value) * ratioX)), toInt(fround(fround(tempY.value) * ratioY)))
    }
  }

  // If the user wants to position the message box somewhere other then default
  if (x >= 0 && y >= 0) parent.winSetPosition(x, y)

  // Reposition the buttons
  const buttonX = [ref(0), ref(0), ref(0)] as const
  const buttonY = [ref(0), ref(0), ref(0)] as const

  // In the layout, buttonOk will be in the first button position
  const buttonOk = manager.winGetWindowFromId(parent, buttonOkID.key())!
  buttonOk.winGetPosition(buttonX[0], buttonY[0])

  const buttonYes = manager.winGetWindowFromId(parent, buttonYesID.key())!
  // buttonNo in the second position
  const buttonNo = manager.winGetWindowFromId(parent, buttonNoID.key())!
  buttonNo.winGetPosition(buttonX[1], buttonY[1])

  // and buttonCancel in the third
  const buttonCancel = manager.winGetWindowFromId(parent, buttonCancelID.key())!
  buttonCancel.winGetPosition(buttonX[2], buttonY[2])

  if ((buttonFlags & MSG_BOX_OK) === MSG_BOX_OK) {
    // Position the OK button if we have one
    buttonOk.winSetPosition(buttonX[0].value, buttonY[0].value)
    buttonOk.winHide(false)
  } else if ((buttonFlags & MSG_BOX_YES) === MSG_BOX_YES) {
    // Position the Yes if we have one
    buttonYes.winSetPosition(buttonX[0].value, buttonY[0].value)
    buttonYes.winHide(false)
  }

  if ((buttonFlags & (MSG_BOX_NO | MSG_BOX_CANCEL)) === (MSG_BOX_NO | MSG_BOX_CANCEL)) {
    // If we have both the No and Cancel button, then the no should go in the middle position
    buttonNo.winSetPosition(buttonX[1].value, buttonY[1].value)
    buttonCancel.winSetPosition(buttonX[2].value, buttonY[2].value)
    buttonNo.winHide(false)
    buttonCancel.winHide(false)
  } else if ((buttonFlags & MSG_BOX_NO) === MSG_BOX_NO) {
    // if we just have the no button, then position it in the right most spot
    buttonNo.winSetPosition(buttonX[2].value, buttonY[2].value)
    buttonNo.winHide(false)
  } else if ((buttonFlags & MSG_BOX_CANCEL) === MSG_BOX_CANCEL) {
    // else if we just have the Cancel button, well, it should always go in the right spot
    buttonCancel.winSetPosition(buttonX[2].value, buttonY[2].value)
    buttonCancel.winHide(false)
  }

  // Fill the text into the text boxes
  const nameToKey = (name: string) => G.TheNameKeyGenerator!.nameToKey(name)
  GadgetStaticTextSetText(manager.winGetWindowFromId(parent, nameToKey('MessageBox.wnd:StaticTextTitle')), titleString)
  GadgetStaticTextSetText(manager.winGetWindowFromId(parent, nameToKey('MessageBox.wnd:StaticTextMessage')), bodyString)

  // create a structure that will pass the functions to
  const callbacks = new WindowExMessageBoxData()
  callbacks.cancelCallback = cancelCallback
  callbacks.noCallback = noCallback
  callbacks.okCallback = okCallback
  callbacks.yesCallback = yesCallback
  callbacks.userData = userData
  // pass the structure to the dialog
  parent.winSetUserData(callbacks)

  parent.winSetSystemFunc(ExtendedMessageBoxSystem)

  // make sure the dialog is showing and bring it to the top
  parent.winHide(false)
  parent.winBringToTop()

  return parent
}

export function ExMessageBoxYesNo(titleString: string, bodyString: string, userData: unknown, yesCallback: MessageBoxFunc | null, noCallback: MessageBoxFunc | null): GameWindow | null {
  return gogoExMessageBox(-1, -1, -1, -1, MSG_BOX_NO | MSG_BOX_YES, titleString, bodyString, userData, yesCallback, noCallback, null, null)
}

export function ExMessageBoxYesNoCancel(titleString: string, bodyString: string, userData: unknown, yesCallback: MessageBoxFunc | null, noCallback: MessageBoxFunc | null, cancelCallback: MessageBoxFunc | null): GameWindow | null {
  return gogoExMessageBox(-1, -1, -1, -1, MSG_BOX_NO | MSG_BOX_YES | MSG_BOX_CANCEL, titleString, bodyString, userData, yesCallback, noCallback, null, cancelCallback)
}

export function ExMessageBoxOkCancel(titleString: string, bodyString: string, userData: unknown, okCallback: MessageBoxFunc | null, cancelCallback: MessageBoxFunc | null): GameWindow | null {
  return gogoExMessageBox(-1, -1, -1, -1, MSG_BOX_OK | MSG_BOX_CANCEL, titleString, bodyString, userData, null, null, okCallback, cancelCallback)
}

export function ExMessageBoxOk(titleString: string, bodyString: string, userData: unknown, okCallback: MessageBoxFunc | null): GameWindow | null {
  return gogoExMessageBox(-1, -1, -1, -1, MSG_BOX_OK, titleString, bodyString, userData, null, null, okCallback, null)
}

export function ExMessageBoxCancel(titleString: string, bodyString: string, userData: unknown, cancelCallback: MessageBoxFunc | null): GameWindow | null {
  return gogoExMessageBox(-1, -1, -1, -1, MSG_BOX_CANCEL, titleString, bodyString, userData, null, null, null, cancelCallback)
}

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
