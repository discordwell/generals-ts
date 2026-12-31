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

// Translated to TypeScript and changed: W3DGameWindow.cpp and W3DGameWindow.h. Left out: the text renderer of each window with getTextSize, setTextLoc and drawText. Nobody calls them, windows
// draw their text with a DisplayString.

import {
  BORDER_CORNER_LL, BORDER_CORNER_LR, BORDER_CORNER_UL, BORDER_CORNER_UR, BORDER_HORIZONTAL_BOTTOM, BORDER_HORIZONTAL_BOTTOM_SHORT, BORDER_HORIZONTAL_TOP, BORDER_HORIZONTAL_TOP_SHORT,
  BORDER_VERTICAL_LEFT, BORDER_VERTICAL_LEFT_SHORT, BORDER_VERTICAL_RIGHT, BORDER_VERTICAL_RIGHT_SHORT, G, GWS_CHECK_BOX, GWS_ENTRY_FIELD, GWS_HORZ_SLIDER, GWS_PROGRESS_BAR, GWS_PUSH_BUTTON,
  GWS_RADIO_BUTTON, GWS_SCROLL_LISTBOX, GWS_STATIC_TEXT, GWS_TAB_CONTROL, GWS_USER_WINDOW, GWS_VERT_SLIDER, GameWindow, type Image, WIN_COLOR_UNDEFINED, WIN_STATE_HILITED, WIN_STATUS_ENABLED,
  WIN_STATUS_IMAGE, type WinInstanceData, type _ListboxData, ref,
} from './all.ts'

const BORDER_CORNER_SIZE = 15
const BORDER_LINE_SIZE = 20

const BitTest = (x: number, i: number): boolean => (x & i) !== 0

const xRef = ref(0)
const yRef = ref(0)
const w = ref(0)
const h = ref(0)

let bordersInit = false
const borderPieces: (Image | null)[] = []

function initBorders(): void {
  const TheMappedImageCollection = G.TheMappedImageCollection!
  borderPieces[BORDER_CORNER_UL] = TheMappedImageCollection.findImageByName('BorderCornerUL')
  borderPieces[BORDER_CORNER_UR] = TheMappedImageCollection.findImageByName('BorderCornerUR')
  borderPieces[BORDER_CORNER_LL] = TheMappedImageCollection.findImageByName('BorderCornerLL')
  borderPieces[BORDER_CORNER_LR] = TheMappedImageCollection.findImageByName('BorderCornerLR')
  borderPieces[BORDER_VERTICAL_LEFT] = TheMappedImageCollection.findImageByName('BorderLeft')
  borderPieces[BORDER_VERTICAL_LEFT_SHORT] = TheMappedImageCollection.findImageByName('BorderLeftShort')
  borderPieces[BORDER_HORIZONTAL_TOP] = TheMappedImageCollection.findImageByName('BorderTop')
  borderPieces[BORDER_HORIZONTAL_TOP_SHORT] = TheMappedImageCollection.findImageByName('BorderTopShort')
  borderPieces[BORDER_VERTICAL_RIGHT] = TheMappedImageCollection.findImageByName('BorderRight')
  borderPieces[BORDER_VERTICAL_RIGHT_SHORT] = TheMappedImageCollection.findImageByName('BorderRightShort')
  borderPieces[BORDER_HORIZONTAL_BOTTOM] = TheMappedImageCollection.findImageByName('BorderBottom')
  borderPieces[BORDER_HORIZONTAL_BOTTOM_SHORT] = TheMappedImageCollection.findImageByName('BorderBottomShort')

  bordersInit = true
}

function drawPiece(piece: number, x: number, y: number, width: number, height: number): void { G.TheDisplay!.drawImage(borderPieces[piece]!, x, y, x + width, y + height) }

