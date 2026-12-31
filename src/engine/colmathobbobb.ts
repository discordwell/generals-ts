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

// Translated to TypeScript and changed: colmathobbobb.cpp, whether two boxes intersect. Boxes that move into each other are left out: nobody calls that.

import type { AABoxClass } from './aabox.ts'
import { OBBoxClass } from './obbox.ts'
import { Vector3 } from './vector3.ts'
import { WWMATH_EPSILON2 } from './wwmath.ts'

const fround = Math.fround
const obbox1 = new OBBoxClass()
const axis = new Vector3()

// ObbIntersectionStruct: the vector from the center of the first box to that of the second, the basis vectors of both, and the dot products of these, three for each of the first box.
const C = new Vector3()
const A = [new Vector3(), new Vector3(), new Vector3()] as const
const B = [new Vector3(), new Vector3(), new Vector3()] as const
const AB = new Float32Array(9)

/** |x0 * y0| + |x1 * y1| */
const project = (x0: number, y0: number, x1: number, y1: number): number => fround(Math.abs(fround(x0 * y0)) + Math.abs(fround(x1 * y1)))

/** Are the boxes apart on this axis, on which they reach to ra and rb from their centers? */
function obb_intersect_axis(axis: Vector3, ra: number, rb: number): boolean {
  const rsum = fround(ra + rb)
  const u = Vector3.Dot_Product(C, axis)
  return u > rsum || u < -rsum
}

/**
 * Any two convex polyhedra that do not intersect can be separated on an axis that is a face normal of one of them or the cross product of an edge from each. For two boxes these are 15 axes:
 * the basis vectors of both, and the cross products of one with one of the other.
 */
function intersect_obb_obb(Box0: OBBoxClass, Box1: OBBoxClass): boolean {
  const Extent0 = Box0.Extent
  const Extent1 = Box1.Extent
  Vector3.Subtract(Box1.Center, Box0.Center, C)
  Box0.Basis.Get_X_Vector(A[0])
  Box0.Basis.Get_Y_Vector(A[1])
  Box0.Basis.Get_Z_Vector(A[2])
  Box1.Basis.Get_X_Vector(B[0])
  Box1.Basis.Get_Y_Vector(B[1])
  Box1.Basis.Get_Z_Vector(B[2])

  // A0, A1, A2: the projection of the first box is known
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) AB[3 * i + j] = Vector3.Dot_Product(A[i]!, B[j]!)
    const ra = Extent0.at(i)
    if (ra > 0) {
      const rb = fround(project(Extent1.X, AB[3 * i]!, Extent1.Y, AB[3 * i + 1]!) + Math.abs(fround(Extent1.Z * AB[3 * i + 2]!)))
      if (obb_intersect_axis(A[i]!, ra, rb)) return false
    }
  }

  // B0, B1, B2: the projection of the second box is known
  for (let j = 0; j < 3; j++) {
    const rb = Extent1.at(j)
    if (rb > 0) {
      const ra = fround(project(Extent0.X, AB[j]!, Extent0.Y, AB[3 + j]!) + Math.abs(fround(Extent0.Z * AB[6 + j]!)))
      if (obb_intersect_axis(B[j]!, ra, rb)) return false
    }
  }

  // A0xB0, A0xB1 ... A2xB2. The other two of each box:
  for (let i = 0; i < 3; i++) {
    const i1 = i === 0 ? 1 : 0
    const i2 = i === 2 ? 1 : 2
    for (let j = 0; j < 3; j++) {
      Vector3.Cross_Product(A[i]!, B[j]!, axis)
      // An axis that is too short gives wrong results.
      if (axis.Length2() > WWMATH_EPSILON2) {
        const j1 = j === 0 ? 1 : 0
        const j2 = j === 2 ? 1 : 2
        const ra = project(Extent0.at(i1), AB[3 * i2 + j]!, Extent0.at(i2), AB[3 * i1 + j]!)
        const rb = project(Extent1.at(j1), AB[3 * i + j2]!, Extent1.at(j2), AB[3 * i + j1]!)
        if (obb_intersect_axis(axis, ra, rb)) return false
      }
    }
  }
  return true
}

/** For CollisionMath. */
export const colmathobbobb = {
  Intersection_Test_OBBoxClass_AABoxClass(box0: OBBoxClass, box1: AABoxClass): boolean {
    obbox1.Center.set(box1.Center)
    obbox1.Extent.set(box1.Extent)
    return intersect_obb_obb(box0, obbox1)
  },
}
