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

// Translated to TypeScript and changed: PopupCommunicator.cpp.

import { G, GadgetGameMessage, type GameWindow, GameWindowMessage, KEY_STATE_UP, KeyDefType, NAMEKEY, NameKeyType, type Ref, type WindowLayout, WindowMsgHandledType } from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

export const PopupCommunicatorFile = {
  buttonOkID: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonOk: null as GameWindow | null,
}
const file = PopupCommunicatorFile

/** Initialize the Popup Communicator */
export function PopupCommunicatorInit(layout: WindowLayout, userData: unknown): void {
  // set keyboard focus to main parent and set modal
  const parent = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY('PopupCommunicator.wnd:PopupCommunicator'))
  G.TheWindowManager!.winSetFocus(parent)
  G.TheWindowManager!.winSetModal(parent)

  // get ids for our children controls
  file.buttonOkID = NAMEKEY('PopupCommunicator.wnd:ButtonOk')
  file.buttonOk = G.TheWindowManager!.winGetWindowFromId(parent, file.buttonOkID)
}

/** Popup Communicator shutdown method */
export function PopupCommunicatorShutdown(layout: WindowLayout, userData: unknown): void {}

/** Popup Communicator input callback */
export function PopupCommunicatorInput(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  if (msg === GameWindowMessage.GWM_CHAR && ((mData1 as number) & 0xff) === KeyDefType.KEY_ESC) {
    // send a simulated selected event to the parent window of the back/exit button
    if ((mData2 as number) & KEY_STATE_UP) G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, file.buttonOk, file.buttonOkID)

    // don't let key fall through anywhere else
    return MSG_HANDLED
  }

  return MSG_IGNORED
}

/** Popup Communicator window system callback */
export function PopupCommunicatorSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
    case GameWindowMessage.GWM_DESTROY:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true
      break

    case GadgetGameMessage.GBM_SELECTED:
      if ((mData1 as GameWindow).winGetWindowId() === file.buttonOkID) {
        const popupCommunicatorLayout = window.winGetLayout()!
        popupCommunicatorLayout.destroyWindows()
        popupCommunicatorLayout.destroy()
      }
      break

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}
