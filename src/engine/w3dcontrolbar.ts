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

// Translated to TypeScript and changed: W3DControlBar.cpp, without W3DPowerDrawA, an older bar for the power that nothing uses.

import {
  DOUBLE_TO_INT, drawPlaces, findDrawPositions, G, GameMakeColor, type GameWindow, getExperienceProgress, ICoord2D, type Image, IRegion2D, type MapMetaData, type Player, REAL_TO_INT, refTo, StaticNameKey,
  SUPPLY_TECH_SIZE, TheSupplyAndTechImageLocations, W3DGameWinDefaultDraw, WIN_STATUS_IMAGE, type WinInstanceData, WWMath, partWidth, partHeight, sizeOfPart, barScale,
} from './all.ts'

const fround = Math.fround

/** `static const Image *image = TheMappedImageCollection->findImageByName( "..." )` inside a function of the C++. */
const staticImage = (name: string): (() => Image | null) => {
  let image: Image | null = null
  return () => (image ??= G.TheMappedImageCollection!.findImageByName(name))
}

/** Place and size of the window that is drawn. All of this is used again for each window. */
const pos = new ICoord2D()
const size = new ICoord2D()
const posX = refTo(pos, 'x')
const posY = refTo(pos, 'y')
const sizeX = refTo(size, 'x')
const sizeY = refTo(size, 'y')
const reg = new IRegion2D()
const offset = new ICoord2D()
const offsetX = refTo(offset, 'x')
const offsetY = refTo(offset, 'y')
const basePos = new ICoord2D()
const basePosX = refTo(basePos, 'x')
const basePosY = refTo(basePos, 'y')
const ul = new ICoord2D()
const lr = new ICoord2D()

function getPlace(window: GameWindow): void {
  window.winGetScreenPosition(posX, posY)
  window.winGetSize(sizeX, sizeY)
}

/** The ends of bars and boxes, as large as the control bar is. */
const widthInBar = (image: Image): number => Math.round(partWidth(image) * barScale())
const heightInBar = (image: Image): number => Math.round(partHeight(image) * barScale())

const drawImage = (image: Image, x0: number, y0: number, x1: number, y1: number): void => G.TheWindowManager!.winDrawImage(image, x0, y0, x1, y1)

function drawClipped(image: Image, x0: number, y0: number, x1: number, y1: number, clipX: number, clipY: number): void {
  reg.lo.x = x0
  reg.lo.y = y0
  reg.hi.x = clipX
  reg.hi.y = clipY
  G.TheDisplay!.setClipRegion(reg)
  drawImage(image, x0, y0, x1, y1)
  G.TheDisplay!.enableClipping(false)
}

/** Repeats a piece from x on: as many whole ones as fit into width, and one more that is cut off at endX. Gives what was left for that one. */
function drawPiecesAcross(piece: Image, x: number, y: number, width: number, height: number, endX: number): number {
  const pieceWidth = widthInBar(piece)
  const pieces = (width / pieceWidth) | 0
  for (let i = 0; i < pieces; i++) {
    drawImage(piece, x, y, x + pieceWidth, y + height)
    x += pieceWidth
  }
  if (endX - x > 0) drawClipped(piece, x, y, x + pieceWidth, y + height, endX, y + height)
  return endX - x
}

function drawPiecesDown(piece: Image, x: number, y: number, width: number, height: number, endY: number): void {
  const pieceHeight = heightInBar(piece)
  const pieces = (height / pieceHeight) | 0
  for (let i = 0; i < pieces; i++) {
    drawImage(piece, x, y, x + width, y + pieceHeight)
    y += pieceHeight
  }
  if (endY - y > 0) drawClipped(piece, x, y, x + width, y + pieceHeight, x + width, endY)
}

/** Only a key of the makers' own version plays such a film. */
export function W3DCameoMovieDraw(_window: GameWindow, _instData: WinInstanceData): void {}

