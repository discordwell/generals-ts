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

// Translated to TypeScript and changed: W3DListBox.cpp.

import {
  type DisplayString, G, GadgetListBoxGetDisabledBorderColor, GadgetListBoxGetDisabledColor, GadgetListBoxGetDisabledImage, GadgetListBoxGetDisabledSelectedItemImageCenter,
  GadgetListBoxGetDisabledSelectedItemImageLeft, GadgetListBoxGetDisabledSelectedItemImageRight, GadgetListBoxGetDisabledSelectedItemImageSmallCenter, GadgetListBoxGetEnabledBorderColor,
  GadgetListBoxGetEnabledColor, GadgetListBoxGetEnabledImage, GadgetListBoxGetEnabledSelectedItemImageCenter, GadgetListBoxGetEnabledSelectedItemImageLeft,
  GadgetListBoxGetEnabledSelectedItemImageRight, GadgetListBoxGetEnabledSelectedItemImageSmallCenter, GadgetListBoxGetHiliteBorderColor, GadgetListBoxGetHiliteColor,
  GadgetListBoxGetHiliteImage, GadgetListBoxGetHiliteSelectedItemImageCenter, GadgetListBoxGetHiliteSelectedItemImageLeft, GadgetListBoxGetHiliteSelectedItemImageRight,
  GadgetListBoxGetHiliteSelectedItemImageSmallCenter, type GameWindow, IRegion2D, type Image, LISTBOX_IMAGE, LISTBOX_TEXT, TEXT_X_OFFSET, WIN_COLOR_UNDEFINED, WIN_DRAW_LINE_WIDTH,
  WIN_STATE_HILITED, WIN_STATUS_ENABLED, WIN_STATUS_ONE_LINE, type WinInstanceData, type _ListboxData, ref,
} from './all.ts'

const BitTest = (x: number, i: number): boolean => (x & i) !== 0

const xRef = ref(0)
const yRef = ref(0)
const w = ref(0)
const h = ref(0)
const hiliteRegion = new IRegion2D()
const columnRegion = new IRegion2D()

/** Draw image for the hilite bar */
function drawHiliteBar(left: Image, right: Image, center: Image, smallCenter: Image, startX: number, startY: number, endX: number, endY: number): void {
  const TheWindowManager = G.TheWindowManager!
  const barHeight = endY - startY

  // the bar window size will always be at least big enough to accommodate the left and right ends
  const barWidth = Math.max(endX - startX, left.getImageWidth() + right.getImageWidth())

  // get two key points used in the end drawing
  const leftEndX = startX + left.getImageWidth()
  const rightStartX = startX + barWidth - right.getImageWidth()

  // draw the center repeating bar
  let pieceWidth = center.getImageWidth()
  let pieces = ((rightStartX - leftEndX) / pieceWidth) | 0
  let x = leftEndX
  for (let i = 0; i < pieces; i++) {
    TheWindowManager.winDrawImage(center, x, startY, x + pieceWidth, endY)
    x += pieceWidth
  }

  // the small pieces are clipped at the right end
  hiliteRegion.lo.x = leftEndX
  hiliteRegion.lo.y = startY
  hiliteRegion.hi.x = rightStartX
  hiliteRegion.hi.y = endY
  G.TheDisplay!.setClipRegion(hiliteRegion)

  // how many small repeating pieces will fit in the gap from where the center repeating bar stopped and the right image
  if (rightStartX - x) {
    pieceWidth = smallCenter.getImageWidth()
    pieces = (((rightStartX - x) / pieceWidth) | 0) + 1
    for (let i = 0; i < pieces; i++) {
      TheWindowManager.winDrawImage(smallCenter, x, startY, x + pieceWidth, endY)
      x += pieceWidth
    }
  }
  G.TheDisplay!.enableClipping(false)

  // draw left end
  TheWindowManager.winDrawImage(left, startX, startY, leftEndX, endY)

  // draw right end
  TheWindowManager.winDrawImage(right, rightStartX, startY, rightStartX + right.getImageWidth(), endY)
}

