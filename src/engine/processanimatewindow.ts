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

// Translated to TypeScript and changed: ProcessAnimateWindow.cpp and ProcessAnimateWindow.h.
//
// Each call of updateAnimateWindow and reverseAnimateWindow is one step of a window, and a window stands on whole pixels, as in Electronic Arts' code.
// The reference keeps fractions of a pixel, multiplies a step by the time that has passed since the last one and scales the steps with the size of the display.

import { type AnimateWindow, Clock, Coord2D, Cos, G, type GameWindow, ICoord2D, ref, Sin, toInt } from './all.ts'

const fround = Math.fround

/** Of the functions that run each frame. */
const s_curPos = new ICoord2D()
const s_vel = new Coord2D()
const s_size = new ICoord2D()

const s_x = ref(0)
const s_y = ref(0)
/** win->winGetPosition( &pos.x, &pos.y ) */
function getPosition(win: GameWindow, pos: ICoord2D): void {
  win.winGetPosition(s_x, s_y)
  pos.set_Int_Int(s_x.value, s_y.value)
}
/** win->winGetSize( &size.x, &size.y ) */
function getSize(win: GameWindow, size: ICoord2D): void {
  win.winGetSize(s_x, s_y)
  size.set_Int_Int(s_x.value, s_y.value)
}

export abstract class ProcessAnimateWindow {
  destroy(): void {}

  abstract initAnimateWindow(animWin: AnimateWindow | null): void
  abstract initReverseAnimateWindow(animWin: AnimateWindow | null, maxDelay?: number): void
  abstract updateAnimateWindow(animWin: AnimateWindow | null): boolean
  abstract reverseAnimateWindow(animWin: AnimateWindow | null): boolean
  setMaxDuration(maxDuration: number): void {}
}

export class ProcessAnimateWindowSlideFromRight extends ProcessAnimateWindow {
  /** top speed windows travel in x and y */
  m_maxVel: Coord2D = new Coord2D()
  /** when windows get this close to their resting positions they start to slow down */
  m_slowDownThreshold: number = 0
  /** how fast the windows slow down (smaller slows quicker) */
  m_slowDownRatio: number = 0
  /** how fast the windows speed up */
  m_speedUpRatio: number = 0

  constructor() {
    super()
    this.m_maxVel.y = 0
    this.m_slowDownRatio = fround(0.67)
    this.m_speedUpRatio = fround(2 - this.m_slowDownRatio)
  }

  override initReverseAnimateWindow(animWin: AnimateWindow | null, maxDelay = 0): void {
    if (!animWin) return
    if (animWin.getDelay() > 0) animWin.setStartTime((Clock.timeGetTime() + (maxDelay - animWin.getDelay())) >>> 0)
    const vel = s_vel.set(animWin.getVel())
    vel.x = fround(vel.x * -1)
    vel.y = fround(vel.y * -1)
    animWin.setVel(vel)
    animWin.setFinished(false)
  }

  override initAnimateWindow(animWin: AnimateWindow | null): void {
    const restPos = new ICoord2D()
    const startPos = new ICoord2D()
    const curPos = new ICoord2D()
    const endPos = new ICoord2D()
    const vel = new Coord2D()
    if (!animWin) return
    animWin.setFinished(false)
    const win = animWin.getGameWindow()
    if (!win) return
    getPosition(win, restPos)
    endPos.x = restPos.x
    endPos.y = restPos.y
    const travelDistance = G.TheDisplay!.getWidth()
    startPos.x = curPos.x = (restPos.x + travelDistance) | 0
    startPos.y = curPos.y = restPos.y
    win.winSetPosition(startPos.x, startPos.y)
    // The way is as long as the screen is wide. The original has the same speed on each, so that a window takes its time on a large one.
    const scale = fround(G.TheDisplay!.getWidth() / 800)
    this.m_maxVel.x = fround(-40 * scale)
    this.m_slowDownThreshold = toInt(fround(80 * scale))
    vel.x = this.m_maxVel.x
    vel.y = 0
    animWin.setAnimData(startPos, endPos, curPos, restPos, vel, (Clock.timeGetTime() + animWin.getDelay()) >>> 0, 0)
  }

