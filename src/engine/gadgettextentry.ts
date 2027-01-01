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

// Translated to TypeScript and changed: GadgetTextEntry.cpp and GadgetTextEntry.h.

import {
  type _EntryData, G, GadgetGameMessage, GameDarkenColor, type GameFont, type GameWindow, GameWindowMessage, GWS_COMBO_BOX, GWS_ENTRY_FIELD, GWS_MOUSE_TRACK, type Image, KEY_STATE_ALT, KEY_STATE_CONTROL,
  KEY_STATE_DOWN, KeyDefType, type Ref, ref, WIN_STATE_HILITED, WIN_STATE_SELECTED, type WindowMsgData, WindowMsgHandledType,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

/** VK_RETURN of Windows */
const VK_RETURN = 0x0d
/** L'*' */
const ASTERISK = 0x2a

/** Handle input for text entry field */
export function GadgetTextEntryInput(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  const e = window.winGetUserData() as _EntryData
  const instData = window.winGetInstanceData()

  if (G.TheIMEManager && G.TheIMEManager.isAttachedTo(window) && G.TheIMEManager.isComposing()) {
    // ignore input while IME has focus
    return MSG_HANDLED
  }

  switch (msg) {
    case GameWindowMessage.GWM_IME_CHAR: {
      const ch = (mData1 as number) & 0xffff

      if (ch === VK_RETURN) {
        // Done with this edit
        G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GEM_EDIT_DONE, window, 0)
        return MSG_HANDLED
      }

      if (ch) {
        // Constrain keys based on rules for entry box.
        if (e.numericalOnly) {
          if (G.TheWindowManager!.winIsDigit(ch) === 0) return MSG_HANDLED
        }
        if (e.alphaNumericalOnly) {
          if (G.TheWindowManager!.winIsAlNum(ch) === 0) return MSG_HANDLED
        }
        if (e.aSCIIOnly) {
          if (G.TheWindowManager!.winIsAscii(ch) === 0) return MSG_HANDLED
        }

        if (e.isMarked) clearText(e)
        if (e.charPos < e.maxTextLen - 1) {
          e.text!.appendChar(ch)
          e.sText!.appendChar(ASTERISK)
          e.charPos = (e.charPos + 1) & 0xffff

          G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GEM_UPDATE_TEXT, window, 0)
        }
      }
      break
    }

    case GameWindowMessage.GWM_CHAR: {
      const state = mData2 as number

      if (state & KEY_STATE_DOWN && state & (KEY_STATE_ALT | KEY_STATE_CONTROL)) return MSG_IGNORED // text extries shouldn't care about CTRL+* or ALT+*

      switch (mData1) {
        // Don't process these keys
        case KeyDefType.KEY_ESC:
        case KeyDefType.KEY_PGUP:
        case KeyDefType.KEY_PGDN:
        case KeyDefType.KEY_HOME:
        case KeyDefType.KEY_END:
        case KeyDefType.KEY_F1:
        case KeyDefType.KEY_F2:
        case KeyDefType.KEY_F3:
        case KeyDefType.KEY_F4:
        case KeyDefType.KEY_F5:
        case KeyDefType.KEY_F6:
        case KeyDefType.KEY_F7:
        case KeyDefType.KEY_F8:
        case KeyDefType.KEY_F9:
        case KeyDefType.KEY_F10:
        case KeyDefType.KEY_F11:
        case KeyDefType.KEY_F12:
        case KeyDefType.KEY_CAPS:
        case KeyDefType.KEY_DEL:
          return MSG_IGNORED

        case KeyDefType.KEY_DOWN:
        case KeyDefType.KEY_RIGHT:
        case KeyDefType.KEY_TAB:
          if (state & KEY_STATE_DOWN) {
            let parent = window.winGetParent()
            if (parent && !(parent.winGetStyle() & GWS_COMBO_BOX)) parent = null
            if (parent) G.TheWindowManager!.winNextTab(parent)
            else G.TheWindowManager!.winNextTab(window)
          }
          break

        case KeyDefType.KEY_UP:
        case KeyDefType.KEY_LEFT:
          if (state & KEY_STATE_DOWN) {
            let parent = window.winGetParent()
            if (parent && !(parent.winGetStyle() & GWS_COMBO_BOX)) parent = null
            if (parent) G.TheWindowManager!.winPrevTab(parent)
            else G.TheWindowManager!.winPrevTab(window)
          }
          break

        case KeyDefType.KEY_BACKSPACE:
          if (state & KEY_STATE_DOWN) {
            // if conCharPos != 0 this will fall through to next case.
            // it should be noted that conCharPos can only != 0 in Jap & Kor
            if (e.conCharPos === 0) {
              if (e.isMarked) {
                clearText(e)
                G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GEM_UPDATE_TEXT, window, 0)
              } else if (e.charPos > 0) {
                e.text!.removeLastChar()
                e.sText!.removeLastChar()
                e.charPos--
                G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GEM_UPDATE_TEXT, window, 0)
              }
            }
          }
          break
      }
      break
    }

    case GameWindowMessage.GWM_LEFT_DOWN:
      instData.m_state |= WIN_STATE_HILITED
      G.TheWindowManager!.winSetFocus(window)
      break

    case GameWindowMessage.GWM_MOUSE_ENTERING:
      if (instData.getStyle() & GWS_MOUSE_TRACK) {
        instData.m_state |= WIN_STATE_HILITED
        G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GBM_MOUSE_ENTERING, window, 0)
      }
      break

    case GameWindowMessage.GWM_MOUSE_LEAVING:
      if (instData.getStyle() & GWS_MOUSE_TRACK) {
        instData.m_state &= ~WIN_STATE_HILITED
        G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GBM_MOUSE_LEAVING, window, 0)
      }
      break

    case GameWindowMessage.GWM_LEFT_DRAG:
      if (instData.getStyle() & GWS_MOUSE_TRACK) G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GGM_LEFT_DRAG, window, 0)
      break

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

