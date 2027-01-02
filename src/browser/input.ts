// The worker's side of mouse and keyboard: USER32.DLL and DirectInput for the engine. src/browser/input-page.ts hears what the player does and shows the pointer.

import {
  DIERR_OTHERAPPHASPRIO, type DIDEVICEOBJECTDATA, DInput, DI_OK, File_access, G, type HCURSOR, type ICoord2D, type IDirectInputDevice8, Keyboard_KEY_NAMES_COUNT, MAKELONG, MOUSE_WHEEL_DELTA, PostMessage, type Ref, S_FALSE, type User32,
  VK_CAPITAL, WM_CHAR, WM_LBUTTONDBLCLK, WM_LBUTTONDOWN, WM_LBUTTONUP, WM_MBUTTONDBLCLK, WM_MBUTTONDOWN, WM_MBUTTONUP, WM_MOUSEMOVE, WM_MOUSEWHEEL, WM_RBUTTONDBLCLK, WM_RBUTTONDOWN, WM_RBUTTONUP, WinMainFile,
  WinUser,
} from '../engine/all.ts'
import { readCursor, type Cursor } from '../formats/ani.ts'
import type { InputMessage, PointerMessage } from './input-page.ts'
import type { Link } from './link.ts'

/** KEYBOARD_BUFFER_SIZE of Win32DIKeyboard.cpp */
const KEYBOARD_BUFFER_SIZE = 256

/** The keyboard of DirectInput: the window in front has it. */
class KeyboardDevice implements IDirectInputDevice8 {
  private readonly data: { key: number; isDown: boolean }[] = []
  private isAcquired = false
  private sequence = 0

  add(key: number, isDown: boolean): void {
    if (this.data.length < KEYBOARD_BUFFER_SIZE) this.data.push({ key, isDown })
  }

  /** Nobody hears how the keys that are down go up again. */
  forget(): void { this.data.length = 0 }

  Acquire(): number {
    if (!WinMainFile.isWinMainActive) {
      this.isAcquired = false
      return DIERR_OTHERAPPHASPRIO
    }
    if (this.isAcquired) return S_FALSE
    this.isAcquired = true
    return DI_OK
  }
  Unacquire(): number {
    this.isAcquired = false
    return DI_OK
  }
  GetDeviceData(rgdod: DIDEVICEOBJECTDATA, pdwInOut: Ref<number>): number {
    const next = this.data.shift()
    pdwInOut.value = next ? 1 : 0
    if (next) {
      rgdod.dwOfs = next.key
      rgdod.dwData = next.isDown ? 0x80 : 0
      rgdod.dwSequence = ++this.sequence
    }
    return DI_OK
  }
  Release(): number { return 0 }
}

interface LoadedCursor extends HCURSOR {
  readonly id: number
}

const Buttons = [
  { down: WM_LBUTTONDOWN, up: WM_LBUTTONUP, double: WM_LBUTTONDBLCLK },
  { down: WM_MBUTTONDOWN, up: WM_MBUTTONUP, double: WM_MBUTTONDBLCLK },
  { down: WM_RBUTTONDOWN, up: WM_RBUTTONUP, double: WM_RBUTTONDBLCLK },
] as const

/** A pixel that was divided by the size comes back as itself, though the part is not exact. */
const pixelOf = (part: number, size: number): number => Math.min(Math.floor(part * size + 1e-6), size - 1)

