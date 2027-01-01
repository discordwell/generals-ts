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

// Translated to TypeScript and changed: Keyboard.h and Keyboard.cpp.
//
// Two repairs of the reference are in here. A key gets the shift, control and alt that are held when it is its turn, and not those at the end of the frame. And resetKeys lets go of
// shift, control and alt with a message, or the game stays in its mode for waypoints when alt and tab lead to another window. Here it does so for the arrows too, or the view scrolls on.

import {
  Clock, G, GameIsAlpha, type GameMessage, GameMessage_Type, KEY_STATE_AUTOREPEAT, KEY_STATE_CAPSLOCK, KEY_STATE_DOWN, KEY_STATE_LALT, KEY_STATE_LCONTROL, KEY_STATE_LSHIFT, KEY_STATE_NONE, KEY_STATE_RALT,
  KEY_STATE_RCONTROL, KEY_STATE_RSHIFT, KEY_STATE_SHIFT2, KEY_STATE_UP, KeyDefType, KeyboardIO_StatusType, Keyboard_KEY_NAMES_COUNT, Keyboard_KEY_REPEAT_DELAY, Keyboard_MAX_KEY_STATES, Keyboard_NUM_KEYS,
  LanguageFile, LanguageID, SubsystemInterface, WinUser,
} from './all.ts'

/** Holds a single keyboard event */
export class KeyboardIO {
  /** key data */
  key: number = 0
  status: number = 0
  /** KEY_STATE_* */
  state: number = 0
  /** sequence info from DirectX used for order */
  sequence: number = 0

  clear(): void {
    this.key = 0
    this.status = 0
    this.state = 0
    this.sequence = 0
  }
}

/** The keys that carry another sign in each language, in the order of the strings below. */
const K = KeyDefType
const LanguageKeys = [
  K.KEY_KPDEL,
  K.KEY_A, K.KEY_B, K.KEY_C, K.KEY_D, K.KEY_E, K.KEY_F, K.KEY_G, K.KEY_H, K.KEY_I, K.KEY_J, K.KEY_K, K.KEY_L, K.KEY_M,
  K.KEY_N, K.KEY_O, K.KEY_P, K.KEY_Q, K.KEY_R, K.KEY_S, K.KEY_T, K.KEY_U, K.KEY_V, K.KEY_W, K.KEY_X, K.KEY_Y, K.KEY_Z,
  K.KEY_1, K.KEY_2, K.KEY_3, K.KEY_4, K.KEY_5, K.KEY_6, K.KEY_7, K.KEY_8, K.KEY_9, K.KEY_0,
  K.KEY_COMMA, K.KEY_PERIOD, K.KEY_SLASH, K.KEY_LBRACKET, K.KEY_RBRACKET, K.KEY_SEMICOLON, K.KEY_APOSTROPHE, K.KEY_TICK, K.KEY_BACKSLASH, K.KEY_MINUS, K.KEY_EQUAL, K.KEY_102,
]

/** What each key writes alone, with shift, and with the second shift, which is the right alt. A blank is no sign. */
const US = [
  ".abcdefghijklmnopqrstuvwxyz1234567890,./[];'`\\-= ",
  '.ABCDEFGHIJKLMNOPQRSTUVWXYZ!@#$%^&*()<>?{}:"~|_+ ',
  '                                                 ',
] as const
const UK = [
  ".abcdefghijklmnopqrstuvwxyz1234567890,./[];'`#-=\\",
  '.ABCDEFGHIJKLMNOPQRSTUVWXYZ!"\xa3$%^&*()<>?{}:@\xac~_+|',
  '                              \u20ac             \xa6    ',
] as const
const GERMAN = [
  ',abcdefghijklmnopqrstuvwxzy1234567890,.-\xfc+\xf6\xe4^#\xdf\xb4<',
  ',ABCDEFGHIJKLMNOPQRSTUVWXZY!"\xa7$%&/()=;:_\xdc*\xd6\xc4\xb0\'?`>',
  '             \xb5   @          \xb2\xb3   {[]}    ~    \\ |',
] as const
const FRENCH = [
  '.qbcdefghijkl,noparstuvzxyw&\xe9"\'(-\xe8_\xe7\xe0;:!^$m\xf9\xb2*)=<',
  '.QBCDEFGHIJKL?NOPARSTUVZXYW1234567890./\xa7\xa8\xa3M% \xb5\xb0+>',
  '                            ~#{[|`\\ @    \xa4    ]} ',
] as const
const ITALIAN = [
  ".abcdefghijklmnopqrstuvwxyz1234567890,.-\xe8+\xf2\xe0\\\xf9'\xec<",
  '.ABCDEFGHIJKLMNOPQRSTUVWXYZ!"\xa3$%&/()=;:_\xe9*\xe7\xb0|\xa7?^>',
  '                                        []@#     ',
] as const

