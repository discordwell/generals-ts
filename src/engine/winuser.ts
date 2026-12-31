// USER32.DLL as the C++ calls it for the pointer of the mouse and for the keyboard. src/browser/input.ts implements it. Without a screen `user32` is null. The messages of a window are in winmain.ts.
//
// The upper left corner of the window is at 0, 0 of the screen, so ScreenToClient has nothing to do and is left out.

import type { ICoord2D } from './basetype.ts'

export const VK_RETURN = 0x0d
export const VK_CAPITAL = 0x14

/** A pointer that was loaded. Only who made it looks into it. */
export type HCURSOR = { readonly file: string }

export interface User32 {
  /** Shows this pointer over the window from now on, or none. */
  SetCursor(cursor: HCURSOR | null): void
  /** An .ani or .cur file. One that is missing gives the pointer of the system, or the player would see none. */
  LoadCursorFromFile(lpFileName: string): HCURSOR
  /** Bit 0: the key is switched on. */
  GetKeyState(nVirtKey: number): number
  /** Its lower 16 bits are the language, as in 0x040c for French. */
  GetKeyboardLayout(idThread: number): number
  GetCursorPos(lpPoint: ICoord2D): void
  /** Of IMM32.DLL: whether a line of text takes the keys, so that the browser puts accents and the signs of Asian scripts together. */
  ImmAssociateContext(isTyping: boolean): void
  /** What is put together at the moment. */
  ImmGetCompositionString(): string
}

export const WinUser = { user32: null as User32 | null }
