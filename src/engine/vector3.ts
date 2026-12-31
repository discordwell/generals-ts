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

// Translated to TypeScript and changed: WWMath/vector3.h. What stands there under ALLOW_TEMPORARIES is not compiled and is left out.

import { sum2, sum3, WWMath } from './wwmath.ts'

const fround = Math.fround
/** `unsigned(f * 255.0f)` */
const byte = (f: number): number => fround(f * 255) >>> 0

/** The product of two vectors is Dot_Product. */
export class Vector3 {
  declare X: number
  declare Y: number
  declare Z: number

  constructor(x = 0, y = 0, z = 0) {
    this.X = x
    this.Y = y
    this.Z = z
  }
  clone(): Vector3 { return new Vector3(this.X, this.Y, this.Z) }

  set(v: Vector3): this { this.X = v.X; this.Y = v.Y; this.Z = v.Z; return this }
  Set(x: number, y: number, z: number): void { this.X = x; this.Y = y; this.Z = z }
  Set_Vector3(that: Vector3): void { this.X = that.X; this.Y = that.Y; this.Z = that.Z }

  at(i: number): number { return i === 0 ? this.X : i === 1 ? this.Y : this.Z }
  setAt(i: number, value: number): void { if (i === 0) this.X = value; else if (i === 1) this.Y = value; else this.Z = value }

  Normalize(): void {
    const len2 = this.Length2()
    if (len2 !== 0) {
      const oolen = WWMath.Inv_Sqrt(len2)
      this.X = fround(this.X * oolen)
      this.Y = fround(this.Y * oolen)
      this.Z = fround(this.Z * oolen)
    }
  }

  Length(): number {
    return WWMath.Sqrt(this.Length2())
  }

  /** Returns the square of the length of the vector. */
  Length2(): number {
    return sum3(this.X, this.X, this.Y, this.Y, this.Z, this.Z)
  }

  /** Returns a quick approximation of the length. */
  Quick_Length(): number {
    // this method of approximating the length comes from Graphics Gems 1 and
    // supposedly gives an error of +/- 8%
    let max = Math.abs(this.X)
    let mid = Math.abs(this.Y)
    let min = Math.abs(this.Z)
    let tmp: number

    if (max < mid) { tmp = max; max = mid; mid = tmp }
    if (max < min) { tmp = max; max = min; min = tmp }
    // Electronic Arts' release loses the middle one here: `tmp = mid; mid = min; min = mid`. Only sound and drawing call this, so it is as in the reference.
    if (mid < min) { tmp = mid; mid = min; min = tmp }

    return fround(fround(max + fround(fround(11 / 32) * mid)) + fround(0.25 * min))
  }

  Scale(scale: Vector3): void {
    this.X = fround(this.X * scale.X)
    this.Y = fround(this.Y * scale.Y)
    this.Z = fround(this.Z * scale.Z)
  }

  /** Rotate_X(s_angle, c_angle) is Rotate_X_float_float, and so for Y and Z. */
  Rotate_X(angle: number): void {
    this.Rotate_X_float_float(WWMath.Sinf(angle), WWMath.Cosf(angle))
  }

  Rotate_X_float_float(s_angle: number, c_angle: number): void {
    const tmp_y = this.Y
    const tmp_z = this.Z

    this.Y = sum2(c_angle, tmp_y, -s_angle, tmp_z)
    this.Z = sum2(s_angle, tmp_y, c_angle, tmp_z)
  }

  Rotate_Y(angle: number): void {
    this.Rotate_Y_float_float(WWMath.Sinf(angle), WWMath.Cosf(angle))
  }

  Rotate_Y_float_float(s_angle: number, c_angle: number): void {
    const tmp_x = this.X
    const tmp_z = this.Z

    this.X = sum2(c_angle, tmp_x, s_angle, tmp_z)
    this.Z = sum2(-s_angle, tmp_x, c_angle, tmp_z)
  }