export abstract class Keyboard extends SubsystemInterface {
  m_modifiers: number = KEY_STATE_NONE
  /** what key is the secondary shift key */
  m_shift2Key: number = KeyDefType.KEY_NONE
  /** the keys. The C++ has two less, and writes a repeated key and the end of the list behind it when a frame brings as many keys as fit. */
  m_keys: KeyboardIO[] = Array.from({ length: Keyboard_NUM_KEYS + 2 }, () => new KeyboardIO())
  /** the key status flags */
  m_keyStatus: KeyboardIO[] = Array.from({ length: Keyboard_NUM_KEYS }, () => new KeyboardIO())
  m_keyNames: { stdKey: number; shifted: number; shifted2: number }[] = Array.from({ length: Keyboard_KEY_NAMES_COUNT }, () => ({ stdKey: 0, shifted: 0, shifted2: 0 }))
  /** frame input was gathered on */
  m_inputFrame: number = 0
  private m_isNewRound = true
  private m_heardIn = 0

  /** Given the state of the device, create messages from the input and place them on the message stream */
  createStreamMessages(): void {
    if (G.TheMessageStream === null) return

    for (let index = 0; this.m_keys[index]!.key !== KeyDefType.KEY_NONE; index++) {
      const key = this.m_keys[index]!
      // add message to stream
      let msg: GameMessage | null = null
      if (key.state & KEY_STATE_DOWN) msg = G.TheMessageStream.appendMessage_GameMessage_Type(GameMessage_Type.MSG_RAW_KEY_DOWN)
      else if (key.state & KEY_STATE_UP) msg = G.TheMessageStream.appendMessage_GameMessage_Type(GameMessage_Type.MSG_RAW_KEY_UP)

      // fill out message arguments
      if (msg) {
        msg.appendIntegerArgument(key.key)
        msg.appendIntegerArgument(key.state)
      }
    }
  }

  /** update all our key state data */
  updateKeys(): void {
    const { m_keys, m_keyStatus } = this
    let index = 0

    // get latest keys
    do {
      do {
        // get a single key
        this.getKey(m_keys[index]!)

        // if we get back that our device was lost, we haven't been paying attention to the keyboard, lets start over now
        if (m_keys[index]!.key === KeyDefType.KEY_LOST) {
          this.resetKeys()
          index = 0
        }
      } while (m_keys[index]!.key === KeyDefType.KEY_LOST)
    } while (m_keys[index++]!.key !== KeyDefType.KEY_NONE)

    // update keyboard status array
    for (index = 0; m_keys[index]!.key !== KeyDefType.KEY_NONE; index++) {
      const io = m_keys[index]!
      const status = m_keyStatus[io.key]!
      status.state = io.state
      status.status = io.status
      status.sequence = this.m_inputFrame

      switch (io.key) {
        // prevent ALT-TAB from causing a TAB event
        case KeyDefType.KEY_TAB:
          if (m_keyStatus[KeyDefType.KEY_LALT]!.state & KEY_STATE_DOWN || m_keyStatus[KeyDefType.KEY_RALT]!.state & KEY_STATE_DOWN) io.status = KeyboardIO_StatusType.STATUS_USED
          break

        case KeyDefType.KEY_CAPS:
        case KeyDefType.KEY_LCTRL:
        case KeyDefType.KEY_RCTRL:
        case KeyDefType.KEY_LSHIFT:
        case KeyDefType.KEY_RSHIFT:
        case KeyDefType.KEY_LALT:
        case KeyDefType.KEY_RALT:
          // this keeps our internal key state accurate event though we don't use the returned translation
          this.translateKey(io.key)
          break
      }

      // set in the modifier data into the already existing up/down state
      io.state |= this.m_modifiers
    }

    // check for key repeats
    if (this.m_isNewRound) this.checkKeyRepeat()
  }

  /** check key repeat sequences, TRUE is returned if repeat is occurring */
  checkKeyRepeat(): boolean {
    const { m_keys, m_keyStatus } = this

    // Find end of real keys for this frame
    let index = 0
    while (m_keys[index]!.key !== KeyDefType.KEY_NONE) index++

    // Scan Keyboard status array for first key down long enough to repeat
    for (let key = 0; key < Keyboard_NUM_KEYS; key++) {
      const status = m_keyStatus[key]!
      if (status.state & KEY_STATE_DOWN && (this.m_inputFrame - status.sequence) >>> 0 > Keyboard_KEY_REPEAT_DELAY) {
        // Add key to this frame
        const io = m_keys[index]!
        io.key = key
        io.state = KEY_STATE_DOWN | KEY_STATE_AUTOREPEAT | this.m_modifiers // note: not a bitset; this is an assignment
        io.status = KeyboardIO_StatusType.STATUS_UNUSED

        // Set End Flag
        m_keys[++index]!.key = KeyDefType.KEY_NONE

        // Set all keys as new to prevent multiple keys repeating
        for (const other of m_keyStatus) other.sequence = this.m_inputFrame

        // Set repeated key so it will repeat again in the next frame
        status.sequence = (this.m_inputFrame - (Keyboard_KEY_REPEAT_DELAY + 2)) >>> 0
        return true
      }
    }
    return false
  }

