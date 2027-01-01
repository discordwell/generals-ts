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

// Translated to TypeScript and changed: W3DHorizontalSlider.cpp. Left out: W3DGadgetHorizontalSliderImageDrawA and W3DGadgetHorizontalSliderImageDrawB, which nobody calls.

import {
  G, GadgetSliderGetDisabledImageLeft, GadgetSliderGetDisabledImageRight, GadgetSliderGetHiliteImageLeft, type GameWindow, W3DGadgetVerticalSliderDraw, WIN_STATE_HILITED, type WinInstanceData,
  type _SliderData, ref, toInt, sizeOfPart,
} from './all.ts'

const fround = Math.fround
const BitTest = (x: number, i: number): boolean => (x & i) !== 0

const x = ref(0)
const y = ref(0)
const w = ref(0)
const h = ref(0)

/** Draw colored horizontal slider using standard graphics */
export function W3DGadgetHorizontalSliderDraw(window: GameWindow, instData: WinInstanceData): void { W3DGadgetVerticalSliderDraw(window, instData) }

/** Draw horizontal slider with user supplied images: a row of boxes, filled up to the position */
export function W3DGadgetHorizontalSliderImageDraw(window: GameWindow, instData: WinInstanceData): void {
  const TheWindowManager = G.TheWindowManager!

  // get screen position and size
  window.winGetScreenPosition(x, y)
  window.winGetSize(w, h)
  let originX = x.value
  const originY = y.value
  const sizeX = w.value

  const highlightSquare = GadgetSliderGetHiliteImageLeft(window)
  const blankSquare = GadgetSliderGetDisabledImageRight(window)
  const fillSquare = GadgetSliderGetDisabledImageLeft(window)
  if (fillSquare === null) return // the C++ reads it without asking

  const s = window.winGetUserData() as _SliderData
  const xMulti = fround(G.TheDisplay!.getUILayoutWidth() / 800)

  // figure out how many boxes we draw
  let numBoxes = 0
  let numSelectedBoxes = 0
  const boxWidth = toInt(fround(fillSquare.getImageWidth() * xMulti))
  const boxPadding = sizeOfPart(2)
  let startX = originX
  let endX = startX + boxWidth
  const selectedPercent = fround((s.position - s.minVal) / fround(s.maxVal - s.minVal))
  const maxSelectedX = originX + toInt(fround(selectedPercent * sizeX))
  while (endX < originX + sizeX) {
    if (startX <= maxSelectedX && s.position !== s.minVal) ++numSelectedBoxes

    startX = endX + boxPadding
    endX = startX + boxWidth
    ++numBoxes
  }
  const numHighlightBoxes = numBoxes + 1

  // the box is off by half of its width, to center all of them
  const distanceCovered = endX - originX - boxWidth
  const highlightOffsetX = (-(boxWidth + boxPadding) / 2) | 0
  const highlightOffsetY = (boxWidth / 3) | 0
  originX += ((sizeX - distanceCovered) / 2) | 0

  // draw the boxes behind, if the mouse is over it
  if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
    const backgroundStartY = originY + highlightOffsetY
    for (let i = 0; i < numHighlightBoxes; ++i) {
      const backgroundStartX = originX + highlightOffsetX + i * (boxWidth + boxPadding)
      TheWindowManager.winDrawImage(highlightSquare, backgroundStartX, backgroundStartY, backgroundStartX + boxWidth + boxPadding, backgroundStartY + boxWidth + boxPadding)
    }
  }

  // draw the filled boxes, then the empty ones
  for (let i = 0; i < numBoxes; ++i) {
    startX = originX + i * (boxWidth + boxPadding)
    TheWindowManager.winDrawImage(i < numSelectedBoxes ? fillSquare : blankSquare, startX, originY, startX + boxWidth, originY + boxWidth)
  }
}