export class W3DGameWindow extends GameWindow {
  /** draw borders for this window only, NO child windows or anything else */
  override winDrawBorder(): void {
    let found = false

    this.winGetScreenPosition(xRef, yRef)
    const originalX = xRef.value
    const originalY = yRef.value

    for (let i = 0; i < 32 && !found; i++) {
      switch (this.m_instData.getStyle() & (1 << i)) {
        case GWS_CHECK_BOX:
          found = true
          break

        case GWS_ENTRY_FIELD: {
          let width = this.m_size.x
          let x = originalX

          // Calculate space for Label
          if (this.m_instData.getTextLength()) {
            w.value = 0
            G.TheWindowManager!.winGetTextSize(this.m_instData.getFont(), this.m_instData.getText(), w, null, 0)
            width -= w.value + 6
            x += w.value + 6
          }

          this.blitBorderRect(x, originalY, width, this.m_size.y)
          found = true
          break
        }

        // Sliders may need a bar for the button it is assumed that the smaller size component (width, height) is the axis of the slider
        case GWS_VERT_SLIDER:
        case GWS_HORZ_SLIDER:
          found = true
          break

        case GWS_SCROLL_LISTBOX: {
          const list = this.m_userData as _ListboxData
          let sliderAdjustment = 0
          let labelAdjustment = 0

          if (list.scrollBar) {
            const child = list.slider!.winGetChild()!
            child.winGetSize(w, h)
            sliderAdjustment = h.value
          }

          if (this.m_instData.getTextLength()) labelAdjustment = 4

          this.blitBorderRect(originalX - 3, originalY - (3 + labelAdjustment), this.m_size.x + 3 - sliderAdjustment, this.m_size.y + 6)
          found = true
          break
        }

        case GWS_RADIO_BUTTON:
        case GWS_STATIC_TEXT:
        case GWS_PROGRESS_BAR:
        case GWS_PUSH_BUTTON:
        case GWS_USER_WINDOW:
        case GWS_TAB_CONTROL:
          this.blitBorderRect(originalX, originalY, this.m_size.x, this.m_size.y)
          found = true
          break
      }
    }
  }

  /** helper function to draw borders */
  blitBorderRect(originalX: number, originalY: number, width: number, height: number): void {
    const Offset = 15
    const OffsetLower = 5

    // init image loc if needed
    if (!bordersInit) initBorders()

    const maxX = originalX + width
    const maxY = originalY + height
    const size = 20
    const halfSize = 10

    // Draw Horizontal Lines
    // All border pieces are based on a 10 pixel offset from the centerline
    let y = originalY - Offset
    let y2 = maxY - OffsetLower
    let x2 = maxX - (OffsetLower + BORDER_LINE_SIZE)
    let x = originalX + OffsetLower

    for (; x <= x2; x += BORDER_LINE_SIZE) {
      drawPiece(BORDER_HORIZONTAL_TOP, x, y, size, size)
      drawPiece(BORDER_HORIZONTAL_BOTTOM, x, y2, size, size)
    }

    x2 = maxX - 5

    // x == place to draw remainder if any
    if (x2 - x >= BORDER_LINE_SIZE / 2) {
      // Blit Half piece
      drawPiece(BORDER_HORIZONTAL_TOP_SHORT, x, y, halfSize, size)
      drawPiece(BORDER_HORIZONTAL_BOTTOM_SHORT, x, y2, halfSize, size)

      x += BORDER_LINE_SIZE / 2
    }

    // x2 - x ... must now be less than a half piece
    // check for equals and if not blit an adjusted half piece border pieces have a two pixel repeat so we will blit one pixel over if necessary to line up the art, but we'll cover-up the overlap
    // with the corners
    if (x < x2) {
      x -= BORDER_LINE_SIZE / 2 - ((x2 - x + 1) & ~1)

      // Blit Half piece
      drawPiece(BORDER_HORIZONTAL_TOP_SHORT, x, y, halfSize, size)
      drawPiece(BORDER_HORIZONTAL_BOTTOM_SHORT, x, y2, halfSize, size)
    }

    // Draw Vertical Lines
    // All border pieces are based on a 10 pixel offset from the centerline
    x = originalX - Offset
    x2 = maxX - OffsetLower
    y2 = maxY - (OffsetLower + BORDER_LINE_SIZE)

    for (y = originalY + OffsetLower; y <= y2; y += BORDER_LINE_SIZE) {
      drawPiece(BORDER_VERTICAL_LEFT, x, y, size, size)
      drawPiece(BORDER_VERTICAL_RIGHT, x2, y, size, size)
    }

    y2 = maxY - OffsetLower

    // y == place to draw remainder if any
    if (y2 - y >= BORDER_LINE_SIZE / 2) {
      // Blit Half piece
      drawPiece(BORDER_VERTICAL_LEFT_SHORT, x, y, size, halfSize)
      drawPiece(BORDER_VERTICAL_RIGHT_SHORT, x2, y, size, halfSize)

      y += BORDER_LINE_SIZE / 2
    }

    // the same as above for the gap that is left
    if (y < y2) {
      y -= BORDER_LINE_SIZE / 2 - ((y2 - y + 1) & ~1)

      // Blit Half piece
      drawPiece(BORDER_VERTICAL_LEFT_SHORT, x, y, size, halfSize)
      drawPiece(BORDER_VERTICAL_RIGHT_SHORT, x2, y, size, halfSize)
    }

    // Draw Corners
    drawPiece(BORDER_CORNER_UL, originalX - BORDER_CORNER_SIZE, originalY - BORDER_CORNER_SIZE, size, size)
    drawPiece(BORDER_CORNER_UR, maxX - 5, originalY - BORDER_CORNER_SIZE, size, size)
    drawPiece(BORDER_CORNER_LL, originalX - BORDER_CORNER_SIZE, maxY - 5, size, size)
    drawPiece(BORDER_CORNER_LR, maxX - 5, maxY - 5, size, size)
  }
}

