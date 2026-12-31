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

// Translated to TypeScript and changed: W3DPushButton.cpp.

import {
  Display_DrawImageMode, G, GAME_COLOR_UNDEFINED, GadgetButtonGetDisabledBorderColor, GadgetButtonGetDisabledColor, GadgetButtonGetDisabledImage, GadgetButtonGetDisabledSelectedBorderColor,
  GadgetButtonGetDisabledSelectedColor, GadgetButtonGetDisabledSelectedImage, GadgetButtonGetEnabledBorderColor, GadgetButtonGetEnabledColor, GadgetButtonGetEnabledImage,
  GadgetButtonGetEnabledSelectedBorderColor, GadgetButtonGetEnabledSelectedColor, GadgetButtonGetHiliteBorderColor, GadgetButtonGetHiliteColor, GadgetButtonGetHiliteImage,
  GadgetButtonGetHiliteSelectedBorderColor, GadgetButtonGetHiliteSelectedColor, GadgetButtonGetHiliteSelectedImage, GadgetButtonGetLeftDisabledImage, GadgetButtonGetLeftDisabledSelectedImage,
  GadgetButtonGetLeftEnabledImage, GadgetButtonGetLeftEnabledSelectedImage, GadgetButtonGetLeftHiliteImage, GadgetButtonGetLeftHiliteSelectedImage, GadgetButtonGetMiddleDisabledImage,
  GadgetButtonGetMiddleDisabledSelectedImage, GadgetButtonGetMiddleEnabledImage, GadgetButtonGetMiddleEnabledSelectedImage, GadgetButtonGetMiddleHiliteImage,
  GadgetButtonGetMiddleHiliteSelectedImage, GadgetButtonGetRightDisabledImage, GadgetButtonGetRightDisabledSelectedImage, GadgetButtonGetRightEnabledImage,
  GadgetButtonGetRightEnabledSelectedImage, GadgetButtonGetRightHiliteImage, GadgetButtonGetRightHiliteSelectedImage, type GameWindow, INVERSE_CLOCK, IRegion2D, type Image, NORMAL_CLOCK,
  NO_CLOCK, WIN_COLOR_UNDEFINED, WIN_DRAW_LINE_WIDTH, WIN_STATE_HILITED, WIN_STATE_SELECTED, WIN_STATUS_ALWAYS_COLOR, WIN_STATUS_ENABLED, WIN_STATUS_FLASHING, WIN_STATUS_NOT_READY,
  WIN_STATUS_SHORTCUT_BUTTON, WIN_STATUS_USE_OVERLAY_STATES, WIN_STATUS_WRAP_CENTERED, type WinInstanceData, type _PushButtonData, ref,
} from './all.ts'

const BitTest = (x: number, i: number): boolean => (x & i) !== 0

const x = ref(0)
const y = ref(0)
const w = ref(0)
const h = ref(0)
const reg = new IRegion2D()

let pushedOverlayIcon: Image | null = null
let hilitedOverlayIcon: Image | null = null

/** Draw button text to the screen */
function drawButtonText(window: GameWindow, instData: WinInstanceData): void {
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

  // Set the text Wrap width
  text.setWordWrapCentered(BitTest(instData.getStatus(), WIN_STATUS_WRAP_CENTERED))
  text.setWordWrap(sizeX)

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
  if (BitTest(window.winGetStatus(), WIN_STATUS_SHORTCUT_BUTTON)) {
    // the shortcut buttons have the text in their upper left corner
    text.draw(originX + 2, originY, textColor, dropColor)
  } else {
    text.draw(originX + ((sizeX / 2) | 0) - ((w.value / 2) | 0), originY + ((sizeY / 2) | 0) - ((h.value / 2) | 0), textColor, dropColor)
  }
}