  override updateAnimateWindow(animWin: AnimateWindow | null): boolean {
    if (!animWin) return true
    if (animWin.isFinished()) return true
    if (Clock.timeGetTime() < animWin.getStartTime()) return false
    const win = animWin.getGameWindow()
    if (!win) return true
    const curPos = s_curPos.set(animWin.getCurPos())
    const endPos = animWin.getEndPos()
    const vel = s_vel.set(animWin.getVel())
    curPos.x = (curPos.x + toInt(vel.x)) | 0
    if (curPos.x < endPos.x) {
      // The original does not move the window there: it stops short of its place.
      curPos.x = endPos.x
      win.winSetPosition(curPos.x, curPos.y)
      animWin.setFinished(true)
      return true
    }
    win.winSetPosition(curPos.x, curPos.y)
    animWin.setCurPos(curPos)
    if (curPos.x - endPos.x <= this.m_slowDownThreshold) vel.x = fround(vel.x * this.m_slowDownRatio)
    if (vel.x >= -1) vel.x = -1
    animWin.setVel(vel)
    return false
  }

  override reverseAnimateWindow(animWin: AnimateWindow | null): boolean {
    if (!animWin) return true
    if (animWin.isFinished()) return true
    if (Clock.timeGetTime() < animWin.getStartTime()) return false
    const win = animWin.getGameWindow()
    if (!win) return true
    const curPos = s_curPos.set(animWin.getCurPos())
    const startPos = animWin.getStartPos()
    const vel = s_vel.set(animWin.getVel())
    curPos.x = (curPos.x + toInt(vel.x)) | 0
    if (curPos.x > startPos.x) {
      curPos.x = startPos.x
      animWin.setFinished(true)
      win.winSetPosition(curPos.x, curPos.y)
      return true
    }
    win.winSetPosition(curPos.x, curPos.y)
    animWin.setCurPos(curPos)
    const endPos = animWin.getEndPos()
    if (curPos.x - endPos.x <= this.m_slowDownThreshold) {
      vel.x = fround(vel.x * this.m_speedUpRatio)
    } else {
      vel.x = -this.m_maxVel.x
    }
    if (vel.x > -this.m_maxVel.x) vel.x = -this.m_maxVel.x
    animWin.setVel(vel)
    return false
  }
}

export class ProcessAnimateWindowSlideFromLeft extends ProcessAnimateWindow {
  /** top speed windows travel in x and y */
  m_maxVel: Coord2D = new Coord2D()
  /** when windows get this close to their resting positions they start to slow down */
  m_slowDownThreshold: number = 0
  /** how fast the windows slow down (smaller slows quicker) */
  m_slowDownRatio: number = 0
  /** how fast the windows speed up */
  m_speedUpRatio: number = 0

  constructor() {
    super()
    this.m_maxVel.y = 0
    this.m_slowDownRatio = fround(0.67)
    this.m_speedUpRatio = fround(2 - this.m_slowDownRatio)
  }

  override initReverseAnimateWindow(animWin: AnimateWindow | null, maxDelay = 0): void {
    if (!animWin) return
    if (animWin.getDelay() > 0) animWin.setStartTime((Clock.timeGetTime() + (maxDelay - animWin.getDelay())) >>> 0)
    const vel = s_vel.set(animWin.getVel())
    vel.x = fround(vel.x * -1)
    vel.y = fround(vel.y * -1)
    animWin.setVel(vel)
  }

  override initAnimateWindow(animWin: AnimateWindow | null): void {
    const restPos = new ICoord2D()
    const startPos = new ICoord2D()
    const curPos = new ICoord2D()
    const endPos = new ICoord2D()
    const vel = new Coord2D()
    if (!animWin) return
    const win = animWin.getGameWindow()
    if (!win) return
    getPosition(win, restPos)
    endPos.x = restPos.x
    endPos.y = restPos.y
    const travelDistance = G.TheDisplay!.getWidth()
    startPos.x = curPos.x = (restPos.x - travelDistance) | 0
    startPos.y = curPos.y = restPos.y
    win.winSetPosition(startPos.x, startPos.y)
    // The way is as long as the screen is wide. The original has the same speed on each, so that a window takes its time on a large one.
    const scale = fround(G.TheDisplay!.getWidth() / 800)
    this.m_maxVel.x = fround(40 * scale)
    this.m_slowDownThreshold = toInt(fround(80 * scale))
    vel.set(this.m_maxVel)
    animWin.setAnimData(startPos, endPos, curPos, restPos, vel, (Clock.timeGetTime() + animWin.getDelay()) >>> 0, 0)
  }

  override updateAnimateWindow(animWin: AnimateWindow | null): boolean {
    if (!animWin) return true
    if (animWin.isFinished()) return true
    if (Clock.timeGetTime() < animWin.getStartTime()) return false
    const win = animWin.getGameWindow()
    if (!win) return true
    const curPos = s_curPos.set(animWin.getCurPos())
    const endPos = animWin.getEndPos()
    const vel = s_vel.set(animWin.getVel())
    curPos.x = (curPos.x + toInt(vel.x)) | 0
    if (curPos.x > endPos.x) {
      // The original does not move the window there: it stops short of its place.
      curPos.x = endPos.x
      win.winSetPosition(curPos.x, curPos.y)
      animWin.setFinished(true)
      return true
    }
    win.winSetPosition(curPos.x, curPos.y)
    animWin.setCurPos(curPos)
    if (endPos.x - curPos.x <= this.m_slowDownThreshold) vel.x = fround(vel.x * this.m_slowDownRatio)
    if (vel.x < 1) vel.x = 1
    animWin.setVel(vel)
    return false
  }

