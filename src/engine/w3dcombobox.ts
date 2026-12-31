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

// Translated to TypeScript and changed: W3DComboBox.cpp.

import {
  G, GadgetComboBoxGetDisabledBorderColor, GadgetComboBoxGetDisabledColor, GadgetComboBoxGetDisabledImage, GadgetComboBoxGetEnabledBorderColor, GadgetComboBoxGetEnabledColor,
  GadgetComboBoxGetEnabledImage, GadgetComboBoxGetHiliteBorderColor, GadgetComboBoxGetHiliteColor, GadgetComboBoxGetHiliteImage, type GameWindow, type Image, WIN_COLOR_UNDEFINED,
  WIN_DRAW_LINE_WIDTH, WIN_STATE_HILITED, WIN_STATUS_ENABLED, type WinInstanceData, ref,
} from './all.ts'

const BitTest = (x: number, i: number): boolean => (x & i) !== 0

const xRef = ref(0)
const yRef = ref(0)
const w = ref(0)
const h = ref(0)

/** Draw colored combo box using standard graphics. The list and the text entry in it are windows of their own. */
export function W3DGadgetComboBoxDraw(window: GameWindow, instData: WinInstanceData): void {
  let background: number
  let border: number
  let titleColor: number
  let titleBorder: number
  const title = instData.getTextDisplayString()

  // get window position and size
  window.winGetScreenPosition(xRef, yRef)
  window.winGetSize(w, h)
  const x = xRef.value
  let y = yRef.value
  const width = w.value
  let height = h.value

  const fontHeight = G.TheWindowManager!.winFontHeight(instData.getFont())

  // get the colors to use
  if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
    background = GadgetComboBoxGetDisabledColor(window)
    border = GadgetComboBoxGetDisabledBorderColor(window)
    titleColor = window.winGetDisabledTextColor()
    titleBorder = window.winGetDisabledTextBorderColor()
  } else if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
    background = GadgetComboBoxGetHiliteColor(window)
    border = GadgetComboBoxGetHiliteBorderColor(window)
    titleColor = window.winGetHiliteTextColor()
    titleBorder = window.winGetHiliteTextBorderColor()
  } else {
    background = GadgetComboBoxGetEnabledColor(window)
    border = GadgetComboBoxGetEnabledBorderColor(window)
    titleColor = window.winGetEnabledTextColor()
    titleBorder = window.winGetEnabledTextBorderColor()
  }

  // Draw the title
  if (title && title.getTextLength()) {
    // set font to our window if not the same
    if (title.getFont() !== window.winGetFont()) title.setFont(window.winGetFont())

    title.draw(x + 1, y, titleColor, titleBorder)

    y += fontHeight + 1
    height -= fontHeight + 1
  }

  // draw the back border and the background
  if (border !== WIN_COLOR_UNDEFINED) G.TheWindowManager!.winOpenRect(border, WIN_DRAW_LINE_WIDTH, x, y, x + width, y + height)
  if (background !== WIN_COLOR_UNDEFINED) G.TheWindowManager!.winFillRect(background, WIN_DRAW_LINE_WIDTH, x + 1, y + 1, x + width - 1, y + height - 1)
}

/** Draw combo box with user supplied images */
export function W3DGadgetComboBoxImageDraw(window: GameWindow, instData: WinInstanceData): void {
  let image: Image | null
  let titleColor: number
  let titleBorder: number
  const title = instData.getTextDisplayString()

  // get window position and size
  window.winGetScreenPosition(xRef, yRef)
  window.winGetSize(w, h)
  const x = xRef.value
  const y = yRef.value

  // get the image and the colors
  if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
    image = GadgetComboBoxGetDisabledImage(window)
    titleColor = window.winGetDisabledTextColor()
    titleBorder = window.winGetDisabledTextBorderColor()
  } else if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
    image = GadgetComboBoxGetHiliteImage(window)
    titleColor = window.winGetHiliteTextColor()
    titleBorder = window.winGetHiliteTextBorderColor()
  } else {
    image = GadgetComboBoxGetEnabledImage(window)
    titleColor = window.winGetEnabledTextColor()
    titleBorder = window.winGetEnabledTextBorderColor()
  }

  // draw the back image
  if (image) {
    const startX = x + instData.m_imageOffset.x
    const startY = y + instData.m_imageOffset.y
    G.TheWindowManager!.winDrawImage(image, startX, startY, startX + w.value, startY + h.value)
  }

  // Draw the title
  if (title && title.getTextLength()) {
    // set font to our window if not the same
    if (title.getFont() !== window.winGetFont()) title.setFont(window.winGetFont())

    title.draw(x + 1, y, titleColor, titleBorder)
  }
}
