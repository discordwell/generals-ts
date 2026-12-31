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

// Translated to TypeScript and changed: SinglePlayerMenu.cpp.

import {
  AnimTypes, G, GadgetGameMessage, type GameWindow, GameWindowMessage, KEY_STATE_UP, KeyDefType, NAMEKEY, NameKeyType, type Ref, type WindowLayout, WindowMsgHandledType,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

export const SinglePlayerMenuFile = {
  isShuttingDown: false,
  buttonPushed: false,
  buttonNew: NameKeyType.NAMEKEY_INVALID as NameKeyType,
  buttonBack: NameKeyType.NAMEKEY_INVALID as NameKeyType,
}
const file = SinglePlayerMenuFile

/** This is called when a shutdown is complete for this menu */
function shutdownComplete(layout: WindowLayout): void {
  file.isShuttingDown = false

  // hide the layout
  layout.hide(true)

  // our shutdown is complete
  G.TheShell!.shutdownComplete(layout)
}

/** Initialize the single player menu */
export function SinglePlayerMenuInit(layout: WindowLayout, userData: unknown): void {
  G.TheShell!.showShellMap(true)
  file.buttonPushed = false
  file.isShuttingDown = false

  // show menu
  layout.hide(false)

  // set keyboard focus to main parent
  const parent = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY('SinglePlayerMenu.wnd:SinglePlayerMenuParent'))
  G.TheWindowManager!.winSetFocus(parent)

  const buttonNew = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY('SinglePlayerMenu.wnd:ButtonNew'))
  G.TheShell!.registerWithAnimateManager(buttonNew, AnimTypes.WIN_ANIMATION_SLIDE_LEFT, true, 1)

  const buttonLoad = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY('SinglePlayerMenu.wnd:ButtonLoad'))
  G.TheShell!.registerWithAnimateManager(buttonLoad, AnimTypes.WIN_ANIMATION_SLIDE_LEFT, true, 200)

  const buttonBack = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY('SinglePlayerMenu.wnd:ButtonBack'))
  G.TheShell!.registerWithAnimateManager(buttonBack, AnimTypes.WIN_ANIMATION_SLIDE_RIGHT, true, 1)
}

/** single player menu shutdown method */
export function SinglePlayerMenuShutdown(layout: WindowLayout, userData: Ref<boolean>): void {
  file.isShuttingDown = true

  // if we are shutting down for an immediate pop, skip the animations
  if (userData.value) {
    shutdownComplete(layout)
    return
  }

  G.TheShell!.reverseAnimatewindow()
}

/** single player menu update method */
export function SinglePlayerMenuUpdate(layout: WindowLayout, userData: unknown): void {
  // We'll only be successful if we've requested to
  if (file.isShuttingDown && G.TheShell!.isAnimFinished()) shutdownComplete(layout)
}

/** SinglePlayer menu input callback */
export function SinglePlayerMenuInput(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  if (msg === GameWindowMessage.GWM_CHAR && !file.buttonPushed && ((mData1 as number) & 0xff) === KeyDefType.KEY_ESC) {
    // send a simulated selected event to the parent window of the back/exit button
    if ((mData2 as number) & KEY_STATE_UP) {
      const buttonID = NAMEKEY('SinglePlayerMenu.wnd:ButtonBack')
      const button = G.TheWindowManager!.winGetWindowFromId(window, buttonID)

      G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GBM_SELECTED, button, buttonID)
    }

    // don't let key fall through anywhere else
    return MSG_HANDLED
  }

  return MSG_IGNORED
}

/** single player menu window system callback */
export function SinglePlayerMenuSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CREATE:
      // get ids for our children controls
      file.buttonNew = NAMEKEY('SinglePlayerMenu.wnd:ButtonNew')
      file.buttonBack = NAMEKEY('SinglePlayerMenu.wnd:ButtonBack')
      break

    case GameWindowMessage.GWM_DESTROY:
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we want it
      if (mData1 === true) (mData2 as Ref<boolean>).value = true
      break

    case GadgetGameMessage.GBM_SELECTED: {
      const controlID = (mData1 as GameWindow).winGetWindowId()
      if (file.buttonPushed) break

      if (controlID === file.buttonNew) {
        // open up the map select menu
        G.TheShell!.push('Menus/MapSelectMenu.wnd')
        file.buttonPushed = true
      } else if (controlID === file.buttonBack) {
        // thou art directed to return to thy known solar system immediately!
        G.TheShell!.pop()
        file.buttonPushed = true
      }
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}