/** `onPress` is called behind each button and each key, and `onTouch` behind whatever the player does. */
export function startInput(link: Link, onPress: () => void, onTouch: () => void = () => {}): void {
  const send = (message: PointerMessage, transfer: Transferable[] = []): void => link.send('pointer', message, transfer)
  const keyboard = new KeyboardDevice()
  const cursors = new Map<string, LoadedCursor>()
  let shown: HCURSOR | null | undefined
  let isCapsOn = false
  let language = 0
  /** By their places the keys that are down as another one. */
  const meant = new Map<number, number>()
  let composition = ''
  let x = 0
  let y = 0

  const user32: User32 = {
    SetCursor(cursor) {
      if (cursor === shown) return
      shown = cursor
      send({ kind: 'show', id: cursor && (cursor as LoadedCursor).id })
    },
    LoadCursorFromFile(file) {
      const known = cursors.get(file)
      if (known) return known
      const loaded = { file, id: cursors.size }
      cursors.set(file, loaded)
      const cursor = readFile(file)
      send({ kind: 'load', id: loaded.id, cursor }, cursor?.images.map(({ rgba }) => rgba.buffer))
      return loaded
    },
    GetKeyState: key => (key === VK_CAPITAL && isCapsOn ? 1 : 0),
    GetKeyboardLayout: () => language,
    GetCursorPos(point: ICoord2D) {
      point.x = x
      point.y = y
    },
    ImmAssociateContext: isTyping => send({ kind: 'typing', isTyping }),
    ImmGetCompositionString: () => composition,
  }
  WinUser.user32 = user32
  DInput.DirectInput8Create = () => ({ CreateDevice: () => keyboard, Release: () => 0 })

  link.on<InputMessage>('input', message => {
    hear(message)
    onTouch()
  })
  const hear = (message: InputMessage): void => {
    if (message.kind === 'key') {
      const { key, isDown, letter } = message
      if (isDown) meant.set(key, letter ? keyOfLetter(letter, key) : key)
      keyboard.add(meant.get(key) ?? key, isDown)
      if (!isDown) meant.delete(key)
      return onPress()
    }
    if (message.kind === 'leave') {
      meant.clear()
      return keyboard.forget()
    }
    if (message.kind === 'caps') return void (isCapsOn = message.isOn)
    if (message.kind === 'layout') {
      // Some browsers know it only a moment after the start.
      if (language !== message.language) {
        language = message.language
        G.TheKeyboard?.initKeyNames()
      }
      return
    }
    if (message.kind === 'composition') return void (composition = message.text)

    // 0 would mean that Windows gave no time.
    const time = Math.max(1, message.time - performance.timeOrigin) >>> 0
    if (message.kind === 'text') {
      for (let i = 0; i < message.text.length; i++) PostMessage(WM_CHAR, message.text.charCodeAt(i), 0, time)
      return
    }
    const TheDisplay = G.TheDisplay
    if (!TheDisplay) return // The page tells the place again when the engine is ready.
    x = pixelOf(message.x, TheDisplay.getWidth())
    y = pixelOf(message.y, TheDisplay.getHeight())
    const place = MAKELONG(x, y)
    if (message.kind === 'move') PostMessage(WM_MOUSEMOVE, 0, place, time)
    else if (message.kind === 'wheel') PostMessage(WM_MOUSEWHEEL, MAKELONG(0, message.notches * MOUSE_WHEEL_DELTA), place, time)
    else {
      PostMessage(Buttons[message.button]![message.action], 0, place, time)
      onPress()
    }
  }
}

/**
 * The key that the engine takes for this letter, or `key`, on which it stands. The engine knows the letters by their places, on the keyboard of the game's own language: with an English game Y and Z were
 * exchanged on a German keyboard.
 */
function keyOfLetter(letter: string, key: number): number {
  const { TheKeyboard } = G, sign = letter.charCodeAt(0)
  if (!TheKeyboard || TheKeyboard.getPrintableKey(key, 0) === sign) return key
  for (let other = 0; other < Keyboard_KEY_NAMES_COUNT; other++) if (TheKeyboard.getPrintableKey(other, 0) === sign) return other
  return key
}

/** A pointer that is not there, or that nobody can read, is no reason to end the game. */
function readFile(name: string): Cursor | null {
  try {
    const bytes = G.TheFileSystem!.openFile(name, File_access.READ | File_access.BINARY)?.readEntireAndClose()
    return bytes ? readCursor(bytes) : null
  } catch (error) {
    console.warn(name, error)
    return null
  }
}
