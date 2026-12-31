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

// Translated to TypeScript and changed: Common/Bezier/BezFwdIterator.cpp and BezFwdIterator.h.

import { BezierSegment, type Bool, Coord3D, D3DXVec4Transform, type Int, INT_TO_REAL, sum2, sum3, Vector4 } from './all.ts'

const fround = Math.fround

const px = new Vector4()
const py = new Vector4()
const pz = new Vector4()
const cVec = [new Vector4(), new Vector4(), new Vector4()] as const

export class BezFwdIterator {
  mStep: Int = 0
  mStepsDesired: Int = 0

  readonly mBezSeg = new BezierSegment()
  readonly mCurrPoint = new Coord3D()

  readonly mDq = new Coord3D() // First Derivative
  readonly mDDq = new Coord3D() // Second Derivative
  readonly mDDDq = new Coord3D() // Third Derivative

  constructor()
  constructor(stepsDesired: Int, bezSeg: BezierSegment)
  constructor(stepsDesired?: Int, bezSeg?: BezierSegment) {
    if (bezSeg) this.init(stepsDesired!, bezSeg)
  }

  /** What the constructor (Int, const BezierSegment *) does, also for an iterator that is used again. */
  init(stepsDesired: Int, bezSeg: BezierSegment): void {
    this.mCurrPoint.zero()
    this.mDDDq.zero()
    this.mDDq.zero()
    this.mDq.zero()

    this.mStepsDesired = stepsDesired
    this.mBezSeg.set(bezSeg)
  }

  start(): void {
    this.mStep = 0

    if (this.mStepsDesired <= 1) return

    const d = fround(1 / INT_TO_REAL(this.mStepsDesired - 1))
    const d2 = fround(d * d)
    const d3 = fround(d * d2)

    const [cp0, cp1, cp2, cp3] = this.mBezSeg.m_controlPoints
    px.Set(cp0.x, cp1.x, cp2.x, cp3.x)
    py.Set(cp0.y, cp1.y, cp2.y, cp3.y)
    pz.Set(cp0.z, cp1.z, cp2.z, cp3.z)

    D3DXVec4Transform(cVec[0], px, BezierSegment.s_bezBasisMatrix)
    D3DXVec4Transform(cVec[1], py, BezierSegment.s_bezBasisMatrix)
    D3DXVec4Transform(cVec[2], pz, BezierSegment.s_bezBasisMatrix)

    this.mCurrPoint.set(cp0)

    let i = 3
    while (i--) {
      const { X: a, Y: b, Z: c } = cVec[i]!
      const axis = i === 2 ? 'z' : i === 1 ? 'y' : 'x'

      this.mDq[axis] = sum3(a, d3, b, d2, c, d)
      this.mDDq[axis] = sum2(fround(6 * a), d3, fround(2 * b), d2)
      this.mDDDq[axis] = fround(fround(6 * a) * d3)
    }
  }

  done(): Bool {
    return this.mStep >= this.mStepsDesired
  }

  getCurrent(): Coord3D {
    return this.mCurrPoint
  }

  next(): void {
    this.mCurrPoint.add(this.mDq)
    this.mDq.add(this.mDDq)
    this.mDDq.add(this.mDDDq)

    ++this.mStep
  }
}
