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

// Translated to TypeScript and changed: WindowXlat.h and WindowXlat.cpp.

import { G, type GameMessage, GameMessageDisposition, GameMessageTranslator, GameMessage_Type, GameWindowMessage, KEY_STATE_UP, KeyDefType, WinInputReturnCode } from './all.ts'

/** Translate a raw mouse input event to a game window specific message for the window system */
function rawMouseToWindowMessage(msg: GameMessage): GameWindowMessage {
  switch (msg.getType()) {
    case GameMessage_Type.MSG_RAW_MOUSE_POSITION:
      return GameWindowMessage.GWM_MOUSE_POS

    // Strange, but true. The window stuff really doesn't care about double clicks, so just
    // treat it as a down click.. Kinda like a second click.
    case GameMessage_Type.MSG_RAW_MOUSE_LEFT_DOUBLE_CLICK:
    case GameMessage_Type.MSG_RAW_MOUSE_LEFT_BUTTON_DOWN:
      return GameWindowMessage.GWM_LEFT_DOWN
    case GameMessage_Type.MSG_RAW_MOUSE_LEFT_BUTTON_UP:
      return GameWindowMessage.GWM_LEFT_UP
    case GameMessage_Type.MSG_RAW_MOUSE_LEFT_DRAG:
      return GameWindowMessage.GWM_LEFT_DRAG

    case GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_DOUBLE_CLICK:
    case GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_BUTTON_DOWN:
      return GameWindowMessage.GWM_MIDDLE_DOWN
    case GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_BUTTON_UP:
      return GameWindowMessage.GWM_MIDDLE_UP
    case GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_DRAG:
      return GameWindowMessage.GWM_MIDDLE_DRAG

    case GameMessage_Type.MSG_RAW_MOUSE_RIGHT_DOUBLE_CLICK:
    case GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_DOWN:
      return GameWindowMessage.GWM_RIGHT_DOWN
    case GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_UP:
      return GameWindowMessage.GWM_RIGHT_UP
    case GameMessage_Type.MSG_RAW_MOUSE_RIGHT_DRAG:
      return GameWindowMessage.GWM_RIGHT_DRAG

    case GameMessage_Type.MSG_RAW_MOUSE_WHEEL:
      if (msg.getArgument(1).integer > 0) return GameWindowMessage.GWM_WHEEL_UP
      else return GameWindowMessage.GWM_WHEEL_DOWN
  }

  return GameWindowMessage.GWM_NONE
}

