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

// Translated to TypeScript and changed: Mouse.h and Mouse.cpp, with MouseDummy of the reference.

import {
  Clock, type DisplayString, type FieldParse, G, GameMakeColor, type GameMessage, GameMessage_Type, GameWindowMessage, ICoord2D, INI, INILoadType, IRegion2D, MOUSE_EVENT_NONE, MOUSE_LOST,
  MOUSE_MOVE_ABSOLUTE, MOUSE_MOVE_RELATIVE, MOUSE_NONE, MOUSE_WHEEL_DELTA, MouseButtonState, Mouse_CursorININames, Mouse_MouseCursor, Mouse_NUM_MOUSE_EVENTS, Mouse_RedrawMode, REAL_TO_INT, RGBAColorInt,
  type RGBColor, ScriptEngine_TFade, SubsystemInterface, compareNoCase, ref, theTypeTable, toInt,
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

  set(that: MouseIO): this {
    this.pos.set(that.pos)
    this.time = that.time
    this.wheelPos = that.wheelPos
    this.deltaPos.set(that.deltaPos)
    this.leftState = that.leftState
    this.leftEvent = that.leftEvent
    this.leftFrame = that.leftFrame
    this.rightState = that.rightState
    this.rightEvent = that.rightEvent
    this.rightFrame = that.rightFrame
    this.middleState = that.middleState
    this.middleEvent = that.middleEvent
    this.middleFrame = that.middleFrame
    return this
  }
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
  /**
   * Had to move this out of main init() because I need this data to properly initialize the Win32 version of the mouse (by preloading
   * resources before D3D device is created).
   */
  parseIni(): void { new INI().load('Data\\INI\\Mouse.ini', INILoadType.INI_LOAD_OVERWRITE, null) }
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
  /**
   * Given the current state of this input device, turn the raw input data into raw stream messages and place those messages on the stream.
   * NOTE that the click messages replace up messages in the mouse, so we are going to propagate those click messages in addition to up messages
   */
  createStreamMessages(): void {
    const { TheMessageStream } = G
    if (TheMessageStream === null) return // no place to put messages

    const { m_currMouse } = this
    const now = Clock.timeGetTime()

    // basic position messages are always created
    let msg = TheMessageStream.appendMessage_GameMessage_Type(GameMessage_Type.MSG_RAW_MOUSE_POSITION)
    msg.appendPixelArgument(m_currMouse.pos)
    msg.appendIntegerArgument(G.TheKeyboard!.getModifierFlags())

    let delay = this.m_tooltipDelayTime
    if (this.m_tooltipDelay >= 0) delay = this.m_tooltipDelay
    if (G.TheWritableGlobalData!.m_scriptDebug) delay = 0 // No delay while scriptdebugging!

    if ((now - this.m_stillTime) >>> 0 >= delay >>> 0) {
      if (!this.m_displayTooltip) {
        this.m_highlightPos = 0
        this.m_highlightUpdateStart = Clock.timeGetTime()
      }

      // display tooltip for current window
      this.m_displayTooltip = true
    } else {
      this.m_displayTooltip = false
    }

    for (let i = 0; i < this.m_eventsThisFrame; ++i) {
      this.processMouseEvent(i)
      if (m_currMouse.deltaPos.x || m_currMouse.deltaPos.y) this.m_stillTime = now

      // button messages
      switch (m_currMouse.leftEvent) {
        case GameWindowMessage.GWM_LEFT_DOWN: this.appendButtonMessage(GameMessage_Type.MSG_RAW_MOUSE_LEFT_BUTTON_DOWN); break
        case GameWindowMessage.GWM_LEFT_DOUBLE_CLICK: this.appendButtonMessage(GameMessage_Type.MSG_RAW_MOUSE_LEFT_DOUBLE_CLICK); break
        case GameWindowMessage.GWM_LEFT_UP: this.appendButtonMessage(GameMessage_Type.MSG_RAW_MOUSE_LEFT_BUTTON_UP); break
        case GameWindowMessage.GWM_LEFT_DRAG: this.appendDragMessage(GameMessage_Type.MSG_RAW_MOUSE_LEFT_DRAG); break
      }
      switch (m_currMouse.middleEvent) {
        case GameWindowMessage.GWM_MIDDLE_DOWN: this.appendButtonMessage(GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_BUTTON_DOWN); break
        case GameWindowMessage.GWM_MIDDLE_DOUBLE_CLICK: this.appendButtonMessage(GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_DOUBLE_CLICK); break
        case GameWindowMessage.GWM_MIDDLE_UP: this.appendButtonMessage(GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_BUTTON_UP); break
        case GameWindowMessage.GWM_MIDDLE_DRAG: this.appendDragMessage(GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_DRAG); break
      }
      switch (m_currMouse.rightEvent) {
        case GameWindowMessage.GWM_RIGHT_DOWN: this.appendButtonMessage(GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_DOWN); break
        case GameWindowMessage.GWM_RIGHT_DOUBLE_CLICK: this.appendButtonMessage(GameMessage_Type.MSG_RAW_MOUSE_RIGHT_DOUBLE_CLICK); break
        case GameWindowMessage.GWM_RIGHT_UP: this.appendButtonMessage(GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_UP); break
        case GameWindowMessage.GWM_RIGHT_DRAG: this.appendDragMessage(GameMessage_Type.MSG_RAW_MOUSE_RIGHT_DRAG); break
      }

      // wheel pos
      if (m_currMouse.wheelPos !== 0) {
        msg = TheMessageStream.appendMessage_GameMessage_Type(GameMessage_Type.MSG_RAW_MOUSE_WHEEL)
        msg.appendPixelArgument(m_currMouse.pos)
        msg.appendIntegerArgument((m_currMouse.wheelPos / MOUSE_WHEEL_DELTA) | 0) // wheel delta
        msg.appendIntegerArgument(G.TheKeyboard!.getModifierFlags())
      }
    }
  }
  private appendButtonMessage(type: GameMessage_Type): void {
    const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(type)
    msg.appendPixelArgument(this.m_currMouse.pos)
    msg.appendIntegerArgument(G.TheKeyboard!.getModifierFlags())
    msg.appendIntegerArgument(this.m_currMouse.time)
  }
  private appendDragMessage(type: GameMessage_Type): void {
    const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(type)
    msg.appendPixelArgument(this.m_currMouse.pos)
    msg.appendPixelArgument(this.m_currMouse.deltaPos)
    msg.appendIntegerArgument(G.TheKeyboard!.getModifierFlags())
  }
  override draw(): void {}
  setPosition(x: number, y: number): void {
    this.m_currMouse.pos.x = x
    this.m_currMouse.pos.y = y
  }
  /** The heirs show the cursor, and begin with this. */
  setCursor(cursor: Mouse_MouseCursor): void {
    // if cursor has not changed do nothing
    if (this.m_currentCursor === cursor) return

    // only if we have a display cursor do we do anything with mouse text
    if (this.m_cursorTextDisplayString !== null) {
      const cursorInfo = this.m_cursorInfo[cursor]!

      // if there is text present into the cursor info, set it into the mouse, otherwise just clear out the text for the cursor text
      if (cursorInfo.cursorText !== '') this.setMouseText(G.TheGameText!.fetch(cursorInfo.cursorText), cursorInfo.cursorTextColor, cursorInfo.cursorTextDropColor)
      else this.setMouseText('', null, null)
    }
  }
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
  /** Draw the mouse tooltip if one is set */
  drawTooltip(): void {
    if (G.TheScriptEngine!.getFade() !== ScriptEngine_TFade.FADE_NONE) return

    const { m_tooltipDisplayString } = this
    if (!this.m_displayTooltip || !G.TheDisplay || !m_tooltipDisplayString || m_tooltipDisplayString.getTextLength() <= 0 || this.m_isTooltipEmpty) return

    m_tooltipDisplayString.getSize(textWidth, textHeight)
    const width = textWidth.value
    const height = textHeight.value
    let xPos = (this.m_currMouse.pos.x + 20) | 0
    let yPos = this.m_currMouse.pos.y

    // +4 for spill
    if (xPos + width + 4 > this.m_maxX) xPos -= 20 + width
    if (yPos + height + 4 > this.m_maxY) yPos -= height

    const boxWidth = this.m_tooltipAnimateBackground ? Math.min(width, this.m_highlightPos) : width

    const shadow = colorOf(this.m_tooltipColorShadow)
    G.TheDisplay.drawFillRect(xPos, yPos, boxWidth + 2, height + 2, colorOf(this.m_tooltipBackColor))
    G.TheDisplay.drawOpenRect(xPos, yPos, boxWidth + 2, height + 2, 1, colorOf(this.m_tooltipColorBorder))

    // build clip rect
    clipRegion.lo.x = xPos + 2
    clipRegion.lo.y = yPos + 1
    clipRegion.hi.x = xPos + 2 + this.m_highlightPos
    clipRegion.hi.y = yPos + 1 + height
    m_tooltipDisplayString.setClipRegion(clipRegion)
    m_tooltipDisplayString.draw(xPos + 2, yPos + 1, colorOf(this.m_tooltipTextColor), shadow)

    // highlight section
    const HIGHLIGHT_WIDTH = 15
    clipRegion.lo.x = xPos + 2 + this.m_highlightPos - HIGHLIGHT_WIDTH
    m_tooltipDisplayString.setClipRegion(clipRegion)
    m_tooltipDisplayString.draw(xPos + 2, yPos + 1, colorOf(this.m_tooltipColorHighlight), shadow)

    // get ready for the next part of the anim
    if (this.m_highlightPos < width + HIGHLIGHT_WIDTH) {
      const now = Clock.timeGetTime()
      this.m_highlightPos = ((Math.imul(width, now - this.m_highlightUpdateStart) >>> 0) / this.m_tooltipFillTime) | 0
    }
  }
  /** Draw the cursor text at the mouse position.  Note that this is *NOT* the tooltip text */
  drawCursorText(): void {
    if (this.m_cursorTextDisplayString === null) return

    // get the size of the text to draw
    this.m_cursorTextDisplayString.getSize(textWidth, textHeight)

    // draw the text around the cursor position
    const x = this.m_currMouse.pos.x - ((textWidth.value / 2) | 0)
    const y = this.m_currMouse.pos.y - ((textHeight.value / 2) | 0)
    this.m_cursorTextDisplayString.draw(x, y, colorOf(this.m_cursorTextColor), colorOf(this.m_cursorTextDropColor))
  }
  getCursorIndex(name: string): number {
    if (name === '') return Mouse_MouseCursor.INVALID_MOUSE_CURSOR
    return Mouse_CursorININames.findIndex(cursor => compareNoCase(name, cursor) === 0)
  }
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
  /** Get the current information for the mouse from the device */
  updateMouseData(): void {
    let index = 0
    let result: number

    // Get latest mouse events
    do {
      do {
        result = this.getMouseEvent(this.m_mouseEvents[index]!, true)
      } while (result === MOUSE_LOST)
      index++
    } while (result !== MOUSE_NONE && index < Mouse_NUM_MOUSE_EVENTS)

    this.m_eventsThisFrame = index - 1
    this.m_deadInputFrame = this.m_inputFrame
  }
  /** Combine mouse events into the main mouse variables */
  processMouseEvent(index: number): void {
    const { m_currMouse, m_prevMouse } = this
    const event = this.m_mouseEvents[index]!

    m_currMouse.leftEvent = MOUSE_EVENT_NONE
    m_currMouse.rightEvent = MOUSE_EVENT_NONE
    m_currMouse.middleEvent = MOUSE_EVENT_NONE
    m_currMouse.wheelPos = 0

    // set the time of this event to the correct time
    m_currMouse.time = event.time

    if (index === 0) this.checkForDrag()

    // add Mouse Position Changes to Master Position
    this.moveMouse(event.pos.x, event.pos.y, this.m_inputMovesAbsolute ? MOUSE_MOVE_ABSOLUTE : MOUSE_MOVE_RELATIVE)

    // Cumulate Wheel Adjustments
    m_currMouse.wheelPos = (m_currMouse.wheelPos + event.wheelPos) | 0

    // Check Left Mouse State
    if (event.leftFrame) {
      if (m_currMouse.leftState !== event.leftState) {
        // State Change
        if (event.leftState === MouseButtonState.MBS_Down) m_currMouse.leftEvent = GameWindowMessage.GWM_LEFT_DOWN
        else if (event.leftState === MouseButtonState.MBS_DoubleClick) m_currMouse.leftEvent = GameWindowMessage.GWM_LEFT_DOUBLE_CLICK
        else m_currMouse.leftEvent = GameWindowMessage.GWM_LEFT_UP
        m_currMouse.leftState = event.leftState
        m_currMouse.leftFrame = this.m_inputFrame
      }
    } else if (
      m_currMouse.leftState !== MouseButtonState.MBS_Up && (m_prevMouse.leftEvent === GameWindowMessage.GWM_LEFT_DOWN || m_prevMouse.leftEvent === GameWindowMessage.GWM_LEFT_DRAG)
    ) {
      m_currMouse.leftEvent = GameWindowMessage.GWM_LEFT_DRAG
    }

    // Check Right Mouse State
    if (event.rightFrame) {
      if (m_currMouse.rightState !== event.rightState) {
        // State Change
        if (event.rightState === MouseButtonState.MBS_Down) m_currMouse.rightEvent = GameWindowMessage.GWM_RIGHT_DOWN
        else if (event.rightState === MouseButtonState.MBS_DoubleClick) m_currMouse.rightEvent = GameWindowMessage.GWM_RIGHT_DOUBLE_CLICK
        else m_currMouse.rightEvent = GameWindowMessage.GWM_RIGHT_UP
        m_currMouse.rightState = event.rightState
        m_currMouse.rightFrame = this.m_inputFrame
      }
    } else if (
      m_currMouse.rightState !== MouseButtonState.MBS_Up && (m_prevMouse.rightEvent === GameWindowMessage.GWM_RIGHT_DOWN || m_prevMouse.rightEvent === GameWindowMessage.GWM_RIGHT_DRAG)
    ) {
      m_currMouse.rightEvent = GameWindowMessage.GWM_RIGHT_DRAG
    }

    // Check Middle Mouse State
    if (event.middleFrame) {
      if (m_currMouse.middleState !== event.middleState) {
        // State Change
        if (event.middleState === MouseButtonState.MBS_Down) m_currMouse.middleEvent = GameWindowMessage.GWM_MIDDLE_DOWN
        else if (event.middleState === MouseButtonState.MBS_DoubleClick) m_currMouse.middleEvent = GameWindowMessage.GWM_MIDDLE_DOUBLE_CLICK
        else m_currMouse.middleEvent = GameWindowMessage.GWM_MIDDLE_UP
        m_currMouse.middleState = event.middleState
        m_currMouse.middleFrame = this.m_inputFrame
      }
    } else if (
      m_currMouse.middleState !== MouseButtonState.MBS_Up && (m_prevMouse.middleEvent === GameWindowMessage.GWM_MIDDLE_DOWN || m_prevMouse.middleEvent === GameWindowMessage.GWM_MIDDLE_DRAG)
    ) {
      m_currMouse.middleEvent = GameWindowMessage.GWM_MIDDLE_DRAG
    }

    m_currMouse.deltaPos.x = (m_currMouse.pos.x - m_prevMouse.pos.x) | 0
    m_currMouse.deltaPos.y = (m_currMouse.pos.y - m_prevMouse.pos.y) | 0

    m_prevMouse.set(m_currMouse)
  }
  /** Check for mouse drag */
  checkForDrag(): void {
    const { m_currMouse, m_prevMouse } = this
    if (m_currMouse.leftState && (m_prevMouse.leftEvent === GameWindowMessage.GWM_LEFT_DOWN || m_prevMouse.leftEvent === GameWindowMessage.GWM_LEFT_DRAG)) m_currMouse.leftEvent = GameWindowMessage.GWM_LEFT_DRAG
    if (m_currMouse.rightState && (m_prevMouse.rightEvent === GameWindowMessage.GWM_RIGHT_DOWN || m_prevMouse.rightEvent === GameWindowMessage.GWM_RIGHT_DRAG)) m_currMouse.rightEvent = GameWindowMessage.GWM_RIGHT_DRAG
    if (m_currMouse.middleState && (m_prevMouse.middleEvent === GameWindowMessage.GWM_MIDDLE_DOWN || m_prevMouse.middleEvent === GameWindowMessage.GWM_MIDDLE_DRAG)) m_currMouse.middleEvent = GameWindowMessage.GWM_MIDDLE_DRAG
  }
  /** Move the mouse in either relative or absolute coords */
  moveMouse(x: number, y: number, relOrAbs: number): void {
    const { pos } = this.m_currMouse
    if (relOrAbs === MOUSE_MOVE_RELATIVE) {
      pos.x = (pos.x + x) | 0
      pos.y = (pos.y + y) | 0
    } else {
      pos.x = x
      pos.y = y
    }

    if (pos.x > this.m_maxX) pos.x = this.m_maxX
    else if (pos.x < this.m_minX) pos.x = this.m_minX

    if (pos.y > this.m_maxY) pos.y = this.m_maxY
    else if (pos.y < this.m_minY) pos.y = this.m_minY
  }
}

