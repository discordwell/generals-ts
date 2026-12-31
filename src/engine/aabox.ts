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

// Translated to TypeScript and changed: aabox.h and aabox.cpp. What needs colmath.h (Contains) or a line (Init) is left out until somebody calls it.

import type { Matrix3D } from './matrix3d.ts'
import { Vector3 } from './vector3.ts'
import { WWMath, WWMATH_FLOAT_MAX } from './wwmath.ts'

const fround = Math.fround
const min = new Vector3()
const max = new Vector3()
const corner = new Vector3()

/** Center and Extent from the corners. */
function Init_Center_Extent(box: AABoxClass, min: Vector3, max: Vector3): void {
  Vector3.Add(max, min, box.Center)
  box.Center.timesEquals(0.5)
  Vector3.Subtract(max, min, box.Extent)
  box.Extent.timesEquals(0.5)
}

/** A box along the axes, given by its center and half of its size. */
export class AABoxClass {
  Center = new Vector3()
  Extent = new Vector3()

  constructor(center?: Vector3, extent?: Vector3) {
    if (center) this.Center.set(center)
    if (extent) this.Extent.set(extent)
  }
  set(that: AABoxClass): this {
    this.Center.set(that.Center)
    this.Extent.set(that.Extent)
    return this
  }
  clone(): AABoxClass { return new AABoxClass(this.Center, this.Extent) }
  equals(src: AABoxClass): boolean { return this.Center.equals(src.Center) && this.Extent.equals(src.Extent) }

  Init(center: Vector3, extent: Vector3): void {
    this.Center.set(center)
    this.Extent.set(extent)
  }
  Init_Vector3_int(points: readonly Vector3[], num: number): void {
    min.set(points[0]!)
    max.set(points[0]!)
    for (let i = 1; i < num; i++) {
      min.Update_Min(points[i]!)
      max.Update_Max(points[i]!)
    }
    Init_Center_Extent(this, min, max)
  }
  Init_MinMaxAABoxClass(mmbox: MinMaxAABoxClass): void {
    Init_Center_Extent(this, mmbox.MinCorner, mmbox.MaxCorner)
  }
  Init_Min_Max(min: Vector3, max: Vector3): void {
    Init_Center_Extent(this, min, max)
  }

  private corners(): void {
    Vector3.Subtract(this.Center, this.Extent, min)
    Vector3.Add(this.Center, this.Extent, max)
  }
  Add_Point(point: Vector3): void {
    this.corners()
    min.Update_Min(point)
    max.Update_Max(point)
    Init_Center_Extent(this, min, max)
  }
  Add_Box(b: AABoxClass): void {
    this.corners()
    Vector3.Subtract(b.Center, b.Extent, corner)
    min.Update_Min(corner)
    Vector3.Add(b.Center, b.Extent, corner)
    max.Update_Max(corner)
    Init_Center_Extent(this, min, max)
  }
  Add_Box_MinMaxAABoxClass(b: MinMaxAABoxClass): void {
    this.corners()
    min.Update_Min(b.MinCorner)
    max.Update_Max(b.MaxCorner)
    Init_Center_Extent(this, min, max)
  }

  /** the sum of the absolute values of the projections of the three extents */
  Project_To_Axis(axis: Vector3): number {
    const x = fround(this.Extent.X * axis.X)
    const y = fround(this.Extent.Y * axis.Y)
    const z = fround(this.Extent.Z * axis.Z)
    return fround(fround(WWMath.Fabsf_Legacy(x) + WWMath.Fabsf_Legacy(y)) + WWMath.Fabsf_Legacy(z))
  }
  /** The box around the turned box. */
  Transform(tm: Matrix3D): void {
    min.set(this.Center)
    max.set(this.Extent)
    tm.Transform_Center_Extent_AABox(min, max, this.Center, this.Extent)
  }
  static Transform(tm: Matrix3D, from: AABoxClass, out: AABoxClass): void {
    tm.Transform_Center_Extent_AABox(from.Center, from.Extent, out.Center, out.Extent)
  }
  Translate(trans: Vector3): void {
    this.Center.plusEquals(trans)
  }
  Volume(): number {
    return fround(2 * this.Extent.X * 2 * this.Extent.Y * 2 * this.Extent.Z)
  }
}

/** The same box given by two corners. It can be faster to build one of these and then convert it. */
export class MinMaxAABoxClass {
  MinCorner = new Vector3()
  MaxCorner = new Vector3()

  constructor(min_corner?: Vector3, max_corner?: Vector3) {
    if (min_corner) this.MinCorner.set(min_corner)
    if (max_corner) this.MaxCorner.set(max_corner)
  }
  set(that: MinMaxAABoxClass): this {
    this.MinCorner.set(that.MinCorner)
    this.MaxCorner.set(that.MaxCorner)
    return this
  }

  Init(points: readonly Vector3[], num: number): void {
    this.MinCorner.set(points[0]!)
    this.MaxCorner.set(points[0]!)
    for (let i = 0; i < num; i++) this.Add_Point(points[i]!)
  }
  Init_AABoxClass(box: AABoxClass): void {
    Vector3.Subtract(box.Center, box.Extent, this.MinCorner)
    Vector3.Add(box.Center, box.Extent, this.MaxCorner)
  }
  Init_Empty(): void {
    this.MinCorner.Set(WWMATH_FLOAT_MAX, WWMATH_FLOAT_MAX, WWMATH_FLOAT_MAX)
    this.MaxCorner.Set(-WWMATH_FLOAT_MAX, -WWMATH_FLOAT_MAX, -WWMATH_FLOAT_MAX)
  }

  Add_Point(point: Vector3): void {
    this.MinCorner.Update_Min(point)
    this.MaxCorner.Update_Max(point)
  }
  Add_Box(box: MinMaxAABoxClass): void {
    this.Add_Box_Vector3_Vector3(box.MinCorner, box.MaxCorner)
  }
  Add_Box_AABoxClass(box: AABoxClass): void {
    if (box.Extent.X === 0 && box.Extent.Y === 0 && box.Extent.Z === 0) return
    Vector3.Subtract(box.Center, box.Extent, corner)
    this.MinCorner.Update_Min(corner)
    Vector3.Add(box.Center, box.Extent, corner)
    this.MaxCorner.Update_Max(corner)
  }
  Add_Box_Vector3_Vector3(min_corner: Vector3, max_corner: Vector3): void {
    if (min_corner.equals(max_corner)) return
    this.MinCorner.Update_Min(min_corner)
    this.MaxCorner.Update_Max(max_corner)
  }

  Transform(tm: Matrix3D): void {
    min.set(this.MinCorner)
    max.set(this.MaxCorner)
    tm.Transform_Min_Max_AABox(min, max, this.MinCorner, this.MaxCorner)
  }
  Translate(pos: Vector3): void {
    this.MinCorner.plusEquals(pos)
    this.MaxCorner.plusEquals(pos)
  }
  Volume(): number {
    const x = fround(this.MaxCorner.X - this.MinCorner.X)
    const y = fround(this.MaxCorner.Y - this.MinCorner.Y)
    const z = fround(this.MaxCorner.Z - this.MinCorner.Z)
    return fround(fround(x * y) * z)
  }
}
