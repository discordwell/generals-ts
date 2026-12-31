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

// Translated to TypeScript and changed: colmathaabox.cpp, colmathaabox.h and Overlap_Test of colmathline.h, without the tests that nobody calls: moving boxes, planes, spheres, triangles.

import { AABoxClass } from './aabox.ts'
import { CollisionMath_OverlapType } from './enums.ts'
import type { LineSegClass } from './lineseg.ts'
import { Vector3 } from './vector3.ts'
import { sum2 } from './wwmath.ts'

const fround = Math.fround
const { POS, NEG, BOTH, OUTSIDE, INSIDE, OVERLAPPED } = CollisionMath_OverlapType
const minmaxbox = new AABoxClass()
const dp0 = new Vector3()

/** Is the line beyond the side of the box? One axis of the box: its extent, the start of the line seen from its center, and how far the line goes. */
const separated = (box_proj: number, p0_proj: number, dp_proj: number): boolean =>
  p0_proj > 0 ? p0_proj > fround(box_proj - Math.min(dp_proj, 0)) : -p0_proj > fround(box_proj + Math.max(dp_proj, 0))

/** For CollisionMath. Overlap_Test says where the second is with respect to the first. */
export const colmathaabox = {
  Intersection_Test_AABoxClass_AABoxClass(box: AABoxClass, box2: AABoxClass): boolean {
    if (fround(box.Extent.X + box2.Extent.X) < Math.abs(fround(box2.Center.X - box.Center.X))) return false
    if (fround(box.Extent.Y + box2.Extent.Y) < Math.abs(fround(box2.Center.Y - box.Center.Y))) return false
    if (fround(box.Extent.Z + box2.Extent.Z) < Math.abs(fround(box2.Center.Z - box.Center.Z))) return false
    return true
  },

  Overlap_Test_AABoxClass_Vector3(box: AABoxClass, point: Vector3): CollisionMath_OverlapType {
    if (Math.abs(fround(point.X - box.Center.X)) > box.Extent.X) return POS
    if (Math.abs(fround(point.Y - box.Center.Y)) > box.Extent.Y) return POS
    if (Math.abs(fround(point.Z - box.Center.Z)) > box.Extent.Z) return POS
    return NEG
  },

  Overlap_Test_AABoxClass_AABoxClass(box: AABoxClass, box2: AABoxClass): CollisionMath_OverlapType {
    const { Extent } = box
    const { Extent: Extent2 } = box2
    const x = fround(box2.Center.X - box.Center.X)
    const y = fround(box2.Center.Y - box.Center.Y)
    const z = fround(box2.Center.Z - box.Center.Z)
    if (fround(Extent.X + Extent2.X) < Math.abs(x)) return POS
    if (fround(Extent.Y + Extent2.Y) < Math.abs(y)) return POS
    if (fround(Extent.Z + Extent2.Z) < Math.abs(z)) return POS

    if (fround(x + Extent2.X) <= Extent.X && fround(y + Extent2.Y) <= Extent.Y && fround(z + Extent2.Z) <= Extent.Z &&
      fround(x - Extent2.X) >= -Extent.X && fround(y - Extent2.Y) >= -Extent.Y && fround(z - Extent2.Z) >= -Extent.Z) return NEG // inside
    return BOTH
  },

  /**
   * By separating axes: two convex objects that do not intersect can be separated by a plane, which is defined by a face normal of one of them or by the cross product of an edge from each.
   * For a box along the axes and a line these are the three axes, and the cross product of each with the direction of the line.
   */
  Overlap_Test_AABoxClass_LineSegClass(box: AABoxClass, line: LineSegClass): CollisionMath_OverlapType {
    const P0 = line.Get_P0()
    let inside_point_count = 0
    if (colmathaabox.Overlap_Test_AABoxClass_Vector3(box, P0) === INSIDE) inside_point_count++
    if (colmathaabox.Overlap_Test_AABoxClass_Vector3(box, line.Get_P1()) === INSIDE) inside_point_count++
    if (inside_point_count === 2) return INSIDE
    if (inside_point_count === 1) return OVERLAPPED

    const { Extent } = box
    const DP = line.Get_DP()
    Vector3.Subtract(P0, box.Center, dp0)
    if (separated(Extent.X, dp0.X, DP.X)) return OUTSIDE
    if (separated(Extent.Y, dp0.Y, DP.Y)) return OUTSIDE
    if (separated(Extent.Z, dp0.Z, DP.Z)) return OUTSIDE

    // (x cross line), (y cross line) and (z cross line): the line itself projects to zero there.
    const { X, Y, Z } = line.Get_Dir()
    if (Math.abs(sum2(-Z, dp0.Y, Y, dp0.Z)) > fround(Math.abs(fround(-Z * Extent.Y)) + Math.abs(fround(Y * Extent.Z)))) return OUTSIDE
    if (Math.abs(sum2(Z, dp0.X, -X, dp0.Z)) > fround(Math.abs(fround(Z * Extent.X)) + Math.abs(fround(-X * Extent.Z)))) return OUTSIDE
    if (Math.abs(sum2(-Y, dp0.X, X, dp0.Y)) > fround(Math.abs(fround(-Y * Extent.X)) + Math.abs(fround(X * Extent.Y)))) return OUTSIDE
    return OVERLAPPED
  },
  Overlap_Test_Vector3_Vector3_LineSegClass(min: Vector3, max: Vector3, line: LineSegClass): CollisionMath_OverlapType {
    minmaxbox.Init_Min_Max(min, max)
    return colmathaabox.Overlap_Test_AABoxClass_LineSegClass(minmaxbox, line)
  },
}
