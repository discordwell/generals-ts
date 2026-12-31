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

// Translated to TypeScript and changed: WWMath/matrix4.h and matrix4.cpp.

import { gm_tan } from './gamemath.ts'
import { ROWCOL } from './matrix3.ts'
import type { Matrix3D } from './matrix3d.ts'
import type { Ref } from './ref.ts'
import { Vector3 } from './vector3.ts'
import { Vector4 } from './vector4.ts'
import { sum2, sum3, sum4 } from './wwmath.ts'

const fround = Math.fround

/**
 * The numbers of a matrix lie in one Float32Array: Row[i][j] of the C++ is Row[4 * i + j] here, or at(i, j).
 * Of the C++'s constructors there are the one without parameters, Matrix4x4(bool identity) and `of`. The others are the functions Init.
 * The functions Add, Subtract and Multiply of two matrices are plus, minus and times.
 */
export class Matrix4x4 {
  readonly Row = new Float32Array(16)

  constructor(identity = false) {
    if (identity) {
      this.Make_Identity()
    }
  }
  /** The constructor with sixteen numbers. */
  static of(...m: Parameters<Matrix4x4['Init']>): Matrix4x4 {
    const result = new Matrix4x4()
    result.Init(...m)
    return result
  }
  clone(): Matrix4x4 { return new Matrix4x4().set(this) }

  set(m: Matrix4x4): this {
    for (let i = 0; i < 16; i++) this.Row[i] = m.Row[i]!
    return this
  }

  at(i: number, j: number): number { return this.Row[4 * i + j]! }
  setAt(i: number, j: number, value: number): void { this.Row[4 * i + j] = value }

  Make_Identity(): void {
    this.Init(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)
  }

  Make_Translation(x: number, y: number, z: number): void {
    this.Init(1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z, 0, 0, 0, 1)
  }

  Make_Scale(x: number, y: number, z: number): void {
    this.Init(x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1)
  }

  Init(
    m11: number, m12: number, m13: number, m14: number,
    m21: number, m22: number, m23: number, m24: number,
    m31: number, m32: number, m33: number, m34: number,
    m41: number, m42: number, m43: number, m44: number,
  ): void {
    const Row = this.Row
    Row[0] = m11; Row[1] = m12; Row[2] = m13; Row[3] = m14
    Row[4] = m21; Row[5] = m22; Row[6] = m23; Row[7] = m24
    Row[8] = m31; Row[9] = m32; Row[10] = m33; Row[11] = m34
    Row[12] = m41; Row[13] = m42; Row[14] = m43; Row[15] = m44
  }

  // Init(const Matrix3x3 &) is declared in the C++ and has no body.
  Init_Matrix3D(m: Matrix3D): void {
    this.Row.set(m.Row)
    this.Row[12] = 0; this.Row[13] = 0; this.Row[14] = 0; this.Row[15] = 1
  }

  /** Initializes the rows from the given Vector4s. */
  Init_Vector4_Vector4_Vector4_Vector4(r0: Vector4, r1: Vector4, r2: Vector4, r3: Vector4): void {
    this.Init(r0.X, r0.Y, r0.Z, r0.W, r1.X, r1.Y, r1.Z, r1.W, r2.X, r2.Y, r2.Z, r2.W, r3.X, r3.Y, r3.Z, r3.W)
  }

  /**
   * The result of this projection will be that points inside the volume will have all coords between -1 and +1. A point at znear will project to
   * z=-1. A point at zfar will project to z=+1, as in OpenGL.
   * WARNING: Note that the znear and zfar parameters are positive distances to the clipping planes even though in the camera coordinate system,
   * the clipping planes are at negative z coordinates. This holds for all of the projection initializations.
   */
  Init_Ortho(left: number, right: number, bottom: number, top: number, znear: number, zfar: number): void {
    const Row = this.Row
    this.Make_Identity()
    Row[0] = fround(2 / fround(right - left))
    Row[3] = fround(-fround(right + left) / fround(right - left))
    Row[5] = fround(2 / fround(top - bottom))
    Row[7] = fround(-fround(top + bottom) / fround(top - bottom))
    Row[10] = fround(-2 / fround(zfar - znear))
    Row[11] = fround(-fround(zfar + znear) / fround(zfar - znear))
  }

