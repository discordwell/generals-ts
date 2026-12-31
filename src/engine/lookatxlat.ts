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

// Translated to TypeScript and changed: LookAtXlat.h and LookAtXlat.cpp.

import {
  Comfort, Coord2D, G, type GameMessage, GameMessageDisposition, GameMessageTranslator, GameMessage_Type, ICoord2D, KEY_STATE_DOWN, KEY_STATE_UP, KeyDefType, LOGICFRAMES_PER_SECOND,
  LookAtTranslator_MAX_VIEW_LOCS as MAX_VIEW_LOCS, LookAtTranslator_SCROLL_NONE, LookAtTranslator_SCROLL_KEY, LookAtTranslator_SCROLL_RMB, LookAtTranslator_SCROLL_SCREENEDGE,
  MouseButtonState, Mouse_MouseCursor, ViewLocation, WinUser, format,
} from './all.ts'

const fround = Math.fround

const DIR_UP = 0
const DIR_DOWN = 1
const DIR_LEFT = 2
const DIR_RIGHT = 3

/** In the order of the four above. */
const ARROWS = [KeyDefType.KEY_UP, KeyDefType.KEY_DOWN, KeyDefType.KEY_LEFT, KeyDefType.KEY_RIGHT]

const SCROLL_AMT = 100

const edgeScrollSize = 3

const FACTOR = fround(0.01)

export const LookAtXlatFile = {
  scrollDir: [false, false, false, false],
  prevCursor: Mouse_MouseCursor.ARROW as Mouse_MouseCursor,
}

const frameTick_offset = new Coord2D()
const frameTick_vec = new Coord2D()
const frameTick_currentView = new ViewLocation()
const mouseNow_pixel = new ICoord2D()
/** The messages tell where the mouse was at the frame before. A view that turns by them in some pictures and by the mouse in others would tremble. */
function mouseNow(): ICoord2D {
  WinUser.user32!.GetCursorPos(mouseNow_pixel)
  return mouseNow_pixel
}

