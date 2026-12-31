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

// Translated to TypeScript and changed: colmathobbtri.cpp, whether a box and a triangle intersect. A box that moves into a triangle is left out: nobody calls that.

import type { OBBoxClass } from './obbox.ts'
import type { TriClass } from './tri.ts'
import { Vector3 } from './vector3.ts'
import { WWMATH_EPSILON2 } from './wwmath.ts'

const fround = Math.fround
const COLLISION_EPSILON = fround(0.001)
const axis = new Vector3()

// BTIntersectStruct
/** Vector from the center of the box to the first vertex */
const D = new Vector3()
/** basis vectors for the box */
const A = [new Vector3(), new Vector3(), new Vector3()] as const
/** edge vectors for the triangle */
const E = [new Vector3(), new Vector3(), new Vector3()] as const
/** normal, not normalized */
const N = new Vector3()
/** Dot products of the basis vectors and the normal */
const AN = new Float32Array(3)
/** Dot products of the basis vectors and edges, three for each basis vector */
const AE = new Float32Array(9)

/** Are they apart on the axis? lp: where the triangle begins, leb0: where the box ends, seen from the center of the box. The length of the axis is only taken if it is needed. */
function obbtri_intersection_separation_test(TestAxis: Vector3, lp: number, leb0: number): boolean {
  const apart = fround(lp - leb0)
  return apart > (apart <= 0 ? -fround(COLLISION_EPSILON * TestAxis.Length()) : 0)
}

/** An axis that is the cross product of a basis vector and an edge. On it the triangle is dp wide. */
function obbtri_check_intersection_cross_axis(TestAxis: Vector3, dp: number, leb0: number): boolean {
  let p0 = Vector3.Dot_Product(D, TestAxis)
  // the axis should point from the box to the triangle
  if (p0 < 0) {
    p0 = -p0
    dp = -dp
  }
  return obbtri_intersection_separation_test(TestAxis, fround(p0 + (dp < 0 ? dp : 0)), leb0)
}

/** An axis that is one of the basis vectors of the box. dp1 and dp2 are the other two vertices, seen from the first one. */
function obbtri_check_intersection_basis_axis(TestAxis: Vector3, leb0: number, dp1: number, dp2: number): boolean {
  let dist = Vector3.Dot_Product(D, TestAxis)
  if (dist < 0) {
    dist = -dist
    dp1 = -dp1
    dp2 = -dp2
  }
  let lp = 0
  if (dp1 < lp) lp = dp1
  if (dp2 < lp) lp = dp2
  return obbtri_intersection_separation_test(TestAxis, fround(dist + lp), leb0)
}

/** For CollisionMath. */
export const colmathobbtri = {
  /** The normal of the triangle is not read. */
  Intersection_Test_OBBoxClass_TriClass(box: OBBoxClass, tri: TriClass): boolean {
    const { Extent, Basis } = box
    const v0 = tri.V[0]
    Vector3.Subtract(v0, box.Center, D)
    Vector3.Subtract(tri.V[1], v0, E[0])
    Vector3.Subtract(tri.V[2], v0, E[1])
    Vector3.Subtract(E[1], E[0], E[2])
    Basis.Get_X_Vector(A[0])
    Basis.Get_Y_Vector(A[1])
    Basis.Get_Z_Vector(A[2])
    Vector3.Cross_Product(E[0], E[1], N)

    // the normal, on which the triangle has no width
    for (let i = 0; i < 3; i++) AN[i] = Vector3.Dot_Product(A[i]!, N)
    const leb0 = fround(fround(fround(Extent.X * Math.abs(AN[0]!)) + fround(Extent.Y * Math.abs(AN[1]!))) + fround(Extent.Z * Math.abs(AN[2]!)))
    if (obbtri_intersection_separation_test(N, Math.abs(Vector3.Dot_Product(D, N)), leb0)) return false

    // A0, A1, A2
    for (let i = 0; i < 3; i++) {
      for (let e = 0; e < 3; e++) AE[3 * i + e] = Vector3.Dot_Product(A[i]!, E[e]!)
      if (obbtri_check_intersection_basis_axis(A[i]!, Extent.at(i), AE[3 * i]!, AE[3 * i + 1]!)) return false
    }

    // A0xE0, A0xE1 ... A2xE2. The other two of the box:
    for (let i = 0; i < 3; i++) {
      const i1 = i === 0 ? 1 : 0
      const i2 = i === 2 ? 1 : 2
      for (let e = 0; e < 3; e++) {
        Vector3.Cross_Product(A[i]!, E[e]!, axis)
        // An axis that is too short gives wrong results.
        if (axis.Length2() > WWMATH_EPSILON2) {
          const leb0 = fround(fround(Extent.at(i1) * Math.abs(AE[3 * i2 + e]!)) + fround(Extent.at(i2) * Math.abs(AE[3 * i1 + e]!)))
          if (obbtri_check_intersection_cross_axis(axis, e === 0 ? AN[i]! : -AN[i]!, leb0)) return false
        }
      }
    }
    return true
  },
}
