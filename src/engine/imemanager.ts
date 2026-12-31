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

// Translated to TypeScript and changed: IMEManager.h and IMEManager.cpp.
//
// The browser puts accents and the signs of Chinese, Japanese and Korean together, and shows its own window for the choice among them. So what is left here is what is composed at the
// moment, and the way of a finished character into the window that has the focus, WM_CHAR. Left out: the windows for candidates and for the status, WM_IME_COMPOSITION and the rest
// of the messages, and the functions that ask for them.

import { type GameWindow, GameWindowMessage, G, type Ref, SubsystemInterface, VK_RETURN, WM_CHAR, WinUser } from './all.ts'

export abstract class IMEManagerInterface extends SubsystemInterface {
  /** attach IME to specified window */
  abstract attach(window: GameWindow | null): void
  /** detatch IME from current window */
  abstract detatch(): void
  abstract enable(): void
  abstract disable(): void
  abstract isEnabled(): boolean
  /** Is the manager currently attached to the window */
  abstract isAttachedTo(window: GameWindow | null): boolean
  /** Returns the window we are currently attached to */
  abstract getWindow(): GameWindow | null
  /** Manager is currently composing new input string */
  abstract isComposing(): boolean
  /** Return the current composition string */
  abstract getCompositionString(string: Ref<string>): void
  /** Returns the composition cursor position */
  abstract getCompositionCursorPosition(): number
  /** Checks for and service IME messages. Returns TRUE if message serviced */
  abstract serviceIMEMessage(windowsHandle: null, message: number, wParam: number, lParam: number): boolean
  /** result return value of last serviced IME message */
  abstract result(): number
}

class IMEManager extends IMEManagerInterface {
  /** last IME message's winProc return code */
  m_result: number = 0
  /** window we are accepting input for */
  m_window: GameWindow | null = null
  /** IME disable count 0 = enabled */
  m_disabled: number = 0

  override init(): void {
    this.m_disabled = 0
    this.detatch()
    this.enable()
  }
  override reset(): void {}
  override update(): void {}

  attach(window: GameWindow | null): void {
    if (this.m_window === window) return
    this.m_window = window
    WinUser.user32?.ImmAssociateContext(window !== null && this.m_disabled === 0)
  }
  detatch(): void { this.attach(null) }

  serviceIMEMessage(windowsHandle: null, message: number, wParam: number, lParam: number): boolean {
    if (message !== WM_CHAR) return false
    const wchar = wParam & 0xffff
    if (this.m_window && (wchar >= 32 || wchar === VK_RETURN)) {
      G.TheWindowManager!.winSendInputMsg(this.m_window, GameWindowMessage.GWM_IME_CHAR, wchar, lParam)
      this.m_result = 0
      return true
    }
    return false
  }
  result(): number { return this.m_result }

  enable(): void { if (--this.m_disabled <= 0) this.m_disabled = 0 }
  disable(): void { this.m_disabled++ }
  isEnabled(): boolean { return this.m_disabled === 0 }
  isAttachedTo(window: GameWindow | null): boolean { return this.m_window === window }
  getWindow(): GameWindow | null { return this.m_window }
  isComposing(): boolean { return WinUser.user32!.ImmGetCompositionString() !== '' }
  getCompositionString(string: Ref<string>): void { string.value = WinUser.user32!.ImmGetCompositionString() }
  getCompositionCursorPosition(): number { return 0 }
}

/** Without a screen there is none, as in the reference, and everybody asks whether there is one. */
export function CreateIMEManagerInterface(): IMEManagerInterface | null { return WinUser.user32 ? new IMEManager() : null }