  override reverseAnimateWindow(animWin: AnimateWindow | null): boolean {
    if (!animWin) return true
    if (animWin.isFinished()) return true
    if (Clock.timeGetTime() < animWin.getStartTime()) return false
    const win = animWin.getGameWindow()
    if (!win) return true
    const curPos = s_curPos.set(animWin.getCurPos())
    const startPos = animWin.getStartPos()
    const vel = s_vel.set(animWin.getVel())
    curPos.x = (curPos.x + toInt(vel.x)) | 0
    if (curPos.x < startPos.x) {
      curPos.x = startPos.x
      animWin.setFinished(true)
      win.winSetPosition(curPos.x, curPos.y)
      return true
    }
    win.winSetPosition(curPos.x, curPos.y)
    animWin.setCurPos(curPos)
    const endPos = animWin.getEndPos()
    if (endPos.x - curPos.x <= this.m_slowDownThreshold) {
      vel.x = fround(vel.x * this.m_speedUpRatio)
    } else {
      vel.x = -this.m_maxVel.x
    }
    if (vel.x < -this.m_maxVel.x) vel.x = -this.m_maxVel.x
    animWin.setVel(vel)
    return false
  }
}

export class ProcessAnimateWindowSlideFromTop extends ProcessAnimateWindow {
  /** top speed windows travel in x and y */
  m_maxVel: Coord2D = new Coord2D()
  /** when windows get this close to their resting positions they start to slow down */
  m_slowDownThreshold: number = 0
  /** how fast the windows slow down (smaller slows quicker) */
  m_slowDownRatio: number = 0
  /** how fast the windows speed up */
  m_speedUpRatio: number = 0

  constructor() {
    super()
    this.m_maxVel.x = 0
    this.m_slowDownRatio = fround(0.67)
    this.m_speedUpRatio = fround(2 - this.m_slowDownRatio)
  }

  override initReverseAnimateWindow(animWin: AnimateWindow | null, maxDelay = 0): void {
    if (!animWin) return
    if (animWin.getDelay() > 0) animWin.setStartTime((Clock.timeGetTime() + (maxDelay - animWin.getDelay())) >>> 0)
    const vel = s_vel.set(animWin.getVel())
    vel.x = fround(vel.x * -1)
    vel.y = fround(vel.y * -1)
    animWin.setVel(vel)
  }

  override initAnimateWindow(animWin: AnimateWindow | null): void {
    const restPos = new ICoord2D()
    const startPos = new ICoord2D()
    const curPos = new ICoord2D()
    const endPos = new ICoord2D()
    const vel = new Coord2D()
    if (!animWin) return
    const win = animWin.getGameWindow()
    if (!win) return
    getPosition(win, restPos)
    endPos.x = restPos.x
    endPos.y = restPos.y
    const travelDistance = G.TheDisplay!.getWidth()
    startPos.x = curPos.x = restPos.x
    startPos.y = curPos.y = (restPos.y - travelDistance) | 0
    win.winSetPosition(startPos.x, startPos.y)
    // The way is as long as the screen is wide. The original has the same speed on each, so that a window takes its time on a large one.
    const scale = fround(G.TheDisplay!.getWidth() / 800)
    this.m_maxVel.y = fround(40 * scale)
    this.m_slowDownThreshold = toInt(fround(80 * scale))
    vel.set(this.m_maxVel)
    animWin.setAnimData(startPos, endPos, curPos, restPos, vel, (Clock.timeGetTime() + animWin.getDelay()) >>> 0, 0)
  }

  override updateAnimateWindow(animWin: AnimateWindow | null): boolean {
    if (!animWin) return true
    if (animWin.isFinished()) return true
    if (Clock.timeGetTime() < animWin.getStartTime()) return false
    const win = animWin.getGameWindow()
    if (!win) return true
    const curPos = s_curPos.set(animWin.getCurPos())
    const endPos = animWin.getEndPos()
    const vel = s_vel.set(animWin.getVel())
    curPos.y = (curPos.y + toInt(vel.y)) | 0
    if (curPos.y > endPos.y) {
      curPos.y = endPos.y
      win.winSetPosition(curPos.x, curPos.y)
      animWin.setFinished(true)
      return true
    }
    win.winSetPosition(curPos.x, curPos.y)
    animWin.setCurPos(curPos)
    if (endPos.y - curPos.y <= this.m_slowDownThreshold) vel.y = fround(vel.y * this.m_slowDownRatio)
    if (vel.y < 1) vel.y = 1
    animWin.setVel(vel)
    return false
  }

