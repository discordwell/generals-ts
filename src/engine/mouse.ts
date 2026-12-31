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

// Translated in part to TypeScript and changed: Mouse.h and Mouse.cpp, with MouseDummy of the reference. Missing: Mouse.ini, the events of a real mouse, the names of the pointers and the drawing of the texts.

import {
  Clock, type DisplayString, G, ICoord2D, MOUSE_NONE, type MouseButtonState, Mouse_MouseCursor, Mouse_RedrawMode, REAL_TO_INT, RGBAColorInt, type RGBColor, SubsystemInterface, toInt, untranslated,
} from './all.ts'

const fround = Math.fround

export class MouseIO {
  pos: ICoord2D = new ICoord2D()
  time: number = 0
  wheelPos: number = 0
  deltaPos: ICoord2D = new ICoord2D()
  leftState: MouseButtonState = 0 as MouseButtonState
  leftEvent: number = 0
  leftFrame: number = 0
  rightState: MouseButtonState = 0 as MouseButtonState
  rightEvent: number = 0
  rightFrame: number = 0
  middleState: MouseButtonState = 0 as MouseButtonState
  middleEvent: number = 0
  middleFrame: number = 0
}

export class CursorInfo {
  cursorName: string = ''
  cursorText: string = ''
  cursorTextColor: RGBAColorInt = new RGBAColorInt()
  cursorTextDropColor: RGBAColorInt = new RGBAColorInt()
  textureName: string = ''
  imageName: string = ''
  W3DModelName: string = ''
  W3DAnimName: string = ''
  W3DScale: number = 0
  loop: boolean = false
  hotSpotPosition: ICoord2D = new ICoord2D()
  numFrames: number = 0
  fps: number = 0
  numDirections: number = 0
  constructor() {
    this.W3DScale = 1
    this.loop = true
    // Assume hotspot is at the center of a 32x32 image.
    this.hotSpotPosition.x = 16
    this.hotSpotPosition.y = 16
    this.numFrames = 1 // assume no animation
    this.fps = 20
    this.numDirections = 1
  }
}

