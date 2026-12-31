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

// Translated to TypeScript and changed: Common/Bezier/BezierSegment.cpp and BezierSegment.h.

import { BezFwdIterator, Coord3D, type Int, Matrix4x4, type Real, sum4, USUAL_TOLERANCE, Vector4 } from './all.ts'

const fround = Math.fround

/** These two are Direct3D's. They add in the order that the reference has written out for them. */
export function D3DXVec4Transform(out: Vector4, v: Vector4, m: Matrix4x4): void {
  const { X: x, Y: y, Z: z, W: w } = v
  out.X = sum4(x, m.at(0, 0), y, m.at(1, 0), z, m.at(2, 0), w, m.at(3, 0))
  out.Y = sum4(x, m.at(0, 1), y, m.at(1, 1), z, m.at(2, 1), w, m.at(3, 1))
  out.Z = sum4(x, m.at(0, 2), y, m.at(1, 2), z, m.at(2, 2), w, m.at(3, 2))
  out.W = sum4(x, m.at(0, 3), y, m.at(1, 3), z, m.at(2, 3), w, m.at(3, 3))
}
export const D3DXVec4Dot = (a: Vector4, b: Vector4): Real => sum4(a.X, b.X, a.Y, b.Y, a.Z, b.Z, a.W, b.W)

const tVec = new Vector4()
const xCoords = new Vector4()
const yCoords = new Vector4()
const zCoords = new Vector4()
const tResult = new Vector4()
const p0p1 = new Coord3D()
const p1p2 = new Coord3D()
const p2p3 = new Coord3D()
const p0p3 = new Coord3D()
const triLeft = new Coord3D()
const triRight = new Coord3D()
/** Made at the first use: its class needs the one here. */
let iter: BezFwdIterator | null = null

/** `Coord3D r = { a.x - b.x, a.y - b.y, a.z - b.z }` */
const difference = (r: Coord3D, a: Coord3D, b: Coord3D): void => r.set_Real_Real_Real(fround(a.x - b.x), fround(a.y - b.y), fround(a.z - b.z))

export class BezierSegment {
  /** The Basis Matrix for a bezier segment */
  static readonly s_bezBasisMatrix = Matrix4x4.of(
    -1, 3, -3, 1,
    3, -6, 3, 0,
    -3, 3, 0, 0,
    1, 0, 0, 0,
  )
  readonly m_controlPoints: [Coord3D, Coord3D, Coord3D, Coord3D]

  constructor(
    x0: Real = 0, y0: Real = 0, z0: Real = 0,
    x1: Real = 0, y1: Real = 0, z1: Real = 0,
    x2: Real = 0, y2: Real = 0, z2: Real = 0,
    x3: Real = 0, y3: Real = 0, z3: Real = 0,
  ) {
    this.m_controlPoints = [new Coord3D(x0, y0, z0), new Coord3D(x1, y1, z1), new Coord3D(x2, y2, z2), new Coord3D(x3, y3, z3)]
  }
  /** The constructor with an array of twelve numbers. */
  static of_Real(cp: ArrayLike<Real>): BezierSegment {
    return new BezierSegment(cp[0], cp[1], cp[2], cp[3], cp[4], cp[5], cp[6], cp[7], cp[8], cp[9], cp[10], cp[11])
  }
  static of_Coord3D_Coord3D_Coord3D_Coord3D(cp0: Coord3D, cp1: Coord3D, cp2: Coord3D, cp3: Coord3D): BezierSegment {
    return new BezierSegment(cp0.x, cp0.y, cp0.z, cp1.x, cp1.y, cp1.z, cp2.x, cp2.y, cp2.z, cp3.x, cp3.y, cp3.z)
  }
  /** The constructor with an array of four points. */
  static of_Coord3D(cp: readonly Coord3D[]): BezierSegment {
    return BezierSegment.of_Coord3D_Coord3D_Coord3D_Coord3D(cp[0]!, cp[1]!, cp[2]!, cp[3]!)
  }
  clone(): BezierSegment { return new BezierSegment().set(this) }
  set(that: BezierSegment): this {
    for (let i = 0; i < 4; i++) this.m_controlPoints[i]!.set(that.m_controlPoints[i]!)
    return this
  }