  override reverseAnimateWindow(animWin: AnimateWindow | null): boolean {
    if (!animWin) return true
    if (animWin.isFinished()) return true
    if (Clock.timeGetTime() < animWin.getStartTime()) return false
    const win = animWin.getGameWindow()
    if (!win) return true
    const curPos = s_curPos.set(animWin.getCurPos())
    const startPos = animWin.getStartPos()
    const vel = s_vel.set(animWin.getVel())
    curPos.y = (curPos.y + toInt(vel.y)) | 0
    if (curPos.y < startPos.y) {
      curPos.y = startPos.y
      animWin.setFinished(true)
      win.winSetPosition(curPos.x, curPos.y)
      return true
    }
    win.winSetPosition(curPos.x, curPos.y)
    animWin.setCurPos(curPos)
    const endPos = animWin.getEndPos()
    if (endPos.y - curPos.y <= this.m_slowDownThreshold) {
      vel.y = fround(vel.y * this.m_speedUpRatio)
    } else {
      vel.y = -this.m_maxVel.y
    }
    if (vel.y < -this.m_maxVel.y) vel.y = -this.m_maxVel.y
    animWin.setVel(vel)
    return false
  }
}

export class ProcessAnimateWindowSlideFromBottom extends ProcessAnimateWindow {
  /** top speed windows travel in x and y */
  m_maxVel: Coord2D = new Coord2D()
  /** when windows get this close to their resting positions they start to slow down */
  m_slowDownThreshold: number = 0
  /** how fast the windows slow down (smaller slows quicker) */
  m_slowDownRatio: number = 0
  /** how fast the windows speed up */
  m_speedUpRatio: number = 0

  constructor() {
    super()
    this.m_maxVel.x = 0
    this.m_slowDownRatio = fround(0.67)
    this.m_speedUpRatio = fround(2 - this.m_slowDownRatio)
  }

  override initReverseAnimateWindow(animWin: AnimateWindow | null, maxDelay = 0): void {
    if (!animWin) return
    if (animWin.getDelay() > 0) animWin.setStartTime((Clock.timeGetTime() + (maxDelay - animWin.getDelay())) >>> 0)
    const vel = s_vel.set(animWin.getVel())
    vel.x = fround(vel.x * -1)
    vel.y = fround(vel.y * -1)
    animWin.setVel(vel)
  }

  override initAnimateWindow(animWin: AnimateWindow | null): void {
    const restPos = new ICoord2D()
    const startPos = new ICoord2D()
    const curPos = new ICoord2D()
    const endPos = new ICoord2D()
    const vel = new Coord2D()
    if (!animWin) return
    const win = animWin.getGameWindow()
    if (!win) return
    getPosition(win, restPos)
    endPos.x = restPos.x
    endPos.y = restPos.y
    const travelDistance = G.TheDisplay!.getWidth()
    startPos.x = curPos.x = restPos.x
    startPos.y = curPos.y = (restPos.y + travelDistance) | 0
    win.winSetPosition(startPos.x, startPos.y)
    // The way is as long as the screen is wide. The original has the same speed on each, so that a window takes its time on a large one.
    const scale = fround(G.TheDisplay!.getWidth() / 800)
    this.m_maxVel.y = fround(-40 * scale)
    this.m_slowDownThreshold = toInt(fround(80 * scale))
    vel.set(this.m_maxVel)
    animWin.setAnimData(startPos, endPos, curPos, restPos, vel, (Clock.timeGetTime() + animWin.getDelay()) >>> 0, 0)
  }

  override updateAnimateWindow(animWin: AnimateWindow | null): boolean {
    if (!animWin) return true
    if (animWin.isFinished()) return true
    if (Clock.timeGetTime() < animWin.getStartTime()) return false
    const win = animWin.getGameWindow()
    if (!win) return true
    const curPos = s_curPos.set(animWin.getCurPos())
    const endPos = animWin.getEndPos()
    const vel = s_vel.set(animWin.getVel())
    curPos.y = (curPos.y + toInt(vel.y)) | 0
    if (curPos.y < endPos.y) {
      curPos.y = endPos.y
      animWin.setFinished(true)
      win.winSetPosition(curPos.x, curPos.y)
      return true
    }
    win.winSetPosition(curPos.x, curPos.y)
    animWin.setCurPos(curPos)
    if (curPos.y - endPos.y <= this.m_slowDownThreshold) vel.y = fround(vel.y * this.m_slowDownRatio)
    if (vel.y >= -1) vel.y = -1
    animWin.setVel(vel)
    return false
  }

