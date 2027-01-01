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

// Translated to TypeScript and changed: W3DMainMenu.cpp. The Draw Routine for the main menu.

import {
  Clock, type DisplayString, G, GAME_COLOR_UNDEFINED, GadgetButtonGetLeftDisabledImage, GadgetButtonGetLeftDisabledSelectedImage, GadgetButtonGetLeftEnabledImage,
  GadgetButtonGetLeftEnabledSelectedImage, GadgetButtonGetLeftHiliteImage, GadgetButtonGetLeftHiliteSelectedImage, GadgetButtonGetMiddleDisabledImage,
  GadgetButtonGetMiddleDisabledSelectedImage, GadgetButtonGetMiddleEnabledImage, GadgetButtonGetMiddleEnabledSelectedImage, GadgetButtonGetMiddleHiliteImage,
  GadgetButtonGetMiddleHiliteSelectedImage, GadgetButtonGetRightDisabledImage, GadgetButtonGetRightDisabledSelectedImage, GadgetButtonGetRightEnabledImage,
  GadgetButtonGetRightEnabledSelectedImage, GadgetButtonGetRightHiliteImage, GadgetButtonGetRightHiliteSelectedImage, GameMakeColor, type GameWindow, INVERSE_CLOCK, IRegion2D,
  type Image, MainMenuInit, NORMAL_CLOCK, NO_CLOCK, W3DGameWinDefaultDraw, WIN_COLOR_UNDEFINED, WIN_STATE_HILITED, WIN_STATE_SELECTED, WIN_STATUS_ENABLED,
  WIN_STATUS_WRAP_CENTERED, type WinInstanceData, type WindowLayout, type _PushButtonData, type _TextData, format, ref,
} from './all.ts'

const fround = Math.fround

const color = GameMakeColor(167, 134, 94, 255)
const colorDrop = GameMakeColor(38, 30, 21, 255)

/** The variables that advancePosition keeps to itself. Width and m_startTime get their values at the first call. */
export const W3DMainMenuFile = {
  goingForward: true,
  Width: null as number | null,
  x: -800,
  m_startTime: 0,
}
const file = W3DMainMenuFile

const posX = ref(0)
const posY = ref(0)
const sizeX = ref(0)
const sizeY = ref(0)
const textWidth = ref(0)
const textHeight = ref(0)
const region = new IRegion2D()

/** Position and size of the window go into posX, posY, sizeX and sizeY. */
function getPlace(window: GameWindow): void {
  window.winGetScreenPosition(posX, posY)
  window.winGetSize(sizeX, sizeY)
}

/** A light that runs along the upper edge of the window and back along the lower one */
function advancePosition(image: Image | null, x: number, y: number, width: number, height: number): void {
  if (!image) return

  if (file.Width === null) {
    file.Width = width + image.getImageWidth()
    file.m_startTime = Clock.timeGetTime()
  }

  const percentDone = fround(fround((Clock.timeGetTime() - file.m_startTime) | 0) / 10000)
  const halfImage = Math.trunc(image.getImageHeight() / 2)

  if (percentDone >= 1) {
    file.m_startTime = Clock.timeGetTime()
    file.goingForward = !file.goingForward
  } else if (file.goingForward) {
    file.x = Math.trunc(fround(fround(percentDone * file.Width) - image.getImageWidth()))
  } else {
    file.x = Math.trunc(fround(width - fround(percentDone * file.Width)))
  }
  const top = (file.goingForward ? y : y + height) - halfImage
  G.TheDisplay!.drawImage(image, file.x, top, file.x + image.getImageWidth(), top + image.getImageHeight())
}

export function W3DShellMenuSchemeDraw(window: GameWindow, instData: WinInstanceData): void {
  if (G.TheShell && G.TheShell.isShellActive()) G.TheShell.getShellMenuSchemeManager()!.draw()
}

