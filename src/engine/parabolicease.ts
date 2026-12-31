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

// Translated to TypeScript and changed: ParabolicEase.h and ParabolicEase.cpp.

import { clamp } from './basetype.ts'

const fround = Math.fround

/**
 * Ease in and out based on a linear velocity: a function that is parabolic at both ends and has a linear middle section with respect to position.
 * From 0 to m_in the velocity is linearly increasing, from m_out to 1 linearly decreasing. The whole distance is 1.
 */
export class ParabolicEase {
  m_in: number = 0
  m_out: number = 0

  /** The amount of time to accomplish the transition, normalized from 0 to 1. */
  constructor(easeInTime = 0, easeOutTime = 0) { this.setEaseTimes(easeInTime, easeOutTime) }

  setEaseTimes(easeInTime: number, easeOutTime: number): void {
    this.m_in = clamp(0, easeInTime, 1)
    this.m_out = clamp(0, fround(1 - easeOutTime), 1)
    if (this.m_in > this.m_out) this.m_in = this.m_out
  }

  /** operator(), with param normalized from 0 to 1. */
  call(param: number): number {
    param = clamp(0, param, 1)
    const v0 = fround(fround(1 + this.m_out) - this.m_in)
    if (param < this.m_in) {
      // "param < in" avoids a division by zero at param = 0.0f and in = 0.0f
      return fround(fround(param * param) / fround(v0 * this.m_in))
    } else if (param <= this.m_out) {
      // "param <= out" avoid a division by zero when param = 1.0f and out = 1.0f
      return fround((this.m_in + 2 * fround(param - this.m_in)) / v0)
    } else {
      return fround(
        (this.m_in + 2 * fround(this.m_out - this.m_in) + (2 * fround(param - this.m_out) + fround(this.m_out * this.m_out) - fround(param * param)) / fround(1 - this.m_out)) / v0,
      )
    }
  }
}
