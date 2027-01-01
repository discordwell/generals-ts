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

// Translated to TypeScript and changed: W3DProgressBar.cpp. Left out: W3DGadgetProgressBarImageDrawA, which nobody calls.

import {
  G, GadgetProgressBarGetDisabledBarBorderColor, GadgetProgressBarGetDisabledBarColor, GadgetProgressBarGetDisabledBarImageCenter, GadgetProgressBarGetDisabledBarImageRight,
  GadgetProgressBarGetDisabledBorderColor, GadgetProgressBarGetDisabledColor, GadgetProgressBarGetDisabledImageCenter, GadgetProgressBarGetDisabledImageLeft,
  GadgetProgressBarGetDisabledImageRight, GadgetProgressBarGetEnabledBarBorderColor, GadgetProgressBarGetEnabledBarColor, GadgetProgressBarGetEnabledBarImageCenter,
  GadgetProgressBarGetEnabledBarImageRight, GadgetProgressBarGetEnabledBorderColor, GadgetProgressBarGetEnabledColor, GadgetProgressBarGetEnabledImageCenter,
  GadgetProgressBarGetEnabledImageLeft, GadgetProgressBarGetEnabledImageRight, GadgetProgressBarGetHiliteBarBorderColor, GadgetProgressBarGetHiliteBarColor,
  GadgetProgressBarGetHiliteBarImageCenter, GadgetProgressBarGetHiliteBarImageRight, GadgetProgressBarGetHiliteBorderColor, GadgetProgressBarGetHiliteColor,
  GadgetProgressBarGetHiliteImageCenter, GadgetProgressBarGetHiliteImageLeft, GadgetProgressBarGetHiliteImageRight, GameMakeColor, type GameWindow, IRegion2D, type Image, WIN_COLOR_UNDEFINED,
  WIN_DRAW_LINE_WIDTH, WIN_STATE_HILITED, WIN_STATUS_ENABLED, type WinInstanceData, ref, partWidth, sizeOfPart,
} from './all.ts'

const BitTest = (x: number, i: number): boolean => (x & i) !== 0

const x = ref(0)
const y = ref(0)
const w = ref(0)
const h = ref(0)
const reg = new IRegion2D()

/** Draw colored Progress Bar using standard graphics */
export function W3DGadgetProgressBarDraw(window: GameWindow, instData: WinInstanceData): void {
  const TheWindowManager = G.TheWindowManager!
  let backColor: number
  let backBorder: number
  let barColor: number
  let barBorder: number
  const progress = (window.winGetUserData() as number | null) ?? 0

  // get screen position and size
  window.winGetScreenPosition(x, y)
  window.winGetSize(w, h)
  const originX = x.value
  const originY = y.value
  const sizeX = w.value
  const sizeY = h.value

  // get the right colors
  if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
    backColor = GadgetProgressBarGetDisabledColor(window)
    backBorder = GadgetProgressBarGetDisabledBorderColor(window)
    barColor = GadgetProgressBarGetDisabledBarColor(window)
    barBorder = GadgetProgressBarGetDisabledBarBorderColor(window)
  } else if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
    backColor = GadgetProgressBarGetHiliteColor(window)
    backBorder = GadgetProgressBarGetHiliteBorderColor(window)
    barColor = GadgetProgressBarGetHiliteBarColor(window)
    barBorder = GadgetProgressBarGetHiliteBarBorderColor(window)
  } else {
    backColor = GadgetProgressBarGetEnabledColor(window)
    backBorder = GadgetProgressBarGetEnabledBorderColor(window)
    barColor = GadgetProgressBarGetEnabledBarColor(window)
    barBorder = GadgetProgressBarGetEnabledBarBorderColor(window)
  }

  // draw background border and background
  if (backBorder !== WIN_COLOR_UNDEFINED) TheWindowManager.winOpenRect(backBorder, WIN_DRAW_LINE_WIDTH, originX, originY, originX + sizeX, originY + sizeY)
  if (backColor !== WIN_COLOR_UNDEFINED) TheWindowManager.winFillRect(backColor, WIN_DRAW_LINE_WIDTH, originX + 1, originY + 1, originX + sizeX - 1, originY + sizeY - 1)

  // draw the current progress on the window
  if (progress) {
    if (barBorder !== WIN_COLOR_UNDEFINED) {
      const endX = originX + (((sizeX * progress) / 100) | 0)
      if (endX - originX > 1) TheWindowManager.winOpenRect(barBorder, WIN_DRAW_LINE_WIDTH, originX, originY, endX, originY + sizeY)
    }
    if (barColor !== WIN_COLOR_UNDEFINED) {
      const startX = originX + 1
      const startY = originY + 1
      const endX = startX + (((sizeX * progress) / 100) | 0) - 2
      const endY = startY + sizeY - 2
      if (endX - startX > 1) {
        TheWindowManager.winFillRect(barColor, WIN_DRAW_LINE_WIDTH, startX, startY, endX, endY)
        TheWindowManager.winDrawLine(GameMakeColor(255, 255, 255, 255), WIN_DRAW_LINE_WIDTH, startX, startY, endX, startY)
        TheWindowManager.winDrawLine(GameMakeColor(200, 200, 200, 255), WIN_DRAW_LINE_WIDTH, startX, startY, startX, endY)
      }
    }
  }
}