function drawFrame(window: GameWindow, verticles: readonly number[]): void {
  const TheDisplay = G.TheDisplay!
  getPlace(window)
  const x = posX.value
  const y = posY.value
  const width = sizeX.value
  const height = sizeY.value
  const horizontal = (at: number, lineWidth: number, lineColor: number): void => TheDisplay.drawLine(x, Math.trunc(at), x + width, Math.trunc(at), lineWidth, lineColor)

  horizontal(y, 2, color)
  horizontal(y + 1, 2, colorDrop)
  horizontal(y + height * 0.1, 1, color)
  horizontal(y + height * 0.12, 1, colorDrop)
  horizontal(y + height * 0.9, 1, color)
  horizontal(y + height * 0.92, 1, colorDrop)
  horizontal(y + height, 2, color)
  horizontal(y + height + 1, 2, colorDrop)

  for (const at of verticles) TheDisplay.drawLine(Math.trunc(x + width * at), y, Math.trunc(x + width * at), TheDisplay.getHeight(), 3, color)

  advancePosition(G.TheMappedImageCollection!.findImageByName('MainMenuPulse'), x, y, width, height)
}

const threeColumns = [0.225, 0.445, 0.6662, 0.885]
const twoColumns = [0.295, 0.59, 0.885]

export function W3DMainMenuDraw(window: GameWindow, instData: WinInstanceData): void { drawFrame(window, threeColumns) }

export function W3DMainMenuFourDraw(window: GameWindow, instData: WinInstanceData): void { drawFrame(window, twoColumns) }

export function W3DMetalBarMenuDraw(window: GameWindow, instData: WinInstanceData): void { window.winDrawBorder() }

export function W3DClockDraw(window: GameWindow, instData: WinInstanceData): void {
  W3DGameWinDefaultDraw(window, instData)
  getPlace(window)

  const now = Clock.now()
  instData.setText(format('%02d:%02d:%02d', now.getHours(), now.getMinutes(), now.getSeconds()))

  const dString = instData.getTextDisplayString()!
  dString.setFont(G.TheFontLibrary!.getFont('Arial', 16, false))

  // how much space will this text take up
  dString.getSize(textWidth, textHeight)

  setTextClipRegion(dString)
  dString.draw(posX.value + Math.trunc(sizeX.value / 2) - Math.trunc(textWidth.value / 2), posY.value + Math.trunc(sizeY.value / 2) - Math.trunc(textHeight.value / 2), GameMakeColor(255, 255, 255, 255), GameMakeColor(0, 0, 0, 255))
}

/** The window without its outermost pixels */
function setTextClipRegion(text: DisplayString): void {
  region.lo.x = posX.value + 1
  region.lo.y = posY.value + 1
  region.hi.x = posX.value + sizeX.value - 1
  region.hi.y = posY.value + sizeY.value - 1
  text.setClipRegion(region)
}