  /**
   * The field of view angles are in radians. With left, right, bottom, top it is Init_Perspective_float_float_float_float_float_float.
   * The C++ takes tan of the C library here, and so its last bit can be another one. Only the projectors of textures (shadows) use it.
   */
  Init_Perspective(hfov: number, vfov: number, znear: number, zfar: number): void {
    this.Make_Identity()
    this.Row[0] = fround(1 / gm_tan(hfov * 0.5))
    this.Row[5] = fround(1 / gm_tan(vfov * 0.5))
    this.Init_Perspective_Depth(znear, zfar)
  }

  Init_Perspective_float_float_float_float_float_float(left: number, right: number, bottom: number, top: number, znear: number, zfar: number): void {
    const Row = this.Row
    this.Make_Identity()
    Row[0] = fround((2 * znear) / fround(right - left))
    Row[2] = fround(fround(right + left) / fround(right - left))
    Row[5] = fround((2 * znear) / fround(top - bottom))
    Row[6] = fround(fround(top + bottom) / fround(top - bottom))
    this.Init_Perspective_Depth(znear, zfar)
  }

  private Init_Perspective_Depth(znear: number, zfar: number): void {
    this.Row[10] = fround(-fround(zfar + znear) / fround(zfar - znear))
    this.Row[11] = fround(-(2 * zfar * znear) / fround(zfar - znear))
    this.Row[14] = -1
    this.Row[15] = 0
  }

  Transpose(): Matrix4x4 {
    const result = new Matrix4x4()
    To_D3DMATRIX_Matrix4x4(result.Row, this)
    return result
  }

  /** With a determinant below 1e-8 it returns null and leaves `out` as it was. As in the reference: Electronic Arts' release has a function that it says does not work. */
  static Inverse(out: Matrix4x4, detOut: Ref<number> | null, m: Matrix4x4): Matrix4x4 | null {
    // Read matrix elements
    const Row = m.Row
    const m00 = Row[0]!, m01 = Row[4]!, m02 = Row[8]!, m03 = Row[12]!
    const m10 = Row[1]!, m11 = Row[5]!, m12 = Row[9]!, m13 = Row[13]!
    const m20 = Row[2]!, m21 = Row[6]!, m22 = Row[10]!, m23 = Row[14]!
    const m30 = Row[3]!, m31 = Row[7]!, m32 = Row[11]!, m33 = Row[15]!

    // Compute 2x2 determinants (minors) used for cofactors
    // s0..s5: sub-determinants of the upper-left 2x2 blocks, used in cofactor expansion
    const s0 = sum2(m00, m11, -m10, m01)
    const s1 = sum2(m00, m12, -m10, m02)
    const s2 = sum2(m00, m13, -m10, m03)
    const s3 = sum2(m01, m12, -m11, m02)
    const s4 = sum2(m01, m13, -m11, m03)
    const s5 = sum2(m02, m13, -m12, m03)

    // c0..c5: sub-determinants of the lower-right 2x2 blocks, used in cofactor expansion
    const c5 = sum2(m22, m33, -m32, m23)
    const c4 = sum2(m21, m33, -m31, m23)
    const c3 = sum2(m21, m32, -m31, m22)
    const c2 = sum2(m20, m33, -m30, m23)
    const c1 = sum2(m20, m32, -m30, m22)
    const c0 = sum2(m20, m31, -m30, m21)

    // Compute determinant of 4x4 matrix
    // Using cofactor expansion along the first row
    // If det is near zero, the matrix is singular and cannot be inverted
    const det = fround(fround(sum4(s0, c5, -s1, c4, s2, c3, s3, c2) - fround(s4 * c1)) + fround(s5 * c0))

    if (detOut) detOut.value = det

    if (Math.abs(det) < fround(1e-8)) return null

    const invDet = fround(1 / det)

    // Compute inverse matrix using adjugate / determinant
    // The adjugate matrix is the transpose of the cofactor matrix
    // Multiplies each cofactor by 1/det to get the inverse
    // Writes in column-major order to match engine conventions
    const to = out.Row
    to[0] = fround(sum3(m11, c5, -m12, c4, m13, c3) * invDet)
    to[4] = fround(sum3(-m01, c5, m02, c4, -m03, c3) * invDet)
    to[8] = fround(sum3(m31, s5, -m32, s4, m33, s3) * invDet)
    to[12] = fround(sum3(-m21, s5, m22, s4, -m23, s3) * invDet)

    to[1] = fround(sum3(-m10, c5, m12, c2, -m13, c1) * invDet)
    to[5] = fround(sum3(m00, c5, -m02, c2, m03, c1) * invDet)
    to[9] = fround(sum3(-m30, s5, m32, s2, -m33, s1) * invDet)
    to[13] = fround(sum3(m20, s5, -m22, s2, m23, s1) * invDet)

    to[2] = fround(sum3(m10, c4, -m11, c2, m13, c0) * invDet)
    to[6] = fround(sum3(-m00, c4, m01, c2, -m03, c0) * invDet)
    to[10] = fround(sum3(m30, s4, -m31, s2, m33, s0) * invDet)
    to[14] = fround(sum3(-m20, s4, m21, s2, -m23, s0) * invDet)

    to[3] = fround(sum3(-m10, c3, m11, c1, -m12, c0) * invDet)
    to[7] = fround(sum3(m00, c3, -m01, c1, m02, c0) * invDet)
    to[11] = fround(sum3(-m30, s3, m31, s1, -m32, s0) * invDet)
    to[15] = fround(sum3(m20, s3, -m21, s1, m22, s0) * invDet)

    return out
  }