/**
 * The default redraw callback. Draws the background using either the drawData or the background color unless the background color is set to -1 indicating that default drawing is turned off.
 */
export function W3DGameWinDefaultDraw(window: GameWindow, instData: WinInstanceData): void {
  const borderWidth = 1

  // get the window position in the screen coordinates and its size
  window.winGetScreenPosition(xRef, yRef)
  window.winGetSize(w, h)
  const originX = xRef.value
  const originY = yRef.value
  const sizeX = w.value
  const sizeY = h.value

  // image drawing vs color drawing
  if (BitTest(window.winGetStatus(), WIN_STATUS_IMAGE)) {
    // get image
    const image = !BitTest(window.winGetStatus(), WIN_STATUS_ENABLED) ? window.winGetDisabledImage(0)
      : BitTest(instData.getState(), WIN_STATE_HILITED) ? window.winGetHiliteImage(0)
      : window.winGetEnabledImage(0)

    if (image) {
      const startX = originX + instData.m_imageOffset.x
      const startY = originY + instData.m_imageOffset.y
      G.TheWindowManager!.winDrawImage(image, startX, startY, startX + sizeX, startY + sizeY)
    }
  } else {
    let color: number
    let borderColor: number

    // get colors
    if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
      color = window.winGetDisabledColor(0)
      borderColor = window.winGetDisabledBorderColor(0)
    } else if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
      color = window.winGetHiliteColor(0)
      borderColor = window.winGetHiliteBorderColor(0)
    } else {
      color = window.winGetEnabledColor(0)
      borderColor = window.winGetEnabledBorderColor(0)
    }

    // draw the border at the edges
    if (borderColor !== WIN_COLOR_UNDEFINED) G.TheWindowManager!.winOpenRect(borderColor, borderWidth, originX, originY, originX + sizeX, originY + sizeY)

    // draw filled background
    if (color !== WIN_COLOR_UNDEFINED) {
      G.TheWindowManager!.winFillRect(color, borderWidth, originX + borderWidth, originY + borderWidth, originX + sizeX - borderWidth, originY + sizeY - borderWidth)
    }
  }

  // if we have a video buffer, draw the video buffer
  if (instData.m_videoBuffer) G.TheDisplay!.drawVideoBuffer(instData.m_videoBuffer, originX, originY, originX + sizeX, originY + sizeY)
}