  override reverseAnimateWindow(animWin: AnimateWindow | null): boolean {
    if (!animWin) return true
    if (animWin.isFinished()) return true
    if (Clock.timeGetTime() < animWin.getStartTime()) return false
    const win = animWin.getGameWindow()
    if (!win) return true
    const curPos = s_curPos.set(animWin.getCurPos())
    const startPos = animWin.getStartPos()
    const vel = s_vel.set(animWin.getVel())
    curPos.y = (curPos.y + toInt(vel.y)) | 0
    if (curPos.y > startPos.y) {
      curPos.y = startPos.y
      animWin.setFinished(true)
      win.winSetPosition(curPos.x, curPos.y)
      return true
    }
    win.winSetPosition(curPos.x, curPos.y)
    animWin.setCurPos(curPos)
    const endPos = animWin.getEndPos()
    if (curPos.y - endPos.y <= this.m_slowDownThreshold) {
      vel.y = fround(vel.y * this.m_speedUpRatio)
    } else {
      vel.y = -this.m_maxVel.y
    }
    if (vel.y > -this.m_maxVel.y) vel.y = -this.m_maxVel.y
    animWin.setVel(vel)
    return false
  }
}

export class ProcessAnimateWindowSlideFromBottomTimed extends ProcessAnimateWindow {
  m_maxDuration: number = 0

  constructor() {
    super()
    this.m_maxDuration = 1000
  }

  override initReverseAnimateWindow(animWin: AnimateWindow | null, maxDelay = 0): void {
    const restPos = new ICoord2D()
    const startPos = new ICoord2D()
    const curPos = new ICoord2D()
    const endPos = new ICoord2D()
    const vel = new Coord2D()
    if (!animWin) return
    const win = animWin.getGameWindow()
    if (!win) return
    restPos.set(animWin.getRestPos())
    startPos.x = restPos.x
    curPos.y = startPos.y = restPos.y
    const travelDistance = G.TheDisplay!.getWidth()
    endPos.x = curPos.x = restPos.x
    endPos.y = (restPos.y + travelDistance) | 0
    win.winSetPosition(startPos.x, startPos.y)
    const now = Clock.timeGetTime()
    animWin.setAnimData(startPos, endPos, curPos, restPos, vel, now, (now + this.m_maxDuration) >>> 0)
  }

  override initAnimateWindow(animWin: AnimateWindow | null): void {
    const restPos = new ICoord2D()
    const startPos = new ICoord2D()
    const curPos = new ICoord2D()
    const endPos = new ICoord2D()
    const vel = new Coord2D()
    if (!animWin) return
    const win = animWin.getGameWindow()
    if (!win) return
    getPosition(win, restPos)
    endPos.x = restPos.x
    endPos.y = restPos.y
    const travelDistance = G.TheDisplay!.getWidth()
    startPos.x = curPos.x = restPos.x
    startPos.y = curPos.y = (restPos.y + travelDistance) | 0
    win.winSetPosition(startPos.x, startPos.y)
    const now = Clock.timeGetTime()
    const delay = animWin.getDelay()
    animWin.setAnimData(startPos, endPos, curPos, restPos, vel, (now + delay) >>> 0, (now + this.m_maxDuration + delay) >>> 0)
  }

  override updateAnimateWindow(animWin: AnimateWindow | null): boolean {
    if (!animWin) return true
    if (animWin.isFinished()) return true
    if (Clock.timeGetTime() < animWin.getStartTime()) return false
    const win = animWin.getGameWindow()
    if (!win) return true
    const startPos = animWin.getStartPos()
    const curPos = s_curPos.set(animWin.getCurPos())
    const endPos = animWin.getEndPos()
    const now = Clock.timeGetTime()
    const startTime = animWin.getStartTime()
    const endTime = animWin.getEndTime()
    if (now < startTime) return false
    const percentDone = fround(1 - fround(fround((endTime - now) >>> 0) / fround(this.m_maxDuration)))
    if (now >= endTime) {
      curPos.y = endPos.y
      animWin.setFinished(true)
      win.winSetPosition(curPos.x, curPos.y)
      return true
    }
    curPos.y = toInt(fround(startPos.y + fround(percentDone * (endPos.y - startPos.y))))
    win.winSetPosition(curPos.x, curPos.y)
    animWin.setCurPos(curPos)
    return false
  }

