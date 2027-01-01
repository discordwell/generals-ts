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

// Translated to TypeScript and changed: W3DStaticText.cpp.

import {
  G, GadgetStaticTextGetDisabledBorderColor, GadgetStaticTextGetDisabledColor, GadgetStaticTextGetDisabledImage, GadgetStaticTextGetEnabledBorderColor, GadgetStaticTextGetEnabledColor,
  GadgetStaticTextGetEnabledImage, type GameWindow, IRegion2D, type Image, WIN_COLOR_UNDEFINED, WIN_DRAW_LINE_WIDTH, WIN_STATUS_ENABLED, WIN_STATUS_HOTKEY_TEXT, WIN_STATUS_WRAP_CENTERED,
  type WinInstanceData, type _TextData, ref, sizeOfPart,
} from './all.ts'

const BitTest = (x: number, i: number): boolean => (x & i) !== 0

const x = ref(0)
const y = ref(0)
const w = ref(0)
const h = ref(0)
const clipRegion = new IRegion2D()

/** Draw the text for a static text window */
function drawStaticTextText(window: GameWindow, instData: WinInstanceData, textColor: number, textDropColor: number): void {
  const tData = window.winGetUserData() as _TextData
  const text = tData.text

  // sanity
  if (text === null || text.getTextLength() === 0) return

  // get window position and size
  window.winGetScreenPosition(x, y)
  window.winGetSize(w, h)
  const originX = x.value
  const originY = y.value
  const sizeX = w.value
  const sizeY = h.value

  // Set the text Wrap width
  text.setWordWrap(sizeX - sizeOfPart(10))
  text.setWordWrapCentered(BitTest(window.winGetStatus(), WIN_STATUS_WRAP_CENTERED))
  if (BitTest(window.winGetStatus(), WIN_STATUS_HOTKEY_TEXT) && G.TheWritableGlobalData) text.setUseHotkey(true, G.TheWritableGlobalData.m_hotKeyTextColor)
  else text.setUseHotkey(false, 0)

  // how much space will this text take up
  text.getSize(w, h)

  // clip the text to the edges of the window
  clipRegion.lo.x = originX
  clipRegion.lo.y = originY
  clipRegion.hi.x = originX + sizeX
  clipRegion.hi.y = originY + sizeY

  // horizontal centering?
  const textPosX = tData.centered ? originX + ((sizeX / 2) | 0) - ((w.value / 2) | 0) : originX + sizeOfPart(tData.leftMargin)
  // vertical centering?
  const textPosY = tData.centeredVertically ? originY + ((sizeY / 2) | 0) - ((h.value / 2) | 0) : originY + sizeOfPart(tData.topMargin)

  // draw the text
  text.setClipRegion(clipRegion)
  text.draw(textPosX, textPosY, textColor, textDropColor)
}

/** Draw colored text field using standard graphics */
export function W3DGadgetStaticTextDraw(window: GameWindow, instData: WinInstanceData): void {
  const tData = window.winGetUserData() as _TextData
  let backColor: number
  let backBorder: number
  let textColor: number
  let textOutlineColor: number

  // get window position and size
  window.winGetScreenPosition(x, y)
  window.winGetSize(w, h)
  const originX = x.value
  const originY = y.value
  const sizeX = w.value
  const sizeY = h.value

  // get the colors to use
  if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
    backColor = GadgetStaticTextGetDisabledColor(window)
    backBorder = GadgetStaticTextGetDisabledBorderColor(window)
    textColor = window.winGetDisabledTextColor()
    textOutlineColor = window.winGetDisabledTextBorderColor()
  } else {
    backColor = GadgetStaticTextGetEnabledColor(window)
    backBorder = GadgetStaticTextGetEnabledBorderColor(window)
    textColor = window.winGetEnabledTextColor()
    textOutlineColor = window.winGetEnabledTextBorderColor()
  }

  // draw the back border
  if (backBorder !== WIN_COLOR_UNDEFINED) G.TheWindowManager!.winOpenRect(backBorder, WIN_DRAW_LINE_WIDTH, originX, originY, originX + sizeX, originY + sizeY)

  // draw the background
  if (backColor !== WIN_COLOR_UNDEFINED) G.TheWindowManager!.winFillRect(backColor, WIN_DRAW_LINE_WIDTH, originX + 1, originY + 1, originX + sizeX - 1, originY + sizeY - 1)

  // draw the text
  if (tData.text && textColor !== WIN_COLOR_UNDEFINED) drawStaticTextText(window, instData, textColor, textOutlineColor)
}

/** Draw text field with user supplied images */
export function W3DGadgetStaticTextImageDraw(window: GameWindow, instData: WinInstanceData): void {
  const tData = window.winGetUserData() as _TextData
  let textColor: number
  let textOutlineColor: number
  let image: Image | null

  // get window position and size
  window.winGetScreenPosition(x, y)
  window.winGetSize(w, h)

  // get the colors and the image to use
  if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
    image = GadgetStaticTextGetDisabledImage(window)
    textColor = window.winGetDisabledTextColor()
    textOutlineColor = window.winGetDisabledTextBorderColor()
  } else {
    image = GadgetStaticTextGetEnabledImage(window)
    textColor = window.winGetEnabledTextColor()
    textOutlineColor = window.winGetEnabledTextBorderColor()
  }

  // draw the back image
  if (image) {
    const startX = x.value + instData.m_imageOffset.x
    const startY = y.value + instData.m_imageOffset.y
    G.TheWindowManager!.winDrawImage(image, startX, startY, startX + w.value, startY + h.value)
  }

  // draw the text
  if (tData.text && textColor !== WIN_COLOR_UNDEFINED) drawStaticTextText(window, instData, textColor, textOutlineColor)
}
