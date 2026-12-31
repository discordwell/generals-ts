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

// Translated to TypeScript and changed: WWMath/plane.h. Only what the simulation calls: planes through three points and where a line meets them.

import type { Ref } from './ref.ts'
import { Vector3 } from './vector3.ts'

const fround = Math.fround
const edge1 = new Vector3()
const edge2 = new Vector3()
const line = new Vector3()

/** All points p with N * p = D. */
export class PlaneClass {
  /** Normal of the plane */
  readonly N = new Vector3(0, 0, 1)
  /** Distance along the normal from the origin */
  D = 0

  /** Without points it is the default plane. The C++ has more constructors, and as many functions Set. */
  constructor(point1?: Vector3, point2?: Vector3, point3?: Vector3) {
    if (point1 && point2 && point3) this.Set_Vector3_Vector3_Vector3(point1, point2, point3)
  }

  set(that: PlaneClass): this {
    this.N.set(that.N)
    this.D = that.D
    return this
  }

  Set_Vector3_Vector3_Vector3(point1: Vector3, point2: Vector3, point3: Vector3): void {
    Vector3.Subtract(point2, point1, edge1)
    Vector3.Subtract(point3, point1, edge2)
    Vector3.Cross_Product(edge1, edge2, this.N)
    if (this.N.X !== 0 || this.N.Y !== 0 || this.N.Z !== 0) {
      // Points are not colinear. Normalize N and calculate D.
      this.N.Normalize()
      this.D = Vector3.Dot_Product(this.N, point1)
    } else {
      // They are colinear - return default plane (constructors can't fail).
      this.N.Set(0, 0, 1)
      this.D = 0
    }
  }

  /** set_t is left as it is when the line is parallel to the plane, and only then. The result says whether they meet between p0 and p1. */
  Compute_Intersection(p0: Vector3, p1: Vector3, set_t: Ref<number>): boolean {
    Vector3.Subtract(p1, p0, line)
    const den = Vector3.Dot_Product(this.N, line)
    if (den === 0) return false

    const num = -fround(Vector3.Dot_Product(this.N, p0) - this.D)
    set_t.value = fround(num / den)
    return !(set_t.value < 0 || set_t.value > 1)
  }
}