export class WindowTranslator extends GameMessageTranslator {
  override destroy(): void { super.destroy() }
  /** Window translator that monitors raw input messages on the stream and acts on anything relavant to the windowing system */
  override translateGameMessage(msg: GameMessage): GameMessageDisposition {
    let disp: GameMessageDisposition = GameMessageDisposition.KEEP_MESSAGE
    let forceKeepMessage = false
    let returnCode: WinInputReturnCode = WinInputReturnCode.WIN_INPUT_NOT_USED

    if (G.TheTacticalView && G.TheTacticalView.isMouseLocked()) {
      // Kris: Aug 15, 2003
      // Added the scrolling check that will not return KEEP_MESSAGE if we happen
      // to in scrolling mode (via keyboard or mouse) and left click in the controlbar.
      // Without this code, the left click goes through the interface ignoring buttons and blockage
      // and ends up issuing orders right through the controlbar!
      if (G.TheInGameUI!.isScrolling()) {
        if (msg.getType() !== GameMessage_Type.MSG_RAW_MOUSE_LEFT_BUTTON_UP && msg.getType() !== GameMessage_Type.MSG_RAW_MOUSE_LEFT_BUTTON_DOWN) {
          // We're scrolling, but unless we're clicking the left button, get out.
          return GameMessageDisposition.KEEP_MESSAGE
        }
        // Pass through and handle button clicks or getting input blocked!
      } else {
        return GameMessageDisposition.KEEP_MESSAGE
      }
    }

    switch (msg.getType()) {
      case GameMessage_Type.MSG_META_TOGGLE_ATTACKMOVE: {
        // Basically, we're cheating here. The mouse no longer sends us useless spam.
        const mousePos = G.TheMouse!.getMouseStatus().pos.clone()

        if (G.TheWindowManager) G.TheWindowManager.winProcessMouseEvent(GameWindowMessage.GWM_NONE, mousePos, null)

        // Force it to keep the message, regardless of what the window thinks it did with the input.
        return GameMessageDisposition.KEEP_MESSAGE
      }

      case GameMessage_Type.MSG_RAW_MOUSE_LEFT_BUTTON_UP:
        if (G.TheInGameUI && G.TheInGameUI.isPlacementAnchored()) {
          // If we release the button outside
          forceKeepMessage = true
        }
      // FALL THROUGH INTENTIONALLY!
      case GameMessage_Type.MSG_RAW_MOUSE_POSITION:
      case GameMessage_Type.MSG_RAW_MOUSE_LEFT_BUTTON_DOWN:
      case GameMessage_Type.MSG_RAW_MOUSE_LEFT_DOUBLE_CLICK:
      case GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_BUTTON_DOWN:
      case GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_DOUBLE_CLICK:
      case GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_BUTTON_UP:
      case GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_DOWN:
      case GameMessage_Type.MSG_RAW_MOUSE_RIGHT_DOUBLE_CLICK:
      case GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_UP: {
        // all window events have the position of the mouse as arg 0
        const mousePos = msg.getArgument(0).pixel.clone()

        // process the mouse event position
        const gwm = rawMouseToWindowMessage(msg)
        if (G.TheWindowManager) returnCode = G.TheWindowManager.winProcessMouseEvent(gwm, mousePos, null)

        if (G.TheShell && G.TheShell.isShellActive()) returnCode = WinInputReturnCode.WIN_INPUT_USED

        if (G.TheInGameUI && !G.TheInGameUI.getInputEnabled()) returnCode = WinInputReturnCode.WIN_INPUT_USED

        break
      }

      case GameMessage_Type.MSG_RAW_MOUSE_LEFT_DRAG:
      case GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_DRAG:
      case GameMessage_Type.MSG_RAW_MOUSE_RIGHT_DRAG: {
        // all window events have the position of the mouse as arg 0
        const mousePos = msg.getArgument(0).pixel.clone()

        // get delta for drag
        const delta = msg.getArgument(1).pixel.clone()

        // process drag event
        const gwm = rawMouseToWindowMessage(msg)
        if (G.TheWindowManager) returnCode = G.TheWindowManager.winProcessMouseEvent(gwm, mousePos, delta)

        if (G.TheShell && G.TheShell.isShellActive()) returnCode = WinInputReturnCode.WIN_INPUT_USED

        if (G.TheInGameUI && !G.TheInGameUI.getInputEnabled()) returnCode = WinInputReturnCode.WIN_INPUT_USED

        break
      }

      case GameMessage_Type.MSG_RAW_MOUSE_WHEEL: {
        // all window events have the position of the mouse as arg 0
        const mousePos = msg.getArgument(0).pixel.clone()

        // process wheel event. The C++ also hands over where the wheel is, and nobody reads it.
        const gwm = rawMouseToWindowMessage(msg)
        if (G.TheWindowManager) returnCode = G.TheWindowManager.winProcessMouseEvent(gwm, mousePos, null)

        if (G.TheShell && G.TheShell.isShellActive()) returnCode = WinInputReturnCode.WIN_INPUT_USED

        if (G.TheInGameUI && !G.TheInGameUI.getInputEnabled()) returnCode = WinInputReturnCode.WIN_INPUT_USED

        break
      }

      case GameMessage_Type.MSG_RAW_KEY_DOWN:
      case GameMessage_Type.MSG_RAW_KEY_UP: {
        // get key and state from args
        const key = msg.getArgument(0).integer & 0xff
        const state = msg.getArgument(1).integer & 0xff

        // process event through window system
        if (G.TheWindowManager) returnCode = G.TheWindowManager.winProcessKey(key, state)

        // If we're in a movie, we want to be able to escape out of it
        if (
          returnCode !== WinInputReturnCode.WIN_INPUT_USED && key === KeyDefType.KEY_ESC && state & KEY_STATE_UP &&
          G.TheDisplay!.isMoviePlaying() && G.TheWritableGlobalData!.m_allowExitOutOfMovies
        ) {
          G.TheDisplay!.stopMovie()
          returnCode = WinInputReturnCode.WIN_INPUT_USED
        }

        if (returnCode !== WinInputReturnCode.WIN_INPUT_USED && key === KeyDefType.KEY_ESC && state & KEY_STATE_UP && G.TheInGameUI && !G.TheInGameUI.getInputEnabled()) {
          returnCode = WinInputReturnCode.WIN_INPUT_USED
        }

        break
      }

      default:
        break
    }

    // remove event from the stream if the return code specifies to do so
    // If TheShell doesn't exist, then well, we're not in RTS, we're in GUIEdit
    if (returnCode === WinInputReturnCode.WIN_INPUT_USED && !forceKeepMessage) {
      disp = GameMessageDisposition.DESTROY_MESSAGE
    }

    return disp
  }
}
