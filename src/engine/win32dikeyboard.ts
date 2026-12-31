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

// Translated to TypeScript and changed: Win32DIKeyboard.h and Win32DIKeyboard.cpp. Left out: the names of the errors, which only a debug build prints.

import {
  DIDEVICEOBJECTDATA, DIERR_INPUTLOST, DIERR_NOTACQUIRED, DI_OK, DInput, type IDirectInput8, type IDirectInputDevice8, KEY_STATE_CAPSLOCK, KEY_STATE_DOWN, KEY_STATE_UP, KeyDefType, Keyboard, type KeyboardIO,
  KeyboardIO_StatusType, S_FALSE, VK_CAPITAL, WinUser, ref,
} from './all.ts'

const kbdat = new DIDEVICEOBJECTDATA()
const num = ref(0)

/** Class for interfacing with the keyboard using direct input as the implementation */
export class DirectInputKeyboard extends Keyboard {
  /** pointer to direct input interface */
  m_pDirectInput: IDirectInput8 | null = null
  /** pointer to keyboard device */
  m_pKeyboardDevice: IDirectInputDevice8 | null = null

  constructor() {
    super()
    if (DirectInputKeyboard.prototype.getCapsState.call(this)) this.m_modifiers |= KEY_STATE_CAPSLOCK
  }

  override destroy(): void {
    // close keyboard and release all resource
    this.closeKeyboard()
    super.destroy()
  }

  override init(): void {
    // extending functionality
    super.init()

    // open the direct input keyboard
    this.openKeyboard()
  }

  /** Return TRUE if the caps lock key is down/hilighted */
  override getCapsState(): boolean { return ((WinUser.user32?.GetKeyState(VK_CAPITAL) ?? 0) & 0x01) !== 0 }

  /** create our interface to the direct input keybard */
  openKeyboard(): void {
    // create our interface to direct input
    this.m_pDirectInput = DInput.DirectInput8Create?.() ?? null
    if (!this.m_pDirectInput) return

    // obtain an interface to the system keyboard device
    this.m_pKeyboardDevice = this.m_pDirectInput.CreateDevice()

    // acquire the keyboard. This can fail in windowed mode, and we can re-acquire later. So don't close the keyboard. jba.
    this.m_pKeyboardDevice.Acquire()
  }

  /** close the direct input keyboard */
  closeKeyboard(): void {
    if (this.m_pKeyboardDevice) {
      this.m_pKeyboardDevice.Unacquire()
      this.m_pKeyboardDevice.Release()
      this.m_pKeyboardDevice = null
    }
    if (this.m_pDirectInput) {
      this.m_pDirectInput.Release()
      this.m_pDirectInput = null
    }
  }

  /** Get a single keyboard event from direct input */
  override getKey(key: KeyboardIO): void {
    key.sequence = 0
    key.key = KeyDefType.KEY_NONE

    const { m_pKeyboardDevice } = this
    if (!m_pKeyboardDevice) return

    // get 1 key, if available
    num.value = 1
    let hr = m_pKeyboardDevice.Acquire()
    if (hr === DI_OK || hr === S_FALSE) hr = m_pKeyboardDevice.GetDeviceData(kbdat, num)
    switch (hr) {
      case DI_OK:
        break

      case DIERR_INPUTLOST:
      case DIERR_NOTACQUIRED:
        // if we lost focus, attempt to re-acquire
        hr = m_pKeyboardDevice.Acquire()
        // this will tell the system to loop again
        if (hr === DI_OK || hr === S_FALSE) key.key = KeyDefType.KEY_LOST
        return

      default:
        return
    }

    // no keys returned
    if (num.value === 0) return

    // set the key
    key.key = kbdat.dwOfs & 0xff

    // sequence
    key.sequence = kbdat.dwSequence

    // state of key, note we are setting the key state here with an assignment and not a bit set of the up/down state, this is the "start" of building this "key"
    key.state = kbdat.dwData & 0x0080 ? KEY_STATE_DOWN : KEY_STATE_UP

    // set status as unused (unprocessed)
    key.status = KeyboardIO_StatusType.STATUS_UNUSED
  }
}