function clearText(e: _EntryData): void {
  e.isMarked = false
  e.text!.setText('')
  e.sText!.setText('')
  e.charPos = 0
}
/** Gives it the keys, with all of its text marked: whoever writes writes something else in its place. */
export function GadgetTextEntryMark(window: GameWindow): void {
  G.TheWindowManager!.winSetFocus(window)
  ;(window.winGetUserData() as _EntryData).isMarked = true
}

/** Handle system messages for entry field */
export function GadgetTextEntrySystem(window: GameWindow, msg: number, mData1: WindowMsgData, mData2: WindowMsgData): WindowMsgHandledType {
  const e = window.winGetUserData() as _EntryData
  const instData = window.winGetInstanceData()

  switch (msg) {
    case GadgetGameMessage.GEM_GET_TEXT:
      ;(mData2 as Ref<string>).value = e.text!.getText()
      break

    case GadgetGameMessage.GEM_SET_TEXT: {
      e.isMarked = false
      const ustr = (mData1 as Ref<string>).value
      e.text!.setText(ustr)
      e.charPos = ustr.length & 0xffff

      e.constructText!.setText('')
      e.conCharPos = 0

      // set our secret text string to be filled with '*' the same length
      e.sText!.setText('')
      const len = ustr.length
      for (let i = 0; i < len; i++) e.sText!.appendChar(ASTERISK)
      break
    }

    case GameWindowMessage.GWM_CREATE:
      break

    case GameWindowMessage.GWM_DESTROY:
      // delete the edit display string
      G.TheDisplayStringManager!.freeDisplayString(e.text)
      G.TheDisplayStringManager!.freeDisplayString(e.sText)
      G.TheDisplayStringManager!.freeDisplayString(e.constructText)

      // delete construct list
      if (e.constructList) G.TheWindowManager!.winDestroy(e.constructList)

      // free all edit data
      window.winSetUserData(null)
      break

    case GameWindowMessage.GWM_INPUT_FOCUS:
      if (!mData1) {
        // If we're losing focus

        e.isMarked = false
        instData.m_state &= ~WIN_STATE_SELECTED
        instData.m_state &= ~WIN_STATE_HILITED

        if (e.constructList) e.constructList.winHide(true)

        e.constructText!.setText('')
        e.conCharPos = 0
        if (G.TheIMEManager && G.TheIMEManager.isAttachedTo(window)) G.TheIMEManager.attach(null)
      } else {
        if (G.TheIMEManager) G.TheIMEManager.attach(window)

        instData.m_state |= WIN_STATE_SELECTED
        instData.m_state |= WIN_STATE_HILITED
      }

      G.TheWindowManager!.winSendSystemMsg(window.winGetOwner(), GadgetGameMessage.GGM_FOCUS_CHANGE, mData1, window.winGetWindowId())
      ;(mData2 as Ref<boolean>).value = true
      break

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

/** Set the font for a text entry control, we need to set the window text font, the tooltip font, and the edit text display strings for the text data itself and the secret text */
export function GadgetTextEntrySetFont(g: GameWindow | null, font: GameFont | null): void {
  const entryData = g!.winGetUserData() as _EntryData | null

  // set the font for the display strings all windows have
  let dString = g!.winGetInstanceData().getTextDisplayString()
  if (dString) dString.setFont(font)
  dString = g!.winGetInstanceData().getTooltipDisplayString()
  if (dString) dString.setFont(font)

  // text entry specific
  if (entryData) {
    dString = entryData.text
    if (dString) dString.setFont(font)
    dString = entryData.sText
    if (dString) dString.setFont(font)
  }
}

/** Get the text for a Text entry */
export function GadgetTextEntryGetText(textentry: GameWindow | null): string {
  // sanity
  if (textentry === null) return ''

  // verify that this is a text entry
  if (!(textentry.winGetStyle() & GWS_ENTRY_FIELD)) return ''

  const result = ref('')
  G.TheWindowManager!.winSendSystemMsg(textentry, GadgetGameMessage.GEM_GET_TEXT, 0, result)
  return result.value
}

export function GadgetTextEntrySetText(g: GameWindow | null, text: string): void { G.TheWindowManager!.winSendSystemMsg(g, GadgetGameMessage.GEM_SET_TEXT, ref(text), 0) }

export function GadgetTextEntrySetTextColor(g: GameWindow | null, color: number): void {
  const back = g!.winGetEnabledTextBorderColor()
  g!.winSetEnabledTextColors(color, back)
  g!.winSetDisabledTextColors(GameDarkenColor(color, 25), back)
}

// GadgetTextEntry.h

export function GadgetTextEntrySetEnabledImageLeft(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(0, image) }
export function GadgetTextEntrySetEnabledImageRight(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(1, image) }
export function GadgetTextEntrySetEnabledImageCenter(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(2, image) }
export function GadgetTextEntrySetEnabledImageSmallCenter(g: GameWindow | null, image: Image | null): void { g!.winSetEnabledImage(3, image) }
export function GadgetTextEntrySetEnabledColor(g: GameWindow | null, color: number): void { g!.winSetEnabledColor(0, color) }
export function GadgetTextEntrySetEnabledBorderColor(g: GameWindow | null, color: number): void { g!.winSetEnabledBorderColor(0, color) }
export function GadgetTextEntryGetEnabledImageLeft(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(0) }
export function GadgetTextEntryGetEnabledImageRight(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(1) }
export function GadgetTextEntryGetEnabledImageCenter(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(2) }
export function GadgetTextEntryGetEnabledImageSmallCenter(g: GameWindow | null): Image | null { return g!.winGetEnabledImage(3) }
export function GadgetTextEntryGetEnabledColor(g: GameWindow | null): number { return g!.winGetEnabledColor(0) }
export function GadgetTextEntryGetEnabledBorderColor(g: GameWindow | null): number { return g!.winGetEnabledBorderColor(0) }
export function GadgetTextEntrySetDisabledImageLeft(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(0, image) }
export function GadgetTextEntrySetDisabledImageRight(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(1, image) }
export function GadgetTextEntrySetDisabledImageCenter(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(2, image) }
export function GadgetTextEntrySetDisabledImageSmallCenter(g: GameWindow | null, image: Image | null): void { g!.winSetDisabledImage(3, image) }
export function GadgetTextEntrySetDisabledColor(g: GameWindow | null, color: number): void { g!.winSetDisabledColor(0, color) }
export function GadgetTextEntrySetDisabledBorderColor(g: GameWindow | null, color: number): void { g!.winSetDisabledBorderColor(0, color) }
export function GadgetTextEntryGetDisabledImageLeft(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(0) }
export function GadgetTextEntryGetDisabledImageRight(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(1) }
export function GadgetTextEntryGetDisabledImageCenter(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(2) }
export function GadgetTextEntryGetDisabledImageSmallCenter(g: GameWindow | null): Image | null { return g!.winGetDisabledImage(3) }
export function GadgetTextEntryGetDisabledColor(g: GameWindow | null): number { return g!.winGetDisabledColor(0) }
export function GadgetTextEntryGetDisabledBorderColor(g: GameWindow | null): number { return g!.winGetDisabledBorderColor(0) }
export function GadgetTextEntrySetHiliteImageLeft(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(0, image) }
export function GadgetTextEntrySetHiliteImageRight(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(1, image) }
export function GadgetTextEntrySetHiliteImageCenter(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(2, image) }
export function GadgetTextEntrySetHiliteImageSmallCenter(g: GameWindow | null, image: Image | null): void { g!.winSetHiliteImage(3, image) }
export function GadgetTextEntrySetHiliteColor(g: GameWindow | null, color: number): void { g!.winSetHiliteColor(0, color) }
export function GadgetTextEntrySetHiliteBorderColor(g: GameWindow | null, color: number): void { g!.winSetHiliteBorderColor(0, color) }
export function GadgetTextEntryGetHiliteImageLeft(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(0) }
export function GadgetTextEntryGetHiliteImageRight(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(1) }
export function GadgetTextEntryGetHiliteImageCenter(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(2) }
export function GadgetTextEntryGetHiliteImageSmallCenter(g: GameWindow | null): Image | null { return g!.winGetHiliteImage(3) }
export function GadgetTextEntryGetHiliteColor(g: GameWindow | null): number { return g!.winGetHiliteColor(0) }
export function GadgetTextEntryGetHiliteBorderColor(g: GameWindow | null): number { return g!.winGetHiliteBorderColor(0) }