  /** Of a matrix that cannot be inverted the C++ returns what lay in memory, and this returns zeros. */
  Inverse(): Matrix4x4 {
    const inv = new Matrix4x4()
    Matrix4x4.Inverse(inv, null, this)
    return inv
  }

  plusEquals(m: Matrix4x4): this {
    for (let k = 0; k < 16; k++) this.Row[k] = fround(this.Row[k]! + m.Row[k]!)
    return this
  }
  minusEquals(m: Matrix4x4): this {
    for (let k = 0; k < 16; k++) this.Row[k] = k % 4 === 3 ? fround(this.Row[k]! + m.Row[k]!) : fround(this.Row[k]! - m.Row[k]!) // Vector4's fault: it adds W
    return this
  }
  timesEquals(d: number): this {
    for (let k = 0; k < 16; k++) this.Row[k] = fround(this.Row[k]! * d)
    return this
  }
  dividedByEquals(d: number): this { return this.timesEquals(d) } // a fault of the C++: it multiplies

  negated(): Matrix4x4 {
    const result = new Matrix4x4()
    for (let k = 0; k < 16; k++) result.Row[k] = -this.Row[k]!
    return result
  }
  plus(b: Matrix4x4): Matrix4x4 { return this.clone().plusEquals(b) }
  minus(b: Matrix4x4): Matrix4x4 {
    const result = new Matrix4x4()
    for (let k = 0; k < 16; k++) result.Row[k] = fround(this.Row[k]! - b.Row[k]!)
    return result
  }
  dividedBy(d: number): Matrix4x4 { return this.clone().timesEquals(fround(1 / d)) }

  /** With a Matrix4x4. The others: times_Matrix3D, times_float, times_Vector3, times_Vector4. A Matrix3D times a Matrix4x4 is Multiply_Matrix3D_Matrix4x4_Matrix4x4. */
  times(b: Matrix4x4): Matrix4x4 {
    const result = new Matrix4x4()
    Matrix4x4.Multiply(this, b, result)
    return result
  }
  times_Matrix3D(b: Matrix3D): Matrix4x4 {
    const result = new Matrix4x4()
    Matrix4x4.Multiply_Matrix4x4_Matrix3D_Matrix4x4(this, b, result)
    return result
  }
  times_float(d: number): Matrix4x4 { return this.clone().timesEquals(d) }

  /** Multiply a Matrix4x4 by a Vector3 (assumes w=1.0!!!). Yields a Vector4 result */
  times_Vector3(v: Vector3): Vector4 {
    return this.times_Vector4(new Vector4(v.X, v.Y, v.Z, 1))
  }
  times_Vector4(v: Vector4): Vector4 {
    const result = new Vector4()
    Matrix4x4.Transform_Vector_Matrix4x4_Vector4_Vector4(this, v, result)
    return result
  }

