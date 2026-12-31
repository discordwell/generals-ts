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

// Translated in part to TypeScript and changed: LookAtXlat.h and LookAtXlat.cpp. What the mouse and the keys do is not translated yet.

import {
  Coord2D, DrawableID, G, type GameMessage, GameMessageDisposition, GameMessageTranslator, GameMessage_Type, ICoord2D, LOGICFRAMES_PER_SECOND, LookAtTranslator_SCROLL_NONE,
  LookAtTranslator_SCROLL_KEY, LookAtTranslator_SCROLL_RMB, LookAtTranslator_SCROLL_SCREENEDGE, Mouse_MouseCursor, ViewLocation, untranslated,
} from './all.ts'

const fround = Math.fround

const DIR_UP = 0
const DIR_DOWN = 1
const DIR_LEFT = 2
const DIR_RIGHT = 3

const SCROLL_AMT = 100

const edgeScrollSize = 3

export const LookAtXlatFile = {
  scrollDir: [false, false, false, false],
  prevCursor: Mouse_MouseCursor.ARROW as Mouse_MouseCursor,
}

const frameTick_offset = new Coord2D()
const frameTick_vec = new Coord2D()

/** The other cases of the C++'s switch. */
const untranslatedMessages: ReadonlySet<GameMessage_Type> = new Set([
  GameMessage_Type.MSG_RAW_KEY_DOWN, GameMessage_Type.MSG_RAW_KEY_UP, GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_DOWN, GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_UP,
  GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_BUTTON_DOWN, GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_BUTTON_UP, GameMessage_Type.MSG_RAW_MOUSE_POSITION, GameMessage_Type.MSG_RAW_MOUSE_WHEEL,
  GameMessage_Type.MSG_META_OPTIONS, GameMessage_Type.MSG_META_SAVE_VIEW1, GameMessage_Type.MSG_META_SAVE_VIEW2, GameMessage_Type.MSG_META_SAVE_VIEW3, GameMessage_Type.MSG_META_SAVE_VIEW4,
  GameMessage_Type.MSG_META_SAVE_VIEW5, GameMessage_Type.MSG_META_SAVE_VIEW6, GameMessage_Type.MSG_META_SAVE_VIEW7, GameMessage_Type.MSG_META_SAVE_VIEW8,
  GameMessage_Type.MSG_META_VIEW_VIEW1, GameMessage_Type.MSG_META_VIEW_VIEW2, GameMessage_Type.MSG_META_VIEW_VIEW3, GameMessage_Type.MSG_META_VIEW_VIEW4,
  GameMessage_Type.MSG_META_VIEW_VIEW5, GameMessage_Type.MSG_META_VIEW_VIEW6, GameMessage_Type.MSG_META_VIEW_VIEW7, GameMessage_Type.MSG_META_VIEW_VIEW8,
])

export class LookAtTranslator extends GameMessageTranslator {
  m_anchor: ICoord2D = new ICoord2D()
  m_originalAnchor: ICoord2D = new ICoord2D()
  m_currentPos: ICoord2D = new ICoord2D()
  m_isScrolling: boolean = false
  m_isRotating: boolean = false
  m_isPitching: boolean = false
  m_isChangingFOV: boolean = false
  m_timestamp: number = 0
  m_lastPlaneID: DrawableID = 0 as DrawableID
  m_viewLocation: ViewLocation[] = Array.from({ length: 8 }, () => new ViewLocation())
  m_scrollType: number = 0
  m_lastMouseMoveFrame: number = 0
  constructor() {
    super()
    this.m_lastPlaneID = DrawableID.INVALID_DRAWABLE_ID
    this.m_scrollType = LookAtTranslator_SCROLL_NONE

    G.TheLookAtTranslator = this
  }
  override destroy(): void {
    if (G.TheLookAtTranslator === this) G.TheLookAtTranslator = null
    super.destroy()
  }
  /**
   * The LookAt Translator is responsible for camera movements. It is directly responsible for
   * right mouse button scrolling, and CTRL-<F key> bookmarking. It also responds to certain
   * LOOKAT message on the message stream.
   */
  override translateGameMessage(msg: GameMessage): GameMessageDisposition {
    const t = msg.getType()
    if (t === GameMessage_Type.MSG_FRAME_TICK) {
      this.frameTick()
    } else if (untranslatedMessages.has(t)) return untranslated('LookAtTranslator::translateGameMessage, mouse and keys')

    return GameMessageDisposition.KEEP_MESSAGE
  }
  getRMBScrollAnchor(): ICoord2D | null {
    if (this.m_isScrolling && this.m_scrollType === LookAtTranslator_SCROLL_RMB) return this.m_anchor
    return null
  }
  hasMouseMovedRecently(): boolean {
    if (this.m_lastMouseMoveFrame > G.TheGameLogic!.getFrame()) this.m_lastMouseMoveFrame = 0 // reset for new game

    if ((this.m_lastMouseMoveFrame + LOGICFRAMES_PER_SECOND) >>> 0 < G.TheGameLogic!.getFrame()) return false

    return true
  }
  setCurrentPos(pos: ICoord2D): void { this.m_currentPos.set(pos) }
  resetModes(): void {
    this.m_isScrolling = false
    this.m_isRotating = false
    this.m_isPitching = false
    this.m_isChangingFOV = false
  }
  setScrolling(arg0: number): void {
    if (!G.TheInGameUI!.getInputEnabled()) return

    LookAtXlatFile.prevCursor = G.TheMouse!.getMouseCursor()
    this.m_isScrolling = true
    G.TheInGameUI!.setScrolling(true)
    G.TheTacticalView!.setMouseLock(true)
    this.m_scrollType = arg0
    if (G.TheStatsCollector) G.TheStatsCollector.startScrollTime()
  }
  stopScrolling(): void {
    this.m_isScrolling = false
    G.TheInGameUI!.setScrolling(false)
    G.TheTacticalView!.setMouseLock(false)
    G.TheMouse!.setCursor(LookAtXlatFile.prevCursor)
    this.m_scrollType = LookAtTranslator_SCROLL_NONE

    // if we have a stats collectore increment the stats
    if (G.TheStatsCollector) G.TheStatsCollector.endScrollTime()
  }

