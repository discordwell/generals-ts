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

// Translated to TypeScript and changed: W3DTextEntry.cpp.

import {
  G, GWS_COMBO_BOX, GameMakeColor, GadgetTextEntryGetDisabledBorderColor, GadgetTextEntryGetDisabledColor, GadgetTextEntryGetDisabledImageCenter, GadgetTextEntryGetDisabledImageLeft,
  GadgetTextEntryGetDisabledImageRight, GadgetTextEntryGetDisabledImageSmallCenter, GadgetTextEntryGetEnabledBorderColor, GadgetTextEntryGetEnabledColor,
  GadgetTextEntryGetEnabledImageCenter, GadgetTextEntryGetEnabledImageLeft, GadgetTextEntryGetEnabledImageRight, GadgetTextEntryGetEnabledImageSmallCenter,
  GadgetTextEntryGetHiliteBorderColor, GadgetTextEntryGetHiliteColor, GadgetTextEntryGetHiliteImageCenter, GadgetTextEntryGetHiliteImageLeft, GadgetTextEntryGetHiliteImageRight,
  GadgetTextEntryGetHiliteImageSmallCenter, type GameWindow, IRegion2D, type Image, WIN_COLOR_UNDEFINED, WIN_DRAW_LINE_WIDTH, WIN_STATE_HILITED, WIN_STATUS_ENABLED, WIN_STATUS_ONE_LINE,
  type WinInstanceData, type _EntryData, ref, partWidth, sizeOfPart, sizeOfLine,
} from './all.ts'

const BitTest = (x: number, i: number): boolean => (x & i) !== 0

const xRef = ref(0)
const yRef = ref(0)
const w = ref(0)
const h = ref(0)
const composition = ref('')
const clipRegion = new IRegion2D()

let drawCnt = 0

/** Behind a text that is marked. */
const MARK = GameMakeColor(70, 110, 200, 255)

/** Draw the text for a text entry window */
function drawTextEntryText(
  window: GameWindow, textColor: number, textDropColor: number, compositeColor: number, compositeDropColor: number, x: number, y: number, width: number, fontHeight: number,
): void {
  const TheWindowManager = G.TheWindowManager!
  const TheIMEManager = G.TheIMEManager
  const e = window.winGetUserData() as _EntryData
  let cursorPos: number
  let text = e.text!
  const constructText = e.constructText!
  let compositeCursorPos = 0

  // the text that an input method is composing
  constructText.setText('')

  if (TheIMEManager && TheIMEManager.isAttachedTo(window) && TheIMEManager.isComposing()) {
    TheIMEManager.getCompositionString(composition)

    if (e.secretText) e.sText!.setText('*'.repeat(composition.value.length + e.text!.getTextLength()))
    else {
      constructText.setText(composition.value)
      compositeCursorPos = TheIMEManager.getCompositionCursorPosition()
    }
  }

  // if our text color is undefined, then don't draw
  if (textColor === WIN_COLOR_UNDEFINED) return

  // get our text or our secret text
  if (e.secretText) text = e.sText!

  // set our font to that of our parent if not the same
  if (text.getFont() !== window.winGetFont()) text.setFont(window.winGetFont())
  if (constructText.getFont() !== window.winGetFont()) constructText.setFont(window.winGetFont())

  // get the size of our text
  const textWidth = text.getWidth()

  window.winGetScreenPosition(xRef, yRef)
  window.winGetSize(w, h)
  const originX = xRef.value
  const originY = yRef.value
  const sizeX = w.value
  const sizeY = h.value

  // set the clip region
  if (!e.drawTextFromStart) {
    clipRegion.lo.x = x
    clipRegion.hi.x = x + width
    clipRegion.lo.y = y
    clipRegion.hi.y = y + fontHeight
    text.setClipRegion(clipRegion)
    constructText.setClipRegion(clipRegion)

    x += sizeOfPart(2) // the text is drawn a little inside

    if (e.isMarked) TheWindowManager.winFillRect(MARK, WIN_DRAW_LINE_WIDTH, x - 1, y, x + Math.min(textWidth, width - 4) + 1, y + fontHeight)
    if (textWidth < width) {
      text.draw(x, y, textColor, textDropColor)
      cursorPos = textWidth + x
    } else {
      // the text is longer than the window: its end stays visible, and it moves by half of the width
      const half = (width / 2) | 0
      const div = ((textWidth / half) | 0) - 1
      text.draw(x - div * half, y, textColor, textDropColor)
      cursorPos = textWidth - div * half + x
    }
  } else {
    clipRegion.lo.x = originX
    clipRegion.hi.x = originX + sizeX
    clipRegion.lo.y = originY
    clipRegion.hi.y = originY + sizeY
    text.setClipRegion(clipRegion)
    constructText.setClipRegion(clipRegion)

    x += sizeOfPart(5)
    text.draw(x, y, textColor, textDropColor)
    cursorPos = textWidth + x
  }

  if (constructText.getTextLength() > 0) {
    // draw the text that is being composed
    constructText.draw(x + textWidth, y, compositeColor, compositeDropColor)
    cursorPos += constructText.getWidth(compositeCursorPos)
  }

  // draw blinking cursor
  let parent = window.winGetParent()
  if (parent && !BitTest(parent.winGetStyle(), GWS_COMBO_BOX)) parent = null

  if (window === TheWindowManager.winGetFocus() || (parent && parent === TheWindowManager.winGetFocus())) {
    if ((drawCnt >> 3) & 1) TheWindowManager.winFillRect(textColor, WIN_DRAW_LINE_WIDTH, cursorPos, originY + sizeOfPart(3), cursorPos + sizeOfLine(2), originY + sizeY - sizeOfPart(3))
    drawCnt = (drawCnt + 1) & 0xff
  }

  window.winSetCursorPosition(cursorPos + sizeOfLine(2) - originX, 0)
}