  Rotate_Z(angle: number): void {
    this.Rotate_Z_float_float(WWMath.Sinf(angle), WWMath.Cosf(angle))
  }

  Rotate_Z_float_float(s_angle: number, c_angle: number): void {
    const tmp_x = this.X
    const tmp_y = this.Y

    this.X = sum2(c_angle, tmp_x, -s_angle, tmp_y)
    this.Y = sum2(s_angle, tmp_x, c_angle, tmp_y)
  }

  negated(): Vector3 { return new Vector3(-this.X, -this.Y, -this.Z) }

  plusEquals(v: Vector3): this { this.X = fround(this.X + v.X); this.Y = fround(this.Y + v.Y); this.Z = fround(this.Z + v.Z); return this }
  minusEquals(v: Vector3): this { this.X = fround(this.X - v.X); this.Y = fround(this.Y - v.Y); this.Z = fround(this.Z - v.Z); return this }
  timesEquals(k: number): this { this.X = fround(this.X * k); this.Y = fround(this.Y * k); this.Z = fround(this.Z * k); return this }
  dividedByEquals(k: number): this { return this.timesEquals(fround(1 / k)) }

  times(k: number): Vector3 { return new Vector3(fround(this.X * k), fround(this.Y * k), fround(this.Z * k)) }
  dividedBy(k: number): Vector3 { return this.times(fround(1 / k)) }
  plus(b: Vector3): Vector3 { return new Vector3(fround(this.X + b.X), fround(this.Y + b.Y), fround(this.Z + b.Z)) }
  minus(b: Vector3): Vector3 { return new Vector3(fround(this.X - b.X), fround(this.Y - b.Y), fround(this.Z - b.Z)) }

  equals(b: Vector3): boolean {
    return this.X === b.X && this.Y === b.Y && this.Z === b.Z
  }

  static Dot_Product(a: Vector3, b: Vector3): number {
    return sum3(a.X, b.X, a.Y, b.Y, a.Z, b.Z)
  }

  static Cross_Product(a: Vector3, b: Vector3, set_result: Vector3): void {
    set_result.X = Vector3.Cross_Product_X(a, b)
    set_result.Y = Vector3.Cross_Product_Y(a, b)
    set_result.Z = Vector3.Cross_Product_Z(a, b)
  }

  static Normalized_Cross_Product(a: Vector3, b: Vector3, set_result: Vector3): void {
    Vector3.Cross_Product(a, b, set_result)
    set_result.Normalize()
  }

  static Cross_Product_X(a: Vector3, b: Vector3): number {
    return sum2(a.Y, b.Z, -a.Z, b.Y)
  }

  static Cross_Product_Y(a: Vector3, b: Vector3): number {
    return sum2(a.Z, b.X, -a.X, b.Z)
  }

  static Cross_Product_Z(a: Vector3, b: Vector3): number {
    return sum2(a.X, b.Y, -a.Y, b.X)
  }

  static Add(a: Vector3, b: Vector3, set_result: Vector3): void {
    set_result.X = fround(a.X + b.X)
    set_result.Y = fround(a.Y + b.Y)
    set_result.Z = fround(a.Z + b.Z)
  }

  static Subtract(a: Vector3, b: Vector3, set_result: Vector3): void {
    set_result.X = fround(a.X - b.X)
    set_result.Y = fround(a.Y - b.Y)
    set_result.Z = fround(a.Z - b.Z)
  }

  static Find_X_At_Y(y: number, p1: Vector3, p2: Vector3): number { return find(p1.X, p2.X, y, p1.Y, p2.Y) }
  static Find_X_At_Z(z: number, p1: Vector3, p2: Vector3): number { return find(p1.X, p2.X, z, p1.Z, p2.Z) }
  static Find_Y_At_X(x: number, p1: Vector3, p2: Vector3): number { return find(p1.Y, p2.Y, x, p1.X, p2.X) }
  static Find_Y_At_Z(z: number, p1: Vector3, p2: Vector3): number { return find(p1.Y, p2.Y, z, p1.Z, p2.Z) }
  static Find_Z_At_X(x: number, p1: Vector3, p2: Vector3): number { return find(p1.Z, p2.Z, x, p1.X, p2.X) }
  static Find_Z_At_Y(y: number, p1: Vector3, p2: Vector3): number { return find(p1.Z, p2.Z, y, p1.Y, p2.Y) }