  /** Initialize the keyboard key-names array */
  initKeyNames(): void {
    for (const name of this.m_keyNames) name.stdKey = name.shifted = name.shifted2 = 0
    this.m_shift2Key = KeyDefType.KEY_NONE

    const setKeyName = (stdKey: string, shifted: string, shifted2: string, key: number): void => {
      const name = this.m_keyNames[key]!
      const code = (sign: string): number => (sign === '' ? 0 : sign.charCodeAt(0))
      name.stdKey = code(stdKey)
      name.shifted = code(shifted)
      name.shifted2 = code(shifted2)
    }

    // generic to all languages
    setKeyName('\b', '\b', '', KeyDefType.KEY_DEL)
    setKeyName('\b', '\b', '', KeyDefType.KEY_BACKSPACE)
    setKeyName('\t', '\t', '', KeyDefType.KEY_TAB)
    setKeyName('\n', '\n', '', KeyDefType.KEY_ENTER)
    setKeyName('1', '1', '', KeyDefType.KEY_KP1)
    setKeyName('2', '2', '', KeyDefType.KEY_KP2)
    setKeyName('3', '3', '', KeyDefType.KEY_KP3)
    setKeyName('4', '4', '', KeyDefType.KEY_KP4)
    setKeyName('5', '5', '', KeyDefType.KEY_KP5)
    setKeyName('6', '6', '', KeyDefType.KEY_KP6)
    setKeyName('7', '7', '', KeyDefType.KEY_KP7)
    setKeyName('8', '8', '', KeyDefType.KEY_KP8)
    setKeyName('9', '9', '', KeyDefType.KEY_KP9)
    setKeyName('0', '0', '', KeyDefType.KEY_KP0)
    setKeyName(' ', ' ', '', KeyDefType.KEY_SPACE)
    setKeyName('-', '-', '', KeyDefType.KEY_KPMINUS)
    setKeyName('+', '+', '', KeyDefType.KEY_KPPLUS)
    setKeyName('\n', '\n', '', KeyDefType.KEY_KPENTER)
    setKeyName('/', '/', '', KeyDefType.KEY_KPSLASH)
    setKeyName('*', '*', '', KeyDefType.KEY_KPSTAR)

    const low = (WinUser.user32?.GetKeyboardLayout(0) ?? 0) & 0xffff
    let currentLanguage: LanguageID = LanguageFile.OurLanguage
    if (low === 0x040c || low === 0x080c || low === 0x0c0c || low === 0x100c || low === 0x140c) currentLanguage = LanguageID.LANGUAGE_ID_FRENCH

    let signs: readonly [string, string, string]
    switch (currentLanguage) {
      case LanguageID.LANGUAGE_ID_UK:
        signs = UK
        break
      case LanguageID.LANGUAGE_ID_GERMAN:
        signs = GERMAN
        break
      case LanguageID.LANGUAGE_ID_FRENCH:
        signs = FRENCH
        break
      case LanguageID.LANGUAGE_ID_ITALIAN:
        signs = ITALIAN
        break
      default:
        signs = US
    }
    LanguageKeys.forEach((key, i) => setKeyName(signs[0][i]!.trim(), signs[1][i]!.trim(), signs[2][i]!.trim(), key))
    if (signs !== US) this.m_shift2Key = KeyDefType.KEY_RALT
  }

  /** initialize the keyboard, only extend this functionality, do not replace */
  override init(): void {
    // initialize the key names
    this.initKeyNames()

    // first input frame
    this.m_inputFrame = 0
  }

  override reset(): void {}

  /** gather current state of all keys, extend this functionality, do not replace */
  override update(): void {
    // increment input frame. The C++ comes here 30 times a second. Here each picture counts and, in a game over a network, each event of the mouse, so a key that was only struck would come again: no more than 30 rounds a second count.
    const thirtieth = Math.floor(Clock.timeGetTime() * 0.03)
    this.m_isNewRound = thirtieth === 0 || thirtieth !== this.m_heardIn
    this.m_heardIn = thirtieth
    if (this.m_isNewRound) this.m_inputFrame = (this.m_inputFrame + 1) >>> 0

    // update the key data
    this.updateKeys()
  }

  /** get state of caps lock key, return TRUE if down */
  abstract getCapsState(): boolean