  override reverseAnimateWindow(animWin: AnimateWindow | null): boolean {
    return this.updateAnimateWindow(animWin)
  }

  override setMaxDuration(maxDuration: number): void {
    this.m_maxDuration = maxDuration
  }
}

export class ProcessAnimateWindowSpiral extends ProcessAnimateWindow {
  m_deltaTheta: number = 0
  m_maxR: number = 0

  constructor() {
    super()
    this.m_maxR = toInt(G.TheDisplay!.getWidth() / 2)
    this.m_deltaTheta = fround(0.33)
  }

  override initReverseAnimateWindow(animWin: AnimateWindow | null, maxDelay = 0): void {
    if (!animWin) return
    if (animWin.getDelay() > 0) animWin.setStartTime((Clock.timeGetTime() + (maxDelay - animWin.getDelay())) >>> 0)
    const vel = s_vel.set(animWin.getVel())
    vel.x = 0
    vel.y = 0
    animWin.setVel(vel)
  }

  override initAnimateWindow(animWin: AnimateWindow | null): void {
    const restPos = new ICoord2D()
    const startPos = new ICoord2D()
    const curPos = new ICoord2D()
    const endPos = new ICoord2D()
    const size = new ICoord2D()
    const vel = new Coord2D()
    if (!animWin) return
    const win = animWin.getGameWindow()
    if (!win) return
    getPosition(win, restPos)
    getSize(win, size)
    endPos.x = restPos.x
    endPos.y = restPos.y
    vel.x = 0
    vel.y = this.m_maxR
    startPos.x = curPos.x = toInt(fround(fround(vel.y * Cos(vel.x)) + endPos.x))
    startPos.y = curPos.y = toInt(fround(fround(vel.y * Sin(vel.x)) + endPos.y))
    win.winSetPosition(startPos.x, startPos.y)
    animWin.setAnimData(startPos, endPos, curPos, restPos, vel, (Clock.timeGetTime() + animWin.getDelay()) >>> 0, 0)
  }

  override updateAnimateWindow(animWin: AnimateWindow | null): boolean {
    if (!animWin) return true
    if (animWin.isFinished()) return true
    if (Clock.timeGetTime() < animWin.getStartTime()) return false
    const win = animWin.getGameWindow()
    if (!win) return true
    const curPos = s_curPos.set(animWin.getCurPos())
    const endPos = animWin.getEndPos()
    const vel = s_vel.set(animWin.getVel())
    curPos.x = toInt(fround(fround(vel.y * Cos(vel.x)) + endPos.x))
    curPos.y = toInt(fround(fround(vel.y * Sin(vel.x)) + endPos.y))
    vel.x = fround(vel.x + this.m_deltaTheta)
    vel.y = fround(vel.y - 5)
    getSize(win, s_size)
    const m_max = Math.min(toInt(s_size.x / 2), toInt(s_size.y / 2))
    if (vel.y < m_max) {
      const restPos = animWin.getRestPos()
      animWin.setFinished(true)
      win.winSetPosition(restPos.x, restPos.y)
      return true
    }
    win.winSetPosition(curPos.x, curPos.y)
    animWin.setCurPos(curPos)
    animWin.setVel(vel)
    return false
  }

  override reverseAnimateWindow(animWin: AnimateWindow | null): boolean {
    if (!animWin) return true
    if (animWin.isFinished()) return true
    const win = animWin.getGameWindow()
    if (!win) return true
    const curPos = s_curPos.set(animWin.getCurPos())
    const endPos = animWin.getEndPos()
    const vel = s_vel.set(animWin.getVel())
    curPos.x = toInt(fround(fround(vel.y * Cos(vel.x)) + endPos.x))
    curPos.y = toInt(fround(fround(vel.y * Sin(vel.x)) + endPos.y))
    vel.x = fround(vel.x - this.m_deltaTheta)
    vel.y = fround(vel.y + 5)
    if (vel.y > this.m_maxR) {
      animWin.setFinished(true)
      return true
    }
    win.winSetPosition(curPos.x, curPos.y)
    animWin.setCurPos(curPos)
    animWin.setVel(vel)
    return false
  }
}

export class ProcessAnimateWindowSlideFromTopFast extends ProcessAnimateWindow {
  /** top speed windows travel in x and y */
  m_maxVel: Coord2D = new Coord2D()
  /** when windows get this close to their resting positions they start to slow down */
  m_slowDownThreshold: number = 0
  /** how fast the windows slow down (smaller slows quicker) */
  m_slowDownRatio: number = 0
  /** how fast the windows speed up */
  m_speedUpRatio: number = 0

