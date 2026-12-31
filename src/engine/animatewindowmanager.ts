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

// Translated to TypeScript and changed: AnimateWindowManager.cpp and AnimateWindowManager.h.

import {
  AnimTypes, Coord2D, type GameWindow, ICoord2D, type ProcessAnimateWindow, ProcessAnimateWindowSlideFromBottom, ProcessAnimateWindowSlideFromBottomTimed,
  ProcessAnimateWindowSlideFromLeft, ProcessAnimateWindowSlideFromRight, ProcessAnimateWindowSlideFromRightFast, ProcessAnimateWindowSlideFromTop, ProcessAnimateWindowSlideFromTopFast,
  ProcessAnimateWindowSpiral, SubsystemInterface,
} from './all.ts'

export class AnimateWindow {
  /** Holds the delay time in which the animation will start (in milliseconds) */
  m_delay: number = 0
  /** Holds the starting position of the animation (usually is also the end position of the animation when the animation is reversed) */
  m_startPos: ICoord2D = new ICoord2D()
  /** Holds the target End Position (usually is the same as the rest position) */
  m_endPos: ICoord2D = new ICoord2D()
  m_curPos: ICoord2D = new ICoord2D()
  /** When the Manager Resets, It sets the window's position to this position */
  m_restPos: ICoord2D = new ICoord2D()
  /** the window that this animation is happening on */
  m_win: GameWindow | null = null
  m_vel: Coord2D = new Coord2D()
  /** time we started the time-based anim */
  m_startTime: number = 0
  /** time we should end the time-based anim */
  m_endTime: number = 0
  m_animType: AnimTypes = AnimTypes.WIN_ANIMATION_NONE
  /** Flag to tell the manager if we need to finish before it's done with it's animation */
  m_needsToFinish: boolean = false
  m_isFinished: boolean = false

  destroy(): void {
    this.m_win = null
  }

  setAnimData(startPos: ICoord2D, endPos: ICoord2D, curPos: ICoord2D, restPos: ICoord2D, vel: Coord2D, startTime: number, endTime: number): void {
    this.m_startPos.set(startPos)
    this.m_endPos.set(endPos)
    this.m_curPos.set(curPos)
    this.m_restPos.set(restPos)
    this.m_vel.set(vel)
    this.m_startTime = startTime
    this.m_endTime = endTime
  }

  // The C++ hands out copies of the positions and of the velocity. Whoever changes one of them makes the copy.
  getStartPos(): ICoord2D { return this.m_startPos }
  getCurPos(): ICoord2D { return this.m_curPos }
  getEndPos(): ICoord2D { return this.m_endPos }
  getRestPos(): ICoord2D { return this.m_restPos }
  getGameWindow(): GameWindow | null { return this.m_win }
  getAnimType(): AnimTypes { return this.m_animType }
  getDelay(): number { return this.m_delay }
  getVel(): Coord2D { return this.m_vel }
  getStartTime(): number { return this.m_startTime }
  getEndTime(): number { return this.m_endTime }

  setStartPos(startPos: ICoord2D): void { this.m_startPos.set(startPos) }
  setCurPos(curPos: ICoord2D): void { this.m_curPos.set(curPos) }
  setEndPos(endPos: ICoord2D): void { this.m_endPos.set(endPos) }
  setRestPos(restPos: ICoord2D): void { this.m_restPos.set(restPos) }
  setGameWindow(win: GameWindow | null): void { this.m_win = win }
  setAnimType(animType: AnimTypes): void { this.m_animType = animType }
  setDelay(delay: number): void { this.m_delay = delay }
  setVel(vel: Coord2D): void { this.m_vel.set(vel) }
  setStartTime(t: number): void { this.m_startTime = t }
  setEndTime(t: number): void { this.m_endTime = t }

