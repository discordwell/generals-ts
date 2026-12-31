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

// Translated to TypeScript and changed: WWMath/tri.h and WWMath/tri.cpp. Only what the game calls: Point_In_Triangle_2D and TriClass.

import { TRI_RAYCAST_FLAG_HIT_EDGE } from './enums.ts'
import type { Ref } from './ref.ts'
import { Vector3 } from './vector3.ts'
import { sum2 } from './wwmath.ts'

const fround = Math.fround
const edge1 = new Vector3()
const edge2 = new Vector3()
/** Vector2::Perp_Dot_Product */
const perpDot = (aX: number, aY: number, bX: number, bY: number): number => sum2(aX, -bY, aY, bX)

/**
 * A pure 2D point-in-triangle test in the two axes, for triangles in any winding order. A point on an edge is inside and sets a bit in `flags`,
 * which are left alone otherwise. The C++ holds each pair of numbers in a Vector2.
 */
export function Point_In_Triangle_2D(tri_point0: Vector3, tri_point1: Vector3, tri_point2: Vector3, test_point: Vector3, axis_1: number, axis_2: number, flags: Ref<number>): boolean {
  const x0 = tri_point0.at(axis_1), y0 = tri_point0.at(axis_2)
  const x1 = tri_point1.at(axis_1), y1 = tri_point1.at(axis_2)
  const x2 = tri_point2.at(axis_1), y2 = tri_point2.at(axis_2)
  const xT = test_point.at(axis_1), yT = test_point.at(axis_2)

  const p0p1X = fround(x1 - x0), p0p1Y = fround(y1 - y0)
  const p1p2X = fround(x2 - x1), p1p2Y = fround(y2 - y1)
  const p2p0X = fround(x0 - x2), p2p0Y = fround(y0 - y2)

  // Check which side P2 is relative to P0P1. The sign of this test must equal the sign of all
  // three tests between the lines and the test point for the test point to be inside the triangle.
  const p0p2X = fround(x2 - x0), p0p2Y = fround(y2 - y0)
  const p0p1p2 = perpDot(p0p1X, p0p1Y, p0p2X, p0p2Y)
  if (p0p1p2 !== 0) {
    // The triangle is not degenerate - test three sides
    const side_factor = p0p1p2 > 0 ? 1 : -1

    const factor0 = perpDot(p0p1X, p0p1Y, fround(xT - x0), fround(yT - y0))
    if (factor0 * side_factor < 0) return false
    const factor1 = perpDot(p1p2X, p1p2Y, fround(xT - x1), fround(yT - y1))
    if (factor1 * side_factor < 0) return false
    const factor2 = perpDot(p2p0X, p2p0Y, fround(xT - x2), fround(yT - y2))
    if (factor2 * side_factor < 0) return false
    if (factor0 === 0 || factor1 === 0 || factor2 === 0) flags.value |= TRI_RAYCAST_FLAG_HIT_EDGE
    return true
  }

  // The triangle is degenerate. Find the two outer points along its line ('start' and 'end' points)
  const p0p1dist2 = sum2(p0p1X, p0p1X, p0p1Y, p0p1Y)
  const p1p2dist2 = sum2(p1p2X, p1p2X, p1p2Y, p1p2Y)
  const p2p0dist2 = p1p2dist2 // a fault of the C++: it takes p1p2 for p2p0
  let max_dist2: number
  // 'end' point, test point - both in 'start' points' frame
  let pSpEX: number, pSpEY: number, pSpTX: number, pSpTY: number
  if (p0p1dist2 > p1p2dist2) {
    // points 0 and 1 are the 'outer' points. 0 is 'start' and 1 is 'end'. With the fault above it is never 2 and 0 here.
    pSpEX = p0p1X; pSpEY = p0p1Y
    pSpTX = fround(xT - x0); pSpTY = fround(yT - y0)
    max_dist2 = p0p1dist2
  } else {
    // points 0 and 2 are the 'outer' points. 2 is 'start' and 0 is 'end'. With the fault above it is never 1 and 2.
    pSpEX = p2p0X; pSpEY = p2p0Y
    pSpTX = fround(xT - x2); pSpTY = fround(yT - y2)
    max_dist2 = p2p0dist2
  }

  if (max_dist2 !== 0) {
    // Triangle is line segment, check if test point is colinear with it
    if (perpDot(pSpEX, pSpEY, pSpTX, pSpTY) !== 0) return false
    // Colinear - is test point's distance from start and end <= segment length?
    const pEpTX = fround(pSpTX - pSpEX), pEpTY = fround(pSpTY - pSpEY)
    if (sum2(pSpTX, pSpTX, pSpTY, pSpTY) <= max_dist2 && sum2(pEpTX, pEpTX, pEpTY, pEpTY) <= max_dist2) {
      flags.value |= TRI_RAYCAST_FLAG_HIT_EDGE
      return true
    }
    return false
  }
  // All triangle points coincide, check if test point coincides with them
  if (sum2(pSpTX, pSpTX, pSpTY, pSpTY) === 0) {
    flags.value |= TRI_RAYCAST_FLAG_HIT_EDGE
    return true
  }
  return false
}

/** A triangle of points that somebody else keeps. */
export class TriClass {
  readonly N = new Vector3()
  declare V: [Vector3, Vector3, Vector3]

  constructor(v0 = new Vector3(), v1 = new Vector3(), v2 = new Vector3()) { this.V = [v0, v1, v2] }

  Compute_Normal(): void {
    Vector3.Subtract(this.V[1], this.V[0], edge1)
    Vector3.Subtract(this.V[2], this.V[0], edge2)
    Vector3.Cross_Product(edge1, edge2, this.N)
    this.N.Normalize()
  }

  /** Assumes that the point is in the plane of the triangle. */
  Contains_Point(ipoint: Vector3): boolean {
    // Find the largest component of the normal, and take the two axes perpendicular
    const x = Math.abs(this.N.X)
    const y = Math.abs(this.N.Y)
    const z = Math.abs(this.N.Z)
    const ni = z > (y > x ? y : x) ? 2 : y > x ? 1 : 0
    const axis1 = ni === 0 ? 1 : 0
    const axis2 = ni === 2 ? 1 : 2

    const side = (va: Vector3, vb: Vector3): boolean => {
      const cross = perpDot(fround(ipoint.at(axis1) - va.at(axis1)), fround(ipoint.at(axis2) - va.at(axis2)), fround(vb.at(axis1) - va.at(axis1)), fround(vb.at(axis2) - va.at(axis2)))
      return cross >= 0
    }
    const [v0, v1, v2] = this.V
    const side0 = side(v0, v1)
    const side1 = side(v1, v2)
    return side0 === side1 && side1 === side(v2, v0)
  }
}