  /** Sets each component of the vector to the min of this and a. */
  Update_Min(a: Vector3): void {
    if (a.X < this.X) this.X = a.X
    if (a.Y < this.Y) this.Y = a.Y
    if (a.Z < this.Z) this.Z = a.Z
  }

  /** Sets each component of the vector to the max of this and a. */
  Update_Max(a: Vector3): void {
    if (a.X > this.X) this.X = a.X
    if (a.Y > this.Y) this.Y = a.Y
    if (a.Z > this.Z) this.Z = a.Z
  }

  /** Sets each component of the vector to no larger than the -ve or +ve of the corresponding component of a. */
  Cap_Absolute_To(a: Vector3): void {
    if (this.X > 0) {
      if (a.X < this.X) this.X = a.X
    } else {
      if (-a.X > this.X) this.X = -a.X
    }

    if (this.Y > 0) {
      if (a.Y < this.Y) this.Y = a.Y
    } else {
      if (-a.Y > this.Y) this.Y = -a.Y
    }

    if (this.Z > 0) {
      if (a.Z < this.Z) this.Z = a.Z
    } else {
      if (-a.Z > this.Z) this.Z = -a.Z
    }
  }

  Is_Valid(): boolean {
    return WWMath.Is_Valid_Float(this.X) && WWMath.Is_Valid_Float(this.Y) && WWMath.Is_Valid_Float(this.Z)
  }

  /** Accurate distance calculation. */
  static Distance(p1: Vector3, p2: Vector3): number {
    const x = fround(p1.X - p2.X)
    const y = fround(p1.Y - p2.Y)
    const z = fround(p1.Z - p2.Z)
    return WWMath.Sqrt(sum3(x, x, y, y, z, z))
  }

  /** Fast but inaccurate distance calculation. */
  static Quick_Distance(p1: Vector3, p2: Vector3): number {
    return p1.minus(p2).Quick_Length()
  }

  static Lerp(a: Vector3, b: Vector3, alpha: number, set_result: Vector3): void {
    set_result.X = WWMath.Lerp(a.X, b.X, alpha)
    set_result.Y = WWMath.Lerp(a.Y, b.Y, alpha)
    set_result.Z = WWMath.Lerp(a.Z, b.Z, alpha)
  }

  Convert_To_ABGR(): number {
    return ((255 << 24) | (byte(this.Z) << 16) | (byte(this.Y) << 8) | byte(this.X)) >>> 0
  }

  /** Covers both functions of the C++, with and without alpha. */
  Convert_To_ARGB(alpha = 1): number {
    return ((byte(alpha) << 24) | (byte(this.X) << 16) | (byte(this.Y) << 8) | byte(this.Z)) >>> 0
  }
}

/** The value at `at` on the line through (from1, value1) and (from2, value2). */
const find = (value1: number, value2: number, at: number, from1: number, from2: number): number =>
  fround(value1 + fround(fround(at - from1) * fround(fround(value2 - value1) / fround(from2 - from1))))

/** For Vector2 it is Equal_Within_Epsilon_Vector2, for Quaternion Equal_Within_Epsilon_Quaternion. */
export function Equal_Within_Epsilon(a: Vector3, b: Vector3, epsilon: number): boolean {
  return Math.abs(fround(a.X - b.X)) < epsilon && Math.abs(fround(a.Y - b.Y)) < epsilon && Math.abs(fround(a.Z - b.Z)) < epsilon
}

/** For the others it is Swap_Vector2 and Swap_Vector4. */
export function Swap(a: Vector3, b: Vector3): void {
  const { X, Y, Z } = a
  a.set(b)
  b.Set(X, Y, Z)
}