  setFinished(finished: boolean): void { this.m_isFinished = finished }
  isFinished(): boolean { return this.m_isFinished }
  setNeedsToFinish(needsToFinish: boolean): void { this.m_needsToFinish = needsToFinish }
  needsToFinish(): boolean { return this.m_needsToFinish }
}

function clearWinList(winList: AnimateWindow[]): void {
  while (winList.length) winList.shift()!.destroy()
}

/** Needs TheDisplay: the constructor of ProcessAnimateWindowSpiral asks for its width. */
export class AnimateWindowManager extends SubsystemInterface {
  /** A list of AnimationWindows that we don't care if their finished animating */
  m_winList: AnimateWindow[] = []
  /** A list of AnimationWindows that we do care about */
  m_winMustFinishList: AnimateWindow[] = []
  /** If we're done animating all our monitored windows, then this will be false */
  m_needsUpdate: boolean = false
  /** Are we in a reverse state? */
  m_reverse: boolean = false
  m_slideFromRight: ProcessAnimateWindowSlideFromRight | null = new ProcessAnimateWindowSlideFromRight()
  m_slideFromRightFast: ProcessAnimateWindowSlideFromRightFast = new ProcessAnimateWindowSlideFromRightFast()
  m_slideFromLeft: ProcessAnimateWindowSlideFromLeft = new ProcessAnimateWindowSlideFromLeft()
  m_slideFromTop: ProcessAnimateWindowSlideFromTop = new ProcessAnimateWindowSlideFromTop()
  m_slideFromTopFast: ProcessAnimateWindowSlideFromTopFast = new ProcessAnimateWindowSlideFromTopFast()
  m_slideFromBottom: ProcessAnimateWindowSlideFromBottom = new ProcessAnimateWindowSlideFromBottom()
  m_spiral: ProcessAnimateWindowSpiral = new ProcessAnimateWindowSpiral()
  /** in a time-based fashion */
  m_slideFromBottomTimed: ProcessAnimateWindowSlideFromBottomTimed = new ProcessAnimateWindowSlideFromBottomTimed()

  override destroy(): void {
    this.m_slideFromRight?.destroy()
    this.m_slideFromRightFast.destroy()
    this.m_slideFromLeft.destroy()
    this.m_slideFromTop.destroy()
    this.m_slideFromTopFast.destroy()
    this.m_slideFromBottom.destroy()
    this.m_spiral.destroy()
    this.m_slideFromBottomTimed.destroy()

    this.m_slideFromRight = null
    this.resetToRestPosition()
    clearWinList(this.m_winList)
    clearWinList(this.m_winMustFinishList)
    super.destroy()
  }

  override init(): void {
    clearWinList(this.m_winList)
    clearWinList(this.m_winMustFinishList)
    this.m_needsUpdate = false
    this.m_reverse = false
  }

  override reset(): void {
    this.resetToRestPosition()
    clearWinList(this.m_winList)
    clearWinList(this.m_winMustFinishList)
    this.m_needsUpdate = false
    this.m_reverse = false
  }

  override update(): void {
    // if we need to update the windows that need to finish, update that list
    if (this.m_needsUpdate) {
      this.m_needsUpdate = false

      for (const animWin of this.m_winMustFinishList) {
        const processAnim = this.getProcessAnimate(animWin.getAnimType())
        if (processAnim) {
          if (this.m_reverse) {
            if (!processAnim.reverseAnimateWindow(animWin)) this.m_needsUpdate = true
          } else {
            if (!processAnim.updateAnimateWindow(animWin)) this.m_needsUpdate = true
          }
        }
      }
    }

    for (const animWin of this.m_winList) {
      const processAnim = this.getProcessAnimate(animWin.getAnimType())
      if (this.m_reverse) {
        if (processAnim) processAnim.reverseAnimateWindow(animWin)
      } else {
        if (processAnim) processAnim.updateAnimateWindow(animWin)
      }
    }
  }

