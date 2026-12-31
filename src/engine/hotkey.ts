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

// Translated to TypeScript and changed: HotKey.h and HotKey.cpp.

import {
  AudioEventRTS, G, GadgetGameMessage, type GameMessage, GameMessageDisposition, GameMessageTranslator, GameMessage_Type, type GameWindow, KEY_STATE_ALT, KEY_STATE_CONTROL, KEY_STATE_SHIFT,
  MappableKeyModState, SubsystemInterface, WIN_STATUS_ENABLED, WIN_STATUS_HIDDEN, toLower, translate_UnicodeString,
} from './all.ts'

export class HotKeyTranslator extends GameMessageTranslator {
  override translateGameMessage(msg: GameMessage): GameMessageDisposition {
    let disp: GameMessageDisposition = GameMessageDisposition.KEEP_MESSAGE
    const t = msg.getType()

    if (t === GameMessage_Type.MSG_RAW_KEY_UP) {
      const keyState = msg.getArgument(1).integer

      // for our purposes here, we don't care to distinguish between right and left keys,
      // so just fudge a little to simplify things.
      let newModState = 0

      if (keyState & KEY_STATE_CONTROL) {
        newModState |= MappableKeyModState.CTRL
      }

      if (keyState & KEY_STATE_SHIFT) {
        newModState |= MappableKeyModState.SHIFT
      }

      if (keyState & KEY_STATE_ALT) {
        newModState |= MappableKeyModState.ALT
      }
      if (newModState !== 0) return disp
      const key = G.TheKeyboard!.getPrintableKey(msg.getArgument(0).integer, 0)
      const uKey = key === 0 ? '' : String.fromCharCode(key)
      const aKey = translate_UnicodeString(uKey)
      if (G.TheHotKeyManager && G.TheHotKeyManager.executeHotKey(aKey)) disp = GameMessageDisposition.DESTROY_MESSAGE
    }
    return disp
  }
  override destroy(): void { super.destroy() }
}

export class HotKey {
  m_win: GameWindow | null = null
  m_key: string = ''
}

export class HotKeyManager extends SubsystemInterface {
  m_hotKeyMap: Map<string, HotKey> = new Map()
  override destroy(): void {
    this.m_hotKeyMap.clear()
    super.destroy()
  }
  override init(): void { this.m_hotKeyMap.clear() }
  override update(): void {}
  override reset(): void { this.m_hotKeyMap.clear() }
  addHotKey(win: GameWindow | null, keyIn: string): void {
    const key = toLower(keyIn)
    if (this.m_hotKeyMap.has(key)) {
      return
    }
    const newHK = new HotKey()
    newHK.m_key = key
    newHK.m_win = win
    this.m_hotKeyMap.set(key, newHK)
  }
  executeHotKey(keyIn: string): boolean {
    const key = toLower(keyIn)
    const it = this.m_hotKeyMap.get(key)
    if (it === undefined) return false
    const win = it.m_win
    if (!win) return false
    if (!(win.winGetStatus() & WIN_STATUS_HIDDEN)) {
      if (win.winGetStatus() & WIN_STATUS_ENABLED) {
        G.TheWindowManager!.winSendSystemMsg(win.winGetParent(), GadgetGameMessage.GBM_SELECTED, win, win.winGetWindowId())

        // here we make the same click sound that the GUI uses when you click a button
        const buttonClick = new AudioEventRTS('GUIClick')

        if (G.TheAudio) {
          G.TheAudio.addAudioEvent(buttonClick)
        }
        return true
      }

      const disabledClick = new AudioEventRTS('GUIClickDisabled')
      if (G.TheAudio) {
        G.TheAudio.addAudioEvent(disabledClick)
      }
    }
    return false
  }
  searchHotKey(label: string): string { return this.searchHotKey_UnicodeString(G.TheGameText!.fetch(label)) }
  searchHotKey_UnicodeString(uStr: string): string {
    const marker = uStr.indexOf('&')
    // found a '&' - now look for the next char
    if (marker !== -1) return translate_UnicodeString(uStr.slice(marker + 1, marker + 2))
    return ''
  }
}