export function W3DLeftHUDDraw(window: GameWindow, instData: WinInstanceData): void {
  // draw video buffer
  const video = G.TheInGameUI!.videoBuffer()
  if (video) {
    getPlace(window)
    G.TheDisplay!.drawVideoBuffer(video, pos.x, pos.y, pos.x + size.x, pos.y + size.y)
  } else if (G.TheRadar!.isRadarForced() || (!G.TheRadar!.isRadarHidden() && G.ThePlayerList!.getLocalPlayer()!.hasRadar())) {
    // draw the radar on the screen now
    getPlace(window)
    G.TheRadar!.draw_Int_Int_Int_Int(pos.x + 1, pos.y + 1, size.x - 2, size.y - 2)
  }
}

export function W3DRightHUDDraw(window: GameWindow, instData: WinInstanceData): void {
  // draw the default stuff
  if ((window.winGetStatus() & WIN_STATUS_IMAGE) !== 0) W3DGameWinDefaultDraw(window, instData)
}

const logN = (value: number, logBase: number): number => fround(WWMath.Log10f(value) / WWMath.Log10f(logBase))

/** How far the bar or the needle reaches for this much power. */
const powerRange = (power: number): number => {
  const data = G.TheWritableGlobalData!
  return Math.min(REAL_TO_INT(fround(logN(power, data.m_powerBarBase) * fround(size.x / data.m_powerBarIntervals))), size.x)
}

const powerSlider = staticImage('PowerBarSlider')
const powerPoints = { yellow: staticImage('PowerPointY'), red: staticImage('PowerPointR'), green: staticImage('PowerPointG') }

/**
 * Temporary power meter drawing ... there are some problems with this meter, that is
 * what to do when the player doesn't have power, builds a building before a power plant
 * etc, but I don't want to spend time on this since it's not a task right now and I'm
 * sure it will be in the future.  This is just down and dirty to see SOMETHING  (CD)
 */
export function W3DPowerDraw(window: GameWindow, instData: WinInstanceData): void {
  const bar = G.TheControlBar!
  const player: Player | null = bar.isObserverControlBarOn() ? bar.getObserverLookAtPlayer() : G.ThePlayerList!.getLocalPlayer()
  if (!player) return
  const energy = player.getEnergy()
  if (!energy) return

  const consumption = energy.getConsumption()
  // What a friend helps out with is as good as one's own.
  const production = energy.hasSufficientPower() ? Math.max(energy.getProduction(), consumption) : energy.getProduction()

  getPlace(window)

  // 6 and 1 is Green, 6 and 2 is yellow, 6 and 6 is yellow
  const isYellow = consumption > production - G.TheWritableGlobalData!.m_powerBarYellowRange && consumption <= production
  const centerBar = powerPoints[isYellow ? 'yellow' : consumption > production ? 'red' : 'green']()
  const slider = powerSlider()
  if (!slider || !centerBar) return

  // draw the center repeating bar
  let centerWidth = powerRange(production)
  if (centerWidth > 0) centerWidth = drawPiecesAcross(centerBar, pos.x, pos.y, centerWidth, size.y, pos.x + size.x)

  const range = powerRange(consumption === 1 ? 1.5 : consumption) //Log(1) == 0, but we need to show something for 1 power used.
  if (centerWidth <= 0 && range <= 0) return
  const sliderWidth = widthInBar(slider)
  const halfSlider = (sliderWidth / 2) | 0
  let posXstart = range >= size.x ? pos.x + size.x - sliderWidth : pos.x + range - halfSlider
  let posXend = range >= size.x ? pos.x + size.x : pos.x + range + halfSlider
  if (posXstart <= pos.x) {
    posXstart = pos.x
    posXend = pos.x + sliderWidth
  }
  drawImage(slider, posXstart, pos.y + size.y - heightInBar(slider), posXend, pos.y + size.y)
}