  /** Registers a new window to animate. */
  registerGameWindow(win: GameWindow | null, animType: AnimTypes, needsToFinish: boolean, ms = 0, delayMs = 0): void {
    if (!win) return
    if (animType <= AnimTypes.WIN_ANIMATION_NONE || animType >= AnimTypes.WIN_ANIMATION_COUNT) return

    // Create a new AnimateWindow class and fill in it's data.
    const animWin = new AnimateWindow()
    animWin.setGameWindow(win)
    animWin.setAnimType(animType)
    animWin.setNeedsToFinish(needsToFinish)
    animWin.setDelay(delayMs)

    // Run the window through the processAnim's init function.
    const processAnim = this.getProcessAnimate(animType)
    if (processAnim) {
      processAnim.setMaxDuration(ms)
      processAnim.initAnimateWindow(animWin)
    }

    // Add the Window to the proper list
    if (needsToFinish) {
      this.m_winMustFinishList.push(animWin)
      this.m_needsUpdate = true
    } else {
      this.m_winList.push(animWin)
    }
  }

  /** returns the process for the kind of animation we need. */
  getProcessAnimate(animType: AnimTypes): ProcessAnimateWindow | null {
    switch (animType) {
      case AnimTypes.WIN_ANIMATION_SLIDE_RIGHT:
        return this.m_slideFromRight
      case AnimTypes.WIN_ANIMATION_SLIDE_RIGHT_FAST:
        return this.m_slideFromRightFast
      case AnimTypes.WIN_ANIMATION_SLIDE_LEFT:
        return this.m_slideFromLeft
      case AnimTypes.WIN_ANIMATION_SLIDE_TOP:
        return this.m_slideFromTop
      case AnimTypes.WIN_ANIMATION_SLIDE_BOTTOM:
        return this.m_slideFromBottom
      case AnimTypes.WIN_ANIMATION_SPIRAL:
        return this.m_spiral
      case AnimTypes.WIN_ANIMATION_SLIDE_BOTTOM_TIMED:
        return this.m_slideFromBottomTimed
      case AnimTypes.WIN_ANIMATION_SLIDE_TOP_FAST:
        return this.m_slideFromTopFast
      default:
        return null
    }
  }

  /** tell each animation type to setup the windows to run in reverse */
  reverseAnimateWindow(): void {
    this.m_reverse = true
    this.m_needsUpdate = true

    let maxDelay = 0
    for (const animWin of this.m_winMustFinishList) {
      if (animWin.getDelay() > maxDelay) maxDelay = animWin.getDelay()
    }

    for (const animWin of this.m_winMustFinishList) {
      // Run the window through the processAnim's init function.
      const processAnim = this.getProcessAnimate(animWin.getAnimType())
      if (processAnim) processAnim.initReverseAnimateWindow(animWin, maxDelay)
      animWin.setFinished(false)
    }

    for (const animWin of this.m_winList) {
      const processAnim = this.getProcessAnimate(animWin.getAnimType())
      if (processAnim) processAnim.initReverseAnimateWindow(animWin)
      animWin.setFinished(false)
    }
  }

  /** Reset all windows to their rest position */
  resetToRestPosition(): void {
    this.m_reverse = true
    this.m_needsUpdate = true

    for (const animWin of this.m_winMustFinishList) {
      const restPos = animWin.getRestPos()
      const win = animWin.getGameWindow()
      if (win) win.winSetPosition(restPos.x, restPos.y)
    }
    for (const animWin of this.m_winList) {
      const restPos = animWin.getRestPos()
      const win = animWin.getGameWindow()
      if (win) win.winSetPosition(restPos.x, restPos.y)
    }
  }

  /** Are all the animations that need to be finished, finished? */
  isFinished(): boolean { return !this.m_needsUpdate }
  /** Returns whether or not we're in our reversed state. */
  isReversed(): boolean { return this.m_reverse }
  isEmpty(): boolean { return this.m_winList.length === 0 && this.m_winMustFinishList.length === 0 }
}
