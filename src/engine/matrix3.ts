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

// Translated to TypeScript and changed: WWMath/matrix3.h and matrix3.cpp.

import type { Matrix3D } from './matrix3d.ts'
import type { Matrix4x4 } from './matrix4.ts'
import { type Quaternion, Set_Rotation_Rows } from './quat.ts'
import { Vector3 } from './vector3.ts'
import { sum2, sum3, WWMATH_EPSILON, WWMath } from './wwmath.ts'

const fround = Math.fround
/** For Multiply */
const tmp = new Float32Array(9)

/** Row `i` of a and column `j` of b, for matrices of `m` and `n` numbers a row. */
export const ROWCOL = (a: Float32Array, m: number, i: number, b: Float32Array, n: number, j: number): number =>
  sum3(a[m * i]!, b[j]!, a[m * i + 1]!, b[n + j]!, a[m * i + 2]!, b[2 * n + j]!)

/**
 * The numbers of a matrix lie in one Float32Array: Row[i][j] of the C++ is Row[3 * i + j] here, or at(i, j).
 * Of the C++'s constructors there are the one without parameters, Matrix3x3(bool identity) and `of`. The others are the functions Set.
 */
export class Matrix3x3 {
  readonly Row = new Float32Array(9)

  constructor(identity = false) {
    if (identity) {
      this.Make_Identity()
    }
  }
  /** The constructor with nine numbers. */
  static of(...m: Parameters<Matrix3x3['Set']>): Matrix3x3 {
    const result = new Matrix3x3()
    result.Set(...m)
    return result
  }
  clone(): Matrix3x3 { return new Matrix3x3().set(this) }

  /** Operator = with a Matrix3D or a Matrix4x4 is Set_Matrix3D or Set_Matrix4x4. */
  set(m: Matrix3x3): this { this.Row.set(m.Row); return this }

  at(i: number, j: number): number { return this.Row[3 * i + j]! }
  setAt(i: number, j: number, value: number): void { this.Row[3 * i + j] = value }

  Set(m11: number, m12: number, m13: number, m21: number, m22: number, m23: number, m31: number, m32: number, m33: number): void {
    const Row = this.Row
    Row[0] = m11; Row[1] = m12; Row[2] = m13
    Row[3] = m21; Row[4] = m22; Row[5] = m23
    Row[6] = m31; Row[7] = m32; Row[8] = m33
  }

  Set_Matrix3D(m: Matrix3D): void { this.Set_Rows(m.Row) }
  Set_Matrix4x4(m: Matrix4x4): void { this.Set_Rows(m.Row) }

  private Set_Rows(m: Float32Array): void {
    this.Set(m[0]!, m[1]!, m[2]!, m[4]!, m[5]!, m[6]!, m[8]!, m[9]!, m[10]!)
  }

  Set_Vector3_Vector3_Vector3(r0: Vector3, r1: Vector3, r2: Vector3): void {
    this.Set(r0.X, r0.Y, r0.Z, r1.X, r1.Y, r1.Z, r2.X, r2.Y, r2.Z)
  }

  Set_Vector3_float(axis: Vector3, angle: number): void {
    this.Set_Vector3_float_float(axis, WWMath.Sinf(angle), WWMath.Cosf(angle))
  }

  Set_Vector3_float_float(axis: Vector3, s: number, c: number): void {
    const { X, Y, Z } = axis
    const t = fround(1 - c)

    this.Set(
      fround(fround(X * X) + fround(c * fround(1 - fround(X * X)))),
      sum2(fround(X * Y), t, -Z, s),
      sum2(fround(Z * X), t, Y, s),

      sum2(fround(X * Y), t, Z, s),
      fround(fround(Y * Y) + fround(c * fround(1 - fround(Y * Y)))),
      sum2(fround(Y * Z), t, -X, s),

      sum2(fround(Z * X), t, -Y, s),
      sum2(fround(Y * Z), t, X, s),
      fround(fround(Z * Z) + fround(c * fround(1 - fround(Z * Z)))),
    )
  }

  Set_Quaternion(q: Quaternion): void {
    Set_Rotation_Rows(this.Row, 3, q)
  }

  Make_Identity(): void {
    this.Set(1, 0, 0, 0, 1, 0, 0, 0, 1)
  }

  Transpose(): Matrix3x3 {
    const Row = this.Row
    return Matrix3x3.of(Row[0]!, Row[3]!, Row[6]!, Row[1]!, Row[4]!, Row[7]!, Row[2]!, Row[5]!, Row[8]!)
  }

