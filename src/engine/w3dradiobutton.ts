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

// Translated to TypeScript and changed: W3DRadioButton.cpp.

import {
  G, GadgetRadioGetDisabledBorderColor, GadgetRadioGetDisabledCheckedBoxBorderColor, GadgetRadioGetDisabledCheckedBoxColor, GadgetRadioGetDisabledCheckedBoxImage, GadgetRadioGetDisabledColor,
  GadgetRadioGetDisabledImage, GadgetRadioGetDisabledUncheckedBoxBorderColor, GadgetRadioGetDisabledUncheckedBoxColor, GadgetRadioGetDisabledUncheckedBoxImage, GadgetRadioGetEnabledBorderColor,
  GadgetRadioGetEnabledCheckedBoxBorderColor, GadgetRadioGetEnabledCheckedBoxColor, GadgetRadioGetEnabledCheckedBoxImage, GadgetRadioGetEnabledColor, GadgetRadioGetEnabledImage,
  GadgetRadioGetEnabledUncheckedBoxBorderColor, GadgetRadioGetEnabledUncheckedBoxColor, GadgetRadioGetEnabledUncheckedBoxImage, GadgetRadioGetHiliteBorderColor,
  GadgetRadioGetHiliteCheckedBoxBorderColor, GadgetRadioGetHiliteCheckedBoxColor, GadgetRadioGetHiliteCheckedBoxImage, GadgetRadioGetHiliteColor, GadgetRadioGetHiliteImage,
  GadgetRadioGetHiliteUncheckedBoxBorderColor, GadgetRadioGetHiliteUncheckedBoxColor, GadgetRadioGetHiliteUncheckedBoxImage, GadgetRadioGetSelectedCheckedBoxImage,
  GadgetRadioGetSelectedImage, GadgetRadioGetSelectedUncheckedBoxImage, type GameWindow, IRegion2D, type Image, WIN_DRAW_LINE_WIDTH, WIN_STATE_HILITED, WIN_STATE_SELECTED, WIN_STATUS_ENABLED,
  type WinInstanceData, ref,
} from './all.ts'

const BitTest = (x: number, i: number): boolean => (x & i) !== 0

const x = ref(0)
const y = ref(0)
const w = ref(0)
const h = ref(0)
const clipLeft = new IRegion2D()

/** Draw the text for a radio button */
function drawRadioButtonText(window: GameWindow, instData: WinInstanceData): void {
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
  const sizeX = w.value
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
  text.draw(originX + ((sizeX / 2) | 0) - ((w.value / 2) | 0), originY + ((sizeY / 2) | 0) - ((h.value / 2) | 0), textColor, dropColor)
}

/** Draw colored radio button using standard graphics */
export function W3DGadgetRadioButtonDraw(window: GameWindow, instData: WinInstanceData): void {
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

  // get the colors we will use
  if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
    backColor = GadgetRadioGetDisabledColor(window)
    backBorder = GadgetRadioGetDisabledBorderColor(window)
    if (BitTest(instData.getState(), WIN_STATE_SELECTED)) {
      boxColor = GadgetRadioGetDisabledCheckedBoxColor(window)
      boxBorder = GadgetRadioGetDisabledCheckedBoxBorderColor(window)
    } else {
      boxColor = GadgetRadioGetDisabledUncheckedBoxColor(window)
      boxBorder = GadgetRadioGetDisabledUncheckedBoxBorderColor(window)
    }
  } else if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
    backColor = GadgetRadioGetHiliteColor(window)
    backBorder = GadgetRadioGetHiliteBorderColor(window)
    if (BitTest(instData.getState(), WIN_STATE_SELECTED)) {
      boxColor = GadgetRadioGetHiliteCheckedBoxColor(window)
      boxBorder = GadgetRadioGetHiliteCheckedBoxBorderColor(window)
    } else {
      boxColor = GadgetRadioGetHiliteUncheckedBoxColor(window)
      boxBorder = GadgetRadioGetHiliteUncheckedBoxBorderColor(window)
    }
  } else {
    backColor = GadgetRadioGetEnabledColor(window)
    backBorder = GadgetRadioGetEnabledBorderColor(window)
    if (BitTest(instData.getState(), WIN_STATE_SELECTED)) {
      boxColor = GadgetRadioGetEnabledCheckedBoxColor(window)
      boxBorder = GadgetRadioGetEnabledCheckedBoxBorderColor(window)
    } else {
      boxColor = GadgetRadioGetEnabledUncheckedBoxColor(window)
      boxBorder = GadgetRadioGetEnabledUncheckedBoxBorderColor(window)
    }
  }

  // draw background and border
  TheWindowManager.winOpenRect(backBorder, WIN_DRAW_LINE_WIDTH, originX, originY, originX + sizeX, originY + sizeY)
  TheWindowManager.winFillRect(backColor, WIN_DRAW_LINE_WIDTH, originX + 1, originY + 1, originX + sizeX - 1, originY + sizeY - 1)

  // draw a line on the left and the box beside it, then the same on the right
  TheWindowManager.winDrawLine(backBorder, WIN_DRAW_LINE_WIDTH, originX + sizeY, originY, originX + sizeY, originY + sizeY)
  TheWindowManager.winFillRect(boxColor, WIN_DRAW_LINE_WIDTH, originX + 1, originY + 1, originX + sizeY - 1, originY + sizeY - 1)

  const rightX = originX + sizeX - sizeY
  TheWindowManager.winDrawLine(backBorder, WIN_DRAW_LINE_WIDTH, rightX, originY, rightX, originY + sizeY)
  TheWindowManager.winFillRect(boxColor, WIN_DRAW_LINE_WIDTH, rightX, originY + 1, originX + sizeX - 1, originY + sizeY - 1)

  // draw the button text
  if (instData.getTextLength()) drawRadioButtonText(window, instData)
}