export abstract class Mouse extends SubsystemInterface {
  static RedrawModeName: (string | null)[] = ['Mouse:Windows', 'Mouse:W3D', 'Mouse:Poly', 'Mouse:DX8']
  m_cursorInfo: CursorInfo[] = Array.from({ length: 40 }, () => new CursorInfo())
  m_tooltipFontName: string = ''
  m_tooltipFontSize: number = 0
  m_tooltipFontIsBold: boolean = false
  m_tooltipAnimateBackground: boolean = false
  m_tooltipFillTime: number = 0
  m_tooltipDelayTime: number = 0
  m_tooltipWidth: number = 0
  m_lastTooltipWidth: number = 0
  m_tooltipColorText: RGBAColorInt = new RGBAColorInt()
  m_tooltipColorHighlight: RGBAColorInt = new RGBAColorInt()
  m_tooltipColorShadow: RGBAColorInt = new RGBAColorInt()
  m_tooltipColorBackground: RGBAColorInt = new RGBAColorInt()
  m_tooltipColorBorder: RGBAColorInt = new RGBAColorInt()
  m_currentRedrawMode: Mouse_RedrawMode = 0 as Mouse_RedrawMode
  m_useTooltipAltTextColor: boolean = false
  m_useTooltipAltBackColor: boolean = false
  m_adjustTooltipAltColor: boolean = false
  m_orthoCamera: boolean = false
  m_orthoZoom: number = 0
  m_dragTolerance: number = 0
  m_dragTolerance3D: number = 0
  m_dragToleranceMS: number = 0
  m_numButtons: number = 0
  m_numAxes: number = 0
  m_forceFeedback: boolean = false
  m_tooltipString: string = ''
  m_tooltipDisplayString: DisplayString | null = null
  m_displayTooltip: boolean = false
  m_isTooltipEmpty: boolean = false
  m_mouseEvents: MouseIO[] = Array.from({ length: 256 }, () => new MouseIO())
  m_currMouse: MouseIO = new MouseIO()
  m_prevMouse: MouseIO = new MouseIO()
  m_minX: number = 0
  m_maxX: number = 0
  m_minY: number = 0
  m_maxY: number = 0
  m_inputFrame: number = 0
  m_deadInputFrame: number = 0
  m_inputMovesAbsolute: boolean = false
  m_visible: boolean = false
  m_currentCursor: Mouse_MouseCursor = 0 as Mouse_MouseCursor
  m_cursorTextDisplayString: DisplayString | null = null
  m_cursorTextColor: RGBAColorInt = new RGBAColorInt()
  m_cursorTextDropColor: RGBAColorInt = new RGBAColorInt()
  m_tooltipDelay: number = 0
  m_highlightPos: number = 0
  m_highlightUpdateStart: number = 0
  m_stillTime: number = 0
  m_tooltipTextColor: RGBAColorInt = new RGBAColorInt()
  m_tooltipBackColor: RGBAColorInt = new RGBAColorInt()
  m_eventsThisFrame: number = 0
  constructor() {
    super()
    this.m_tooltipDelay = -1 // default value

    this.m_currentCursor = Mouse_MouseCursor.ARROW
    if (G.TheWritableGlobalData && G.TheWritableGlobalData.m_winCursors) this.m_currentRedrawMode = Mouse_RedrawMode.RM_WINDOWS
    else this.m_currentRedrawMode = Mouse_RedrawMode.RM_W3D
    this.m_tooltipFontName = 'Times New Roman'
    this.m_tooltipFontSize = 12
    this.m_tooltipAnimateBackground = true
    this.m_tooltipFillTime = 50
    this.m_tooltipDelayTime = 50

    this.m_tooltipColorText.set(new RGBAColorInt(220, 220, 220, 255))
    this.m_tooltipColorHighlight.set(new RGBAColorInt(255, 255, 0, 255))
    this.m_tooltipColorShadow.set(new RGBAColorInt(0, 0, 0, 255))
    this.m_tooltipColorBackground.set(new RGBAColorInt(20, 20, 0, 127))
    this.m_tooltipColorBorder.set(new RGBAColorInt(0, 0, 0, 255))

    this.m_tooltipWidth = 15

    this.m_orthoZoom = 1

    this.m_isTooltipEmpty = true

    this.m_cursorTextColor.set(new RGBAColorInt(255, 255, 255, 255))
    this.m_cursorTextDropColor.set(new RGBAColorInt(255, 255, 255, 255))

    this.m_tooltipTextColor.set(new RGBAColorInt(255, 255, 255, 255))
    this.m_tooltipBackColor.set(new RGBAColorInt(0, 0, 0, 255))
  }
  override destroy(): void {
    if (this.m_tooltipDisplayString) G.TheDisplayStringManager!.freeDisplayString(this.m_tooltipDisplayString)
    this.m_tooltipDisplayString = null

    if (this.m_cursorTextDisplayString) G.TheDisplayStringManager!.freeDisplayString(this.m_cursorTextDisplayString)
    this.m_cursorTextDisplayString = null
    super.destroy()
  }
  parseIni(): void { return untranslated('Mouse::parseIni') }
  override init(): void {
    if (G.TheWritableGlobalData && G.TheWritableGlobalData.m_winCursors) this.m_currentRedrawMode = Mouse_RedrawMode.RM_WINDOWS

    // device info
    this.m_numButtons = 2 // by default just have 2 buttons
    this.m_numAxes = 2 // by default a normal mouse moves in a 2d plane
    this.m_forceFeedback = false
    this.mouseNotifyResolutionChange()
    this.m_tooltipString = '' // redundant
    this.m_displayTooltip = false

    // initialize all the mouse io data
    for (let i = 0; i < this.m_mouseEvents.length; i++) this.m_mouseEvents[i] = new MouseIO()
    this.m_currMouse = new MouseIO()
    this.m_prevMouse = new MouseIO()

    this.m_minX = 0
    this.m_maxX = 799
    this.m_minY = 0
    this.m_maxY = 599

    this.m_inputFrame = 0
    this.m_deadInputFrame = 0

    this.m_inputMovesAbsolute = false
    this.m_eventsThisFrame = 0

    this.m_currentCursor = Mouse_MouseCursor.ARROW

    // allocate a new display string
    this.m_cursorTextDisplayString = G.TheDisplayStringManager!.newDisplayString()
  }
  override reset(): void {
    // reset the text of the cursor text
    if (this.m_cursorTextDisplayString) this.m_cursorTextDisplayString.reset()
  }
  override update(): void {
    // increment input frame
    this.m_inputFrame = (this.m_inputFrame + 1) >>> 0

    // update the mouse data
    this.updateMouseData()
  }
  abstract initCursorResources(): void
  createStreamMessages(): void { return untranslated('Mouse::createStreamMessages') }
  override draw(): void {}
  setPosition(x: number, y: number): void {
    this.m_currMouse.pos.x = x
    this.m_currMouse.pos.y = y
  }
  abstract setCursor(cursor: Mouse_MouseCursor): void
  abstract capture(): void
  abstract releaseCapture(): void
  getMouseStatus(): MouseIO { return this.m_currMouse }
  getCursorTooltipDelay(): number { return this.m_tooltipDelay }
  setCursorTooltipDelay(delay: number): void { this.m_tooltipDelay = delay }
  /** Set the string to display at the cursor for the tooltip */
  setCursorTooltip(tooltip: string, tooltipDelay: number = -1, color: RGBColor | null = null, width: number = 1): void {
    this.m_isTooltipEmpty = tooltip === ''
    this.m_tooltipDelay = tooltipDelay

    let forceRecalc = false
    if (tooltip !== '' && width !== this.m_lastTooltipWidth) {
      forceRecalc = true
      let widthInPixels = toInt(fround(fround(fround(G.TheDisplay!.getWidth()) * this.m_tooltipWidth) * width))
      if (widthInPixels < 10) {
        widthInPixels = 120
      } else if (widthInPixels >>> 0 > G.TheDisplay!.getWidth()) {
        widthInPixels = G.TheDisplay!.getWidth()
      }
      this.m_tooltipDisplayString!.setWordWrap(widthInPixels)
      this.m_lastTooltipWidth = width
    }

    if (forceRecalc || (!this.m_isTooltipEmpty && tooltip !== this.m_tooltipDisplayString!.getText())) {
      this.m_tooltipDisplayString!.setText(tooltip)
    }
    if (color) {
      if (this.m_useTooltipAltTextColor) {
        if (this.m_adjustTooltipAltColor) {
          this.m_tooltipTextColor.red = REAL_TO_INT(fround(fround(fround(color.red + 1) * 255) / 2))
          this.m_tooltipTextColor.green = REAL_TO_INT(fround(fround(fround(color.green + 1) * 255) / 2))
          this.m_tooltipTextColor.blue = REAL_TO_INT(fround(fround(fround(color.blue + 1) * 255) / 2))
        } else {
          this.m_tooltipTextColor.red = REAL_TO_INT(fround(color.red * 255))
          this.m_tooltipTextColor.green = REAL_TO_INT(fround(color.green * 255))
          this.m_tooltipTextColor.blue = REAL_TO_INT(fround(color.blue * 255))
        }
        this.m_tooltipTextColor.alpha = this.m_tooltipColorText.alpha
      }
      if (this.m_useTooltipAltBackColor) {
        if (this.m_adjustTooltipAltColor) {
          this.m_tooltipBackColor.red = REAL_TO_INT(fround(fround(color.red * 255) * 0.5))
          this.m_tooltipBackColor.green = REAL_TO_INT(fround(fround(color.green * 255) * 0.5))
          this.m_tooltipBackColor.blue = REAL_TO_INT(fround(fround(color.blue * 255) * 0.5))
        } else {
          this.m_tooltipBackColor.red = REAL_TO_INT(fround(color.red * 255))
          this.m_tooltipBackColor.green = REAL_TO_INT(fround(color.green * 255))
          this.m_tooltipBackColor.blue = REAL_TO_INT(fround(color.blue * 255))
        }
        this.m_tooltipBackColor.alpha = this.m_tooltipColorBackground.alpha
      }
    } else {
      this.m_tooltipTextColor.set(this.m_tooltipColorText)
      this.m_tooltipBackColor.set(this.m_tooltipColorBackground)
    }
  }
  setMouseText(text: string, color: RGBAColorInt | null, dropColor: RGBAColorInt | null): void {
    // sanity, if no display string has been created, get out of here
    if (this.m_cursorTextDisplayString === null) return

    // set the text into the cursor display string
    this.m_cursorTextDisplayString.setText(text)

    // save the colors to draw in
    if (color) this.m_cursorTextColor.set(color)
    if (dropColor) this.m_cursorTextDropColor.set(dropColor)
  }
  setMouseLimits(): void {
    this.m_minX = 0
    this.m_minY = 0
    if (G.TheDisplay) {
      this.m_maxX = G.TheDisplay.getWidth()
      this.m_maxY = G.TheDisplay.getHeight()
    }
  }
  getMouseCursor(): Mouse_MouseCursor { return this.m_currentCursor }
  setRedrawMode(mode: Mouse_RedrawMode): void { this.m_currentRedrawMode = mode }
  getRedrawMode(): Mouse_RedrawMode { return this.m_currentRedrawMode }
  setVisibility(visible: boolean): void { this.m_visible = visible }
  getVisibility(): boolean { return this.m_visible }
  drawTooltip(): void { return untranslated('Mouse::drawTooltip') }
  drawCursorText(): void { return untranslated('Mouse::drawCursorText') }
  getCursorIndex(name: string): number { return untranslated('Mouse::getCursorIndex') }
  resetTooltipDelay(): void {
    this.m_stillTime = Clock.timeGetTime()
    this.m_displayTooltip = false
  }
  mouseNotifyResolutionChange(): void {
    if (this.m_tooltipDisplayString) G.TheDisplayStringManager!.freeDisplayString(this.m_tooltipDisplayString)
    this.m_tooltipDisplayString = null

    this.m_tooltipDisplayString = G.TheDisplayStringManager!.newDisplayString()!

    const TheGlobalLanguageData = G.TheGlobalLanguageData!
    if (TheGlobalLanguageData && TheGlobalLanguageData.m_tooltipFontName.name !== '') {
      const font = TheGlobalLanguageData.m_tooltipFontName
      this.m_tooltipDisplayString.setFont(G.TheFontLibrary!.getFont(font.name, TheGlobalLanguageData.adjustFontSize(font.size), font.bold))
    } else {
      this.m_tooltipDisplayString.setFont(G.TheFontLibrary!.getFont(this.m_tooltipFontName, TheGlobalLanguageData.adjustFontSize(this.m_tooltipFontSize), this.m_tooltipFontIsBold))
    }

    this.m_tooltipDisplayString.setWordWrap(120)
  }
  isClick(anchor: ICoord2D | null, dest: ICoord2D | null, previousMouseClick: number, currentMouseClick: number): boolean {
    const deltaX = (anchor!.x - dest!.x) | 0
    const deltaY = (anchor!.y - dest!.y) | 0

    // if the mouse hasn't moved further than the tolerance distance
    // or the click took less than the tolerance duration
    if (Math.abs(deltaX) > this.m_dragTolerance || Math.abs(deltaY) > this.m_dragTolerance || (currentMouseClick - previousMouseClick) >>> 0 > this.m_dragToleranceMS) {
      return false
    }
    return true
  }
  abstract getMouseEvent(result: MouseIO | null, flush: boolean): number
  updateMouseData(): void { return untranslated('Mouse::updateMouseData') }
  processMouseEvent(eventToProcess: number): void { return untranslated('Mouse::processMouseEvent') }
  checkForDrag(): void { return untranslated('Mouse::checkForDrag') }
  moveMouse(x: number, y: number, relOrAbs: number): void { return untranslated('Mouse::moveMouse') }
}

/** Of the reference: a Mouse that does nothing, for a run without a screen. */
export class MouseDummy extends Mouse {
  override parseIni(): void {}
  override update(): void {}
  override initCursorResources(): void {}
  override createStreamMessages(): void {}
  override setCursor(cursor: Mouse_MouseCursor): void {}
  override capture(): void {}
  override releaseCapture(): void {}
  override getMouseEvent(result: MouseIO, flush: boolean): number { return MOUSE_NONE }
}