export function W3DMainMenuMapBorder(window: GameWindow, instData: WinInstanceData): void {
  const BORDER_CORNER_SIZE = 10
  const BORDER_LINE_SIZE = 20

  const TheDisplay = G.TheDisplay!
  // save original x, y
  getPlace(window)
  const originalX = posX.value
  const originalY = posY.value
  const maxX = originalX + sizeX.value
  const maxY = originalY + sizeY.value
  const size = 20
  const halfSize = size / 2

  // Draw Horizontal Lines
  // All border pieces are based on a 10 pixel offset from the centerline
  let image = G.TheMappedImageCollection!.findImageByName('FrameCornerHorizontal')
  if (image) {
    const y = originalY - 10
    const y2 = maxY - 10
    let x2 = maxX - (10 + BORDER_LINE_SIZE)
    let x = originalX + 10
    for (; x <= x2; x += BORDER_LINE_SIZE) {
      TheDisplay.drawImage(image, x, y, x + size, y + size)
      TheDisplay.drawImage(image, x, y2, x + size, y2 + size)
    }

    x2 = maxX - BORDER_CORNER_SIZE

    // x == place to draw remainder if any
    if (x2 - x >= BORDER_LINE_SIZE / 2) {
      // Blit Half piece
      TheDisplay.drawImage(image, x, y, x + halfSize, y + size)
      TheDisplay.drawImage(image, x, y2, x + halfSize, y2 + size)

      x += BORDER_LINE_SIZE / 2
    }

    // x2 - x ... must now be less than a half piece
    // check for equals and if not blit an adjusted half piece border pieces have
    // a two pixel repeat so we will blit one pixel over if necessary to line up
    // the art, but we'll cover-up the overlap with the corners
    if (x < x2) {
      x -= BORDER_LINE_SIZE / 2 - ((x2 - x + 1) & ~1)

      // Blit Half piece
      TheDisplay.drawImage(image, x, y, x + halfSize, y + size)
      TheDisplay.drawImage(image, x, y2, x + halfSize, y2 + size)
    }
  }

  // Draw Vertical Lines
  image = G.TheMappedImageCollection!.findImageByName('FrameCornerVertical')
  if (image) {
    const x = originalX - 10
    const x2 = maxX - 10
    let y2 = maxY - (10 + BORDER_LINE_SIZE)
    let y = originalY + 10
    for (; y <= y2; y += BORDER_LINE_SIZE) {
      TheDisplay.drawImage(image, x, y, x + size, y + size)
      TheDisplay.drawImage(image, x2, y, x2 + size, y + size)
    }

    y2 = maxY - BORDER_CORNER_SIZE

    // y == place to draw remainder if any
    if (y2 - y >= BORDER_LINE_SIZE / 2) {
      // Blit Half piece
      TheDisplay.drawImage(image, x, y, x + size, y + halfSize)
      TheDisplay.drawImage(image, x2, y, x2 + size, y + halfSize)

      y += BORDER_LINE_SIZE / 2
    }

    // as above
    if (y < y2) {
      y -= BORDER_LINE_SIZE / 2 - ((y2 - y + 1) & ~1)

      // Blit Half piece
      TheDisplay.drawImage(image, x, y, x + size, y + halfSize)
      TheDisplay.drawImage(image, x2, y, x2 + size, y + halfSize)
    }
  }

  // Draw Corners
  const corner = (name: string, x: number, y: number): void => TheDisplay.drawImage(G.TheMappedImageCollection!.findImageByName(name), x, y, x + size, y + size)
  corner('FrameCornerUL', originalX - BORDER_CORNER_SIZE, originalY - BORDER_CORNER_SIZE)
  corner('FrameCornerUR', maxX - BORDER_CORNER_SIZE, originalY - BORDER_CORNER_SIZE)
  corner('FrameCornerLL', originalX - BORDER_CORNER_SIZE, maxY - BORDER_CORNER_SIZE)
  corner('FrameCornerLR', maxX - BORDER_CORNER_SIZE, maxY - BORDER_CORNER_SIZE)

  TheDisplay.enableClipping(false)
}