/** Draw radio button with user supplied images */
export function W3DGadgetRadioButtonImageDraw(window: GameWindow, instData: WinInstanceData): void {
  const TheWindowManager = G.TheWindowManager!
  let leftImage: Image | null
  let rightImage: Image | null
  let centerImage: Image | null

  // get screen position and size
  window.winGetScreenPosition(x, y)
  window.winGetSize(w, h)
  const originX = x.value
  const originY = y.value
  const sizeX = w.value
  const sizeY = h.value

  // get image offset
  const xOffset = instData.m_imageOffset.x
  const yOffset = instData.m_imageOffset.y

  // get the images we will use
  if (BitTest(instData.getState(), WIN_STATE_SELECTED)) {
    leftImage = GadgetRadioGetSelectedImage(window)
    centerImage = GadgetRadioGetSelectedUncheckedBoxImage(window)
    rightImage = GadgetRadioGetSelectedCheckedBoxImage(window)
  } else if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
    leftImage = GadgetRadioGetDisabledImage(window)
    centerImage = GadgetRadioGetDisabledUncheckedBoxImage(window)
    rightImage = GadgetRadioGetDisabledCheckedBoxImage(window)
  } else if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
    leftImage = GadgetRadioGetHiliteImage(window)
    centerImage = GadgetRadioGetHiliteUncheckedBoxImage(window)
    rightImage = GadgetRadioGetHiliteCheckedBoxImage(window)
  } else {
    leftImage = GadgetRadioGetEnabledImage(window)
    centerImage = GadgetRadioGetEnabledUncheckedBoxImage(window)
    rightImage = GadgetRadioGetEnabledCheckedBoxImage(window)
  }

  // sanity, we need to have these images to make it look right
  if (leftImage === null || centerImage === null || rightImage === null) return

  // get two key points used in the end drawing
  const leftEndX = originX + leftImage.getImageWidth() + xOffset
  const leftEndY = originY + sizeY + yOffset
  const rightStartX = originX + sizeX - rightImage.getImageWidth() + xOffset

  // draw the center repeating bar, one piece more than fits, and clip what is too much
  const centerImageWidth = centerImage.getImageWidth()
  const pieces = (((rightStartX - leftEndX) / centerImageWidth) | 0) + 1
  let startX = leftEndX
  const startY = originY + yOffset
  clipLeft.lo.x = leftEndX
  clipLeft.lo.y = originY
  clipLeft.hi.y = leftEndY
  clipLeft.hi.x = rightStartX
  G.TheDisplay!.setClipRegion(clipLeft)
  for (let i = 0; i < pieces; i++) {
    TheWindowManager.winDrawImage(centerImage, startX, startY, startX + centerImageWidth, leftEndY)
    startX += centerImageWidth
  }
  G.TheDisplay!.enableClipping(false)

  // draw left end
  TheWindowManager.winDrawImage(leftImage, originX + xOffset, startY, leftEndX, leftEndY)

  // draw right end
  TheWindowManager.winDrawImage(rightImage, rightStartX, startY, originX + sizeX, leftEndY)

  // draw the button text
  if (instData.getTextLength()) drawRadioButtonText(window, instData)
}