/** Draw the text for a listbox. Both callers let it draw the bar behind a selected row with images, so the colored one of the C++ is left out. */
function drawListBoxText(window: GameWindow, instData: WinInstanceData, x: number, y: number, width: number, height: number): void {
  const TheWindowManager = G.TheWindowManager!
  const TheDisplay = G.TheDisplay!
  const list = window.winGetUserData() as _ListboxData
  const listData = list.listData!
  const columnWidth = list.columnWidth!
  const dropColor = TheWindowManager.winMakeColor(0, 0, 0, 255)

  // the clip region of the whole list
  const loY = y - 3
  const hiY = y + height - 1

  let drawY = y - list.displayPos

  for (let i = 0; ; i++) {
    if (i > 0 && listData[i - 1]!.listHeight > list.displayPos + list.displayHeight) break

    if (i === list.endPos) break
    const row = listData[i]!

    if (row.listHeight < list.displayPos) {
      drawY += row.height + 1
      continue
    }

    // set this for later use
    const listLineHeight = row.height + 1

    // check if the item is selected
    let selected = false
    if (list.multiSelect) {
      const selections = list.selections!
      for (let j = 0; selections[j]! >= 0; j++) {
        if (i === selections[j]) {
          selected = true
          break
        }
      }
    } else selected = i === list.selectPos

    // draw the selection
    if (selected) {
      let left: Image | null
      let right: Image | null
      let center: Image | null
      let smallCenter: Image | null

      if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
        left = GadgetListBoxGetDisabledSelectedItemImageLeft(window)
        right = GadgetListBoxGetDisabledSelectedItemImageRight(window)
        center = GadgetListBoxGetDisabledSelectedItemImageCenter(window)
        smallCenter = GadgetListBoxGetDisabledSelectedItemImageSmallCenter(window)
      } else if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
        left = GadgetListBoxGetHiliteSelectedItemImageLeft(window)
        right = GadgetListBoxGetHiliteSelectedItemImageRight(window)
        center = GadgetListBoxGetHiliteSelectedItemImageCenter(window)
        smallCenter = GadgetListBoxGetHiliteSelectedItemImageSmallCenter(window)
      } else {
        left = GadgetListBoxGetEnabledSelectedItemImageLeft(window)
        right = GadgetListBoxGetEnabledSelectedItemImageRight(window)
        center = GadgetListBoxGetEnabledSelectedItemImageCenter(window)
        smallCenter = GadgetListBoxGetEnabledSelectedItemImageSmallCenter(window)
      }

      // draw select border, no further than the list
      if (left && right && center && smallCenter) drawHiliteBar(left, right, center, smallCenter, x + 1, Math.max(drawY, loY), x + width, Math.min(drawY + listLineHeight, hiY))
    }

    // draw each cell
    const cells = row.cell
    let columnX = x
    if (cells) {
      // loop through all the columns
      for (let j = 0; j < list.columns; j++) {
        const cell = cells[j]!

        // setup the clip region
        columnRegion.lo.x = columnX
        columnRegion.lo.y = Math.max(drawY, loY)
        if (list.columns === 1 && list.slider && list.slider.winIsHidden()) columnRegion.hi.x = columnX + width - 3
        else columnRegion.hi.x = columnX + columnWidth[j]!
        columnRegion.hi.y = Math.min(drawY + row.height, hiY)

        // Display the Text Case
        if (cell.cellType === LISTBOX_TEXT && cell.data) {
          const string = cell.data as DisplayString
          if (BitTest(window.winGetStatus(), WIN_STATUS_ONE_LINE)) string.setWordWrap(0)

          // make sure the font of the text is the same as our windows
          if (string.getFont() !== window.winGetFont()) string.setFont(window.winGetFont())
          string.setClipRegion(columnRegion)
          string.draw(columnX + TEXT_X_OFFSET, drawY, cell.color, dropColor)
        } else if (cell.cellType === LISTBOX_IMAGE && cell.data) {
          let cellWidth = cell.width > 0 ? cell.width : columnWidth[j]!
          const cellHeight = cell.height > 0 ? cell.height : row.height

          if (j === 0) cellWidth--

          let offsetX = columnX
          if (cellWidth < columnWidth[j]!) offsetX += ((columnWidth[j]! - cellWidth) / 2) | 0
          let offsetY = drawY
          if (cellHeight < row.height) offsetY += ((row.height - cellHeight) / 2) | 0
          offsetY++
          if (offsetX < x + 1) offsetX = x + 1

          TheDisplay.setClipRegion(columnRegion)
          TheWindowManager.winDrawImage(cell.data as Image, offsetX, offsetY, offsetX + cellWidth, offsetY + cellHeight, cell.color)
        }

        columnX += columnWidth[j]!
      }
    }

    drawY += listLineHeight
    TheDisplay.enableClipping(false)
  }
}