  /** Gauss-Jordan elimination with partial pivoting */
  Inverse(): Matrix3x3 {
    const a = this.clone() // As a evolves from original mat into identity
    const b = new Matrix3x3(true) // b evolves from identity into inverse(a)

    // Loop over cols of a from left to right, eliminating above and below diagonal
    for (let j = 0; j < 3; j++) {
      // Find largest pivot in column j among rows j..3
      let i1 = j
      for (let i = j + 1; i < 3; i++) {
        if (Math.abs(a.at(i, j)) > Math.abs(a.at(i1, j))) {
          i1 = i
        }
      }

      // Swap rows i1 and j in a and b to put pivot on diagonal
      a.Swap_Rows(i1, j)
      b.Swap_Rows(i1, j)

      // Scale row j to have a unit diagonal. A singular matrix can't be inverted: the C++ goes on all the same.
      const ook = fround(1 / a.at(j, j))
      for (let k = 0; k < 3; k++) {
        b.setAt(j, k, fround(b.at(j, k) * ook))
        a.setAt(j, k, fround(a.at(j, k) * ook))
      }

      // Eliminate off-diagonal elems in col j of a, doing identical ops to b
      for (let i = 0; i < 3; i++) {
        if (i !== j) {
          const aij = a.at(i, j)
          for (let k = 0; k < 3; k++) {
            b.setAt(i, k, fround(b.at(i, k) - fround(b.at(j, k) * aij)))
            a.setAt(i, k, fround(a.at(i, k) - fround(a.at(j, k) * aij)))
          }
        }
      }
    }
    return b
  }

  private Swap_Rows(i: number, j: number): void {
    for (let k = 0; k < 3; k++) {
      const tmp = this.at(i, k)
      this.setAt(i, k, this.at(j, k))
      this.setAt(j, k, tmp)
    }
  }

  Determinant(): number {
    const Row = this.Row
    const first = fround(Row[0]! * sum2(Row[4]!, Row[8]!, -Row[5]!, Row[7]!))
    const second = fround(Row[1]! * sum2(Row[3]!, Row[8]!, -Row[5]!, Row[6]!))
    const third = fround(Row[2]! * sum2(Row[3]!, Row[7]!, -Row[4]!, Row[6]!))
    return fround(fround(first - second) - third) // a fault of the C++: the third should be added
  }

  plusEquals(m: Matrix3x3): this { return this.set(this.plus(m)) }
  minusEquals(m: Matrix3x3): this { return this.set(this.minus(m)) }
  timesEquals(d: number): this {
    for (let k = 0; k < 9; k++) this.Row[k] = fround(this.Row[k]! * d)
    return this
  }
  dividedByEquals(d: number): this { return this.timesEquals(fround(1 / d)) }

  negated(): Matrix3x3 {
    const result = new Matrix3x3()
    for (let k = 0; k < 9; k++) result.Row[k] = -this.Row[k]!
    return result
  }
  plus(b: Matrix3x3): Matrix3x3 {
    const result = new Matrix3x3()
    Matrix3x3.Add(this, b, result)
    return result
  }
  minus(b: Matrix3x3): Matrix3x3 {
    const result = new Matrix3x3()
    Matrix3x3.Subtract(this, b, result)
    return result
  }
  dividedBy(d: number): Matrix3x3 { return this.clone().dividedByEquals(d) }

  /** With a Matrix3x3. The others: times_Matrix3D, times_float, times_Vector3. */
  times(b: Matrix3x3): Matrix3x3 {
    const result = new Matrix3x3()
    Matrix3x3.Multiply(this, b, result)
    return result
  }
  times_Matrix3D(b: Matrix3D): Matrix3x3 {
    const result = new Matrix3x3()
    Matrix3x3.Multiply_Matrix3x3_Matrix3D_Matrix3x3(this, b, result)
    return result
  }
  times_float(d: number): Matrix3x3 { return this.clone().timesEquals(d) }
  times_Vector3(v: Vector3): Vector3 {
    const result = new Vector3()
    Matrix3x3.Rotate_Vector(this, v, result)
    return result
  }

  equals(b: Matrix3x3): boolean {
    for (let k = 0; k < 9; k++) if (this.Row[k] !== b.Row[k]) return false
    return true
  }

  /** Post-multiplies an x rotation onto the current matrix. Rotate_X(s, c) is Rotate_X_float_float, and so for Y and Z. */
  Rotate_X(theta: number): void { this.Rotate_X_float_float(WWMath.Sinf(theta), WWMath.Cosf(theta)) }
  Rotate_X_float_float(s: number, c: number): void { Rotate_Columns(this.Row, 3, 1, 2, s, c) }
  /** Post-multiplies the matrix with a rotation about Y. */
  Rotate_Y(theta: number): void { this.Rotate_Y_float_float(WWMath.Sinf(theta), WWMath.Cosf(theta)) }
  Rotate_Y_float_float(s: number, c: number): void { Rotate_Columns(this.Row, 3, 0, 2, -s, c) }
  /** Post-multiplies the matrix with a rotation about Z. */
  Rotate_Z(theta: number): void { this.Rotate_Z_float_float(WWMath.Sinf(theta), WWMath.Cosf(theta)) }
  Rotate_Z_float_float(s: number, c: number): void { Rotate_Columns(this.Row, 3, 0, 1, s, c) }