const gridParts = [0.33, 0.66]

export function W3DCommandBarGridDraw(window: GameWindow, instData: WinInstanceData): void {
  if ((window.winGetStatus() & WIN_STATUS_IMAGE) !== 0) {
    W3DGameWinDefaultDraw(window, instData)
    return
  }

  getPlace(window)

  const color = G.TheControlBar!.getBorderColor()
  window.winSetEnabledBorderColor(0, color)
  W3DGameWinDefaultDraw(window, instData)

  const display = G.TheDisplay!
  for (const part of gridParts) {
    const y = DOUBLE_TO_INT(pos.y + size.y * part)
    display.drawLine(pos.x, y, pos.x + size.x, y, 1, color)
  }
  for (const part of gridParts) {
    const x = DOUBLE_TO_INT(pos.x + size.x * part)
    display.drawLine(x, pos.y, x, pos.y + size.y, 1, color)
  }
}

const genExpBarTop = staticImage('GenExpBarTop1')
const genExpBarBottom = staticImage('GenExpBarBottom1')
const genExpBar = staticImage('GenExpBar1')

export function W3DCommandBarGenExpDraw(window: GameWindow, instData: WinInstanceData): void {
  const player = G.ThePlayerList!.getLocalPlayer()!
  if (!player.isPlayerActive()) return
  const endBar = genExpBarTop()
  const beginBar = genExpBarBottom()
  const centerBar = genExpBar()

  // GS This should never be necessary, but scripts can change the points required or even disable a level.
  // A disabled level will be -1 for points required.  Just be totally safe and bind to 100, and we will
  // fix the scripts to bind the points gained later.
  const progress = Math.min(getExperienceProgress(player), 100)
  if (progress <= 0) return

  getPlace(window)

  if (!endBar || !beginBar || !centerBar) return

  const range = ((size.y * progress) / 100) | 0

  // get image sizes for the ends
  const bottomHeight = heightInBar(beginBar)
  const topHeight = heightInBar(endBar)

  // get two key points used in the end drawing
  const right = pos.x + size.x
  const bottom = pos.y + size.y
  const bottomEnd = bottom - bottomHeight
  const topStart = bottom - range - topHeight

  // draw the center repeating bar
  if (bottomEnd - topStart <= 0) {
    drawImage(beginBar, pos.x, bottomEnd, right, bottom)
    drawImage(endBar, pos.x, bottomEnd - topHeight, right, bottomEnd)
  } else {
    drawPiecesDown(centerBar, pos.x, topStart, size.x, bottomEnd - topStart, bottomEnd)
    drawImage(beginBar, pos.x, bottomEnd, right, bottom)
    // Upside down in the C++ too.
    drawImage(endBar, pos.x, bottom - range, right, topStart)
  }
}

/** The C++ has nothing left here that draws. */
export function W3DCommandBarTopDraw(window: GameWindow, instData: WinInstanceData): void {}

const backgroundMarkerID = new StaticNameKey('ControlBar.wnd:BackgroundMarker')

/** How far the control bar stands from where it was when it was made. False when there is nothing to draw. */
function getSchemeOffset(): boolean {
  if (!G.TheControlBar!.getControlBarSchemeManager()) return false
  const win = G.TheWindowManager!.winGetWindowFromId(null, backgroundMarkerID.key())
  if (!win) return false
  win.winGetScreenPosition(offsetX, offsetY)
  offset.x -= basePos.x
  offset.y -= basePos.y
  return true
}

export function W3DCommandBarBackgroundDraw(window: GameWindow, instData: WinInstanceData): void {
  G.TheControlBar!.getBackgroundMarkerPos(basePosX, basePosY)
  if (getSchemeOffset()) G.TheControlBar!.getControlBarSchemeManager()!.drawBackground(offset)
}