  evaluateBezSegmentAtT(tValue: Real, outResult: Coord3D | null): void {
    if (!outResult) return

    tVec.Set(fround(fround(tValue * tValue) * tValue), fround(tValue * tValue), tValue, 1)

    const [cp0, cp1, cp2, cp3] = this.m_controlPoints
    xCoords.Set(cp0.x, cp1.x, cp2.x, cp3.x)
    yCoords.Set(cp0.y, cp1.y, cp2.y, cp3.y)
    zCoords.Set(cp0.z, cp1.z, cp2.z, cp3.z)

    D3DXVec4Transform(tResult, tVec, BezierSegment.s_bezBasisMatrix)

    outResult.x = D3DXVec4Dot(xCoords, tResult)
    outResult.y = D3DXVec4Dot(yCoords, tResult)
    outResult.z = D3DXVec4Dot(zCoords, tResult)
  }

  /** The points that are in the array already are written to and not replaced. */
  getSegmentPoints(numSegments: Int, outResult: Coord3D[] | null): void {
    if (!outResult) {
      return
    }

    if (outResult.length > numSegments) outResult.length = numSegments
    while (outResult.length < numSegments) outResult.push(new Coord3D())

    iter ??= new BezFwdIterator()
    iter.init(numSegments, this)
    iter.start()
    let i = 0
    while (!iter.done()) {
      outResult[i]!.set(iter.getCurrent())
      ++i
      iter.next()
    }
  }

  // This function isn't terribly fast. There are alternatives, and if this is too slow, we can
  // take a look at the other approximations.
  // There is no known close-form solution to this problem.
  getApproximateLength(withinTolerance: Real = USUAL_TOLERANCE): Real {
    /*
      How this works:
      We can determine the approximate length of a bezier segment by
      L0 = |(P0,P1)| + |(P1,P2)| + |(P2,P3)|
      L1 = |(P0,P3)|

      The length of the segment is approximately 1/2 L0 + 1/2 L1

      The error in this is L1 - L0. If the error is too much, then we subdivide the curve and
      try again.
    */
    const [cp0, cp1, cp2, cp3] = this.m_controlPoints
    difference(p0p1, cp1, cp0)
    difference(p1p2, cp2, cp1)
    difference(p2p3, cp3, cp2)
    difference(p0p3, cp3, cp0)

    const length0 = p0p3.length()
    const length1 = fround(fround(p0p1.length() + p1p2.length()) + p2p3.length())

    if (fround(length1 - length0) > withinTolerance) {
      const seg1 = new BezierSegment()
      const seg2 = new BezierSegment()
      this.splitSegmentAtT(0.5, seg1, seg2)
      return fround(seg1.getApproximateLength(withinTolerance) + seg2.getApproximateLength(withinTolerance))
    }

    return fround(fround(length0 + length1) / 2)
  }

  splitSegmentAtT(tValue: Real, outSeg1: BezierSegment, outSeg2: BezierSegment): void {
    const [cp0, cp1, cp2, cp3] = this.m_controlPoints
    difference(p0p1, cp1, cp0)
    difference(p1p2, cp2, cp1)
    difference(p2p3, cp3, cp2)

    p0p1.scale(tValue)
    p1p2.scale(tValue)
    p2p3.scale(tValue)

    p0p1.add(cp0)
    p1p2.add(cp1)
    p2p3.add(cp2)

    difference(triLeft, p1p2, p0p1)
    difference(triRight, p2p3, p1p2)

    triLeft.scale(tValue)
    triRight.scale(tValue)

    triLeft.add(p0p1)
    triRight.add(p1p2)

    outSeg1.m_controlPoints[0].set(cp0)
    outSeg1.m_controlPoints[1].set(p0p1)
    outSeg1.m_controlPoints[2].set(triLeft)
    this.evaluateBezSegmentAtT(tValue, outSeg1.m_controlPoints[3])

    outSeg2.m_controlPoints[0].set(outSeg1.m_controlPoints[3])
    outSeg2.m_controlPoints[1].set(triRight)
    outSeg2.m_controlPoints[2].set(p2p3)
    outSeg2.m_controlPoints[3].set(cp3)
  }
}
