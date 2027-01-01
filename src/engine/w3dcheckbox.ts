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

// Translated to TypeScript and changed: W3DCheckBox.cpp.

import {
  G, GadgetCheckBoxGetDisabledBorderColor, GadgetCheckBoxGetDisabledCheckedBoxBorderColor, GadgetCheckBoxGetDisabledCheckedBoxColor, GadgetCheckBoxGetDisabledCheckedBoxImage,
  GadgetCheckBoxGetDisabledColor, GadgetCheckBoxGetDisabledUncheckedBoxBorderColor, GadgetCheckBoxGetDisabledUncheckedBoxColor, GadgetCheckBoxGetDisabledUncheckedBoxImage,
  GadgetCheckBoxGetEnabledBorderColor, GadgetCheckBoxGetEnabledCheckedBoxBorderColor, GadgetCheckBoxGetEnabledCheckedBoxColor, GadgetCheckBoxGetEnabledCheckedBoxImage,
  GadgetCheckBoxGetEnabledColor, GadgetCheckBoxGetEnabledUncheckedBoxBorderColor, GadgetCheckBoxGetEnabledUncheckedBoxColor, GadgetCheckBoxGetEnabledUncheckedBoxImage,
  GadgetCheckBoxGetHiliteBorderColor, GadgetCheckBoxGetHiliteCheckedBoxBorderColor, GadgetCheckBoxGetHiliteCheckedBoxColor, GadgetCheckBoxGetHiliteCheckedBoxImage,
  GadgetCheckBoxGetHiliteColor, GadgetCheckBoxGetHiliteUncheckedBoxBorderColor, GadgetCheckBoxGetHiliteUncheckedBoxColor, GadgetCheckBoxGetHiliteUncheckedBoxImage, type GameWindow,
  type Image, WIN_COLOR_UNDEFINED, WIN_DRAW_LINE_WIDTH, WIN_STATE_HILITED, WIN_STATE_SELECTED, WIN_STATUS_ENABLED, type WinInstanceData, ref, sizeOfPart,
} from './all.ts'

const BitTest = (x: number, i: number): boolean => (x & i) !== 0

const x = ref(0)
const y = ref(0)
const w = ref(0)
const h = ref(0)

/** Draw the text for a checkbox */
function drawCheckBoxText(window: GameWindow, instData: WinInstanceData): void {
  let textColor: number
  let dropColor: number
  const text = instData.getTextDisplayString()

  // sanity
  if (text === null || text.getTextLength() === 0) return

  // get window position and size
  window.winGetScreenPosition(x, y)
  window.winGetSize(w, h)
  const originX = x.value
  const originY = y.value
  const sizeY = h.value

  // get the right text color
  if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
    textColor = window.winGetDisabledTextColor()
    dropColor = window.winGetDisabledTextBorderColor()
  } else if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
    textColor = window.winGetHiliteTextColor()
    dropColor = window.winGetHiliteTextBorderColor()
  } else {
    textColor = window.winGetEnabledTextColor()
    dropColor = window.winGetEnabledTextBorderColor()
  }

  // set our font to that of our parent if not the same
  if (text.getFont() !== window.winGetFont()) text.setFont(window.winGetFont())

  // get text size
  text.getSize(w, h)

  // where to draw
  text.draw(originX + sizeY, originY + ((sizeY / 2) | 0) - ((h.value / 2) | 0), textColor, dropColor)
}