  equals(b: Matrix4x4): boolean {
    for (let k = 0; k < 16; k++) if (this.Row[k] !== b.Row[k]) return false
    return true
  }

  /** The result must not go into a or b. */
  static Multiply(a: Matrix4x4, b: Matrix4x4, res: Matrix4x4): void {
    Multiply_Rows(a.Row, 4, b.Row, res.Row)
  }

  static Multiply_Matrix3D_Matrix4x4_Matrix4x4(a: Matrix3D, b: Matrix4x4, res: Matrix4x4): void {
    Multiply_Rows(a.Row, 3, b.Row, res.Row)

    // last row of a is 0,0,0,1
    // this leaves the last row of b unchanged
    for (let k = 12; k < 16; k++) res.Row[k] = b.Row[k]!
  }

  static Multiply_Matrix4x4_Matrix3D_Matrix4x4(a: Matrix4x4, b: Matrix3D, res: Matrix4x4): void {
    // the last row of b is 0,0,0,1
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 3; j++) res.Row[4 * i + j] = ROWCOL(a.Row, 4, i, b.Row, 4, j)
      res.Row[4 * i + 3] = fround(ROWCOL(a.Row, 4, i, b.Row, 4, 3) + a.Row[4 * i + 3]!)
    }
  }

  /** The others: Transform_Vector_Matrix4x4_Vector3_Vector4 and Transform_Vector_Matrix4x4_Vector4_Vector4. */
  static Transform_Vector(A: Matrix4x4, v: Vector3, out: Vector3): void {
    const { X, Y, Z } = v
    const a = A.Row
    out.X = fround(sum3(a[0]!, X, a[1]!, Y, a[2]!, Z) + a[3]!)
    out.Y = fround(sum3(a[4]!, X, a[5]!, Y, a[6]!, Z) + a[7]!)
    out.Z = fround(sum3(a[8]!, X, a[9]!, Y, a[10]!, Z) + a[11]!)
  }

  static Transform_Vector_Matrix4x4_Vector3_Vector4(A: Matrix4x4, v: Vector3, out: Vector4): void {
    const { X, Y, Z } = v
    const a = A.Row
    out.X = fround(sum3(a[0]!, X, a[1]!, Y, a[2]!, Z) + a[3]!)
    out.Y = fround(sum3(a[4]!, X, a[5]!, Y, a[6]!, Z) + a[7]!)
    out.Z = fround(sum3(a[8]!, X, a[9]!, Y, a[10]!, Z) + a[11]!)
    out.W = 1
  }

  static Transform_Vector_Matrix4x4_Vector4_Vector4(A: Matrix4x4, v: Vector4, out: Vector4): void {
    const { X, Y, Z, W } = v
    const a = A.Row
    out.X = sum4(a[0]!, X, a[1]!, Y, a[2]!, Z, a[3]!, W)
    out.Y = sum4(a[4]!, X, a[5]!, Y, a[6]!, Z, a[7]!, W)
    out.Z = sum4(a[8]!, X, a[9]!, Y, a[10]!, Z, a[11]!, W)
    out.W = sum4(a[12]!, X, a[13]!, Y, a[14]!, Z, a[15]!, W)
  }
}

/** The first `rows` rows of a times b. */
function Multiply_Rows(a: Float32Array, rows: number, b: Float32Array, res: Float32Array): void {
  for (let i = 0; i < 4 * rows; i += 4) {
    for (let j = 0; j < 4; j++) res[i + j] = sum4(a[i]!, b[j]!, a[i + 1]!, b[4 + j]!, a[i + 2]!, b[8 + j]!, a[i + 3]!, b[12 + j]!)
  }
}

/** See To_D3DMATRIX in matrix3d.ts. */
export function To_D3DMATRIX_Matrix4x4(dxm: Float32Array, m: Matrix4x4): Float32Array {
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) dxm[4 * j + i] = m.Row[4 * i + j]!
  return dxm
}

export function To_Matrix4x4(m: Matrix4x4, dxm: Float32Array): Matrix4x4 {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) m.Row[4 * i + j] = dxm[4 * j + i]!
  return m
}