/** Specialized drawing function for the buttons with the weird drop shadow */
export function W3DMainMenuButtonDropShadowDraw(window: GameWindow, instData: WinInstanceData): void {
  const TheDisplay = G.TheDisplay!
  const TheWindowManager = G.TheWindowManager!

  // get screen position and size
  getPlace(window)
  const originX = posX.value
  const originY = posY.value
  const width = sizeX.value
  const height = sizeY.value

  // get image offset
  const xOffset = instData.m_imageOffset.x
  const yOffset = instData.m_imageOffset.y

  // get pointer to image we want to draw depending on our state, see GadgetPushButton.h for info
  let leftImage: Image | null, rightImage: Image | null, centerImage: Image | null
  const selected = (instData.getState() & WIN_STATE_SELECTED) !== 0
  if ((window.winGetStatus() & WIN_STATUS_ENABLED) === 0) {
    leftImage = selected ? GadgetButtonGetLeftDisabledSelectedImage(window) : GadgetButtonGetLeftDisabledImage(window)
    rightImage = selected ? GadgetButtonGetRightDisabledSelectedImage(window) : GadgetButtonGetRightDisabledImage(window)
    centerImage = selected ? GadgetButtonGetMiddleDisabledSelectedImage(window) : GadgetButtonGetMiddleDisabledImage(window)
  } else if (instData.getState() & WIN_STATE_HILITED) {
    leftImage = selected ? GadgetButtonGetLeftHiliteSelectedImage(window) : GadgetButtonGetLeftHiliteImage(window)
    rightImage = selected ? GadgetButtonGetRightHiliteSelectedImage(window) : GadgetButtonGetRightHiliteImage(window)
    centerImage = selected ? GadgetButtonGetMiddleHiliteSelectedImage(window) : GadgetButtonGetMiddleHiliteImage(window)
  } else {
    leftImage = selected ? GadgetButtonGetLeftEnabledSelectedImage(window) : GadgetButtonGetLeftEnabledImage(window)
    rightImage = selected ? GadgetButtonGetRightEnabledSelectedImage(window) : GadgetButtonGetRightEnabledImage(window)
    centerImage = selected ? GadgetButtonGetMiddleEnabledSelectedImage(window) : GadgetButtonGetMiddleEnabledImage(window)
  }

  // sanity, we need to have these images to make it look right
  if (leftImage === null || rightImage === null || centerImage === null) return

  // get two key points used in the end drawing
  const leftEndX = originX + leftImage.getImageWidth() + xOffset
  const leftEndY = originY + height + yOffset
  const rightStartX = originX + width - rightImage.getImageWidth() + xOffset
  const rightStartY = originY + yOffset

  // draw the center repeating bar

  // get width we have to draw our repeating center in
  let centerWidth = rightStartX - leftEndX

  if (centerWidth <= 0) {
    // draw left end
    const middle = originX + xOffset + Math.trunc(width / 2)
    TheWindowManager.winDrawImage(leftImage, originX + xOffset, originY + yOffset, middle, leftEndY)

    // draw right end
    TheWindowManager.winDrawImage(rightImage, middle, rightStartY, originX + width, rightStartY + height)
  } else {
    // how many whole repeating pieces will fit in that width
    const pieces = (centerWidth / centerImage.getImageWidth()) | 0 // An Int, as in the other windows: for a picture of a mod without a width 0, and not for ever.

    // draw the pieces
    let startX = leftEndX
    const startY = originY + yOffset
    const endY = startY + height + yOffset
    for (let i = 0; i < pieces; i++) {
      TheWindowManager.winDrawImage(centerImage, startX, startY, startX + centerImage.getImageWidth(), endY)
      startX += centerImage.getImageWidth()
    }

    // we will draw the image but clip the parts we don't want to show
    centerWidth = rightStartX - startX
    if (centerWidth > 0) {
      // The C++ takes the height from a region that nobody sets any more, so it is empty.
      region.lo.x = startX
      region.lo.y = 0
      region.hi.x = rightStartX
      region.hi.y = 0
      TheDisplay.setClipRegion(region)
      TheWindowManager.winDrawImage(centerImage, startX, startY, startX + centerImage.getImageWidth(), endY)
      TheDisplay.enableClipping(false)
    }

    // draw left end
    TheWindowManager.winDrawImage(leftImage, originX + xOffset, originY + yOffset, leftEndX, leftEndY)

    // draw right end
    TheWindowManager.winDrawImage(rightImage, rightStartX, rightStartY, rightStartX + rightImage.getImageWidth(), rightStartY + height)
  }

  // draw the button text
  if (instData.getTextLength()) drawText(window, instData)

  // if we have a video buffer, draw the video buffer
  if (instData.m_videoBuffer) TheDisplay.drawVideoBuffer(instData.m_videoBuffer, originX, originY, originX + width, originY + height)

  const pData = window.winGetUserData() as _PushButtonData | null
  if (pData) {
    if (pData.overlayImage) TheDisplay.drawImage(pData.overlayImage, originX, originY, originX + width, originY + height)

    if (pData.drawClock) {
      if (pData.drawClock === NORMAL_CLOCK) TheDisplay.drawRectClock(originX, originY, width, height, pData.percentClock, pData.colorClock)
      else if (pData.drawClock === INVERSE_CLOCK) TheDisplay.drawRemainingRectClock(originX, originY, width, height, pData.percentClock, pData.colorClock)
      if (!G.TheFramePacer?.m_drawsBetween) pData.drawClock = NO_CLOCK
      window.winSetUserData(pData)
    }

    if (pData.drawBorder && pData.colorBorder !== GAME_COLOR_UNDEFINED) TheDisplay.drawOpenRect(originX - 1, originY - 1, width + 2, height + 2, 1, pData.colorBorder)
  }
}