const textWidth = ref(0)
const textHeight = ref(0)
const clipRegion = new IRegion2D()
const colorOf = (c: RGBAColorInt): number => GameMakeColor(c.red, c.green, c.blue, c.alpha)

const TheMouseCursorFieldParseTable: FieldParse<CursorInfo>[] = [
  ['CursorText', INI.parseAsciiString, null, 'cursorText'],
  ['CursorTextColor', INI.parseRGBAColorInt, null, 'cursorTextColor'],
  ['CursorTextDropColor', INI.parseRGBAColorInt, null, 'cursorTextDropColor'],
  ['W3DModel', INI.parseAsciiString, null, 'W3DModelName'],
  ['W3DAnim', INI.parseAsciiString, null, 'W3DAnimName'],
  ['W3DScale', INI.parseReal, null, 'W3DScale'],
  ['Loop', INI.parseBool, null, 'loop'],
  ['Image', INI.parseAsciiString, null, 'imageName'],
  ['Texture', INI.parseAsciiString, null, 'textureName'],
  ['HotSpot', INI.parseICoord2D, null, 'hotSpotPosition'],
  ['Frames', INI.parseInt, null, 'numFrames'],
  ['FPS', INI.parseReal, null, 'fps'],
  ['Directions', INI.parseInt, null, 'numDirections'],
]

