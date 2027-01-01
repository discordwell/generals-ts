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

// Translated to TypeScript and changed: GameCommon.h. Only the conversions from seconds to frames, the kinds of attack, the flags of veterancy and the walk through a list so far.

import { PI } from './basetype.ts'
import { AbleToAttackType } from './enums.ts'

const fround = Math.fround

const LOGICFRAMES_PER_SECOND = 30
const MSEC_PER_SECOND = 1000
export const LOGICFRAMES_PER_MSEC_REAL = fround(LOGICFRAMES_PER_SECOND / MSEC_PER_SECOND)
export const MSEC_PER_LOGICFRAME_REAL = fround(MSEC_PER_SECOND / LOGICFRAMES_PER_SECOND)
export const LOGICFRAMES_PER_SECONDS_REAL = LOGICFRAMES_PER_SECOND
export const SECONDS_PER_LOGICFRAME_REAL = fround(1 / LOGICFRAMES_PER_SECONDS_REAL)

/**
 * note that this returns a REAL value, not an int... most callers will want to
 * call ceil() on the result, so that partial frames get converted to full frames!
 */
export function ConvertDurationFromMsecsToFrames(msec: number): number {
  return fround(msec * LOGICFRAMES_PER_MSEC_REAL)
}

export function ConvertVelocityInSecsToFrames(distPerMsec: number): number {
  // this looks wrong, but is the correct conversion factor.
  return fround(distPerMsec * SECONDS_PER_LOGICFRAME_REAL)
}

const SEC_PER_LOGICFRAME_SQR = fround(SECONDS_PER_LOGICFRAME_REAL * SECONDS_PER_LOGICFRAME_REAL)
export function ConvertAccelerationInSecsToFrames(distPerSec2: number): number {
  // this looks wrong, but is the correct conversion factor.
  return fround(distPerSec2 * SEC_PER_LOGICFRAME_SQR)
}

const RADS_PER_DEGREE = fround(PI / 180)
export function ConvertAngularVelocityInDegreesPerSecToRadsPerFrame(degPerSec: number): number {
  return fround(degPerSec * fround(SECONDS_PER_LOGICFRAME_REAL * RADS_PER_DEGREE))
}

export function isForcedAttack(t: AbleToAttackType): boolean {
  return (t & AbleToAttackType._ATTACK_FORCED) !== 0
}

export const VETERANCY_LEVEL_FLAGS_ALL = 0xffffffff
export const VETERANCY_LEVEL_FLAGS_NONE = 0

// LEVEL_REGULAR is 0, so its bit is number -1: the processor takes 31 for it, and so does JavaScript.
export function getVeterancyLevelFlag(flags: number, dt: number): boolean {
  return (flags & (1 << (dt - 1))) !== 0
}
export function setVeterancyLevelFlag(flags: number, dt: number): number {
  return (flags | (1 << (dt - 1))) >>> 0
}
export function clearVeterancyLevelFlag(flags: number, dt: number): number {
  return (flags & ~(1 << (dt - 1))) >>> 0
}

/** What `iterate_TeamMemberList()` and the like give. It makes an object: a loop that runs each frame goes from `getFirstItemIn_X()` by `dlink_next_X()` instead, which is the same walk. */
export class DLINK_ITERATOR<T> {
  private declare m_cur: T | null
  private declare readonly m_getNextFunc: (this: T) => T | null

  constructor(cur: T | null, getNextFunc: (this: T) => T | null) {
    this.m_cur = cur
    this.m_getNextFunc = getNextFunc
  }

  advance(): void {
    if (this.m_cur) this.m_cur = this.m_getNextFunc.call(this.m_cur)
  }

  done(): boolean {
    return this.m_cur === null
  }

  cur(): T | null {
    return this.m_cur
  }
}

const TWO_PI = Math.fround(2 * PI)
/** From 2^27 on an angle stays what it is when a turn is taken from it, and the C++ never comes back. Nothing in a game turns so far, but a file can say so. */
const FARTHEST_ANGLE = 65536
/** The angle in the range from -PI, which it never is, to PI. 0 for what is no angle. */
export function normalizeAngle(angle: number): number {
  if (!(Math.abs(angle) < FARTHEST_ANGLE)) return 0
  while (angle > PI) angle = Math.fround(angle - TWO_PI)
  while (angle <= -PI) angle = Math.fround(angle + TWO_PI)
  return angle
}
export const stdAngleDiff = (a1: number, a2: number): number => normalizeAngle(Math.fround(a1 - a2))
