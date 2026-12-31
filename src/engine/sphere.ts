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

// Translated to TypeScript and changed: sphere.h, without the sphere around a cloud of points, which nobody calls.

import type { Matrix3D } from './matrix3d.ts'
import { Vector3 } from './vector3.ts'
import { WWMATH_PI } from './wwmath.ts'

const fround = Math.fround
const delta = new Vector3()

export class SphereClass {
  Center = new Vector3()
  Radius = 0

  constructor(center?: Vector3, radius = 0) {
    if (center) this.Init(center, radius)
  }
  set(that: SphereClass): this {
    this.Center.set(that.Center)
    this.Radius = that.Radius
    return this
  }
  clone(): SphereClass { return new SphereClass(this.Center, this.Radius) }

  Init(pos: Vector3, radius: number): void {
    this.Center.set(pos)
    this.Radius = radius
  }
  Init_Matrix3D_Vector3_float(mtx: Matrix3D, pos: Vector3, radius: number): void {
    mtx.mulVector3(pos, this.Center)
    this.Radius = radius
  }

  /** Moves the center and grows until the old sphere is inside. */
  Re_Center(center: Vector3): void {
    Vector3.Subtract(this.Center, center, delta)
    const dist = delta.Length()
    this.Center.set(center)
    this.Radius = fround(this.Radius + dist)
  }

  Add_Sphere(s: SphereClass): void {
    if (s.Radius === 0) return
    Vector3.Subtract(s.Center, this.Center, delta)
    const dist = delta.Length()
    if (dist === 0) {
      this.Radius = this.Radius > s.Radius ? this.Radius : s.Radius
      return
    }
    const rnew = fround(fround(fround(dist + this.Radius) + s.Radius) / 2)
    // If rnew is smaller than one of the two radii, the smaller sphere is completely inside the larger, which is the result.
    if (rnew < this.Radius) return
    if (rnew < s.Radius) this.Init(s.Center, s.Radius)
    else {
      const lerp = fround(fround(rnew - this.Radius) / dist)
      delta.timesEquals(lerp).plusEquals(this.Center)
      this.Init(delta, rnew)
    }
  }

  /** warning, assumes Orthogonal matrix */
  Transform(tm: Matrix3D): void {
    tm.mulVector3(this.Center)
  }

  Volume(): number {
    return fround((4 / 3) * WWMATH_PI * fround(fround(this.Radius * this.Radius) * this.Radius))
  }
}

export function Spheres_Intersect(s0: SphereClass, s1: SphereClass): boolean {
  Vector3.Subtract(s0.Center, s1.Center, delta)
  const dist2 = Vector3.Dot_Product(delta, delta)
  const sum = fround(s0.Radius + s1.Radius)
  return dist2 < fround(sum * sum)
}
