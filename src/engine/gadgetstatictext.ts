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

// Translated to TypeScript and changed: GadgetStaticText.cpp and GadgetStaticText.h.

// StaticText IMAGE/COLOR organization: element 0 of enabledDrawData, disabledDrawData and hiliteDrawData is the background image for the whole control.
import {
  G, GadgetGameMessage, type GameFont, type GameWindow, GameWindowMessage, type Image, KEY_STATE_DOWN, KeyDefType, type Ref, WindowMsgHandledType, type _TextData, ref,
} from './all.ts'

const { MSG_IGNORED, MSG_HANDLED } = WindowMsgHandledType

/** Handle input for text field */
export function GadgetStaticTextInput(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_CHAR:
      switch (mData1) {
        case KeyDefType.KEY_DOWN:
        case KeyDefType.KEY_RIGHT:
        case KeyDefType.KEY_TAB:
          // Just in case some fool sets static text as a tab stop
          if ((mData2 as number) & KEY_STATE_DOWN) window.winNextTab()
          break

        case KeyDefType.KEY_UP:
        case KeyDefType.KEY_LEFT:
          if ((mData2 as number) & KEY_STATE_DOWN) window.winPrevTab()
          break

        default:
          return MSG_IGNORED
      }
      break

    default:
      return MSG_IGNORED
  }
  return MSG_HANDLED
}

/** Handle system messages for text field */
export function GadgetStaticTextSystem(window: GameWindow, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GadgetGameMessage.GGM_GET_LABEL: {
      const tData = window.winGetUserData() as _TextData | null
      if (tData && tData.text) (mData2 as Ref<string>).value = tData.text.getText()
      break
    }

    case GadgetGameMessage.GGM_SET_LABEL:
      if (mData1) {
        const tData = window.winGetUserData() as _TextData | null
        if (tData && tData.text) tData.text.setText((mData1 as Ref<string>).value)
      }
      break

    case GameWindowMessage.GWM_CREATE:
      break

    case GameWindowMessage.GWM_DESTROY: {
      const data = window.winGetUserData() as _TextData | null

      // free the display string
      G.TheDisplayStringManager!.freeDisplayString(data!.text)

      // free text data
      window.winSetUserData(null)
      break
    }

    default:
      return MSG_IGNORED
  }

  return MSG_HANDLED
}

/** Set the text for a static text control */
export function GadgetStaticTextSetText(window: GameWindow | null, text: string): void {
  if (!window) return
  G.TheWindowManager!.winSendSystemMsg(window, GadgetGameMessage.GGM_SET_LABEL, ref(text), 0)
}

export function GadgetStaticTextGetText(window: GameWindow | null): string {
  if (!window) return ''
  const tData = window.winGetUserData() as _TextData | null
  if (!tData) return ''
  return tData.text!.getText()
}

/** Set the font for a text control, we need to set the window text font, the tooltip font, and the static text display strings for the text data itself */
export function GadgetStaticTextSetFont(g: GameWindow | null, font: GameFont | null): void {
  const textData = g!.winGetUserData() as _TextData | null

  // set the font for the display strings all windows have
  let dString = g!.winGetInstanceData().getTextDisplayString()
  if (dString) dString.setFont(font)
  dString = g!.winGetInstanceData().getTooltipDisplayString()
  if (dString) dString.setFont(font)

  // static text specific
  if (textData) {
    dString = textData.text
    if (dString) dString.setFont(font)
  }
}

export function GadgetStaticTextSetEnabledImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetEnabledImage(0, image)
}

export function GadgetStaticTextSetEnabledColor(g: GameWindow | null, color: number): void {
  g!.winSetEnabledColor(0, color)
}

export function GadgetStaticTextSetEnabledBorderColor(g: GameWindow | null, color: number): void {
  g!.winSetEnabledBorderColor(0, color)
}

export function GadgetStaticTextGetEnabledImage(g: GameWindow | null): Image | null {
  return g!.winGetEnabledImage(0)
}

export function GadgetStaticTextGetEnabledColor(g: GameWindow | null): number {
  return g!.winGetEnabledColor(0)
}

export function GadgetStaticTextGetEnabledBorderColor(g: GameWindow | null): number {
  return g!.winGetEnabledBorderColor(0)
}

export function GadgetStaticTextSetDisabledImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetDisabledImage(0, image)
}

export function GadgetStaticTextSetDisabledColor(g: GameWindow | null, color: number): void {
  g!.winSetDisabledColor(0, color)
}

export function GadgetStaticTextSetDisabledBorderColor(g: GameWindow | null, color: number): void {
  g!.winSetDisabledBorderColor(0, color)
}

export function GadgetStaticTextGetDisabledImage(g: GameWindow | null): Image | null {
  return g!.winGetDisabledImage(0)
}

export function GadgetStaticTextGetDisabledColor(g: GameWindow | null): number {
  return g!.winGetDisabledColor(0)
}

export function GadgetStaticTextGetDisabledBorderColor(g: GameWindow | null): number {
  return g!.winGetDisabledBorderColor(0)
}

export function GadgetStaticTextSetHiliteImage(g: GameWindow | null, image: Image | null): void {
  g!.winSetHiliteImage(0, image)
}

export function GadgetStaticTextSetHiliteColor(g: GameWindow | null, color: number): void {
  g!.winSetHiliteColor(0, color)
}

export function GadgetStaticTextSetHiliteBorderColor(g: GameWindow | null, color: number): void {
  g!.winSetHiliteBorderColor(0, color)
}

export function GadgetStaticTextGetHiliteImage(g: GameWindow | null): Image | null {
  return g!.winGetHiliteImage(0)
}

export function GadgetStaticTextGetHiliteColor(g: GameWindow | null): number {
  return g!.winGetHiliteColor(0)
}

export function GadgetStaticTextGetHiliteBorderColor(g: GameWindow | null): number {
  return g!.winGetHiliteBorderColor(0)
}