const TheMouseFieldParseTable: FieldParse<Mouse>[] = [
  ['TooltipFontName', INI.parseAsciiString, null, 'm_tooltipFontName'],
  ['TooltipFontSize', INI.parseInt, null, 'm_tooltipFontSize'],
  ['TooltipFontIsBold', INI.parseBool, null, 'm_tooltipFontIsBold'],
  ['TooltipAnimateBackground', INI.parseBool, null, 'm_tooltipAnimateBackground'],
  ['TooltipFillTime', INI.parseInt, null, 'm_tooltipFillTime'],
  ['TooltipDelayTime', INI.parseInt, null, 'm_tooltipDelayTime'],
  ['TooltipTextColor', INI.parseRGBAColorInt, null, 'm_tooltipColorText'],
  ['TooltipHighlightColor', INI.parseRGBAColorInt, null, 'm_tooltipColorHighlight'],
  ['TooltipShadowColor', INI.parseRGBAColorInt, null, 'm_tooltipColorShadow'],
  ['TooltipBackgroundColor', INI.parseRGBAColorInt, null, 'm_tooltipColorBackground'],
  ['TooltipBorderColor', INI.parseRGBAColorInt, null, 'm_tooltipColorBorder'],
  ['TooltipWidth', INI.parsePercentToReal, null, 'm_tooltipWidth'],
  ['CursorMode', INI.parseInt, null, 'm_currentRedrawMode'],
  ['UseTooltipAltTextColor', INI.parseBool, null, 'm_useTooltipAltTextColor'],
  ['UseTooltipAltBackColor', INI.parseBool, null, 'm_useTooltipAltBackColor'],
  ['AdjustTooltipAltColor', INI.parseBool, null, 'm_adjustTooltipAltColor'],
  ['OrthoCamera', INI.parseBool, null, 'm_orthoCamera'],
  ['OrthoZoom', INI.parseReal, null, 'm_orthoZoom'],
  ['DragTolerance', INI.parseUnsignedInt, null, 'm_dragTolerance'],
  ['DragTolerance3D', INI.parseUnsignedInt, null, 'm_dragTolerance3D'],
  ['DragToleranceMS', INI.parseUnsignedInt, null, 'm_dragToleranceMS'],
]

/** INI::parseMouseCursorDefinition */
theTypeTable.MouseCursor = (ini: INI): void => {
  // read the name
  const name = ini.getNextToken()

  if (G.TheMouse) {
    const index = G.TheMouse.getCursorIndex(name)
    if (index !== Mouse_MouseCursor.INVALID_MOUSE_CURSOR) {
      const cursorInfo = G.TheMouse.m_cursorInfo[index]!
      cursorInfo.cursorName = name
      ini.initFromINI(cursorInfo, TheMouseCursorFieldParseTable)
    }
  }
}

/** INI::parseMouseDefinition */
theTypeTable.Mouse = (ini: INI): void => {
  if (G.TheMouse) ini.initFromINI(G.TheMouse, TheMouseFieldParseTable)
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