/** Draw colored list box using standard graphics */
export function W3DGadgetListBoxDraw(window: GameWindow, instData: WinInstanceData): void {
  let background: number
  let border: number
  let titleColor: number
  let titleBorder: number
  const list = window.winGetUserData() as _ListboxData
  const title = instData.getTextDisplayString()

  // get window position and size
  window.winGetScreenPosition(xRef, yRef)
  window.winGetSize(w, h)
  const x = xRef.value
  let y = yRef.value
  let width = w.value
  let height = h.value

  // get font height
  const fontHeight = G.TheWindowManager!.winFontHeight(instData.getFont())

  // get the colors to use
  if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
    background = GadgetListBoxGetDisabledColor(window)
    border = GadgetListBoxGetDisabledBorderColor(window)
    titleColor = window.winGetDisabledTextColor()
    titleBorder = window.winGetDisabledTextBorderColor()
  } else if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
    background = GadgetListBoxGetHiliteColor(window)
    border = GadgetListBoxGetHiliteBorderColor(window)
    titleColor = window.winGetHiliteTextColor()
    titleBorder = window.winGetHiliteTextBorderColor()
  } else {
    background = GadgetListBoxGetEnabledColor(window)
    border = GadgetListBoxGetEnabledBorderColor(window)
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

  // If ScrollBar was requested adjust width.
  if (list.slider && !list.slider.winIsHidden()) {
    list.slider.winGetSize(w, h)
    width -= w.value + 3
  }

  // draw the text
  drawListBoxText(window, instData, x, y + 4, width, height - 4)
}

/** Draw list box with user supplied images */
export function W3DGadgetListBoxImageDraw(window: GameWindow, instData: WinInstanceData): void {
  let image: Image | null
  let titleColor: number
  let titleBorder: number
  const list = window.winGetUserData() as _ListboxData
  const title = instData.getTextDisplayString()

  // get window position and size
  window.winGetScreenPosition(xRef, yRef)
  window.winGetSize(w, h)
  const x = xRef.value
  let y = yRef.value
  let width = w.value
  let height = h.value

  // If ScrollBar was requested adjust width.
  if (list.slider) {
    list.slider.winGetSize(w, h)
    width -= w.value
  }

  // get the image and the colors
  if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
    image = GadgetListBoxGetDisabledImage(window)
    titleColor = window.winGetDisabledTextColor()
    titleBorder = window.winGetDisabledTextBorderColor()
  } else if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
    image = GadgetListBoxGetHiliteImage(window)
    titleColor = window.winGetHiliteTextColor()
    titleBorder = window.winGetHiliteTextBorderColor()
  } else {
    image = GadgetListBoxGetEnabledImage(window)
    titleColor = window.winGetEnabledTextColor()
    titleBorder = window.winGetEnabledTextBorderColor()
  }

  // draw the back image
  if (image) {
    const startX = x + instData.m_imageOffset.x
    const startY = y + instData.m_imageOffset.y
    G.TheWindowManager!.winDrawImage(image, startX, startY, startX + width, startY + height)
  }

  // Draw the title
  if (title && title.getTextLength()) {
    // set font to our window if not the same
    if (title.getFont() !== window.winGetFont()) title.setFont(window.winGetFont())

    title.draw(x + 1, y, titleColor, titleBorder)

    const fontHeight = G.TheWindowManager!.winFontHeight(instData.getFont())
    y += fontHeight
    height -= fontHeight + 1
  }

  // draw the listbox text
  drawListBoxText(window, instData, x, y + 4, width, height - 4)
}
