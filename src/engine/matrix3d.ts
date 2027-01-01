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

// Translated to TypeScript and changed: WWMath/matrix3d.h and matrix3d.cpp. What stands there under ALLOW_TEMPORARIES is not compiled and is left out.

import { type Matrix3x3, Re_Orthogonalize_Rows, Rotate_Columns } from './matrix3.ts'
import { Build_Quaternion, Quaternion, Set_Rotation_Rows, Slerp } from './quat.ts'
import type { Ref } from './ref.ts'
import { Vector3 } from './vector3.ts'
import { sum2, sum3, WWMATH_EPSILON, WWMath } from './wwmath.ts'

const fround = Math.fround

/** row.X * tmp1 + row.Y * tmp2 + row.Z * tmp3, for the row that begins at `row` */
const submul = (Row: Float32Array, row: number, tmp1: number, tmp2: number, tmp3: number): number =>
  sum3(Row[row]!, tmp1, Row[row + 1]!, tmp2, Row[row + 2]!, tmp3)
/** The same plus row.W */
const submul_W = (Row: Float32Array, row: number, tmp1: number, tmp2: number, tmp3: number): number =>
  fround(submul(Row, row, tmp1, tmp2, tmp3) + Row[row + 3]!)

/**
 * 3D Transformation matrices. This class is really a 4x4 homogeneous matrix where the last row is assumed to always be 0 0 0 1.
 * The vectors are columns, so normally transformations are post-multiplied. Translate, Rotate_X and so on all perform post-multiplication with the current matrix.
 *
 * The numbers lie in one Float32Array: Row[i][j] of the C++ is Row[4 * i + j] here, or at(i, j).
 * Of the C++'s constructors there are the one without parameters, Matrix3D(bool init) and `of`. The others are the functions Set.
 */
export class Matrix3D {
  readonly Row: Float32Array

  /** `Row`: room for twelve numbers, for whoever has many that stay together */
  constructor(init = false, Row = new Float32Array(12)) {
    this.Row = Row
    if (init) this.Make_Identity()
  }
  /** The constructor with twelve numbers. */
  static of(...m: Parameters<Matrix3D['Set']>): Matrix3D {
    const result = new Matrix3D()
    result.Set(...m)
    return result
  }
  clone(): Matrix3D { return new Matrix3D().set(this) }

  /** Number by number: for so few of them that is much faster than Float32Array.set. */
  set(m: Matrix3D): this {
    const { Row } = this
    const from = m.Row
    Row[0] = from[0]!; Row[1] = from[1]!; Row[2] = from[2]!; Row[3] = from[3]!
    Row[4] = from[4]!; Row[5] = from[5]!; Row[6] = from[6]!; Row[7] = from[7]!
    Row[8] = from[8]!; Row[9] = from[9]!; Row[10] = from[10]!; Row[11] = from[11]!
    return this
  }

  at(i: number, j: number): number { return this.Row[4 * i + j]! }
  setAt(i: number, j: number, value: number): void { this.Row[4 * i + j] = value }

  Set(
    m11: number, m12: number, m13: number, m14: number,
    m21: number, m22: number, m23: number, m24: number,
    m31: number, m32: number, m33: number, m34: number,
  ): void {
    const Row = this.Row
    Row[0] = m11; Row[1] = m12; Row[2] = m13; Row[3] = m14
    Row[4] = m21; Row[5] = m22; Row[6] = m23; Row[7] = m24
    Row[8] = m31; Row[9] = m32; Row[10] = m33; Row[11] = m34
  }

  /** From an array of twelve floats, row after row. */
  Set_float12(m: ArrayLike<number>): void {
    this.Row.set(m)
  }

  /** The three axes, unit vectors, and the position. */
  Set_Vector3_Vector3_Vector3_Vector3(x: Vector3, y: Vector3, z: Vector3, pos: Vector3): void {
    this.Set(x.X, y.X, z.X, pos.X, x.Y, y.Y, z.Y, pos.Y, x.Z, y.Z, z.Z, pos.Z)
  }

  Set_Vector3_float(axis: Vector3, angle: number): void {
    const c = WWMath.Cosf(angle)
    const s = WWMath.Sinf(angle)

    this.Set_Vector3_float_float(axis, s, c)
  }