/** Where the text of both functions below goes. With one line the C++ forgets where the window stands. */
function drawTextOfEntry(window: GameWindow, instData: WinInstanceData, textColor: number, textBorder: number, compositeColor: number, compositeBorder: number, originX: number, originY: number, sizeX: number, sizeY: number): void {
  const fontHeight = G.TheWindowManager!.winFontHeight(instData.getFont())
  const startOffset = sizeOfPart(5)
  const startY = BitTest(window.winGetStatus(), WIN_STATUS_ONE_LINE) ? ((sizeY / 2) | 0) - ((fontHeight / 2) | 0) : originY + startOffset
  drawTextEntryText(window, textColor, textBorder, compositeColor, compositeBorder, originX + startOffset, startY, sizeX - 2 * startOffset, fontHeight)
}

/** Draw colored text entry using standard graphics */
export function W3DGadgetTextEntryDraw(window: GameWindow, instData: WinInstanceData): void {
  const e = window.winGetUserData() as _EntryData
  let backBorder: number
  let backColor: number
  let textColor: number
  let textBorder: number
  let compositeColor: number
  let compositeBorder: number

  /// @todo Move this to a more appropriate place
  // As soon as the text entry gadget is drawn, it can receive the next character.
  e.receivedUnichar = false

  // get window position and size
  window.winGetScreenPosition(xRef, yRef)
  window.winGetSize(w, h)
  const originX = xRef.value
  const originY = yRef.value
  const sizeX = w.value
  const sizeY = h.value

  // get the colors to use
  if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
    compositeColor = textColor = window.winGetDisabledTextColor()
    compositeBorder = textBorder = window.winGetDisabledTextBorderColor()
    backColor = GadgetTextEntryGetDisabledColor(window)
    backBorder = GadgetTextEntryGetDisabledBorderColor(window)
  } else {
    compositeColor = window.winGetIMECompositeTextColor()
    compositeBorder = window.winGetIMECompositeBorderColor()
    if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
      textColor = window.winGetHiliteTextColor()
      textBorder = window.winGetHiliteTextBorderColor()
      backColor = GadgetTextEntryGetHiliteColor(window)
      backBorder = GadgetTextEntryGetHiliteBorderColor(window)
    } else {
      textColor = window.winGetEnabledTextColor()
      textBorder = window.winGetEnabledTextBorderColor()
      backColor = GadgetTextEntryGetEnabledColor(window)
      backBorder = GadgetTextEntryGetEnabledBorderColor(window)
    }
  }

  // draw the back border and the filled background
  if (backBorder !== WIN_COLOR_UNDEFINED) G.TheWindowManager!.winOpenRect(backBorder, WIN_DRAW_LINE_WIDTH, originX, originY, originX + sizeX, originY + sizeY)
  if (backColor !== WIN_COLOR_UNDEFINED) G.TheWindowManager!.winFillRect(backColor, WIN_DRAW_LINE_WIDTH, originX + 1, originY + 1, originX + sizeX - 1, originY + sizeY - 1)

  // draw the text
  drawTextOfEntry(window, instData, textColor, textBorder, compositeColor, compositeBorder, originX, originY, sizeX, sizeY)
}

