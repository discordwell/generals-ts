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

// Translated to TypeScript and changed: lineseg.h and lineseg.cpp of WWMath, without Set_Random, which nobody calls.

import { Matrix3D } from './matrix3d.ts'
import type { Ref } from './ref.ts'
import { Vector3 } from './vector3.ts'

const fround = Math.fround
const cross1 = new Vector3()
const cross2 = new Vector3()
const cross3 = new Vector3()
const cross4 = new Vector3()

export class LineSegClass {
  /** start point */
  protected readonly P0 = new Vector3()
  /** end point */
  protected readonly P1 = new Vector3()
  /** difference of the two points */
  protected readonly DP = new Vector3()
  /** normalized direction. */
  protected readonly Dir = new Vector3()
  /** length of the segment */
  protected Length = 0

  constructor(p0?: Vector3, p1?: Vector3) {
    if (p0 && p1) this.Set(p0, p1)
  }
  set(that: LineSegClass): this {
    this.P0.set(that.P0)
    this.P1.set(that.P1)
    this.DP.set(that.DP)
    this.Dir.set(that.Dir)
    this.Length = that.Length
    return this
  }

  Set(p0: Vector3, p1: Vector3): void {
    this.P0.set(p0)
    this.P1.set(p1)
    Vector3.Subtract(this.P1, this.P0, this.DP)
    this.Dir.set(this.DP)
    this.Dir.Normalize()
    this.Length = this.DP.Length()
  }
  /** Another line, moved and turned by a matrix. */
  Set_LineSegClass_Matrix3D(that: LineSegClass, tm: Matrix3D): void {
    Matrix3D.Transform_Vector(tm, that.P0, this.P0)
    Matrix3D.Transform_Vector(tm, that.P1, this.P1)
    Vector3.Subtract(this.P1, this.P0, this.DP)
    Matrix3D.Rotate_Vector(tm, that.Dir, this.Dir)
    // Length should be un-changed
    this.Length = that.Length
  }

  // The vectors are the line's own.
  Get_P0(): Vector3 { return this.P0 }
  Get_P1(): Vector3 { return this.P1 }
  Get_DP(): Vector3 { return this.DP }
  Get_Dir(): Vector3 { return this.Dir }
  Get_Length(): number { return this.Length }

  Compute_Point(t: number, set: Vector3): void {
    const { P0, DP } = this
    set.Set(fround(P0.X + fround(DP.X * t)), fround(P0.Y + fround(DP.Y * t)), fround(P0.Z + fround(DP.Z * t)))
  }

  Find_Point_Closest_To(pos: Vector3): Vector3 {
    // Get a vector from one line endpoint to point in question.
    const v_0_pos = pos.minus(this.P0)
    const dotprod = Vector3.Dot_Product(this.Dir, v_0_pos)

    // Check to see if point is past either of the endpoints.
    // (Unable to draw a perpendicular line from the point to the line segment.)
    if (dotprod <= 0) return this.P0.clone()
    else if (dotprod >= this.Length) return this.P1.clone()

    // Find point on line seg that is closest to pos passed in.
    return this.P0.plus(this.Dir.times(dotprod))
  }

  /** The closest points on the two lines. False, and nothing is set, if they are parallel. */
  Find_Intersection(other_line: LineSegClass, p1: Vector3, fraction1: Ref<number> | null, p2: Vector3, fraction2: Ref<number> | null): boolean {
    Vector3.Cross_Product(this.Dir, other_line.Dir, cross1)
    Vector3.Cross_Product(other_line.P0.minus(this.P0), other_line.Dir, cross2)
    const top1 = Vector3.Dot_Product(cross2, cross1)
    const bottom1 = Vector3.Dot_Product(cross1, cross1)

    Vector3.Cross_Product(other_line.Dir, this.Dir, cross3)
    Vector3.Cross_Product(this.P0.minus(other_line.P0), this.Dir, cross4)
    const top2 = Vector3.Dot_Product(cross4, cross3)
    const bottom2 = Vector3.Dot_Product(cross3, cross3)

    // If either of the divisors are 0, then the lines are parallel
    if (bottom1 === 0 || bottom2 === 0) return false
    const length1 = fround(top1 / bottom1)
    const length2 = fround(top2 / bottom2)

    // Calculate the closest points on both lines.
    // Note:  If the points are the same, then the lines intersect.
    p1.set(this.P0.plus(this.Dir.times(length1)))
    p2.set(other_line.P0.plus(other_line.Dir.times(length2)))

    // Return the fractions if they caller wants them
    if (fraction1) fraction1.value = fround(length1 / this.Length)
    if (fraction2) fraction2.value = fround(length2 / this.Length)
    return true
  }
}