  Set_Vector3_float_float(axis: Vector3, s: number, c: number): void {
    const { X, Y, Z } = axis
    const t = fround(1 - c)

    this.Set(
      fround(fround(X * X) + fround(c * fround(1 - fround(X * X)))),
      sum2(fround(X * Y), t, -Z, s),
      sum2(fround(Z * X), t, Y, s),
      0,

      sum2(fround(X * Y), t, Z, s),
      fround(fround(Y * Y) + fround(c * fround(1 - fround(Y * Y)))),
      sum2(fround(Y * Z), t, -X, s),
      0,

      sum2(fround(Z * X), t, -Y, s),
      sum2(fround(Y * Z), t, X, s),
      fround(fround(Z * Z) + fround(c * fround(1 - fround(Z * Z)))),
      0,
    )
  }

  Set_Matrix3x3_Vector3(rot: Matrix3x3, pos: Vector3): void {
    this.Set_Rotation_Matrix3x3(rot)
    this.Set_Translation(pos)
  }

  Set_Quaternion_Vector3(rot: Quaternion, pos: Vector3): void {
    this.Set_Rotation(rot)
    this.Set_Translation(pos)
  }

  /** Init a matrix to be a pure translation. */
  Set_Vector3(position: Vector3): void {
    this.Set(1, 0, 0, position.X, 0, 1, 0, position.Y, 0, 0, 1, position.Z)
  }

  /** This covers both functions of the C++: it writes into `set`, or into a new vector. */
  Get_Translation(set = new Vector3()): Vector3 { set.Set(this.Row[3]!, this.Row[7]!, this.Row[11]!); return set }
  Set_Translation(t: Vector3): void { this.Row[3] = t.X; this.Row[7] = t.Y; this.Row[11] = t.Z }

  /** With a Matrix3x3 it is Set_Rotation_Matrix3x3. */
  Set_Rotation(q: Quaternion): void {
    Set_Rotation_Rows(this.Row, 4, q)
  }

  Set_Rotation_Matrix3x3(m: Matrix3x3): void {
    const Row = this.Row
    const from = m.Row
    Row[0] = from[0]!; Row[1] = from[1]!; Row[2] = from[2]!
    Row[4] = from[3]!; Row[5] = from[4]!; Row[6] = from[5]!
    Row[8] = from[6]!; Row[9] = from[7]!; Row[10] = from[8]!
  }

  Get_X_Translation(): number { return this.Row[3]! }
  Get_Y_Translation(): number { return this.Row[7]! }
  Get_Z_Translation(): number { return this.Row[11]! }

  Set_X_Translation(x: number): void { this.Row[3] = x }
  Set_Y_Translation(y: number): void { this.Row[7] = y }
  Set_Z_Translation(z: number): void { this.Row[11] = z }

  Adjust_Translation(t: Vector3): void {
    this.Adjust_X_Translation(t.X)
    this.Adjust_Y_Translation(t.Y)
    this.Adjust_Z_Translation(t.Z)
  }
  Adjust_X_Translation(x: number): void { this.Row[3] = fround(this.Row[3]! + x) }
  Adjust_Y_Translation(y: number): void { this.Row[7] = fround(this.Row[7]! + y) }
  Adjust_Z_Translation(z: number): void { this.Row[11] = fround(this.Row[11]! + z) }

  /** Approximates the rotation about the X axis. These functions cannot be used to re-build a matrix. */
  Get_X_Rotation(): number { return WWMath.Atan2(this.Row[9]!, this.Row[5]!) }
  Get_Y_Rotation(): number { return WWMath.Atan2(this.Row[2]!, this.Row[10]!) }
  Get_Z_Rotation(): number { return WWMath.Atan2(this.Row[4]!, this.Row[0]!) }