/** Draw button text to the screen */
function drawText(window: GameWindow, instData: WinInstanceData): void {
  const text = instData.getTextDisplayString()

  // sanity
  if (text === null || text.getTextLength() === 0) return

  // get window position and size
  getPlace(window)

  // set whether or not we center the wrapped text
  text.setWordWrapCentered((instData.getStatus() & WIN_STATUS_WRAP_CENTERED) !== 0)
  text.setWordWrap(sizeX.value)
  // get the right text color
  let textColor: number, dropColor: number
  if ((window.winGetStatus() & WIN_STATUS_ENABLED) === 0) {
    textColor = window.winGetDisabledTextColor()
    dropColor = window.winGetDisabledTextBorderColor()
  } else if (instData.getState() & WIN_STATE_HILITED) {
    textColor = window.winGetHiliteTextColor()
    dropColor = window.winGetHiliteTextBorderColor()
  } else {
    textColor = window.winGetEnabledTextColor()
    dropColor = window.winGetEnabledTextBorderColor()
  }

  // set our font to that of our parent if not the same
  if (text.getFont() !== window.winGetFont()) text.setFont(window.winGetFont())

  // get text size
  text.getSize(textWidth, textHeight)

  // draw it
  text.draw(posX.value + Math.trunc(sizeX.value / 2) - Math.trunc(textWidth.value / 2), posY.value + Math.trunc(sizeY.value / 2) - Math.trunc(textHeight.value / 2), textColor, dropColor)
}

/** Specialized drawing function for the random text */
export function W3DMainMenuRandomTextDraw(window: GameWindow, instData: WinInstanceData): void {
  const text = (window.winGetUserData() as _TextData).text
  // get window position and size
  getPlace(window)
  const textColor = window.winGetDisabledTextColor()

  if (!text || textColor === WIN_COLOR_UNDEFINED) return

  // how much space will this text take up
  text.getSize(textWidth, textHeight)

  // draw the text
  setTextClipRegion(text)
  text.draw(posX.value, posY.value + Math.trunc(sizeY.value / 2) - Math.trunc(textHeight.value / 2), textColor, window.winGetDisabledTextBorderColor())
}

export function W3DThinBorderDraw(window: GameWindow, instData: WinInstanceData): void {
  getPlace(window)
  const image = window.winGetEnabledImage(0)

  if (image) {
    const x = posX.value + instData.m_imageOffset.x
    const y = posY.value + instData.m_imageOffset.y
    G.TheWindowManager!.winDrawImage(image, x, y, x + sizeX.value, y + sizeY.value)
  }

  G.TheDisplay!.enableClipping(false)
}

export function W3DMainMenuInit(layout: WindowLayout, userData: unknown): void { MainMenuInit(layout, userData) }

export function W3DCreditsMenuDraw(window: GameWindow, instData: WinInstanceData): void { G.TheCredits!.draw() }
