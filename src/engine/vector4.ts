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

// Translated to TypeScript and changed: WWMath/vector4.h.

import { sum4, WWMath } from './wwmath.ts'

const fround = Math.fround

/** The product of two vectors is Dot_Product. */
export class Vector4 {
  declare X: number
  declare Y: number
  declare Z: number
  declare W: number

  constructor(x = 0, y = 0, z = 0, w = 0) {
    this.X = x
    this.Y = y
    this.Z = z
    this.W = w
  }
  clone(): Vector4 { return new Vector4(this.X, this.Y, this.Z, this.W) }

  set(v: Vector4): this { this.X = v.X; this.Y = v.Y; this.Z = v.Z; this.W = v.W; return this }
  Set(x: number, y: number, z: number, w: number): void { this.X = x; this.Y = y; this.Z = z; this.W = w }

  at(i: number): number { return i === 0 ? this.X : i === 1 ? this.Y : i === 2 ? this.Z : this.W }
  setAt(i: number, value: number): void { if (i === 0) this.X = value; else if (i === 1) this.Y = value; else if (i === 2) this.Z = value; else this.W = value }

  Normalize(): void {
    const len2 = this.Length2()
    if (len2 !== 0) {
      this.timesEquals(WWMath.Inv_Sqrt(len2))
    }
  }

  Length(): number {
    return WWMath.Sqrt(this.Length2())
  }

  /** Returns the square of the length of the vector. */
  Length2(): number {
    return sum4(this.X, this.X, this.Y, this.Y, this.Z, this.Z, this.W, this.W)
  }

  negated(): Vector4 { return new Vector4(-this.X, -this.Y, -this.Z, -this.W) }

  plusEquals(v: Vector4): this {
    this.X = fround(this.X + v.X)
    this.Y = fround(this.Y + v.Y)
    this.Z = fround(this.Z + v.Z)
    this.W = fround(this.W + v.W)
    return this
  }
  minusEquals(v: Vector4): this {
    this.X = fround(this.X - v.X)
    this.Y = fround(this.Y - v.Y)
    this.Z = fround(this.Z - v.Z)
    this.W = fround(this.W + v.W) // a fault of the C++: it adds W
    return this
  }
  timesEquals(k: number): this {
    this.X = fround(this.X * k)
    this.Y = fround(this.Y * k)
    this.Z = fround(this.Z * k)
    this.W = fround(this.W * k)
    return this
  }
  dividedByEquals(k: number): this { return this.timesEquals(fround(1 / k)) }

  times(k: number): Vector4 { return new Vector4(fround(this.X * k), fround(this.Y * k), fround(this.Z * k), fround(this.W * k)) }
  dividedBy(k: number): Vector4 { return this.times(fround(1 / k)) }
  plus(b: Vector4): Vector4 { return new Vector4(fround(this.X + b.X), fround(this.Y + b.Y), fround(this.Z + b.Z), fround(this.W + b.W)) }
  minus(b: Vector4): Vector4 { return new Vector4(fround(this.X - b.X), fround(this.Y - b.Y), fround(this.Z - b.Z), fround(this.W - b.W)) }

  static Dot_Product(a: Vector4, b: Vector4): number {
    return sum4(a.X, b.X, a.Y, b.Y, a.Z, b.Z, a.W, b.W)
  }

  equals(b: Vector4): boolean {
    return this.X === b.X && this.Y === b.Y && this.Z === b.Z && this.W === b.W
  }

  /** WARNING: No checking is done to ensure that alpha is between 0 and 1. The one that writes into a target is Lerp_Vector4_Vector4_float_Vector4. */
  static Lerp(a: Vector4, b: Vector4, alpha: number): Vector4 {
    return new Vector4(WWMath.Lerp(a.X, b.X, alpha), WWMath.Lerp(a.Y, b.Y, alpha), WWMath.Lerp(a.Z, b.Z, alpha), WWMath.Lerp(a.W, b.W, alpha))
  }

  static Lerp_Vector4_Vector4_float_Vector4(a: Vector4, b: Vector4, alpha: number, set_result: Vector4): void {
    set_result.X = WWMath.Lerp(a.X, b.X, alpha)
    set_result.Y = WWMath.Lerp(a.Y, b.Y, alpha)
    set_result.Z = WWMath.Lerp(a.Z, b.Z, alpha)
    set_result.X = WWMath.Lerp(a.W, b.W, alpha) // a fault of the C++: it writes X and not W
  }

  Is_Valid(): boolean {
    return WWMath.Is_Valid_Float(this.X) && WWMath.Is_Valid_Float(this.Y) && WWMath.Is_Valid_Float(this.Z) && WWMath.Is_Valid_Float(this.W)
  }
}

export function Normalize_Vector4(vec: Vector4): Vector4 {
  const len2 = vec.Length2()
  if (len2 !== 0) {
    return vec.times(WWMath.Inv_Sqrt(len2))
  }
  return new Vector4(0, 0, 0, 0)
}

export function Swap_Vector4(a: Vector4, b: Vector4): void {
  const { X, Y, Z, W } = a
  a.set(b)
  b.Set(X, Y, Z, W)
}
