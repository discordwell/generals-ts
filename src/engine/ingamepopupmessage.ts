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

// Translated to TypeScript and changed: InGamePopupMessage.cpp, and what GUICallbacks.h declares of it.

import {
  G, GadgetGameMessage, GadgetStaticTextSetText, GameMessage_Type, type GameWindow, GameWindowMessage, KEY_STATE_UP, KeyDefType, NameKeyType, type Ref, type WindowLayout, type WindowMsgData,
  WindowMsgHandledType, ref,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

export const InGamePopupMessageFile = {
  parentID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  staticTextMessageID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonOkID: NameKeyType.NAMEKEY_INVALID as NameKeyType,

  parent: null as GameWindow | null,
  staticTextMessage: null as GameWindow | null,
  buttonOk: null as GameWindow | null,

  pause: false,
}
const file = InGamePopupMessageFile

/** Initialize the InGamePopupMessageInit menu */
export function InGamePopupMessageInit(layout: WindowLayout | null, userData: unknown): void {
  const nameToKey = (name: string) => G.TheNameKeyGenerator!.nameToKey(name)
  const manager = G.TheWindowManager!

  file.parentID = nameToKey('InGamePopupMessage.wnd:InGamePopupMessageParent')
  const parent = (file.parent = manager.winGetWindowFromId(null, file.parentID))

  file.staticTextMessageID = nameToKey('InGamePopupMessage.wnd:StaticTextMessage')
  const staticTextMessage = (file.staticTextMessage = manager.winGetWindowFromId(parent, file.staticTextMessageID))
  file.buttonOkID = nameToKey('InGamePopupMessage.wnd:ButtonOk')
  const buttonOk = (file.buttonOk = manager.winGetWindowFromId(parent, file.buttonOkID))

  const pMData = G.TheInGameUI!.getPopupMessageData()

  if (!pMData) return

  const tempString = G.TheDisplayStringManager!.newDisplayString()!
  tempString.setText(pMData.message)
  tempString.setFont(staticTextMessage!.winGetFont())
  tempString.setWordWrap(pMData.width - 14)
  const height = ref(0)
  tempString.getSize(ref(0), height)
  G.TheDisplayStringManager!.freeDisplayString(tempString)

  GadgetStaticTextSetText(staticTextMessage, pMData.message)
  // set the positions/sizes
  const widthOk = ref(0)
  const heightOk = ref(0)
  buttonOk!.winGetSize(widthOk, heightOk)
  parent!.winSetPosition(pMData.x, pMData.y)
  parent!.winSetSize(pMData.width, height.value + 7 + 2 + 2 + heightOk.value + 2)
  staticTextMessage!.winSetPosition(2, 2)
  staticTextMessage!.winSetSize(pMData.width - 4, height.value + 7)
  buttonOk!.winSetPosition(pMData.width - widthOk.value - 2, height.value + 7 + 2 + 2)
  staticTextMessage!.winSetEnabledTextColors(pMData.textColor, 0)
  file.pause = pMData.pause
  if (pMData.pause) manager.winSetModal(parent)

  manager.winSetFocus(parent)

  parent!.winHide(false)
  parent!.winBringToTop()
}

/** InGamePopupMessageInput callback */
export function InGamePopupMessageInput(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CHAR:
      switch ((mData1 as number) & 0xff) {
        case KeyDefType.KEY_ENTER:
        case KeyDefType.KEY_ESC:
          //
          // send a simulated selected event to the parent window of the
          // back/exit button
          //
          if ((mData2 as number) & KEY_STATE_UP) G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, file.buttonOk, file.buttonOkID)

          // don't let key fall through anywhere else
          return MSG_HANDLED
      }
  }
  return MSG_IGNORED
}

/** InGamePopupMessageSystem callback */
export function InGamePopupMessageSystem(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
    case GameWindowMessage.GWM_DESTROY:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true
      break

    case GadgetGameMessage.GBM_SELECTED: {
      const controlID = (mData1 as GameWindow).winGetWindowId()
      if (controlID === file.buttonOkID) {
        if (file.pause && G.TheCrew) G.TheCrew.readPopup() // It goes when the others have read it too.
        else if (!file.pause) G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CLEAR_INGAME_POPUP_MESSAGE)
        else G.TheInGameUI!.clearPopupMessageData()
      }
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}