  /** Approximates the rotation about the X axis. */
  Get_X_Rotation(): number {
    const v = this.times_Vector3(new Vector3(0, 1, 0))
    return WWMath.Atan2(v.Z, v.Y)
  }

  /** Approximates the rotation about the Y axis. */
  Get_Y_Rotation(): number {
    const v = this.times_Vector3(new Vector3(0, 0, 1))
    return WWMath.Atan2(v.X, v.Z)
  }

  /** Approximates the rotation about the Z axis. */
  Get_Z_Rotation(): number {
    const v = this.times_Vector3(new Vector3(1, 0, 0))
    return WWMath.Atan2(v.Y, v.X)
  }

  /** These cover both functions of the C++: they write into `set`, or into a new vector. */
  Get_X_Vector(set = new Vector3()): Vector3 { set.Set(this.Row[0]!, this.Row[3]!, this.Row[6]!); return set }
  Get_Y_Vector(set = new Vector3()): Vector3 { set.Set(this.Row[1]!, this.Row[4]!, this.Row[7]!); return set }
  Get_Z_Vector(set = new Vector3()): Vector3 { set.Set(this.Row[2]!, this.Row[5]!, this.Row[8]!); return set }

  static Add(a: Matrix3x3, b: Matrix3x3, c: Matrix3x3): void {
    for (let k = 0; k < 9; k++) c.Row[k] = fround(a.Row[k]! + b.Row[k]!)
  }

  static Subtract(a: Matrix3x3, b: Matrix3x3, c: Matrix3x3): void {
    for (let k = 0; k < 9; k++) c.Row[k] = fround(a.Row[k]! - b.Row[k]!)
  }

  /** The result may go into A or, as in the C++, into B. */
  static Multiply(A: Matrix3x3, B: Matrix3x3, set_res: Matrix3x3): void {
    let a = A.Row
    if (set_res === A) {
      tmp.set(a)
      a = tmp
    }
    const b = B.Row
    const res = set_res.Row
    for (let j = 0; j < 3; j++) {
      const tmp1 = b[j]!
      const tmp2 = b[3 + j]!
      const tmp3 = b[6 + j]!

      res[j] = sum3(a[0]!, tmp1, a[1]!, tmp2, a[2]!, tmp3)
      res[3 + j] = sum3(a[3]!, tmp1, a[4]!, tmp2, a[5]!, tmp3)
      res[6 + j] = sum3(a[6]!, tmp1, a[7]!, tmp2, a[8]!, tmp3)
    }
  }

