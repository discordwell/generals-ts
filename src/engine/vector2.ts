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

// Translated to TypeScript and changed: WWMath/vector2.h.

import type { Ref } from './ref.ts'
import { sum2, WWMath } from './wwmath.ts'

const fround = Math.fround

/** U and V are other names of X and Y. The product of two vectors is Dot_Product. */
export class Vector2 {
  declare X: number
  declare Y: number

  constructor(x = 0, y = 0) {
    this.X = x
    this.Y = y
  }
  clone(): Vector2 { return new Vector2(this.X, this.Y) }

  get U(): number { return this.X }
  set U(u: number) { this.X = u }
  get V(): number { return this.Y }
  set V(v: number) { this.Y = v }

  set(v: Vector2): this { this.X = v.X; this.Y = v.Y; return this }
  Set(x: number, y: number): void { this.X = x; this.Y = y }
  Set_Vector2(v: Vector2): void { this.X = v.X; this.Y = v.Y }

  at(i: number): number { return i === 0 ? this.X : this.Y }
  setAt(i: number, value: number): void { if (i === 0) this.X = value; else this.Y = value }

  Normalize(): void {
    const len2 = this.Length2()
    if (len2 !== 0) {
      const oolen = WWMath.Inv_Sqrt(len2)
      this.X = fround(this.X * oolen)
      this.Y = fround(this.Y * oolen)
    }
  }

  Length(): number {
    return WWMath.Sqrt(this.Length2())
  }

  /** Returns the square of the length of the vector. */
  Length2(): number {
    return sum2(this.X, this.X, this.Y, this.Y)
  }

  negated(): Vector2 { return new Vector2(-this.X, -this.Y) }

  plusEquals(v: Vector2): this { this.X = fround(this.X + v.X); this.Y = fround(this.Y + v.Y); return this }
  minusEquals(v: Vector2): this { this.X = fround(this.X - v.X); this.Y = fround(this.Y - v.Y); return this }
  timesEquals(k: number): this { this.X = fround(this.X * k); this.Y = fround(this.Y * k); return this }
  dividedByEquals(k: number): this { return this.timesEquals(fround(1 / k)) }

  times(k: number): Vector2 { return new Vector2(fround(this.X * k), fround(this.Y * k)) }
  dividedBy(k: number): Vector2 { return this.times(fround(1 / k)) }
  plus(b: Vector2): Vector2 { return new Vector2(fround(this.X + b.X), fround(this.Y + b.Y)) }
  minus(b: Vector2): Vector2 { return new Vector2(fround(this.X - b.X), fround(this.Y - b.Y)) }

  static Dot_Product(a: Vector2, b: Vector2): number {
    return sum2(a.X, b.X, a.Y, b.Y)
  }

  /** dot product between a and perpendicular vector to b */
  static Perp_Dot_Product(a: Vector2, b: Vector2): number {
    return sum2(a.X, -b.Y, a.Y, b.X)
  }

  equals(b: Vector2): boolean {
    return this.X === b.X && this.Y === b.Y
  }

  /** Rotate(s, c) is Rotate_float_float. */
  Rotate(theta: number): void {
    this.Rotate_float_float(WWMath.Sin(theta), WWMath.Cos(theta))
  }

  Rotate_float_float(s: number, c: number): void {
    const new_x = sum2(this.X, c, this.Y, -s)
    const new_y = sum2(this.X, s, this.Y, c)
    this.X = new_x
    this.Y = new_y
  }

  /**
   * Stops on reaching the target vector and then returns true.
   * WARNING: This function assumes both vectors are normalized!
   * With the sine and cosine of max_theta it is Rotate_Towards_Vector_Vector2_float_float_bool.
   */
  Rotate_Towards_Vector(target: Vector2, max_theta: number, positive_turn: Ref<boolean>): boolean {
    return this.Rotate_Towards_Vector_Vector2_float_float_bool(target, WWMath.Sin(max_theta), WWMath.Cos(max_theta), positive_turn)
  }

  Rotate_Towards_Vector_Vector2_float_float_bool(target: Vector2, max_s: number, max_c: number, positive_turn: Ref<boolean>): boolean {
    let return_value = false

    positive_turn.value = Vector2.Perp_Dot_Product(target, this) > 0

    if (Vector2.Dot_Product(this, target) >= max_c) {
      this.set(target)
      return_value = true
    } else {
      // Determine turn direction and rotate accordingly.
      if (positive_turn.value) {
        this.Rotate_float_float(max_s, max_c)
      } else {
        this.Rotate_float_float(-max_s, max_c)
      }
    }

    return return_value
  }

  Is_Valid(): boolean {
    return WWMath.Is_Valid_Float(this.X) && WWMath.Is_Valid_Float(this.Y)
  }

  /** Set each component of the vector to the min of this and a. */
  Update_Min(a: Vector2): void {
    if (a.X < this.X) this.X = a.X
    if (a.Y < this.Y) this.Y = a.Y
  }

  /** Set each component of the vector to the max of this and a. */
  Update_Max(a: Vector2): void {
    if (a.X > this.X) this.X = a.X
    if (a.Y > this.Y) this.Y = a.Y
  }

  /** Scale(const Vector2 &) is Scale_Vector2. */
  Scale(a: number, b: number): void {
    this.X = fround(this.X * a)
    this.Y = fround(this.Y * b)
  }

  Scale_Vector2(a: Vector2): void {
    this.Scale(a.X, a.Y)
  }

  static Quick_Distance(a: Vector2, b: Vector2): number {
    return Quick_Distance(a.X, a.Y, b.X, b.Y)
  }

  /** Accurate distance 2D calculation. */
  static Distance(a: Vector2, b: Vector2): number {
    return Distance(a.X, a.Y, b.X, b.Y)
  }

  static Lerp(a: Vector2, b: Vector2, t: number, set_result: Vector2): void {
    set_result.X = WWMath.Lerp(a.X, b.X, t)
    set_result.Y = WWMath.Lerp(a.Y, b.Y, t)
  }
}

export function Equal_Within_Epsilon_Vector2(a: Vector2, b: Vector2, epsilon: number): boolean {
  return Math.abs(fround(a.X - b.X)) < epsilon && Math.abs(fround(a.Y - b.Y)) < epsilon
}

export function Normalize_Vector2(vec: Vector2): Vector2 {
  const len2 = vec.Length2()
  if (len2 !== 0) {
    const oolen = WWMath.Inv_Sqrt(len2)
    return vec.dividedBy(oolen) // a fault of the C++: it divides by 1/length
  }
  return new Vector2(0, 0)
}

export function Swap_Vector2(a: Vector2, b: Vector2): void {
  const { X, Y } = a
  a.set(b)
  b.Set(X, Y)
}

/** Fast but inaccurate 2D distance calculation. From Graphic Gems I. */
export function Quick_Distance(x1: number, y1: number, x2: number, y2: number): number {
  // A fault of the C++: it takes the absolute values and drops them.
  const x_diff = fround(x1 - x2)
  const y_diff = fround(y1 - y2)

  if (x_diff > y_diff) {
    return fround(fround(y_diff / 2) + x_diff)
  } else {
    return fround(fround(x_diff / 2) + y_diff)
  }
}

export function Distance(x1: number, y1: number, x2: number, y2: number): number {
  const x_diff = fround(x1 - x2)
  const y_diff = fround(y1 - y2)

  return WWMath.Sqrt(sum2(x_diff, x_diff, y_diff, y_diff))
}