  constructor() {
    super()
    this.m_maxVel.x = 0
    this.m_slowDownRatio = fround(0.67)
    this.m_speedUpRatio = fround(4 - this.m_slowDownRatio)
  }

  override initReverseAnimateWindow(animWin: AnimateWindow | null, maxDelay = 0): void {
    if (!animWin) return
    if (animWin.getDelay() > 0) animWin.setStartTime((Clock.timeGetTime() + (maxDelay - animWin.getDelay())) >>> 0)
    const vel = s_vel.set(animWin.getVel())
    vel.x = fround(vel.x * -1)
    vel.y = fround(vel.y * -1)
    animWin.setVel(vel)
  }

  override initAnimateWindow(animWin: AnimateWindow | null): void {
    const restPos = new ICoord2D()
    const startPos = new ICoord2D()
    const curPos = new ICoord2D()
    const endPos = new ICoord2D()
    const vel = new Coord2D()
    const size = new ICoord2D()
    if (!animWin) return
    const win = animWin.getGameWindow()
    if (!win) return
    getPosition(win, restPos)
    endPos.x = restPos.x
    endPos.y = restPos.y
    getSize(win, size)
    startPos.x = curPos.x = restPos.x
    startPos.y = curPos.y = -size.y | 0
    win.winSetPosition(startPos.x, startPos.y)
    // The way is as long as the screen is wide. The original has the same speed on each, so that a window takes its time on a large one.
    const scale = fround(G.TheDisplay!.getWidth() / 800)
    this.m_maxVel.y = fround(60 * scale)
    this.m_slowDownThreshold = toInt(fround(40 * scale))
    vel.set(this.m_maxVel)
    animWin.setAnimData(startPos, endPos, curPos, restPos, vel, (Clock.timeGetTime() + animWin.getDelay()) >>> 0, 0)
  }

  override updateAnimateWindow(animWin: AnimateWindow | null): boolean {
    if (!animWin) return true
    if (animWin.isFinished()) return true
    if (Clock.timeGetTime() < animWin.getStartTime()) return false
    const win = animWin.getGameWindow()
    if (!win) return true
    const curPos = s_curPos.set(animWin.getCurPos())
    const endPos = animWin.getEndPos()
    const vel = s_vel.set(animWin.getVel())
    curPos.y = (curPos.y + toInt(vel.y)) | 0
    if (curPos.y > endPos.y) {
      curPos.y = endPos.y
      win.winSetPosition(curPos.x, curPos.y)
      animWin.setFinished(true)
      return true
    }
    win.winSetPosition(curPos.x, curPos.y)
    animWin.setCurPos(curPos)
    if (endPos.y - curPos.y <= this.m_slowDownThreshold) vel.y = fround(vel.y * this.m_slowDownRatio)
    if (vel.y < 1) vel.y = 1
    animWin.setVel(vel)
    return false
  }

  override reverseAnimateWindow(animWin: AnimateWindow | null): boolean {
    if (!animWin) return true
    if (animWin.isFinished()) return true
    if (Clock.timeGetTime() < animWin.getStartTime()) return false
    const win = animWin.getGameWindow()
    if (!win) return true
    const curPos = s_curPos.set(animWin.getCurPos())
    const startPos = animWin.getStartPos()
    const vel = s_vel.set(animWin.getVel())
    curPos.y = (curPos.y + toInt(vel.y)) | 0
    if (curPos.y < startPos.y) {
      curPos.y = startPos.y
      animWin.setFinished(true)
      win.winSetPosition(curPos.x, curPos.y)
      return true
    }
    win.winSetPosition(curPos.x, curPos.y)
    animWin.setCurPos(curPos)
    const endPos = animWin.getEndPos()
    if (endPos.y - curPos.y <= this.m_slowDownThreshold) {
      vel.y = fround(vel.y * this.m_speedUpRatio)
    } else {
      vel.y = -this.m_maxVel.y
    }
    if (vel.y < -this.m_maxVel.y) vel.y = -this.m_maxVel.y
    animWin.setVel(vel)
    return false
  }
}

export class ProcessAnimateWindowSlideFromRightFast extends ProcessAnimateWindow {
  /** top speed windows travel in x and y */
  m_maxVel: Coord2D = new Coord2D()
  /** when windows get this close to their resting positions they start to slow down */
  m_slowDownThreshold: number = 0
  /** how fast the windows slow down (smaller slows quicker) */
  m_slowDownRatio: number = 0
  /** how fast the windows speed up */
  m_speedUpRatio: number = 0

  constructor() {
    super()
    this.m_maxVel.y = 0
    this.m_slowDownRatio = fround(0.77)
    this.m_speedUpRatio = fround(3 - this.m_slowDownRatio)
  }