/** Text, film, veterancy symbol, clock and border of a button, which the C++ has in each of its three functions. */
function drawButtonContents(window: GameWindow, instData: WinInstanceData): void {
  const TheDisplay = G.TheDisplay!

  // draw the button text
  if (instData.getTextLength()) drawButtonText(window, instData)

  window.winGetScreenPosition(x, y)
  window.winGetSize(w, h)
  const startX = x.value
  const startY = y.value
  const sizeX = w.value
  const sizeY = h.value

  // if we have a video buffer, draw the video buffer
  if (instData.m_videoBuffer) TheDisplay.drawVideoBuffer(instData.m_videoBuffer, startX, startY, startX + sizeX, startY + sizeY)

  const pData = window.winGetUserData() as _PushButtonData | null
  if (pData) {
    if (pData.overlayImage) {
      // draw the overlay image (veterancy, etc.)
      TheDisplay.drawImage(pData.overlayImage, startX, startY, startX + sizeX, startY + sizeY)
    }

    if (pData.drawClock) {
      if (pData.drawClock === NORMAL_CLOCK) TheDisplay.drawRectClock(startX, startY, sizeX, sizeY, pData.percentClock, pData.colorClock)
      else if (pData.drawClock === INVERSE_CLOCK) TheDisplay.drawRemainingRectClock(startX, startY, sizeX, sizeY, pData.percentClock, pData.colorClock)
      if (!G.TheFramePacer?.m_drawsBetween) pData.drawClock = NO_CLOCK
    }

    if (pData.drawBorder && pData.colorBorder !== GAME_COLOR_UNDEFINED) TheDisplay.drawOpenRect(startX - 1, startY - 1, sizeX + 2, sizeY + 2, 1, pData.colorBorder)
  }
}

/** Draw colored pushbutton using standard graphics */
export function W3DGadgetPushButtonDraw(window: GameWindow, instData: WinInstanceData): void {
  let color: number
  let border: number

  // get window position and size
  window.winGetScreenPosition(x, y)
  window.winGetSize(w, h)
  const startX = x.value
  const startY = y.value
  const endX = startX + w.value
  const endY = startY + h.value

  // get pointer to the colors to use
  if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
    if (BitTest(instData.getState(), WIN_STATE_SELECTED)) {
      color = GadgetButtonGetDisabledSelectedColor(window)
      border = GadgetButtonGetDisabledSelectedBorderColor(window)
    } else {
      color = GadgetButtonGetDisabledColor(window)
      border = GadgetButtonGetDisabledBorderColor(window)
    }
  } else if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
    if (BitTest(instData.getState(), WIN_STATE_SELECTED)) {
      color = GadgetButtonGetHiliteSelectedColor(window)
      border = GadgetButtonGetHiliteSelectedBorderColor(window)
    } else {
      color = GadgetButtonGetHiliteColor(window)
      border = GadgetButtonGetHiliteBorderColor(window)
    }
  } else {
    if (BitTest(instData.getState(), WIN_STATE_SELECTED)) {
      color = GadgetButtonGetEnabledSelectedColor(window)
      border = GadgetButtonGetEnabledSelectedBorderColor(window)
    } else {
      color = GadgetButtonGetEnabledColor(window)
      border = GadgetButtonGetEnabledBorderColor(window)
    }
  }

  // box and border
  if (border !== WIN_COLOR_UNDEFINED) G.TheWindowManager!.winOpenRect(border, WIN_DRAW_LINE_WIDTH, startX, startY, endX, endY)
  if (color !== WIN_COLOR_UNDEFINED) G.TheWindowManager!.winFillRect(color, WIN_DRAW_LINE_WIDTH, startX + 1, startY + 1, endX - 1, endY - 1)

  drawButtonContents(window, instData)
}

