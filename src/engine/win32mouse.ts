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

// Translated to TypeScript and changed: Win32Mouse.h and Win32Mouse.cpp.

import {
  G, type HCURSOR, HIWORD, LOWORD, MAX_2D_CURSOR_DIRECTIONS, MOUSE_NONE, MOUSE_OK, Mouse, MouseButtonState, type MouseIO, Mouse_MouseCursor, Mouse_NUM_MOUSE_EVENTS, WM_LBUTTONDBLCLK, WM_LBUTTONDOWN,
  WM_LBUTTONUP, WM_MBUTTONDBLCLK, WM_MBUTTONDOWN, WM_MBUTTONUP, WM_MOUSEMOVE, WM_MOUSEWHEEL, WM_RBUTTONDBLCLK, WM_RBUTTONDOWN, WM_RBUTTONUP, WinMainFile, WinUser,
} from './all.ts'

const { MBS_Up, MBS_Down, MBS_DoubleClick } = MouseButtonState

export const Win32MouseFile = {
  cursorResources: Array.from({ length: Mouse_MouseCursor.NUM_MOUSE_CURSORS }, () => new Array<HCURSOR | null>(MAX_2D_CURSOR_DIRECTIONS).fill(null)),
}

/** Mouse interface for when using only the Win32 messages */
export class Win32Mouse extends Mouse {
  /** this is our buffer of events that we receive via a WndProc message */
  m_eventBuffer: { msg: number; wParam: number; lParam: number; time: number }[] = Array.from({ length: Mouse_NUM_MOUSE_EVENTS }, () => ({ msg: 0, wParam: 0, lParam: 0, time: 0 }))
  /** insert new events at this index */
  m_nextFreeIndex: number = 0
  /** events retrieved through getMouseEvent will come from this index, then it will be incremented to the next index */
  m_nextGetIndex: number = 0
  /** keep track of last cursor image sent to D3D. */
  m_currentWin32Cursor: Mouse_MouseCursor = Mouse_MouseCursor.NONE
  /** current frame of directional cursor (frome 0 points up). */
  m_directionFrame: number = 0
  /** flag if window has lost focues and mouse should stop being updated. */
  m_lostFocus: boolean = false

  constructor() {
    super()
    for (const directions of Win32MouseFile.cursorResources) directions.fill(null)
  }

  override destroy(): void {
    // remove our global reference that was for the WndProc() only
    WinMainFile.TheWin32Mouse = null
    super.destroy()
  }

  /** Get a mouse event from the buffer if available, we need to translate from the windows message meanings to our own internal mouse structure */
  override getMouseEvent(result: MouseIO, flush: boolean): number {
    // if there is nothing here there is no event data to do
    if (this.m_eventBuffer[this.m_nextGetIndex]!.msg === 0) return MOUSE_NONE

    // translate the win32 mouse message to our own system
    this.translateEvent(this.m_nextGetIndex, result)

    // remove this event from the buffer by setting msg to zero
    this.m_eventBuffer[this.m_nextGetIndex]!.msg = 0

    // our next get index will now be advanced to the next index, wrapping at the mad
    this.m_nextGetIndex++
    if (this.m_nextGetIndex >= Mouse_NUM_MOUSE_EVENTS) this.m_nextGetIndex = 0

    // got event OK and all done with this one
    return MOUSE_OK
  }