/** Draw text entry with user supplied images */
export function W3DGadgetTextEntryImageDraw(window: GameWindow, instData: WinInstanceData): void {
  const TheWindowManager = G.TheWindowManager!
  const e = window.winGetUserData() as _EntryData
  let textColor: number
  let textBorder: number
  let compositeColor: number
  let compositeBorder: number
  let leftImage: Image | null
  let rightImage: Image | null
  let centerImage: Image | null
  let smallCenterImage: Image | null

  /// @todo Move this to a more appropriate place
  // As soon as the text entry gadget is drawn, it can receive the next character.
  e.receivedUnichar = false

  // get window position and size
  window.winGetScreenPosition(xRef, yRef)
  window.winGetSize(w, h)
  const originX = xRef.value
  const originY = yRef.value
  const sizeX = w.value
  const sizeY = h.value

  // get image offset
  const xOffset = instData.m_imageOffset.x
  const yOffset = instData.m_imageOffset.y

  // get the colors and images to use
  if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
    compositeColor = textColor = window.winGetDisabledTextColor()
    compositeBorder = textBorder = window.winGetDisabledTextBorderColor()
    leftImage = GadgetTextEntryGetDisabledImageLeft(window)
    rightImage = GadgetTextEntryGetDisabledImageRight(window)
    centerImage = GadgetTextEntryGetDisabledImageCenter(window)
    smallCenterImage = GadgetTextEntryGetDisabledImageSmallCenter(window)
  } else {
    compositeColor = window.winGetIMECompositeTextColor()
    compositeBorder = window.winGetIMECompositeBorderColor()
    if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
      textColor = window.winGetHiliteTextColor()
      textBorder = window.winGetHiliteTextBorderColor()
      leftImage = GadgetTextEntryGetHiliteImageLeft(window)
      rightImage = GadgetTextEntryGetHiliteImageRight(window)
      centerImage = GadgetTextEntryGetHiliteImageCenter(window)
      smallCenterImage = GadgetTextEntryGetHiliteImageSmallCenter(window)
    } else {
      textColor = window.winGetEnabledTextColor()
      textBorder = window.winGetEnabledTextBorderColor()
      leftImage = GadgetTextEntryGetEnabledImageLeft(window)
      rightImage = GadgetTextEntryGetEnabledImageRight(window)
      centerImage = GadgetTextEntryGetEnabledImageCenter(window)
      smallCenterImage = GadgetTextEntryGetEnabledImageSmallCenter(window)
    }
  }

  // The C++ reads the images without asking whether they are there.
  if (leftImage !== null && rightImage !== null && centerImage !== null && smallCenterImage !== null) {
    // get two key points used in the end drawing
    const leftEndX = originX + partWidth(leftImage) + xOffset
    const rightStartX = originX + sizeX - partWidth(rightImage) + xOffset

    // draw the center repeating bar
    let pieceWidth = partWidth(centerImage)
    let pieces = ((rightStartX - leftEndX) / pieceWidth) | 0
    let startX = leftEndX
    const startY = originY + yOffset
    const endY = startY + sizeY
    for (let i = 0; i < pieces; i++) {
      TheWindowManager.winDrawImage(centerImage, startX, startY, startX + pieceWidth, endY)
      startX += pieceWidth
    }

    // how many small repeating pieces will fit in the gap from where the center repeating bar stopped and the right image, draw them and overlap underneath the right
    pieceWidth = partWidth(smallCenterImage)
    pieces = (((rightStartX - startX) / pieceWidth) | 0) + 1
    for (let i = 0; i < pieces; i++) {
      TheWindowManager.winDrawImage(smallCenterImage, startX, startY, startX + pieceWidth, endY)
      startX += pieceWidth
    }

    // draw left end
    TheWindowManager.winDrawImage(leftImage, originX + xOffset, startY, leftEndX, endY)

    // draw right end
    TheWindowManager.winDrawImage(rightImage, rightStartX, startY, rightStartX + partWidth(rightImage), endY)
  }

  // draw the text
  drawTextOfEntry(window, instData, textColor, textBorder, compositeColor, compositeBorder, originX, originY, sizeX, sizeY)
}
