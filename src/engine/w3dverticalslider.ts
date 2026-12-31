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

// Translated to TypeScript and changed: W3DVerticalSlider.cpp.

import {
  G, GadgetSliderGetDisabledBorderColor, GadgetSliderGetDisabledColor, GadgetSliderGetDisabledImageBottom, GadgetSliderGetDisabledImageCenter, GadgetSliderGetDisabledImageSmallCenter,
  GadgetSliderGetDisabledImageTop, GadgetSliderGetEnabledBorderColor, GadgetSliderGetEnabledColor, GadgetSliderGetEnabledImageBottom, GadgetSliderGetEnabledImageCenter,
  GadgetSliderGetEnabledImageSmallCenter, GadgetSliderGetEnabledImageTop, GadgetSliderGetHiliteBorderColor, GadgetSliderGetHiliteColor, GadgetSliderGetHiliteImageBottom,
  GadgetSliderGetHiliteImageCenter, GadgetSliderGetHiliteImageSmallCenter, GadgetSliderGetHiliteImageTop, type GameWindow, type Image, WIN_COLOR_UNDEFINED, WIN_DRAW_LINE_WIDTH,
  WIN_STATE_HILITED, WIN_STATUS_ENABLED, type WinInstanceData, ref,
} from './all.ts'

const BitTest = (x: number, i: number): boolean => (x & i) !== 0

const x = ref(0)
const y = ref(0)
const w = ref(0)
const h = ref(0)

/** Draw colored vertical slider using standard graphics. The C++ has the same function once more in W3DHorizontalSlider.cpp, as W3DGadgetHorizontalSliderDraw. */
export function W3DGadgetVerticalSliderDraw(window: GameWindow, instData: WinInstanceData): void {
  let backBorder: number
  let backColor: number

  // get window position and size
  window.winGetScreenPosition(x, y)
  window.winGetSize(w, h)
  const originX = x.value
  const originY = y.value
  const sizeX = w.value
  const sizeY = h.value

  // get the right colors to use
  if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
    backBorder = GadgetSliderGetDisabledBorderColor(window)
    backColor = GadgetSliderGetDisabledColor(window)
  } else if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
    backBorder = GadgetSliderGetHiliteBorderColor(window)
    backColor = GadgetSliderGetHiliteColor(window)
  } else {
    backBorder = GadgetSliderGetEnabledBorderColor(window)
    backColor = GadgetSliderGetEnabledColor(window)
  }

  // draw background border and background
  if (backBorder !== WIN_COLOR_UNDEFINED) G.TheWindowManager!.winOpenRect(backBorder, WIN_DRAW_LINE_WIDTH, originX, originY, originX + sizeX, originY + sizeY)
  if (backColor !== WIN_COLOR_UNDEFINED) G.TheWindowManager!.winFillRect(backColor, WIN_DRAW_LINE_WIDTH, originX + 1, originY + 1, originX + sizeX - 1, originY + sizeY - 1)
}

/** Draw vertical slider with user supplied images */
export function W3DGadgetVerticalSliderImageDraw(window: GameWindow, instData: WinInstanceData): void {
  const TheWindowManager = G.TheWindowManager!
  let topImage: Image | null
  let bottomImage: Image | null
  let centerImage: Image | null
  let smallCenterImage: Image | null

  // get screen position and size
  window.winGetScreenPosition(x, y)
  window.winGetSize(w, h)
  const originX = x.value
  const originY = y.value
  const sizeY = h.value

  // get image offset
  const xOffset = instData.m_imageOffset.x
  const yOffset = instData.m_imageOffset.y

  // get the right images
  if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
    topImage = GadgetSliderGetDisabledImageTop(window)
    bottomImage = GadgetSliderGetDisabledImageBottom(window)
    centerImage = GadgetSliderGetDisabledImageCenter(window)
    smallCenterImage = GadgetSliderGetDisabledImageSmallCenter(window)
  } else if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
    topImage = GadgetSliderGetHiliteImageTop(window)
    bottomImage = GadgetSliderGetHiliteImageBottom(window)
    centerImage = GadgetSliderGetHiliteImageCenter(window)
    smallCenterImage = GadgetSliderGetHiliteImageSmallCenter(window)
  } else {
    topImage = GadgetSliderGetEnabledImageTop(window)
    bottomImage = GadgetSliderGetEnabledImageBottom(window)
    centerImage = GadgetSliderGetEnabledImageCenter(window)
    smallCenterImage = GadgetSliderGetEnabledImageSmallCenter(window)
  }

  // sanity, we need to have these images to make it look right
  if (topImage === null || bottomImage === null || centerImage === null || smallCenterImage === null) return

  // get image sizes for the ends
  const startX = originX + xOffset
  const topEndX = startX + topImage.getImageWidth()
  const topHeight = topImage.getImageHeight()
  const bottomEndX = startX + bottomImage.getImageWidth()
  const bottomHeight = bottomImage.getImageHeight()

  if (topHeight + bottomHeight >= sizeY) {
    // there is no room for the middle: each end takes half of the height
    const middleY = originY + ((sizeY / 2) | 0)
    TheWindowManager.winDrawImage(topImage, startX, originY + yOffset, topEndX, middleY)
    TheWindowManager.winDrawImage(bottomImage, startX, middleY, bottomEndX, originY + yOffset + sizeY)
  } else {
    // get two key points used in the end drawing
    const topEndY = originY + topHeight + yOffset
    const bottomStartY = originY + sizeY - bottomHeight + yOffset

    // draw the center repeating bar: how many whole pieces will fit in that height
    const centerEndX = startX + centerImage.getImageWidth()
    let height = centerImage.getImageHeight()
    let pieces = ((bottomStartY - topEndY) / height) | 0
    let startY = topEndY
    for (let i = 0; i < pieces; i++) {
      TheWindowManager.winDrawImage(centerImage, startX, startY, centerEndX, startY + height)
      startY += height
    }

    // how many small repeating pieces will fit in the gap from where the center repeating bar stopped and the bottom image, draw them and overlap underneath the bottom
    height = smallCenterImage.getImageHeight()
    pieces = (((bottomStartY - startY) / height) | 0) + 1
    for (let i = 0; i < pieces; i++) {
      TheWindowManager.winDrawImage(smallCenterImage, startX, startY, centerEndX, startY + height)
      startY += height
    }

    // draw top end
    TheWindowManager.winDrawImage(topImage, startX, originY + yOffset, topEndX, topEndY)

    // draw bottom end
    TheWindowManager.winDrawImage(bottomImage, startX, bottomStartY, bottomEndX, bottomStartY + bottomHeight)
  }
}