export function W3DCommandBarForegroundDraw(window: GameWindow, instData: WinInstanceData): void {
  G.TheControlBar!.getForegroundMarkerPos(basePosX, basePosY)
  if (getSchemeOffset()) G.TheControlBar!.getControlBarSchemeManager()!.drawForeground(offset)
}

export function W3DNoDraw(window: GameWindow, instData: WinInstanceData): void {}

const techBuildingImage = staticImage('TecBuilding')
const cashImage = staticImage('Cash')

export function W3DDrawMapPreview(window: GameWindow, instData: WinInstanceData): void {
  const mmData = window.winGetUserData() as MapMetaData | null
  getPlace(window)
  const pixelX = pos.x
  const pixelY = pos.y
  const width = size.x
  const height = size.y
  if (!mmData) {
    W3DGameWinDefaultDraw(window, instData)
    drawSkinnyBorder(pixelX - 1, pixelY - 1, width + 2, height + 2)
    return
  }

  //
  // given a upper left corner at pixelX|Y and a width and height to draw into, figure out
  // where we should start and end the image so that the final drawn image has the
  // same ratio as the map and isn't stretched or distorted
  //
  findDrawPositions(pixelX, pixelY, width, height, mmData.m_extent, ul, lr)

  // draw black border areas where we need map
  const display = G.TheDisplay!
  const fillColor = GameMakeColor(0, 0, 0, 255)
  const lineColor = GameMakeColor(50, 50, 50, 255)

  if (fround(mmData.m_extent.width() / width) >= fround(mmData.m_extent.height() / height)) {
    // draw horizontal bars at top and bottom
    display.drawFillRect(pixelX, pixelY, width, ul.y - pixelY - 1, fillColor)
    display.drawFillRect(pixelX, lr.y + 1, width, pixelY + height - lr.y - 1, fillColor)
    display.drawLine(pixelX, ul.y, pixelX + width, ul.y, 1, lineColor)
    display.drawLine(pixelX, lr.y + 1, pixelX + width, lr.y + 1, 1, lineColor)
  } else {
    // draw vertical bars to the left and right
    display.drawFillRect(pixelX, pixelY, ul.x - pixelX - 1, height, fillColor)
    display.drawFillRect(lr.x + 1, pixelY, width - (lr.x - pixelX) - 1, height, fillColor)
    display.drawLine(ul.x, pixelY, ul.x, pixelY + height, 1, lineColor)
    display.drawLine(lr.x + 1, pixelY, lr.x + 1, pixelY + height, 1, lineColor)
  }

  if ((window.winGetStatus() & WIN_STATUS_IMAGE) === 0 || !window.winGetEnabledImage(0)) display.drawFillRect(ul.x, ul.y, lr.x - ul.x, lr.y - ul.y, lineColor)
  else display.drawImage(window.winGetEnabledImage(0), ul.x, ul.y, lr.x, lr.y)

  drawMarks(techBuildingImage(), TheSupplyAndTechImageLocations.m_techPosList, pixelX, pixelY)
  drawMarks(cashImage(), TheSupplyAndTechImageLocations.m_supplyPosList, pixelX, pixelY)
  drawPlaces(pixelX, pixelY, height)
  drawSkinnyBorder(pixelX - 1, pixelY - 1, width + 2, height + 2)
}

function drawMarks(image: Image | null, places: readonly ICoord2D[], pixelX: number, pixelY: number): void {
  if (!image) return
  const size = sizeOfPart(SUPPLY_TECH_SIZE)
  for (const it of places) G.TheDisplay!.drawImage(image, pixelX + it.x, pixelY + it.y, pixelX + it.x + size, pixelY + it.y + size)
}

const BORDER_LINE_SIZE = 5
const HALF_LINE_SIZE = 2

const frameTop = staticImage('FrameT')
const frameBottom = staticImage('FrameB')
const frameLeft = staticImage('FrameL')
const frameRight = staticImage('FrameR')
const frameCornerUL = staticImage('FrameCornerUL')
const frameCornerUR = staticImage('FrameCornerUR')
const frameCornerLL = staticImage('FrameCornerLL')
const frameCornerLR = staticImage('FrameCornerLR')