  override initReverseAnimateWindow(animWin: AnimateWindow | null, maxDelay = 0): void {
    if (!animWin) return
    if (animWin.getDelay() > 0) animWin.setStartTime((Clock.timeGetTime() + (maxDelay - animWin.getDelay())) >>> 0)
    const vel = s_vel.set(animWin.getVel())
    vel.x = fround(vel.x * -1)
    vel.y = fround(vel.y * -1)
    animWin.setVel(vel)
    animWin.setFinished(false)
    const win = animWin.getGameWindow()
    const pos = new ICoord2D()
    const tempPos = new ICoord2D()
    getPosition(win!, pos)
    tempPos.set(animWin.getCurPos())
    tempPos.y = pos.y
    animWin.setCurPos(tempPos)
    tempPos.set(animWin.getEndPos())
    tempPos.y = pos.y
    animWin.setEndPos(tempPos)
    tempPos.set(animWin.getStartPos())
    tempPos.y = pos.y
    animWin.setStartPos(tempPos)
  }

  override initAnimateWindow(animWin: AnimateWindow | null): void {
    const restPos = new ICoord2D()
    const startPos = new ICoord2D()
    const size = new ICoord2D()
    const curPos = new ICoord2D()
    const endPos = new ICoord2D()
    const vel = new Coord2D()
    if (!animWin) return
    animWin.setFinished(false)
    const win = animWin.getGameWindow()
    if (!win) return
    getPosition(win, restPos)
    getSize(win, size)
    endPos.x = restPos.x
    endPos.y = restPos.y
    const travelDistance = (G.TheDisplay!.getWidth() - restPos.x + size.x) | 0
    startPos.x = curPos.x = (restPos.x + travelDistance) | 0
    startPos.y = curPos.y = restPos.y
    win.winSetPosition(startPos.x, startPos.y)
    // The way is as long as the screen is wide. The original has the same speed on each, so that a window takes its time on a large one.
    const scale = fround(G.TheDisplay!.getWidth() / 800)
    this.m_maxVel.x = fround(-80 * scale)
    this.m_slowDownThreshold = toInt(fround(60 * scale))
    vel.x = this.m_maxVel.x
    vel.y = 0
    animWin.setAnimData(startPos, endPos, curPos, restPos, vel, (Clock.timeGetTime() + animWin.getDelay()) >>> 0, 0)
  }

  override updateAnimateWindow(animWin: AnimateWindow | null): boolean {
    if (!animWin) return true
    if (animWin.isFinished()) return true
    if (Clock.timeGetTime() < animWin.getStartTime()) return false
    const win = animWin.getGameWindow()
    if (!win) return true
    const curPos = s_curPos.set(animWin.getCurPos())
    const endPos = animWin.getEndPos()
    const vel = s_vel.set(animWin.getVel())
    curPos.x = (curPos.x + toInt(vel.x)) | 0
    if (curPos.x < endPos.x) {
      // The original does not move the window there: it stops short of its place.
      curPos.x = endPos.x
      win.winSetPosition(curPos.x, curPos.y)
      animWin.setFinished(true)
      return true
    }
    win.winSetPosition(curPos.x, curPos.y)
    animWin.setCurPos(curPos)
    if (curPos.x - endPos.x <= this.m_slowDownThreshold) vel.x = fround(vel.x * this.m_slowDownRatio)
    if (vel.x >= -1) vel.x = -1
    animWin.setVel(vel)
    return false
  }

  override reverseAnimateWindow(animWin: AnimateWindow | null): boolean {
    if (!animWin) return true
    if (animWin.isFinished()) return true
    if (Clock.timeGetTime() < animWin.getStartTime()) return false
    const win = animWin.getGameWindow()
    if (!win) return true
    const curPos = s_curPos.set(animWin.getCurPos())
    const startPos = animWin.getStartPos()
    const vel = s_vel.set(animWin.getVel())
    curPos.x = (curPos.x + toInt(vel.x)) | 0
    if (curPos.x > startPos.x) {
      curPos.x = startPos.x
      animWin.setFinished(true)
      win.winSetPosition(curPos.x, curPos.y)
      return true
    }
    win.winSetPosition(curPos.x, curPos.y)
    animWin.setCurPos(curPos)
    const endPos = animWin.getEndPos()
    if (curPos.x - endPos.x <= this.m_slowDownThreshold) {
      vel.x = fround(vel.x * this.m_speedUpRatio)
    } else {
      vel.x = -this.m_maxVel.x
    }
    if (vel.x > -this.m_maxVel.x) vel.x = -this.m_maxVel.x
    animWin.setVel(vel)
    return false
  }
}