  Make_Identity(): void {
    this.Set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0)
  }

  /** Post-Multiplies by a Translation Matrix. */
  Translate(x: number, y: number, z: number): void {
    const Row = this.Row
    for (let i = 0; i < 12; i += 4) Row[i + 3] = fround(Row[i + 3]! + submul(Row, i, x, y, z))
  }
  Translate_Vector3(t: Vector3): void { this.Translate(t.X, t.Y, t.Z) }

  /** Post-Multiplies the matrix by a translation matrix with X only. */
  Translate_X(x: number): void { this.Translate_Column(0, x) }
  Translate_Y(y: number): void { this.Translate_Column(1, y) }
  Translate_Z(z: number): void { this.Translate_Column(2, z) }

  private Translate_Column(j: number, by: number): void {
    const Row = this.Row
    for (let i = 0; i < 12; i += 4) Row[i + 3] = fround(Row[i + 3]! + fround(Row[i + j]! * by))
  }

  /** Post-Multiplies the matrix by a rotation about the X axis. Rotate_X(s, c) is Rotate_X_float_float, and so for Y and Z and for the others below. */
  Rotate_X(theta: number): void { this.Rotate_X_float_float(WWMath.Sinf(theta), WWMath.Cosf(theta)) }
  Rotate_X_float_float(s: number, c: number): void { Rotate_Columns(this.Row, 4, 1, 2, s, c) }
  Rotate_Y(theta: number): void { this.Rotate_Y_float_float(WWMath.Sinf(theta), WWMath.Cosf(theta)) }
  Rotate_Y_float_float(s: number, c: number): void { Rotate_Columns(this.Row, 4, 0, 2, -s, c) }
  Rotate_Z(theta: number): void { this.Rotate_Z_float_float(WWMath.Sinf(theta), WWMath.Cosf(theta)) }
  Rotate_Z_float_float(s: number, c: number): void { Rotate_Columns(this.Row, 4, 0, 1, s, c) }

  /**
   * Uniform scale of all 3 axes. Use Scale methods with Extreme Caution: Get_Orthogonal_Inverse only works with Orthogonal Matrices.
   * For each axis: Scale_float_float_float and Scale_Vector3.
   */
  Scale(scale: number): void {
    this.Scale_float_float_float(scale, scale, scale)
  }

  Scale_float_float_float(x: number, y: number, z: number): void {
    const Row = this.Row
    for (let i = 0; i < 12; i += 4) {
      Row[i] = fround(Row[i]! * x)
      Row[i + 1] = fround(Row[i + 1]! * y)
      Row[i + 2] = fround(Row[i + 2]! * z)
    }
  }

  Scale_Vector3(scale: Vector3): void {
    this.Scale_float_float_float(scale.X, scale.Y, scale.Z)
  }

  /** Pre-multiplies the matrix by a rotation about X. */
  Pre_Rotate_X(theta: number): void { this.Pre_Rotate_X_float_float(WWMath.Sinf(theta), WWMath.Cosf(theta)) }
  Pre_Rotate_X_float_float(s: number, c: number): void { Rotate_Rows(this.Row, 4, 8, 4, s, c) }
  Pre_Rotate_Y(theta: number): void { this.Pre_Rotate_Y_float_float(WWMath.Sinf(theta), WWMath.Cosf(theta)) }
  Pre_Rotate_Y_float_float(s: number, c: number): void { Rotate_Rows(this.Row, 0, 8, 4, -s, c) }
  Pre_Rotate_Z(theta: number): void { this.Pre_Rotate_Z_float_float(WWMath.Sinf(theta), WWMath.Cosf(theta)) }
  Pre_Rotate_Z_float_float(s: number, c: number): void { Rotate_Rows(this.Row, 0, 4, 4, s, c) }

  /** Pre-multiplies rotation part of matrix by a rotation about X. The "In_Place" versions do not affect the translation part of the matrix. */
  In_Place_Pre_Rotate_X(theta: number): void { this.In_Place_Pre_Rotate_X_float_float(WWMath.Sinf(theta), WWMath.Cosf(theta)) }
  In_Place_Pre_Rotate_X_float_float(s: number, c: number): void { Rotate_Rows(this.Row, 4, 8, 3, s, c) }
  In_Place_Pre_Rotate_Y(theta: number): void { this.In_Place_Pre_Rotate_Y_float_float(WWMath.Sinf(theta), WWMath.Cosf(theta)) }
  In_Place_Pre_Rotate_Y_float_float(s: number, c: number): void { Rotate_Rows(this.Row, 0, 8, 3, -s, c) }
  In_Place_Pre_Rotate_Z(theta: number): void { this.In_Place_Pre_Rotate_Z_float_float(WWMath.Sinf(theta), WWMath.Cosf(theta)) }
  In_Place_Pre_Rotate_Z_float_float(s: number, c: number): void { Rotate_Rows(this.Row, 0, 4, 3, s, c) }

  /**
   * Builds a transformation matrix which positions the origin at p, points the negative z-axis towards a target t, and rolls about the z-axis by the
   * angle specified by roll (in radians). The "ground" is the X-Y plane and Z is altitude.
   * It is as in the reference, which normalises the direction first. Electronic Arts' release divides by the lengths, so its last bits are others. Only cameras and drawing use it.
   */
  Look_At(p: Vector3, t: Vector3, roll: number): void {
    const dir = t.minus(p)
    dir.Normalize()

    this.Look_At_Dir(p, dir, roll)
  }

  /** Only in the reference. */
  Look_At_Dir(pos: Vector3, dir: Vector3, roll: number): void {
    const dx = dir.X
    const dy = dir.Y
    const dz = dir.Z

    // length of projection onto XY plane
    const len2 = WWMath.Sqrt(sum2(dx, dx, dy, dy))

    // pitch
    const sinp = dz
    const cosp = len2

    // yaw
    let siny: number
    let cosy: number
    if (len2 !== 0) {
      siny = fround(dy / len2)
      cosy = fround(dx / len2)
    } else {
      siny = 0
      cosy = 1
    }

    // init the matrix with position p and -z pointing down +x and +y up
    this.Set(0, 0, -1, pos.X, -1, 0, 0, pos.Y, 0, 1, 0, pos.Z)

    // Yaw rotation to make the matrix look at the projection of the target into the x-y plane
    this.Rotate_Y_float_float(siny, cosy)

    // rotate about local x axis to pitch up to the targets position
    this.Rotate_X_float_float(sinp, cosp)

    // roll about the local z axis (negate since we look down -z)
    this.Rotate_Z(-roll)
  }

  /** Create a matrix given a position and a direction (x axis will point in direction). Make sure you pass in UNITIZED direction!!! */
  buildTransformMatrix(pos: Vector3, dir: Vector3): void {
    let siny: number
    let cosy: number // sine and cosine of the yaw ("left-right"tilt about z)

    const len2 = WWMath.Sqrt(sum2(dir.X, dir.X, dir.Y, dir.Y))

    // sine and cosine of the pitch ("up-down" tilt about y)
    const sinp = dir.Z
    const cosp = len2

    if (len2 !== 0) {
      siny = fround(dir.Y / len2)
      cosy = fround(dir.X / len2)
    } else {
      siny = 0
      cosy = 1
    }

    this.Make_Identity()
    this.Translate_Vector3(pos)

    // Yaw rotation to projection of target in x-y plane
    this.Rotate_Z_float_float(siny, cosy)

    // Pitch rotation
    this.Rotate_Y_float_float(-sinp, cosp)
  }

  /**
   * Commando Object "look at" transformation: positions the origin at p, points the positive X axis towards a target t, and rolls about the X axis by the
   * angle specified by roll (in radians). Forward = +X, Left = +Y, Up = +Z.
   */
  Obj_Look_At(p: Vector3, t: Vector3, roll: number): void {
    const dx = fround(t.X - p.X)
    const dy = fround(t.Y - p.Y)
    const dz = fround(t.Z - p.Z)

    const len1 = WWMath.Sqrt(sum3(dx, dx, dy, dy, dz, dz))
    const len2 = WWMath.Sqrt(sum2(dx, dx, dy, dy))

    let sinp: number
    let cosp: number // sine and cosine of the pitch ("up-down" tilt about y)
    if (len1 !== 0) {
      sinp = fround(dz / len1)
      cosp = fround(len2 / len1)
    } else {
      sinp = 0
      cosp = 1
    }

    let siny: number
    let cosy: number // sine and cosine of the yaw ("left-right"tilt about z)
    if (len2 !== 0) {
      siny = fround(dy / len2)
      cosy = fround(dx / len2)
    } else {
      siny = 0
      cosy = 1
    }

    this.Make_Identity()
    this.Translate_Vector3(p)

    // Yaw rotation to projection of target in x-y plane
    this.Rotate_Z_float_float(siny, cosy)

    // Pitch rotation
    this.Rotate_Y_float_float(-sinp, cosp)

    // Roll rotation
    this.Rotate_X(roll)
  }

  /** Uses the 3x3 sub-matrix to rotate a vector. */
  Rotate_Vector(vect: Vector3): Vector3 {
    const result = new Vector3()
    Matrix3D.Rotate_Vector(this, vect, result)
    return result
  }

  /** Rotates a vector by the inverse of the 3x3 sub-matrix. */
  Inverse_Rotate_Vector(vect: Vector3): Vector3 {
    const result = new Vector3()
    Matrix3D.Inverse_Rotate_Vector(this, vect, result)
    return result
  }

  /** The direction an axis is pointing. These cover both functions of the C++: they write into `set`, or into a new vector. */
  Get_X_Vector(set = new Vector3()): Vector3 { set.Set(this.Row[0]!, this.Row[4]!, this.Row[8]!); return set }
  Get_Y_Vector(set = new Vector3()): Vector3 { set.Set(this.Row[1]!, this.Row[5]!, this.Row[9]!); return set }
  Get_Z_Vector(set = new Vector3()): Vector3 { set.Set(this.Row[2]!, this.Row[6]!, this.Row[10]!); return set }

  /**
   * The general inverse. With a determinant below 1e-8 it returns null and leaves `out` as it was.
   * It is as in the reference. Electronic Arts' release calls D3DXMatrixInverse, which is not published.
   */
  static Get_Inverse(out: Matrix3D, detOut: Ref<number> | null, m: Matrix3D): Matrix3D | null {
    // Read linear + translation elements
    const Row = m.Row
    const m00 = Row[0]!, m01 = Row[4]!, m02 = Row[8]!
    const m10 = Row[1]!, m11 = Row[5]!, m12 = Row[9]!
    const m20 = Row[2]!, m21 = Row[6]!, m22 = Row[10]!

    const tx = Row[3]!
    const ty = Row[7]!
    const tz = Row[11]!

    // Compute 2x2 sub-determinants (minors) for cofactor expansion
    // These correspond to minors of the 4x4 extended matrix (with last row 0,0,0,1)
    const s0 = sum2(m00, m11, -m10, m01)
    const s1 = sum2(m00, m12, -m10, m02)
    const s3 = sum2(m01, m12, -m11, m02)

    const c5 = m22
    const c4 = m21
    const c2 = m20

    const c3 = sum2(m21, tz, -ty, m22)
    const c1 = sum2(m20, tz, -tx, m22)
    const c0 = sum2(m20, ty, -tx, m21)

    // Compute determinant (matches 4x4 extended determinant)
    const det = sum3(s0, c5, -s1, c4, s3, c2)

    if (detOut) detOut.value = det

    if (Math.abs(det) < fround(1e-8)) return null

    const invDet = fround(1 / det)

    // Compute inverse using adjugate / determinant
    // Adjugate = transpose of cofactor matrix
    // Multiplies each cofactor by 1/det to get the inverse
    // Writes in column-major order to match engine conventions
    out.Row[0] = fround(sum2(m11, c5, -m12, c4) * invDet)
    out.Row[4] = fround(sum2(-m01, c5, m02, c4) * invDet)
    out.Row[8] = fround(s3 * invDet)

    out.Row[1] = fround(sum2(-m10, c5, m12, c2) * invDet)
    out.Row[5] = fround(sum2(m00, c5, -m02, c2) * invDet)
    out.Row[9] = fround(-s1 * invDet)

    out.Row[2] = fround(sum2(m10, c4, -m11, c2) * invDet)
    out.Row[6] = fround(sum2(-m00, c4, m01, c2) * invDet)
    out.Row[10] = fround(s0 * invDet)

    // Translation (still from 4x4 cofactors)
    out.Row[3] = fround(sum3(-m10, c3, m11, c1, -m12, c0) * invDet)
    out.Row[7] = fround(sum3(m00, c3, -m01, c1, m02, c0) * invDet)
    out.Row[11] = fround(sum3(-tx, s3, ty, s1, -tz, s0) * invDet)

    return out
  }

  Get_Inverse(inv: Matrix3D): void {
    Matrix3D.Get_Inverse(inv, null, this)
  }

  /** NOTE: This only works if the matrix is really ORTHOGONAL! And `inv` has to be another matrix than this one. */
  Get_Orthogonal_Inverse(inv: Matrix3D): void {
    const Row = this.Row
    const to = inv.Row
    // Transposing the rotation submatrix
    to[0] = Row[0]!
    to[1] = Row[4]!
    to[2] = Row[8]!

    to[4] = Row[1]!
    to[5] = Row[5]!
    to[6] = Row[9]!

    to[8] = Row[2]!
    to[9] = Row[6]!
    to[10] = Row[10]!

    // Now, calculate translation portion of matrix:
    // T' = -R'T
    const x = Row[3]!
    const y = Row[7]!
    const z = Row[11]!
    to[3] = -submul(to, 0, x, y, z)
    to[7] = -submul(to, 4, x, y, z)
    to[11] = -submul(to, 8, x, y, z)
  }

  /** From three rows of three floats. */
  Copy_3x3_Matrix(matrix: readonly ArrayLike<number>[]): void {
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) this.Row[4 * i + j] = matrix[i]![j]!
      this.Row[4 * i + 3] = 0
    }
  }

  /** Matrix multiplication without temporaries. The result may go into A or B. */
  static Multiply(A: Matrix3D, B: Matrix3D, set_res: Matrix3D): void {
    set_res.mul(A, B)
  }

  Transform_Min_Max_AABox(min: Vector3, max: Vector3, set_min: Vector3, set_max: Vector3): void {
    // init the min and max to the translation of the transform
    this.Get_Translation(set_min)
    this.Get_Translation(set_max)

    // now push them both out by the projections of the original intervals
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const tmp0 = fround(this.Row[4 * i + j]! * min.at(j))
        const tmp1 = fround(this.Row[4 * i + j]! * max.at(j))

        if (tmp0 < tmp1) {
          set_min.setAt(i, fround(set_min.at(i) + tmp0))
          set_max.setAt(i, fround(set_max.at(i) + tmp1))
        } else {
          set_min.setAt(i, fround(set_min.at(i) + tmp1))
          set_max.setAt(i, fround(set_max.at(i) + tmp0))
        }
      }
    }
  }

  Transform_Center_Extent_AABox(center: Vector3, extent: Vector3, set_center: Vector3, set_extent: Vector3): void {
    const { Row } = this
    const { X: cx, Y: cy, Z: cz } = center
    const { X: ex, Y: ey, Z: ez } = extent
    // start the center out at the translation portion of the matrix and the extent at zero, and push each extent out to the projections of the original extents
    set_center.X = fround(fround(fround(Row[3]! + fround(Row[0]! * cx)) + fround(Row[1]! * cy)) + fround(Row[2]! * cz))
    set_center.Y = fround(fround(fround(Row[7]! + fround(Row[4]! * cx)) + fround(Row[5]! * cy)) + fround(Row[6]! * cz))
    set_center.Z = fround(fround(fround(Row[11]! + fround(Row[8]! * cx)) + fround(Row[9]! * cy)) + fround(Row[10]! * cz))
    set_extent.X = fround(fround(Math.abs(fround(Row[0]! * ex)) + Math.abs(fround(Row[1]! * ey))) + Math.abs(fround(Row[2]! * ez)))
    set_extent.Y = fround(fround(Math.abs(fround(Row[4]! * ex)) + Math.abs(fround(Row[5]! * ey))) + Math.abs(fround(Row[6]! * ez)))
    set_extent.Z = fround(fround(Math.abs(fround(Row[8]! * ex)) + Math.abs(fround(Row[9]! * ey))) + Math.abs(fround(Row[10]! * ez)))
  }

  static Transform_Vector(A: Matrix3D, v: Vector3, out: Vector3): void {
    A.mulVector3(v, out)
  }

  /** Without the translation. */
  static Rotate_Vector(A: Matrix3D, v: Vector3, out: Vector3): void {
    const { X, Y, Z } = v
    out.X = submul(A.Row, 0, X, Y, Z)
    out.Y = submul(A.Row, 4, X, Y, Z)
    out.Z = submul(A.Row, 8, X, Y, Z)
  }

  /** Transforms a vector by the inverse of this matrix. Assumes the matrix is orthogonal. */
  static Inverse_Transform_Vector(A: Matrix3D, v: Vector3, out: Vector3): void {
    const Row = A.Row
    out.Set(fround(v.X - Row[3]!), fround(v.Y - Row[7]!), fround(v.Z - Row[11]!))
    Matrix3D.Inverse_Rotate_Vector(A, out, out)
  }

  static Inverse_Rotate_Vector(A: Matrix3D, v: Vector3, out: Vector3): void {
    const { X, Y, Z } = v
    const Row = A.Row
    out.X = sum3(Row[0]!, X, Row[4]!, Y, Row[8]!, Z)
    out.Y = sum3(Row[1]!, X, Row[5]!, Y, Row[9]!, Z)
    out.Z = sum3(Row[2]!, X, Row[6]!, Y, Row[10]!, Z)
  }

  /**
   * 3x3 Gauss-Jordan elimination. The result of this function will be that the 3x3 sub-matrix is
   * inverted and the final column will contain the result. False is returned if the system cannot be solved.
   */
  static Solve_Linear_System(system: Matrix3D): boolean {
    const Row = system.Row
    const scale = (i: number, by: number): void => {
      for (let k = 0; k < 4; k++) Row[4 * i + k] = fround(Row[4 * i + k]! * by)
    }
    // As a -= of the C++'s Vector4 adds W, this does too: a fault that spoils the final column.
    const subtract = (i: number, by: number, j: number): void => {
      for (let k = 0; k < 3; k++) Row[4 * i + k] = fround(Row[4 * i + k]! - fround(Row[4 * j + k]! * by))
      Row[4 * i + 3] = fround(Row[4 * i + 3]! + fround(Row[4 * j + 3]! * by))
    }

    if (Row[0] === 0) return false
    scale(0, fround(1 / Row[0]!)) // (0,0) now equals 1.0  (row,col)
    subtract(1, Row[4]!, 0) // (1,0) now equals 0.0
    subtract(2, Row[8]!, 0) // (2,0) now equals 0.0

    if (Row[5] === 0) return false
    scale(1, fround(1 / Row[5]!)) // (1,1) now equals 1.0
    subtract(2, Row[9]!, 1) // (2,1) now equals 0.0

    if (Row[10] === 0) return false
    scale(2, fround(1 / Row[10]!)) // (2,2) now equals 1.0, and we already have one answer

    subtract(1, Row[6]!, 2) // (1,2) now equals 0.0, and we have another answer
    subtract(0, Row[2]!, 2) // (0,2) now equals 0.0

    subtract(0, Row[1]!, 1) // (0,1) now equals 0.0, and we are done!

    return true
  }

  Is_Orthogonal(): number {
    const Row = this.Row
    const x = new Vector3(Row[0], Row[1], Row[2])
    const y = new Vector3(Row[4], Row[5], Row[6])
    const z = new Vector3(Row[8], Row[9], Row[10])

    if (Vector3.Dot_Product(x, y) > WWMATH_EPSILON) return 0
    if (Vector3.Dot_Product(y, z) > WWMATH_EPSILON) return 0
    if (Vector3.Dot_Product(z, x) > WWMATH_EPSILON) return 0

    if (Math.abs(fround(x.Length2() - 1)) > WWMATH_EPSILON) return 0
    if (Math.abs(fround(y.Length2() - 1)) > WWMATH_EPSILON) return 0
    if (Math.abs(fround(z.Length2() - 1)) > WWMATH_EPSILON) return 0

    return 1
  }

  /** WARNING: This function is rather expensive, should only be used if you *know* numerical error is killing you. */
  Re_Orthogonalize(): void {
    if (!Re_Orthogonalize_Rows(this.Row, 4)) this.Make_Identity()
  }

  /** The orientation is slerped. */
  static Lerp(A: Matrix3D, B: Matrix3D, factor: number, result: Matrix3D): void {
    // Lerp position
    const pos = A.Get_Translation()
    Vector3.Lerp(pos, B.Get_Translation(), factor, pos)
    const rot = new Quaternion()
    Slerp(rot, Build_Quaternion(A), Build_Quaternion(B), factor)
    result.Set_Quaternion_Vector3(rot, pos)
  }

  /** does "this = that * this" */
  preMul(that: Matrix3D): void {
    // yes, this is ok. see the comments for 'mul'
    this.mul(that, this)
  }

  /** does "this = this * that" */
  postMul(that: Matrix3D): void {
    const Row = this.Row
    const B = that.Row
    for (let i = 0; i < 12; i += 4) {
      const tmpX = submul(Row, i, B[0]!, B[4]!, B[8]!)
      const tmpY = submul(Row, i, B[1]!, B[5]!, B[9]!)
      const tmpZ = submul(Row, i, B[2]!, B[6]!, B[10]!)
      const tmpW = submul(Row, i, B[3]!, B[7]!, B[11]!)

      Row[i] = tmpX
      Row[i + 1] = tmpY
      Row[i + 2] = tmpZ
      Row[i + 3] = fround(Row[i + 3]! + tmpW)
    }
  }

  /** does "this = A * B". Both may be this. */
  mul(A: Matrix3D, B: Matrix3D): void {
    const { Row } = this
    const a = A.Row
    const b = B.Row
    const b0 = b[0]!, b1 = b[1]!, b2 = b[2]!, b3 = b[3]!
    const b4 = b[4]!, b5 = b[5]!, b6 = b[6]!, b7 = b[7]!
    const b8 = b[8]!, b9 = b[9]!, b10 = b[10]!, b11 = b[11]!
    for (let i = 0; i < 12; i += 4) {
      const x = a[i]!, y = a[i + 1]!, z = a[i + 2]!
      Row[i + 3] = fround(fround(fround(x * b3) + fround(y * b7)) + fround(z * b11)) + a[i + 3]!
      Row[i] = fround(fround(x * b0) + fround(y * b4)) + fround(z * b8)
      Row[i + 1] = fround(fround(x * b1) + fround(y * b5)) + fround(z * b9)
      Row[i + 2] = fround(fround(x * b2) + fround(y * b6)) + fround(z * b10)
    }
  }

  /** With one vector it changes that one. */
  mulVector3(v: Vector3, out = v): void {
    // note, it's ok for in==out here.
    const { X, Y, Z } = v
    out.X = submul_W(this.Row, 0, X, Y, Z)
    out.Y = submul_W(this.Row, 4, X, Y, Z)
    out.Z = submul_W(this.Row, 8, X, Y, Z)
  }

  /** mulVector3Array(inout, count) is mulVector3Array_Vector3_int. */
  mulVector3Array(from: readonly Vector3[], out: readonly Vector3[], count: number): void {
    for (let i = 0; i < count; i++) this.mulVector3(from[i]!, out[i]!)
  }
  mulVector3Array_Vector3_int(inout: readonly Vector3[], count: number): void {
    this.mulVector3Array(inout, inout, count)
  }

  equals(B: Matrix3D): boolean {
    for (let k = 0; k < 12; k++) if (this.Row[k] !== B.Row[k]) return false
    return true
  }

  static readonly Identity = Matrix3D.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0)
  static readonly RotateX90 = Matrix3D.of(1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0)
  static readonly RotateX180 = Matrix3D.of(1, 0, 0, 0, 0, -1, 0, 0, 0, 0, -1, 0)
  static readonly RotateX270 = Matrix3D.of(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0)
  static readonly RotateY90 = Matrix3D.of(0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0)
  static readonly RotateY180 = Matrix3D.of(-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0)
  static readonly RotateY270 = Matrix3D.of(0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0)
  static readonly RotateZ90 = Matrix3D.of(0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0)
  static readonly RotateZ180 = Matrix3D.of(-1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0)
  static readonly RotateZ270 = Matrix3D.of(0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0)
}

export class DynamicMatrix3D {
  readonly Mat = new Matrix3D()
}

/** In `columns` columns: row j becomes c*j - s*k, and row k becomes s*j + c*k. */
function Rotate_Rows(Row: Float32Array, j: number, k: number, columns: number, s: number, c: number): void {
  for (let i = 0; i < columns; i++) {
    const tmp1 = Row[j + i]!
    const tmp2 = Row[k + i]!
    Row[j + i] = sum2(c, tmp1, -s, tmp2)
    Row[k + i] = sum2(s, tmp1, c, tmp2)
  }
}

/** Direct3D's matrices are row-major, these are column-major. So this is also the order in which WebGL takes them. For a Matrix4x4 it is To_D3DMATRIX_Matrix4x4. */
export function To_D3DMATRIX(dxm: Float32Array, m: Matrix3D): Float32Array {
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 3; i++) dxm[4 * j + i] = m.Row[4 * i + j]!
    dxm[4 * j + 3] = j === 3 ? 1 : 0
  }
  return dxm
}