  static Multiply_Matrix3D_Matrix3x3_Matrix3x3(a: Matrix3D, b: Matrix3x3, res: Matrix3x3): void {
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) res.Row[3 * i + j] = ROWCOL(a.Row, 4, i, b.Row, 3, j)
  }

  static Multiply_Matrix3x3_Matrix3D_Matrix3x3(a: Matrix3x3, b: Matrix3D, res: Matrix3x3): void {
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) res.Row[3 * i + j] = ROWCOL(a.Row, 3, i, b.Row, 4, j)
  }

  static Rotate_Vector(A: Matrix3x3, v: Vector3, out: Vector3): void {
    const { X, Y, Z } = v
    const a = A.Row
    out.X = sum3(a[0]!, X, a[1]!, Y, a[2]!, Z)
    out.Y = sum3(a[3]!, X, a[4]!, Y, a[5]!, Z)
    out.Z = sum3(a[6]!, X, a[7]!, Y, a[8]!, Z)
  }

  static Transpose_Rotate_Vector(A: Matrix3x3, v: Vector3, out: Vector3): void {
    const { X, Y, Z } = v
    const a = A.Row
    out.X = sum3(a[0]!, X, a[3]!, Y, a[6]!, Z)
    out.Y = sum3(a[1]!, X, a[4]!, Y, a[7]!, Z)
    out.Z = sum3(a[2]!, X, a[5]!, Y, a[8]!, Z)
  }

  Is_Orthogonal(): number {
    const Row = this.Row
    const x = new Vector3(Row[0], Row[1], Row[2])
    const y = new Vector3(Row[3], Row[4], Row[5])
    const z = new Vector3(Row[6], Row[7], Row[8])

    if (Vector3.Dot_Product(x, y) > WWMATH_EPSILON) return 0
    if (Vector3.Dot_Product(y, z) > WWMATH_EPSILON) return 0
    if (Vector3.Dot_Product(z, x) > WWMATH_EPSILON) return 0

    if (Math.abs(fround(x.Length() - 1)) > WWMATH_EPSILON) return 0
    if (Math.abs(fround(y.Length() - 1)) > WWMATH_EPSILON) return 0
    if (Math.abs(fround(z.Length() - 1)) > WWMATH_EPSILON) return 0

    return 1
  }

  Re_Orthogonalize(): void {
    if (!Re_Orthogonalize_Rows(this.Row, 3)) this.Make_Identity()
  }

  Rotate_AABox_Extent(extent: Vector3, set_extent: Vector3): void {
    // push each extent out to the projections of the original extents
    for (let i = 0; i < 3; i++) {
      set_extent.setAt(i, 0)

      for (let j = 0; j < 3; j++) {
        set_extent.setAt(i, fround(set_extent.at(i) + Math.abs(fround(this.Row[3 * i + j]! * extent.at(j)))))
      }
    }
  }

  static readonly Identity = Matrix3x3.of(1, 0, 0, 0, 1, 0, 0, 0, 1)
  static readonly RotateX90 = Matrix3x3.of(1, 0, 0, 0, 0, -1, 0, 1, 0)
  static readonly RotateX180 = Matrix3x3.of(1, 0, 0, 0, -1, 0, 0, 0, -1)
  static readonly RotateX270 = Matrix3x3.of(1, 0, 0, 0, 0, 1, 0, -1, 0)
  static readonly RotateY90 = Matrix3x3.of(0, 0, 1, 0, 1, 0, -1, 0, 0)
  static readonly RotateY180 = Matrix3x3.of(-1, 0, 0, 0, 1, 0, 0, 0, -1)
  static readonly RotateY270 = Matrix3x3.of(0, 0, -1, 0, 1, 0, 1, 0, 0)
  static readonly RotateZ90 = Matrix3x3.of(0, -1, 0, 1, 0, 0, 0, 0, 1)
  static readonly RotateZ180 = Matrix3x3.of(-1, 0, 0, 0, -1, 0, 0, 0, 1)
  static readonly RotateZ270 = Matrix3x3.of(0, 1, 0, -1, 0, 0, 0, 0, 1)
}

/** In each of the three rows: column j becomes c*j + s*k, and column k becomes -s*j + c*k. */
export function Rotate_Columns(Row: Float32Array, n: number, j: number, k: number, s: number, c: number): void {
  for (let row = 0; row < 3 * n; row += n) {
    const tmp1 = Row[row + j]!
    const tmp2 = Row[row + k]!
    Row[row + j] = sum2(c, tmp1, s, tmp2)
    Row[row + k] = sum2(-s, tmp1, c, tmp2)
  }
}

/** Re_Orthogonalize of Matrix3x3 and of Matrix3D. False where one of the vectors is too short: then the matrix has to become the identity. */
export function Re_Orthogonalize_Rows(Row: Float32Array, n: number): boolean {
  const x = new Vector3(Row[0], Row[1], Row[2])
  const y = new Vector3(Row[n], Row[n + 1], Row[n + 2])
  const z = new Vector3()

  Vector3.Cross_Product(x, y, z)
  Vector3.Cross_Product(z, x, y)

  const rows = [x, y, z]
  for (const v of rows) {
    const len = v.Length()
    if (len < WWMATH_EPSILON) {
      return false
    }
    v.dividedByEquals(len)
  }

  rows.forEach((v, i) => {
    Row[n * i] = v.X
    Row[n * i + 1] = v.Y
    Row[n * i + 2] = v.Z
  })
  return true
}

/** The angle is in radians. Without the angle, from its sine and cosine: Create_X_Rotation_Matrix3_float_float, and so for Y and Z. */
export function Create_X_Rotation_Matrix3(rad: number): Matrix3x3 {
  return Create_X_Rotation_Matrix3_float_float(WWMath.Sinf(rad), WWMath.Cosf(rad))
}
export const Create_X_Rotation_Matrix3_float_float = (s: number, c: number): Matrix3x3 => Matrix3x3.of(1, 0, 0, 0, c, -s, 0, s, c)

export function Create_Y_Rotation_Matrix3(rad: number): Matrix3x3 {
  return Create_Y_Rotation_Matrix3_float_float(WWMath.Sinf(rad), WWMath.Cosf(rad))
}
export const Create_Y_Rotation_Matrix3_float_float = (s: number, c: number): Matrix3x3 => Matrix3x3.of(c, 0, s, 0, 1, 0, -s, 0, c)

export function Create_Z_Rotation_Matrix3(rad: number): Matrix3x3 {
  return Create_Z_Rotation_Matrix3_float_float(WWMath.Sinf(rad), WWMath.Cosf(rad))
}
export const Create_Z_Rotation_Matrix3_float_float = (s: number, c: number): Matrix3x3 => Matrix3x3.of(c, -s, 0, s, c, 0, 0, 0, 1)