/** Draw pushbutton with user supplied images */
export function W3DGadgetPushButtonImageDraw(window: GameWindow, instData: WinInstanceData): void {
  // a button with an image for its middle has three of them. The C++ asks the state, not the status, for the bit of the overlay states.
  if (GadgetButtonGetMiddleEnabledImage(window) && !BitTest(instData.getState(), WIN_STATUS_USE_OVERLAY_STATES)) W3DGadgetPushButtonImageDrawThree(window, instData)
  else W3DGadgetPushButtonImageDrawOne(window, instData)
}

export function W3DGadgetPushButtonImageDrawOne(window: GameWindow, instData: WinInstanceData): void {
  const TheDisplay = G.TheDisplay!
  const status = window.winGetStatus()

  // the enabled image is the one that is always used with the overlay states
  let image = GadgetButtonGetEnabledImage(window)

  if (!BitTest(status, WIN_STATUS_USE_OVERLAY_STATES)) {
    if (!BitTest(status, WIN_STATUS_ENABLED)) {
      if (BitTest(instData.getState(), WIN_STATE_SELECTED)) image = GadgetButtonGetDisabledSelectedImage(window)
      else image = GadgetButtonGetDisabledImage(window)
    } else if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
      if (BitTest(instData.getState(), WIN_STATE_SELECTED)) image = GadgetButtonGetHiliteSelectedImage(window)
      else image = GadgetButtonGetHiliteImage(window)
    } else {
      if (BitTest(instData.getState(), WIN_STATE_SELECTED)) image = GadgetButtonGetHiliteSelectedImage(window)
    }
  }

  // draw the image
  if (image) {
    window.winGetScreenPosition(x, y)
    window.winGetSize(w, h)
    const startX = x.value + instData.m_imageOffset.x
    const startY = y.value + instData.m_imageOffset.y

    let drawMode: Display_DrawImageMode = Display_DrawImageMode.DRAW_IMAGE_ALPHA
    let colorMultiplier = -1
    if (BitTest(status, WIN_STATUS_USE_OVERLAY_STATES) && !BitTest(status, WIN_STATUS_ENABLED) && !BitTest(status, WIN_STATUS_NOT_READY)) {
      // a button that is disabled is gray, or only darker if it always keeps its colors
      if (!BitTest(status, WIN_STATUS_ALWAYS_COLOR)) drawMode = Display_DrawImageMode.DRAW_IMAGE_GRAYSCALE
      else colorMultiplier = 0xff909090 | 0
    }

    TheDisplay.drawImage(image, startX, startY, startX + w.value, startY + h.value, colorMultiplier, drawMode)
  }

  drawButtonContents(window, instData)

  window.winGetScreenPosition(x, y)
  window.winGetSize(w, h)
  const startX = x.value
  const startY = y.value
  const endX = startX + w.value
  const endY = startY + h.value

  pushedOverlayIcon ??= G.TheMappedImageCollection!.findImageByName('Cameo_push')
  hilitedOverlayIcon ??= G.TheMappedImageCollection!.findImageByName('Cameo_hilited')

  // a flashing button looks as if it were pushed
  if (BitTest(status, WIN_STATUS_FLASHING)) TheDisplay.drawImage(pushedOverlayIcon, startX, startY, endX, endY)

  if (BitTest(status, WIN_STATUS_USE_OVERLAY_STATES) && pushedOverlayIcon && hilitedOverlayIcon && BitTest(status, WIN_STATUS_ENABLED)) {
    if (BitTest(instData.getState(), WIN_STATE_SELECTED)) TheDisplay.drawImage(pushedOverlayIcon, startX, startY, endX, endY)
    else if (BitTest(instData.getState(), WIN_STATE_HILITED)) TheDisplay.drawImage(hilitedOverlayIcon, startX, startY, endX, endY)
  }
}

