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

// Translated to TypeScript and changed: WinMain.cpp, as far as it is the window's: its procedure and the queue of its messages. The page makes the messages that Windows would send.
//
// Left out: painting the window before the game does, the menu and the corners of a window, the screen saver, and Reset_D3D_Device, since a browser takes no device away when another
// window comes to the front.

import { G, GameMessage_Type, type Mouse_MouseCursor } from './all.ts'

export const WM_ACTIVATE = 0x0006
export const WM_SETFOCUS = 0x0007
export const WM_KILLFOCUS = 0x0008
export const WM_CLOSE = 0x0010
export const WM_QUERYENDSESSION = 0x0011
export const WM_ACTIVATEAPP = 0x001c
export const WM_CHAR = 0x0102
export const WM_IME_CHAR = 0x0286
export const WM_MOUSEMOVE = 0x0200
export const WM_LBUTTONDOWN = 0x0201
export const WM_LBUTTONUP = 0x0202
export const WM_LBUTTONDBLCLK = 0x0203
export const WM_RBUTTONDOWN = 0x0204
export const WM_RBUTTONUP = 0x0205
export const WM_RBUTTONDBLCLK = 0x0206
export const WM_MBUTTONDOWN = 0x0207
export const WM_MBUTTONUP = 0x0208
export const WM_MBUTTONDBLCLK = 0x0209
export const WM_MOUSEWHEEL = 0x020a

export const WA_INACTIVE = 0
export const WA_ACTIVE = 1

export const LOWORD = (l: number): number => l & 0xffff
export const HIWORD = (l: number): number => (l >>> 16) & 0xffff
export const MAKELONG = (a: number, b: number): number => ((a & 0xffff) | ((b & 0xffff) << 16)) >>> 0

export const WinMainFile = {
  /** for the WndProc() only */
  TheWin32Mouse: null as {
    addWin32Event(msg: number, wParam: number, lParam: number, time: number): void
    lostFocus(state: boolean): void
    setCursor(cursor: Mouse_MouseCursor): void
    getMouseCursor(): Mouse_MouseCursor
  } | null,
  /** For getting the time that a message was posted from Windows. */
  TheMessageTime: 0,
  isWinMainActive: false,
  /** Is the window put away? A page whose tab is hidden. */
  IsIconic: false,
  /** GetClientRect of the window, whose upper left corner is at 0, 0. */
  clientWidth: 800,
  clientHeight: 600,
}

interface MSG {
  message: number
  wParam: number
  lParam: number
  time: number
}

const messages: MSG[] = []

/** `time` is what Clock.timeGetTime() said when it happened. As in Windows, a mouse that moves on takes the place of the move before that nobody has looked at yet. */
export function PostMessage(message: number, wParam: number, lParam: number, time: number): void {
  const last = messages.at(-1)
  if (message === WM_MOUSEMOVE && last?.message === WM_MOUSEMOVE) return void Object.assign(last, { wParam, lParam, time })
  messages.push({ message, wParam, lParam, time })
}

export const GetMessage = (): MSG | undefined => messages.shift()

/** Window Procedure */
export function WndProc(message: number, wParam: number, lParam: number): number {
  const { TheWin32Mouse } = WinMainFile

  // First let the IME manager do it's stuff.
  if (G.TheIMEManager) {
    if (G.TheIMEManager.serviceIMEMessage(null, message, wParam, lParam)) {
      // The manager intercepted an IME message so return the result
      return G.TheIMEManager.result()
    }
  }

  // handle all window messages
  switch (message) {
    case WM_QUERYENDSESSION:
      G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_META_DEMO_INSTANT_QUIT)
      return 0

    case WM_CLOSE:
      if (!G.TheGameEngine!.getQuitting()) {
        //user is exiting without using the menus
        G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_META_DEMO_INSTANT_QUIT)
      }
      return 0

    case WM_SETFOCUS:
      //
      // reset the state of our keyboard cause we haven't been paying
      // attention to the keys while focus was away
      //
      if (G.TheKeyboard) G.TheKeyboard.resetKeys()

      if (TheWin32Mouse) TheWin32Mouse.lostFocus(false)
      break

    case WM_KILLFOCUS:
      if (G.TheKeyboard) G.TheKeyboard.resetKeys()
      if (TheWin32Mouse) TheWin32Mouse.lostFocus(true)
      break

    case WM_ACTIVATEAPP:
      if ((wParam !== 0) !== WinMainFile.isWinMainActive) {
        WinMainFile.isWinMainActive = wParam !== 0

        if (G.TheGameEngine) G.TheGameEngine.setIsActive(WinMainFile.isWinMainActive)

        if (WinMainFile.isWinMainActive) {
          //restore mouse cursor to our custom version.
          if (TheWin32Mouse) TheWin32Mouse.setCursor(TheWin32Mouse.getMouseCursor())
        }
      }
      return 0

    case WM_ACTIVATE: {
      const active = LOWORD(wParam)

      //
      // when window is becoming deactivated we must release mouse cursor
      // locks on our region, otherwise set the mouse limit region again
      // which will clip the cursor to our window
      //
      if (active === WA_INACTIVE) {
        if (G.TheAudio) G.TheAudio.loseFocus()
      } else {
        if (G.TheMouse) G.TheMouse.setMouseLimits()

        if (G.TheAudio) G.TheAudio.regainFocus()
      }
      break
    }

    case WM_LBUTTONDOWN:
    case WM_LBUTTONUP:
    case WM_LBUTTONDBLCLK:

    case WM_MBUTTONDOWN:
    case WM_MBUTTONUP:
    case WM_MBUTTONDBLCLK:

    case WM_RBUTTONDOWN:
    case WM_RBUTTONUP:
    case WM_RBUTTONDBLCLK:
      if (TheWin32Mouse) TheWin32Mouse.addWin32Event(message, wParam, lParam, WinMainFile.TheMessageTime)
      return 0

    case WM_MOUSEWHEEL:
    case WM_MOUSEMOVE: {
      const x = LOWORD(lParam)
      const y = HIWORD(lParam)

      // ignore when outside of client area
      if (x > WinMainFile.clientWidth || y > WinMainFile.clientHeight) return 0

      if (TheWin32Mouse) TheWin32Mouse.addWin32Event(message, wParam, lParam, WinMainFile.TheMessageTime)
      return 0
    }
  }
  return 0
}