function drawBorderPieces(image1: Image | null, image2: Image | null, at: number, length: number, across1: number, across2: number, alongY: boolean): void {
  const display = G.TheDisplay!, size = sizeOfPart(BORDER_LINE_SIZE)
  if (alongY) {
    display.drawImage(image1, across1, at, across1 + size, at + length)
    display.drawImage(image2, across2, at, across2 + size, at + length)
  } else {
    display.drawImage(image1, at, across1, at + length, across1 + size)
    display.drawImage(image2, at, across2, at + length, across2 + size)
  }
}

/**
 * Two lines of the border at once, along x or along y from start to end. A whole piece is 5 pixels long and a half one 2. The border pieces have a two pixel repeat, so for a rest that is less than a half
 * piece we will blit one pixel over if necessary to line up the art, but we'll cover-up the overlap with the corners.
 */
function drawBorderLines(image1: Image | null, image2: Image | null, start: number, end: number, across1: number, across2: number, alongY: boolean): void {
  const size = sizeOfPart(BORDER_LINE_SIZE), half = sizeOfPart(HALF_LINE_SIZE)
  let at = start
  for (; at <= end - size; at += size) drawBorderPieces(image1, image2, at, size, across1, across2, alongY)
  for (; end - at >= half; at += half) drawBorderPieces(image1, image2, at, half, across1, across2, alongY)
  if (at < end) drawBorderPieces(image1, image2, at - (half - ((end - at + 1) & ~1)), half, across1, across2, alongY)
}

export function drawSkinnyBorder(x: number, y: number, width: number, height: number): void {
  const size = sizeOfPart(BORDER_LINE_SIZE), half = sizeOfPart(HALF_LINE_SIZE)
  const left = x - half
  const top = y - half
  const right = x + width - size
  const bottom = y + height - size
  drawBorderLines(frameTop(), frameBottom(), left + size, right, top, bottom, false)
  drawBorderLines(frameLeft(), frameRight(), top + size, bottom, left, right, true)

  // Draw Corners
  const display = G.TheDisplay!
  display.drawImage(frameCornerUL(), left, top, left + size, top + size)
  display.drawImage(frameCornerUR(), right, top, right + size, top + size)
  display.drawImage(frameCornerLL(), left, bottom, left + size, bottom + size)
  display.drawImage(frameCornerLR(), right, bottom, right + size, bottom + size)
}

const helpboxTop = staticImage('Helpbox-top')
const helpboxBottom = staticImage('Helpbox-bottom')
const helpboxMiddle = staticImage('Helpbox-middle')

export function W3DCommandBarHelpPopupDraw(window: GameWindow, instData: WinInstanceData): void {
  const endBar = helpboxTop()
  const beginBar = helpboxBottom()
  const centerBar = helpboxMiddle()

  getPlace(window)

  if (!endBar || !beginBar || !centerBar) return

  // get image sizes for the ends
  const topHeight = heightInBar(endBar)
  const right = pos.x + size.x
  const bottom = pos.y + size.y
  const bottomEnd = bottom - heightInBar(beginBar)

  // draw the center repeating bar
  const centerHeight = bottomEnd - topHeight - pos.y
  if (centerHeight <= 0) {
    drawImage(beginBar, pos.x, bottomEnd, right, bottom)
    drawImage(endBar, pos.x, bottomEnd - topHeight, right, bottomEnd)
  } else {
    drawPiecesDown(centerBar, pos.x, pos.y + topHeight, size.x, centerHeight, bottomEnd)
    drawImage(beginBar, pos.x, bottomEnd, right, bottom)
    drawImage(endBar, pos.x, pos.y, right, pos.y + topHeight)
  }
}