export function W3DGadgetPushButtonImageDrawThree(window: GameWindow, instData: WinInstanceData): void {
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

  // get the right images
  if (!BitTest(window.winGetStatus(), WIN_STATUS_ENABLED)) {
    if (BitTest(instData.getState(), WIN_STATE_SELECTED)) {
      leftImage = GadgetButtonGetLeftDisabledSelectedImage(window)
      rightImage = GadgetButtonGetRightDisabledSelectedImage(window)
      centerImage = GadgetButtonGetMiddleDisabledSelectedImage(window)
    } else {
      leftImage = GadgetButtonGetLeftDisabledImage(window)
      rightImage = GadgetButtonGetRightDisabledImage(window)
      centerImage = GadgetButtonGetMiddleDisabledImage(window)
    }
  } else if (BitTest(instData.getState(), WIN_STATE_HILITED)) {
    if (BitTest(instData.getState(), WIN_STATE_SELECTED)) {
      leftImage = GadgetButtonGetLeftHiliteSelectedImage(window)
      rightImage = GadgetButtonGetRightHiliteSelectedImage(window)
      centerImage = GadgetButtonGetMiddleHiliteSelectedImage(window)
    } else {
      leftImage = GadgetButtonGetLeftHiliteImage(window)
      rightImage = GadgetButtonGetRightHiliteImage(window)
      centerImage = GadgetButtonGetMiddleHiliteImage(window)
    }
  } else {
    if (BitTest(instData.getState(), WIN_STATE_SELECTED)) {
      leftImage = GadgetButtonGetLeftEnabledSelectedImage(window)
      rightImage = GadgetButtonGetRightEnabledSelectedImage(window)
      centerImage = GadgetButtonGetMiddleEnabledSelectedImage(window)
    } else {
      leftImage = GadgetButtonGetLeftEnabledImage(window)
      rightImage = GadgetButtonGetRightEnabledImage(window)
      centerImage = GadgetButtonGetMiddleEnabledImage(window)
    }
  }

  // sanity, we need to have these images to make it look right
  if (leftImage === null || rightImage === null || centerImage === null) return

  // get two key points used in the end drawing
  const leftEndX = originX + leftImage.getImageWidth() + xOffset
  const leftEndY = originY + sizeY + yOffset
  const rightStartX = originX + sizeX - rightImage.getImageWidth() + xOffset
  const rightStartY = originY + yOffset

  // get the width we have to draw our repeating center in
  if (rightStartX - leftEndX <= 0) {
    // there is no room for the middle: draw left and right at half of the width
    const middleX = originX + xOffset + ((sizeX / 2) | 0)
    TheWindowManager.winDrawImage(leftImage, originX + xOffset, originY + yOffset, middleX, leftEndY)
    TheWindowManager.winDrawImage(rightImage, middleX, rightStartY, originX + sizeX, rightStartY + sizeY)
  } else {
    // how many whole repeating pieces will fit in that width
    const centerImageWidth = centerImage.getImageWidth()
    const pieces = ((rightStartX - leftEndX) / centerImageWidth) | 0

    // draw the pieces
    let startX = leftEndX
    const startY = originY + yOffset
    const endY = startY + sizeY + yOffset
    for (let i = 0; i < pieces; i++) {
      TheWindowManager.winDrawImage(centerImage, startX, startY, startX + centerImageWidth, endY)
      startX += centerImageWidth
    }

    // we will draw the image but clip the parts we don't want to show
    reg.lo.x = startX
    reg.lo.y = startY
    reg.hi.x = rightStartX
    reg.hi.y = endY
    if (rightStartX - startX > 0) {
      G.TheDisplay!.setClipRegion(reg)
      TheWindowManager.winDrawImage(centerImage, startX, startY, startX + centerImageWidth, endY)
      G.TheDisplay!.enableClipping(false)
    }

    // draw left end
    TheWindowManager.winDrawImage(leftImage, originX + xOffset, startY, leftEndX, leftEndY)

    // draw right end
    TheWindowManager.winDrawImage(rightImage, rightStartX, rightStartY, rightStartX + rightImage.getImageWidth(), rightStartY + sizeY)
  }

  drawButtonContents(window, instData)
}