  /** Reset the state data for the keys, we likely want to do this when we once again gain focus to our app from something like an alt tab */
  resetKeys(): void {
    this.emitModifierKeyUps()

    for (const io of this.m_keys) io.clear()
    for (const io of this.m_keyStatus) io.clear()
    this.m_modifiers = KEY_STATE_NONE
    if (this.getCapsState()) this.m_modifiers |= KEY_STATE_CAPSLOCK
  }

  /** Of the reference, for the keys that the game does something with as long as they are held. */
  emitModifierKeyUps(): void {
    for (const key of [K.KEY_LCTRL, K.KEY_RCTRL, K.KEY_LSHIFT, K.KEY_RSHIFT, K.KEY_LALT, K.KEY_RALT, K.KEY_UP, K.KEY_DOWN, K.KEY_LEFT, K.KEY_RIGHT]) {
      if (this.m_keyStatus[key]!.state & KEY_STATE_DOWN) {
        const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_RAW_KEY_UP)
        msg.appendIntegerArgument(key)
        msg.appendIntegerArgument(KEY_STATE_UP)
      }
    }
  }

  getKeyStatusData(key: number): number { return this.m_keyStatus[key]!.status }
  getKeyStateBit(key: number, bit: number): boolean { return (this.m_keyStatus[key]!.state & bit) !== 0 }
  setKeyStatusData(key: number, data: KeyboardIO_StatusType): void { this.m_keyStatus[key]!.status = data }

  /** The bit of a key that is held: on while it is down. */
  private translateModifier(key: number, bit: number): 0 {
    if (this.getKeyStateBit(key, KEY_STATE_DOWN)) this.m_modifiers |= bit
    else this.m_modifiers &= ~bit
    return 0
  }

  /**
   * This routine must be called with every character to properly monitor the shift state.  Takes a keycode as
   * input, and returns the UNICODE char representing the character.
   */
  translateKey(keyCode: number): number {
    if (keyCode > 0x00ff) return keyCode

    switch (keyCode) {
      case KeyDefType.KEY_CAPS:
        if (this.getKeyStatusData(KeyDefType.KEY_CAPS) === KeyboardIO_StatusType.STATUS_UNUSED) {
          if (this.getKeyStateBit(KeyDefType.KEY_CAPS, KEY_STATE_DOWN)) this.m_modifiers ^= KEY_STATE_CAPSLOCK
          this.setKeyStatusData(KeyDefType.KEY_CAPS, KeyboardIO_StatusType.STATUS_USED)
        }
        return 0

      case KeyDefType.KEY_LSHIFT: return this.translateModifier(keyCode, KEY_STATE_LSHIFT)
      case KeyDefType.KEY_RSHIFT: return this.translateModifier(keyCode, KEY_STATE_RSHIFT)
      case KeyDefType.KEY_LCTRL: return this.translateModifier(keyCode, KEY_STATE_LCONTROL)
      case KeyDefType.KEY_RCTRL: return this.translateModifier(keyCode, KEY_STATE_RCONTROL)
      case KeyDefType.KEY_LALT: return this.translateModifier(keyCode, KEY_STATE_LALT)
      case KeyDefType.KEY_RALT: return this.translateModifier(keyCode, KEY_STATE_RALT)
    }

    if (keyCode === this.m_shift2Key) return this.translateModifier(keyCode, KEY_STATE_SHIFT2)

    const name = this.m_keyNames[keyCode]!
    if (this.m_modifiers & KEY_STATE_SHIFT2) return name.shifted2
    if (this.isShift() || (this.getCapsState() && GameIsAlpha(name.stdKey))) return name.shifted
    return name.stdKey
  }

  /** returns true if any shift state is pressed */
  isShift(): boolean { return (this.m_modifiers & (KEY_STATE_LSHIFT | KEY_STATE_RSHIFT | KEY_STATE_SHIFT2)) !== 0 }
  /** returns true if any control state is pressed */
  isCtrl(): boolean { return (this.m_modifiers & (KEY_STATE_LCONTROL | KEY_STATE_RCONTROL)) !== 0 }
  /** returns true if any alt state is pressed */
  isAlt(): boolean { return (this.m_modifiers & (KEY_STATE_LALT | KEY_STATE_RALT)) !== 0 }
  getModifierFlags(): number { return this.m_modifiers }

  getPrintableKey(key: number, state: number): number {
    if (key < 0 || key >= Keyboard_KEY_NAMES_COUNT || state < 0 || state >= Keyboard_MAX_KEY_STATES) return 0
    if (state === 0) return this.m_keyNames[key]!.stdKey
    if (state === 1) return this.m_keyNames[key]!.shifted
    return this.m_keyNames[key]!.shifted2
  }

  /** get the key data for a single key, KEY_NONE should be returned when no key data is available to get anymore, you must implement this for your device */
  abstract getKey(key: KeyboardIO): void
}