/** Draw colored check box using standard graphics */
export function W3DGadgetCheckBoxDraw(window: GameWindow, instData: WinInstanceData): void {
  const TheWindowManager = G.TheWindowManager!
  let backColor: number
  let backBorder: number
  let boxColor: number
  let boxBorder: number

  // get screen position and size
  window.winGetScreenPosition(x, y)
  window.winGetSize(w, h)
  const originX = x.value
  const originY = y.value
  const sizeX = w.value
  const sizeY = h.value

  const checkOffsetFromLeft = (sizeX / 16) | 0

  // get the colors we will use
  if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
    backColor = GadgetCheckBoxGetDisabledColor(window)
    backBorder = GadgetCheckBoxGetDisabledBorderColor(window)
    if (BitTest(instData.getState(), WIN_STATE_SELECTED)) {
      boxColor = GadgetCheckBoxGetDisabledCheckedBoxColor(window)
      boxBorder = GadgetCheckBoxGetDisabledCheckedBoxBorderColor(window)
    } else {
      boxColor = GadgetCheckBoxGetDisabledUncheckedBoxColor(window)
      boxBorder = GadgetCheckBoxGetDisabledUncheckedBoxBorderColor(window)
    }
  } else if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
    backColor = GadgetCheckBoxGetHiliteColor(window)
    backBorder = GadgetCheckBoxGetHiliteBorderColor(window)
    if (BitTest(instData.getState(), WIN_STATE_SELECTED)) {
      boxColor = GadgetCheckBoxGetHiliteCheckedBoxColor(window)
      boxBorder = GadgetCheckBoxGetHiliteCheckedBoxBorderColor(window)
    } else {
      boxColor = GadgetCheckBoxGetHiliteUncheckedBoxColor(window)
      boxBorder = GadgetCheckBoxGetHiliteUncheckedBoxBorderColor(window)
    }
  } else {
    backColor = GadgetCheckBoxGetEnabledColor(window)
    backBorder = GadgetCheckBoxGetEnabledBorderColor(window)
    if (BitTest(instData.getState(), WIN_STATE_SELECTED)) {
      boxColor = GadgetCheckBoxGetEnabledCheckedBoxColor(window)
      boxBorder = GadgetCheckBoxGetEnabledCheckedBoxBorderColor(window)
    } else {
      boxColor = GadgetCheckBoxGetEnabledUncheckedBoxColor(window)
      boxBorder = GadgetCheckBoxGetEnabledUncheckedBoxBorderColor(window)
    }
  }

  // draw background and border
  TheWindowManager.winOpenRect(backBorder, WIN_DRAW_LINE_WIDTH, originX, originY, originX + sizeX, originY + sizeY)
  TheWindowManager.winFillRect(backColor, WIN_DRAW_LINE_WIDTH, originX + 1, originY + 1, originX + sizeX - 1, originY + sizeY - 1)

  // draw box
  const startX = originX + checkOffsetFromLeft
  const startY = originY + ((sizeY / 3) | 0)
  const endX = startX + ((sizeY / 3) | 0)
  const endY = startY + ((sizeY / 3) | 0)
  TheWindowManager.winOpenRect(boxBorder, WIN_DRAW_LINE_WIDTH, startX, startY, endX, endY)

  // draw an "X" for the box
  if (boxColor !== WIN_COLOR_UNDEFINED) {
    TheWindowManager.winDrawLine(boxColor, WIN_DRAW_LINE_WIDTH, startX, startY, endX, endY)
    TheWindowManager.winDrawLine(boxColor, WIN_DRAW_LINE_WIDTH, startX, endY, endX, startY)
  }

  // draw the button text
  if (instData.getTextLength()) drawCheckBoxText(window, instData)
}

/** Draw check box with user supplied images */
export function W3DGadgetCheckBoxImageDraw(window: GameWindow, instData: WinInstanceData): void {
  let boxImage: Image | null

  // get screen position and size
  window.winGetScreenPosition(x, y)
  window.winGetSize(w, h)

  // get the image we will use
  if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
    if (BitTest(instData.getState(), WIN_STATE_SELECTED)) boxImage = GadgetCheckBoxGetDisabledCheckedBoxImage(window)
    else boxImage = GadgetCheckBoxGetDisabledUncheckedBoxImage(window)
  } else if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
    if (BitTest(instData.getState(), WIN_STATE_SELECTED)) boxImage = GadgetCheckBoxGetHiliteCheckedBoxImage(window)
    else boxImage = GadgetCheckBoxGetHiliteUncheckedBoxImage(window)
  } else {
    if (BitTest(instData.getState(), WIN_STATE_SELECTED)) boxImage = GadgetCheckBoxGetEnabledCheckedBoxImage(window)
    else boxImage = GadgetCheckBoxGetEnabledUncheckedBoxImage(window)
  }

  // draw the box image
  if (boxImage) {
    const startX = x.value + instData.m_imageOffset.x
    const rim = sizeOfPart(3), startY = y.value + rim
    G.TheWindowManager!.winDrawImage(boxImage, startX, startY, startX + (h.value - 2 * rim), startY + (h.value - 2 * rim))
  }

  // draw the text
  if (instData.getTextLength()) drawCheckBoxText(window, instData)
}