export class LookAtTranslator extends GameMessageTranslator {
  m_anchor: ICoord2D = new ICoord2D()
  m_originalAnchor: ICoord2D = new ICoord2D()
  m_currentPos: ICoord2D = new ICoord2D()
  m_isScrolling: boolean = false
  m_isRotating: boolean = false
  m_isPitching: boolean = false
  m_timestamp: number = 0
  m_viewLocation: ViewLocation[] = Array.from({ length: MAX_VIEW_LOCS }, () => new ViewLocation())
  m_scrollType: number = 0
  m_lastMouseMoveFrame: number = 0
  constructor() {
    super()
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
    let disp: GameMessageDisposition = GameMessageDisposition.KEEP_MESSAGE

    const t = msg.getType()
    switch (t) {
      case GameMessage_Type.MSG_RAW_KEY_DOWN:
      case GameMessage_Type.MSG_RAW_KEY_UP: {
        // get key and state from args
        const key = msg.getArgument(0).integer & 0xff
        const state = msg.getArgument(1).integer & 0xff
        const isPressed = !(state & KEY_STATE_UP)

        if (G.TheShell && G.TheShell.isShellActive()) break

        const scrollDir = LookAtXlatFile.scrollDir
        switch (key) {
          case KeyDefType.KEY_UP:
            scrollDir[DIR_UP] = isPressed
            break
          case KeyDefType.KEY_DOWN:
            scrollDir[DIR_DOWN] = isPressed
            break
          case KeyDefType.KEY_LEFT:
            scrollDir[DIR_LEFT] = isPressed
            break
          case KeyDefType.KEY_RIGHT:
            scrollDir[DIR_RIGHT] = isPressed
            break
        }

        if (G.TheInGameUI!.isSelecting() || (this.m_isScrolling && this.m_scrollType !== LookAtTranslator_SCROLL_KEY)) break

        // see if we need to start/stop scrolling
        let numDirs = 0
        for (let i = 0; i < 4; ++i) if (scrollDir[i]) numDirs++

        if (numDirs && !this.m_isScrolling) this.setScrolling(LookAtTranslator_SCROLL_KEY)
        else if (!numDirs && this.m_isScrolling) this.stopScrolling()
        break
      }

      case GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_DOWN: {
        this.m_lastMouseMoveFrame = G.TheGameLogic!.getFrame()

        this.m_anchor.set(msg.getArgument(0).pixel)
        this.m_currentPos.set(msg.getArgument(0).pixel)

        if (!G.TheInGameUI!.isSelecting() && !this.m_isScrolling) this.setScrolling(LookAtTranslator_SCROLL_RMB)
        break
      }

      case GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_UP: {
        this.m_lastMouseMoveFrame = G.TheGameLogic!.getFrame()

        if (this.m_scrollType === LookAtTranslator_SCROLL_RMB) this.stopScrolling()
        break
      }

      case GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_BUTTON_DOWN: {
        this.m_lastMouseMoveFrame = G.TheGameLogic!.getFrame()

        this.m_isRotating = true
        this.m_anchor.set(msg.getArgument(0).pixel)
        this.m_originalAnchor.set(msg.getArgument(0).pixel)
        this.m_currentPos.set(msg.getArgument(0).pixel)
        this.m_timestamp = G.TheGameClient!.getFrame()
        break
      }

      case GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_BUTTON_UP: {
        this.m_lastMouseMoveFrame = G.TheGameLogic!.getFrame()

        const CLICK_DURATION = 5
        const PIXEL_OFFSET = 5

        this.m_isRotating = false
        let dx = (this.m_currentPos.x - this.m_originalAnchor.x) | 0
        if (dx < 0) dx = -dx
        // Only dx gets its sign taken away: against the unsigned PIXEL_OFFSET each step upwards counts as a long way.
        const dy = (this.m_currentPos.y - this.m_originalAnchor.y) | 0
        const didMove = dx >>> 0 > PIXEL_OFFSET || dy >>> 0 > PIXEL_OFFSET
        // if middle button is "clicked", reset to "home" orientation
        if (!didMove && (G.TheGameClient!.getFrame() - this.m_timestamp) >>> 0 < CLICK_DURATION) {
          G.TheTacticalView!.setAngleAndPitchToDefault()
          G.TheTacticalView!.setZoomToDefault()
        }

        break
      }

      case GameMessage_Type.MSG_RAW_MOUSE_POSITION: {
        const pixel = msg.getArgument(0).pixel
        if (this.m_currentPos.x !== pixel.x || this.m_currentPos.y !== pixel.y) this.m_lastMouseMoveFrame = G.TheGameLogic!.getFrame()

        this.m_currentPos.set(pixel)

        const height = G.TheDisplay!.getHeight()
        const width = G.TheDisplay!.getWidth()

        if (!G.TheInGameUI!.getInputEnabled()) {
          // We don't care how we're scrolling, just stop.
          if (this.m_isScrolling) this.stopScrolling()
          break
        }

        if (!G.TheWritableGlobalData!.m_windowed) {
          const x = this.m_currentPos.x
          const y = this.m_currentPos.y
          if (this.m_isScrolling) {
            if (
              this.m_scrollType === LookAtTranslator_SCROLL_SCREENEDGE &&
              (!Comfort.m_edgeScroll || (x >= edgeScrollSize && y >= edgeScrollSize && y >>> 0 < (height - edgeScrollSize) >>> 0 && x >>> 0 < (width - edgeScrollSize) >>> 0))
            ) {
              this.stopScrolling()
            }
          } else {
            if (Comfort.m_edgeScroll && (x < edgeScrollSize || y < edgeScrollSize || y >>> 0 >= (height - edgeScrollSize) >>> 0 || x >>> 0 >= (width - edgeScrollSize) >>> 0)) {
              this.setScrolling(LookAtTranslator_SCROLL_SCREENEDGE)
            }
          }
        }

        // rotate the view
        if (this.m_isRotating) this.rotateTo(G.TheFramePacer!.m_between ? mouseNow() : pixel)

        // rotate the view up/down
        if (this.m_isPitching) {
          const angle = fround(FACTOR * fround((this.m_currentPos.y - this.m_anchor.y) | 0))

          G.TheTacticalView!.setPitch(fround(G.TheTacticalView!.getPitch() + angle))
          this.m_anchor.set(pixel)
        }

        break
      }

      case GameMessage_Type.MSG_RAW_MOUSE_WHEEL: {
        this.m_lastMouseMoveFrame = G.TheGameLogic!.getFrame()

        let spin = msg.getArgument(1).integer
        const step = G.TheTacticalView!.getWheelStep()

        if (spin > 0) for (; spin > 0; spin--) G.TheTacticalView!.zoomBy(-step)
        else for (; spin < 0; spin++) G.TheTacticalView!.zoomBy(step)
        if (Comfort.m_wheelSteps > 0) break
      }
      // The C++ has no break here: the wheel ends the scrolling too.
      case GameMessage_Type.MSG_META_OPTIONS: {
        // stop the scrolling
        this.stopScrolling()
        // let the message drop through, cause we need to process this message for
        // selection as well.
        break
      }

      case GameMessage_Type.MSG_FRAME_TICK:
        this.frameTick()
        break

      case GameMessage_Type.MSG_META_SAVE_VIEW1:
      case GameMessage_Type.MSG_META_SAVE_VIEW2:
      case GameMessage_Type.MSG_META_SAVE_VIEW3:
      case GameMessage_Type.MSG_META_SAVE_VIEW4:
      case GameMessage_Type.MSG_META_SAVE_VIEW5:
      case GameMessage_Type.MSG_META_SAVE_VIEW6:
      case GameMessage_Type.MSG_META_SAVE_VIEW7:
      case GameMessage_Type.MSG_META_SAVE_VIEW8: {
        const slot = t - GameMessage_Type.MSG_META_SAVE_VIEW1 + 1
        if (slot > 0 && slot <= MAX_VIEW_LOCS) {
          G.TheTacticalView!.getLocation(this.m_viewLocation[slot - 1]!)
          G.TheInGameUI!.message(format(G.TheGameText!.fetch('GUI:BookmarkXSet'), slot))
        }
        disp = GameMessageDisposition.DESTROY_MESSAGE
        break
      }

      case GameMessage_Type.MSG_META_VIEW_VIEW1:
      case GameMessage_Type.MSG_META_VIEW_VIEW2:
      case GameMessage_Type.MSG_META_VIEW_VIEW3:
      case GameMessage_Type.MSG_META_VIEW_VIEW4:
      case GameMessage_Type.MSG_META_VIEW_VIEW5:
      case GameMessage_Type.MSG_META_VIEW_VIEW6:
      case GameMessage_Type.MSG_META_VIEW_VIEW7:
      case GameMessage_Type.MSG_META_VIEW_VIEW8: {
        const slot = t - GameMessage_Type.MSG_META_VIEW_VIEW1 + 1
        // repair: not in a film. Its camera stands still from then on, and one that looks over the horizon has no place at all any more, until the next map.
        if (slot > 0 && slot <= MAX_VIEW_LOCS && G.TheInGameUI!.getInputEnabled()) G.TheTacticalView!.setLocation(this.m_viewLocation[slot - 1]!)
        disp = GameMessageDisposition.DESTROY_MESSAGE
        break
      }
    }

    return disp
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

  private rotateTo(pixel: ICoord2D): void {
    const angle = fround(FACTOR * fround((pixel.x - this.m_anchor.x) | 0))

    G.TheTacticalView!.setAngle(fround(G.TheTacticalView!.getAngle() + angle))
    this.m_anchor.set(pixel)
  }

  /** For the pictures between two frames of the logic. */
  rotateBetween(): void {
    if (this.m_isRotating && G.TheInGameUI!.getInputEnabled()) this.rotateTo(mouseNow())
  }

  /** The first part of frameTick, also for the pictures between two frames of the logic. */
  scroll(): void {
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
      const fpsRatio = G.TheFramePacer!.getCameraFpsRatio()
      const horizontal = fround(TheGlobalData.m_horizontalScrollSpeedFactor * fpsRatio)
      const vertical = fround(TheGlobalData.m_verticalScrollSpeedFactor * fpsRatio)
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
  }

  /**
   * Repair: a window can use up the message that a key or a button has gone up, as the line for the name of a saved game does. In the original the view goes on turning then, and scrolls to the
   * end of the map with the next key, whatever that is. SelectionTranslator uses up the end of a right click that takes back a command, and ends the scrolling before this translator has begun it
   * when the click is shorter than a frame, as a tap is.
   */
  private letGo(): void {
    const { scrollDir } = LookAtXlatFile
    for (let i = 0; i < 4; i++) if (scrollDir[i] && !G.TheKeyboard!.getKeyStateBit(ARROWS[i]!, KEY_STATE_DOWN)) scrollDir[i] = false
    if (this.m_isScrolling && this.m_scrollType === LookAtTranslator_SCROLL_KEY && !scrollDir.includes(true)) this.stopScrolling()
    if (this.m_isRotating && G.TheMouse!.getMouseStatus().middleState === MouseButtonState.MBS_Up) this.m_isRotating = false
    if (this.m_isScrolling && this.m_scrollType === LookAtTranslator_SCROLL_RMB && G.TheMouse!.getMouseStatus().rightState === MouseButtonState.MBS_Up) this.stopScrolling()
  }

  /** The case MSG_FRAME_TICK of translateGameMessage. */
  frameTick(): void {
    this.letGo()
    if (!G.TheFramePacer!.movesCamera()) this.scroll()

    if (G.TheWritableGlobalData!.m_saveCameraInReplay && (G.TheGameLogic!.isInSinglePlayerGame() || G.TheGameLogic!.isInSkirmishGame())) {
      const currentView = frameTick_currentView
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