/** Draw Progress Bar with user supplied images */
export function W3DGadgetProgressBarImageDraw(window: GameWindow, instData: WinInstanceData): void {
  const TheWindowManager = G.TheWindowManager!
  let backLeft: Image | null
  let backRight: Image | null
  let backCenter: Image | null
  let barRight: Image | null
  let barCenter: Image | null
  const progress = (window.winGetUserData() as number | null) ?? 0

  // get screen position and size
  window.winGetScreenPosition(x, y)
  window.winGetSize(w, h)
  const originX = x.value
  const originY = y.value
  const sizeX = w.value
  const sizeY = h.value

  // get offset
  const xOffset = instData.m_imageOffset.x
  const yOffset = instData.m_imageOffset.y

  // get the right images
  if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
    backLeft = GadgetProgressBarGetDisabledImageLeft(window)
    backRight = GadgetProgressBarGetDisabledImageRight(window)
    barRight = GadgetProgressBarGetDisabledBarImageRight(window)
    backCenter = GadgetProgressBarGetDisabledImageCenter(window)
    barCenter = GadgetProgressBarGetDisabledBarImageCenter(window)
  } else if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
    backLeft = GadgetProgressBarGetHiliteImageLeft(window)
    backRight = GadgetProgressBarGetHiliteImageRight(window)
    barRight = GadgetProgressBarGetHiliteBarImageRight(window)
    backCenter = GadgetProgressBarGetHiliteImageCenter(window)
    barCenter = GadgetProgressBarGetHiliteBarImageCenter(window)
  } else {
    backLeft = GadgetProgressBarGetEnabledImageLeft(window)
    backRight = GadgetProgressBarGetEnabledImageRight(window)
    barRight = GadgetProgressBarGetEnabledBarImageRight(window)
    backCenter = GadgetProgressBarGetEnabledImageCenter(window)
    barCenter = GadgetProgressBarGetEnabledBarImageCenter(window)
  }

  // sanity. The C++ does not ask for barCenter and reads it nevertheless.
  if (backLeft === null || backRight === null || backCenter === null || barRight === null || barCenter === null) return

  // get two key points used in the end drawing
  const leftEndX = originX + partWidth(backLeft) + xOffset
  const leftEndY = originY + sizeY + yOffset
  const rightStartX = originX + sizeX - partWidth(backRight) + xOffset

  // draw the center repeating bar
  const backWidth = partWidth(backCenter)
  let pieces = ((rightStartX - leftEndX) / backWidth) | 0
  let startX = leftEndX
  let startY = originY + yOffset
  let endY = startY + sizeY
  for (let i = 0; i < pieces; i++) {
    TheWindowManager.winDrawImage(backCenter, startX, startY, startX + backWidth, endY)
    startX += backWidth
  }

  // we will draw the image but clip the parts we don't want to show
  reg.lo.x = startX
  reg.lo.y = startY
  reg.hi.x = rightStartX
  reg.hi.y = endY
  if (rightStartX - startX > 0) {
    G.TheDisplay!.setClipRegion(reg)
    TheWindowManager.winDrawImage(backCenter, startX, startY, startX + backWidth, endY)
    G.TheDisplay!.enableClipping(false)
  }

  // draw left end
  TheWindowManager.winDrawImage(backLeft, originX + xOffset, startY, leftEndX, leftEndY)

  // draw right end
  TheWindowManager.winDrawImage(backRight, rightStartX, startY, rightStartX + partWidth(backRight), endY)

  // draw the bar
  const inset = sizeOfPart(10)
  const barWidth = partWidth(barCenter)
  pieces = (((((sizeX - 2 * inset) * progress) / 100) | 0) / barWidth) | 0
  startX = originX + inset
  startY = originY + yOffset + sizeOfPart(5)
  endY = startY + sizeY - 2 * sizeOfPart(5)
  for (let i = 0; i < pieces; i++) {
    TheWindowManager.winDrawImage(barCenter, startX, startY, startX + barWidth, endY)
    startX += barWidth
  }

  // and what is still empty
  pieces = (((sizeX - 2 * inset) / barWidth) | 0) - pieces
  for (let i = 0; i < pieces; i++) {
    TheWindowManager.winDrawImage(barRight, startX, startY, startX + partWidth(barRight), endY)
    startX += partWidth(barRight)
  }
}
