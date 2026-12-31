// DirectInput 8 as the C++ calls it: what dinput.h has for a keyboard. src/browser/input.ts implements it. Without one DirectInput8Create is null, as if DINPUT8.DLL were missing.
//
// Left out is what a browser gives no choice in: the format of the data, the cooperative level and the size of the buffer. The device belongs to the window in front, gives its data in
// order, and holds as many as Win32DIKeyboard.cpp asks for. `dwOfs` is the scan code, which is also the number of a key in KeyDefType.

import type { Ref } from './ref.ts'

export const DI_OK = 0
export const S_FALSE = 1
export const DIERR_INVALIDPARAM = 0x80070057 | 0
export const DIERR_NOTINITIALIZED = 0x80070015 | 0
export const DIERR_INPUTLOST = 0x8007001e | 0
export const DIERR_NOTACQUIRED = 0x8007000c | 0
export const DIERR_OTHERAPPHASPRIO = 0x80070005 | 0

export class DIDEVICEOBJECTDATA {
  dwOfs: number = 0
  /** Its bit 0x80 is set when the key went down. */
  dwData: number = 0
  dwSequence: number = 0
}

export interface IDirectInputDevice8 {
  Acquire(): number
  Unacquire(): number
  /** One element, and none behind it: `pdwInOut` comes with 1 and leaves with 1 or 0. */
  GetDeviceData(rgdod: DIDEVICEOBJECTDATA, pdwInOut: Ref<number>): number
  Release(): number
}

export interface IDirectInput8 {
  /** Of the one kind there is, GUID_SysKeyboard. */
  CreateDevice(): IDirectInputDevice8
  Release(): number
}

export const DInput = {
  DirectInput8Create: null as (() => IDirectInput8) | null,
}