  /** Translate a win32 mouse event to our own event info */
  translateEvent(eventIndex: number, result: MouseIO): void {
    const { msg, wParam, lParam, time } = this.m_eventBuffer[eventIndex]!

    // get the current input frame from the client, if we don't have a client (like in the GUI editor) we just use frame 1 so it registers with the system
    const frame = G.TheGameClient ? G.TheGameClient.getFrame() : 1

    // set these to defaults
    result.leftState = result.middleState = result.rightState = MBS_Up
    result.leftFrame = result.middleFrame = result.rightFrame = 0
    result.wheelPos = 0

    // Time is the same for all events, and so is the place
    result.time = time
    result.pos.x = LOWORD(lParam)
    result.pos.y = HIWORD(lParam)

    switch (msg) {
      case WM_LBUTTONDOWN:
        result.leftState = MBS_Down
        result.leftFrame = frame
        break
      case WM_LBUTTONUP:
        result.leftState = MBS_Up
        result.leftFrame = frame
        break
      case WM_LBUTTONDBLCLK:
        result.leftState = MBS_DoubleClick
        result.leftFrame = frame
        break

      case WM_MBUTTONDOWN:
        result.middleState = MBS_Down
        result.middleFrame = frame
        break
      case WM_MBUTTONUP:
        result.middleState = MBS_Up
        result.middleFrame = frame
        break
      case WM_MBUTTONDBLCLK:
        result.middleState = MBS_DoubleClick
        result.middleFrame = frame
        break

      case WM_RBUTTONDOWN:
        result.rightState = MBS_Down
        result.rightFrame = frame
        break
      case WM_RBUTTONUP:
        result.rightState = MBS_Up
        result.rightFrame = frame
        break
      case WM_RBUTTONDBLCLK:
        result.rightState = MBS_DoubleClick
        result.rightFrame = frame
        break

      case WM_MOUSEMOVE:
        break

      case WM_MOUSEWHEEL:
        // note the short cast here to keep signed information in tact
        result.wheelPos = (HIWORD(wParam) << 16) >> 16
        break
    }
  }

  override init(): void {
    // extending functionality
    super.init()

    // when we receive messages from a Windows message procedure, the mouse moves report the current cursor position and not deltas, our mouse
    // needs to process those positions as absolute and not relative
    this.m_inputMovesAbsolute = true
  }

  /** Add a window message event along with its WPARAM and LPARAM parameters to our input storage buffer */
  addWin32Event(msg: number, wParam: number, lParam: number, time: number): void {
    const event = this.m_eventBuffer[this.m_nextFreeIndex]!

    // we can only add this event if our next free index does not already have an event in it, if it does ... our buffer is full and this input event will be lost
    if (event.msg !== 0) return

    // add to this index
    event.msg = msg
    event.wParam = wParam
    event.lParam = lParam
    event.time = time

    // wrap index at max
    this.m_nextFreeIndex++
    if (this.m_nextFreeIndex >= Mouse_NUM_MOUSE_EVENTS) this.m_nextFreeIndex = 0
  }
  lostFocus(state: boolean): void { this.m_lostFocus = state }

  override setVisibility(visible: boolean): void {
    // Extend
    super.setVisibility(visible)
    // Maybe need to set cursor to force hiding of some cursors.
    Win32Mouse.prototype.setCursor.call(this, this.getMouseCursor())
  }

  /** Preload all the cursors we may need during the game.  This must be done before the D3D device is created to avoid cursor corruption on buggy ATI Radeon cards. */
  override initCursorResources(): void {
    for (let cursor: number = Mouse_MouseCursor.FIRST_CURSOR; cursor < Mouse_MouseCursor.NUM_MOUSE_CURSORS; cursor++) {
      const { numDirections, textureName } = this.m_cursorInfo[cursor]!
      const resources = Win32MouseFile.cursorResources[cursor]!
      for (let direction = 0; direction < numDirections; direction++) {
        if (resources[direction] || textureName === '') continue
        // this cursor has never been loaded before. Check if this is a directional cursor
        const resourcePath = `data\\cursors\\${textureName}${numDirections > 1 ? direction : ''}.ANI`
        resources[direction] = WinUser.user32?.LoadCursorFromFile(resourcePath) ?? null
      }
    }
  }

  /** Super basic simplistic cursor */
  override setCursor(cursor: Mouse_MouseCursor): void {
    // extend
    super.setCursor(cursor)

    if (this.m_lostFocus) return // stop messing with mouse cursor if we don't have focus.

    if (cursor === Mouse_MouseCursor.NONE || !this.m_visible) WinUser.user32?.SetCursor(null)
    else WinUser.user32?.SetCursor(Win32MouseFile.cursorResources[cursor]![this.m_directionFrame]!)

    // save current cursor
    this.m_currentWin32Cursor = this.m_currentCursor = cursor
  }

  override capture(): void {}
  override releaseCapture(): void {}
}