  /** The case MSG_FRAME_TICK of translateGameMessage. */
  frameTick(): void {
    const offset = frameTick_offset
    offset.x = 0
    offset.y = 0
    const TheGlobalData = G.TheWritableGlobalData!

    // If we've been forced to stop scrolling (script action?) then stop
    if (this.m_isScrolling && !G.TheInGameUI!.isScrolling()) {
      G.TheInGameUI!.setScrollAmount(offset)
      this.stopScrolling()
    } else if (this.m_isScrolling) {
      // scroll the view
      const horizontal = TheGlobalData.m_horizontalScrollSpeedFactor
      const vertical = TheGlobalData.m_verticalScrollSpeedFactor
      const factor = TheGlobalData.m_keyboardScrollFactor
      switch (this.m_scrollType) {
        case LookAtTranslator_SCROLL_RMB: {
          if (G.TheInGameUI!.shouldMoveRMBScrollAnchor()) {
            const maxX = G.TheDisplay!.getWidth() >>> 1
            const maxY = G.TheDisplay!.getHeight() >>> 1

            if (this.m_currentPos.x + maxX < this.m_anchor.x) this.m_anchor.x = this.m_currentPos.x + maxX
            else if (this.m_currentPos.x - maxX > this.m_anchor.x) this.m_anchor.x = this.m_currentPos.x - maxX

            if (this.m_currentPos.y + maxY < this.m_anchor.y) this.m_anchor.y = this.m_currentPos.y + maxY
            else if (this.m_currentPos.y - maxY > this.m_anchor.y) this.m_anchor.y = this.m_currentPos.y - maxY
          }

          offset.x = fround(horizontal * fround(this.m_currentPos.x - this.m_anchor.x))
          offset.y = fround(vertical * fround(this.m_currentPos.y - this.m_anchor.y))
          const vec = frameTick_vec.set(offset)
          vec.normalize()
          // Add in the window scroll amount as the minimum.
          offset.x = fround(offset.x + fround(fround(horizontal * vec.x) * fround(factor * factor)))
          offset.y = fround(offset.y + fround(fround(vertical * vec.y) * fround(factor * factor)))
          break
        }
        case LookAtTranslator_SCROLL_KEY: {
          const scrollDir = LookAtXlatFile.scrollDir
          if (scrollDir[DIR_UP]) offset.y = fround(offset.y - fround(fround(vertical * SCROLL_AMT) * factor))
          if (scrollDir[DIR_DOWN]) offset.y = fround(offset.y + fround(fround(vertical * SCROLL_AMT) * factor))
          if (scrollDir[DIR_LEFT]) offset.x = fround(offset.x - fround(fround(horizontal * SCROLL_AMT) * factor))
          if (scrollDir[DIR_RIGHT]) offset.x = fround(offset.x + fround(fround(horizontal * SCROLL_AMT) * factor))
          break
        }
        case LookAtTranslator_SCROLL_SCREENEDGE: {
          const height = G.TheDisplay!.getHeight()
          const width = G.TheDisplay!.getWidth()
          if (this.m_currentPos.y < edgeScrollSize) offset.y = fround(offset.y - fround(fround(vertical * SCROLL_AMT) * factor))
          if (this.m_currentPos.y >>> 0 >= (height - edgeScrollSize) >>> 0) offset.y = fround(offset.y + fround(fround(vertical * SCROLL_AMT) * factor))
          if (this.m_currentPos.x < edgeScrollSize) offset.x = fround(offset.x - fround(fround(horizontal * SCROLL_AMT) * factor))
          if (this.m_currentPos.x >>> 0 >= (width - edgeScrollSize) >>> 0) offset.x = fround(offset.x + fround(fround(horizontal * SCROLL_AMT) * factor))
          break
        }
      }

      G.TheInGameUI!.setScrollAmount(offset)
      G.TheTacticalView!.scrollBy(offset)
    } // not scrolling so reset amount
    else G.TheInGameUI!.setScrollAmount(offset)

    if (TheGlobalData.m_saveCameraInReplay && (G.TheGameLogic!.isInSinglePlayerGame() || G.TheGameLogic!.isInSkirmishGame())) {
      const currentView = new ViewLocation()
      G.TheTacticalView!.getLocation(currentView)
      const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_SET_REPLAY_CAMERA)
      msg.appendLocationArgument(currentView.m_pos)
      msg.appendRealArgument(currentView.m_angle)
      msg.appendRealArgument(currentView.m_pitch)
      msg.appendRealArgument(currentView.m_zoom)
      msg.appendIntegerArgument(G.TheMouse!.getMouseCursor())
      msg.appendPixelArgument(this.m_currentPos)
    }
  }
}
