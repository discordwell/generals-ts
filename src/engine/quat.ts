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

// Translated to TypeScript and changed: WWMath/quat.h and quat.cpp.

import { Matrix3x3 } from './matrix3.ts'
import type { Matrix3D } from './matrix3d.ts'
import { Matrix4x4 } from './matrix4.ts'
import { Vector3 } from './vector3.ts'
import { rand, sum2, sum3, sum4, WWMATH_EPSILON, WWMath } from './wwmath.ts'

const fround = Math.fround

const SLERP_EPSILON = 0.001 // a double

/** X, Y, Z are the imaginary parts of the quaternion, W is the real part. */
export class Quaternion {
  declare X: number
  declare Y: number
  declare Z: number
  declare W: number

  /** The C++'s Quaternion(true) is new Quaternion(0, 0, 0, 1). */
  constructor(a = 0, b = 0, c = 0, d = 0) {
    this.X = a
    this.Y = b
    this.Z = c
    this.W = d
  }
  /** The constructor with an axis and an angle in radians. Unlike Axis_To_Quat it takes the axis as it is. */
  static Quaternion_Vector3_float(axis: Vector3, angle: number): Quaternion {
    const s = WWMath.Sin(fround(angle / 2))
    const c = WWMath.Cos(fround(angle / 2))
    return new Quaternion(fround(s * axis.X), fround(s * axis.Y), fround(s * axis.Z), c)
  }
  clone(): Quaternion { return new Quaternion(this.X, this.Y, this.Z, this.W) }

  set(source: Quaternion): this { this.X = source.X; this.Y = source.Y; this.Z = source.Z; this.W = source.W; return this }
  Set(a = 0, b = 0, c = 0, d = 1): void { this.X = a; this.Y = b; this.Z = c; this.W = d }
  Make_Identity(): void { this.Set() }
  Scale(s: number): void {
    this.X = fround(s * this.X)
    this.Y = fround(s * this.Y)
    this.Z = fround(s * this.Z)
    this.W = fround(s * this.W)
  }

  at(i: number): number { return i === 0 ? this.X : i === 1 ? this.Y : i === 2 ? this.Z : this.W }
  setAt(i: number, value: number): void { if (i === 0) this.X = value; else if (i === 1) this.Y = value; else if (i === 2) this.Z = value; else this.W = value }

  /** q and -q represent the same 3D rotation. */
  negated(): Quaternion { return new Quaternion(-this.X, -this.Y, -this.Z, -this.W) }

  /** Every 3D rotation can be expressed by two different quaternions. This turns the quaternion into the one which is closer to the given quaternion. */
  Make_Closest(qto: Quaternion): this {
    const cos_t = sum4(qto.X, this.X, qto.Y, this.Y, qto.Z, this.Z, qto.W, this.W)

    // if we are on opposite hemisphere from qto, negate ourselves
    if (cos_t < 0) {
      this.X = -this.X
      this.Y = -this.Y
      this.Z = -this.Z
      this.W = -this.W
    }

    return this
  }

  /** Square of the magnitude of the quaternion */
  Length2(): number { return sum4(this.X, this.X, this.Y, this.Y, this.Z, this.Z, this.W, this.W) }

  /** Magnitude of the quaternion */
  Length(): number { return WWMath.Sqrt(this.Length2()) }

  /** Make the quaternion unit length */
  Normalize(): void {
    const len2 = this.Length2()
    if (len2 === 0) {
      return
    } else {
      this.Scale(WWMath.Inv_Sqrt(len2))
    }
  }

  /** post-concatenate rotations about the coordinate axes */
  Rotate_X(theta: number): void { this.set(this.times(Quaternion.Quaternion_Vector3_float(new Vector3(1, 0, 0), theta))) }
  Rotate_Y(theta: number): void { this.set(this.times(Quaternion.Quaternion_Vector3_float(new Vector3(0, 1, 0), theta))) }
  Rotate_Z(theta: number): void { this.set(this.times(Quaternion.Quaternion_Vector3_float(new Vector3(0, 0, 1), theta))) }

  /** initialize this quaternion randomly (creates a random *unit* quaternion) */
  Randomize(): void {
    this.X = (rand() & 0xffff) / 65536
    this.Y = (rand() & 0xffff) / 65536
    this.Z = (rand() & 0xffff) / 65536
    this.W = (rand() & 0xffff) / 65536

    this.Normalize()
  }

  /** transform (rotate) a vector with this quaternion. This covers both functions of the C++: it writes into `result`, or into a new vector. */
  Rotate_Vector(v: Vector3, result = new Vector3()): Vector3 {
    const { X, Y, Z, W } = this
    const x = fround(fround(W * v.X) + sum2(Y, v.Z, -v.Y, Z))
    const y = fround(fround(W * v.Y) - sum2(X, v.Z, -v.X, Z))
    const z = fround(fround(W * v.Z) + sum2(X, v.Y, -v.X, Y))
    const w = -sum3(X, v.X, Y, v.Y, Z, v.Z)

    result.X = fround(sum2(w, -X, W, x) + sum2(y, -Z, Y, z))
    result.Y = fround(sum2(w, -Y, W, y) - sum2(x, -Z, X, z))
    result.Z = fround(sum2(w, -Z, W, z) + sum2(x, -Y, X, y))
    return result
  }

  /** verify that none of the members of this quaternion are invalid floats */
  Is_Valid(): boolean {
    return WWMath.Is_Valid_Float(this.X) && WWMath.Is_Valid_Float(this.Y) && WWMath.Is_Valid_Float(this.Z) && WWMath.Is_Valid_Float(this.W)
  }

  plus(b: Quaternion): Quaternion { return new Quaternion(fround(this.X + b.X), fround(this.Y + b.Y), fround(this.Z + b.Z), fround(this.W + b.W)) }
  minus(b: Quaternion): Quaternion { return new Quaternion(fround(this.X - b.X), fround(this.Y - b.Y), fround(this.Z - b.Z), fround(this.W - b.W)) }
  times_float(scl: number): Quaternion { return new Quaternion(fround(scl * this.X), fround(scl * this.Y), fround(scl * this.Z), fround(scl * this.W)) }

  /** With a number it is times_float. */
  times(b: Quaternion): Quaternion {
    return new Quaternion(
      fround(sum2(this.W, b.X, b.W, this.X) + sum2(this.Y, b.Z, -b.Y, this.Z)),
      fround(sum2(this.W, b.Y, b.W, this.Y) - sum2(this.X, b.Z, -b.X, this.Z)),
      fround(sum2(this.W, b.Z, b.W, this.Z) + sum2(this.X, b.Y, -b.X, this.Y)),
      fround(fround(this.W * b.W) - sum3(this.X, b.X, this.Y, b.Y, this.Z, b.Z)),
    )
  }
  dividedBy(b: Quaternion): Quaternion { return this.times(Inverse(b)) }
}

/** Inverse of the quaternion (1/q) */
export function Inverse(a: Quaternion): Quaternion {
  return new Quaternion(-a.X, -a.Y, -a.Z, a.W)
}

/** Conjugate of the quaternion */
export function Conjugate(a: Quaternion): Quaternion {
  return new Quaternion(-a.X, -a.Y, -a.Z, a.W)
}

/** Normalized version of the quaternion. For the vectors it is Normalize_Vector2 and Normalize_Vector4. */
export function Normalize(a: Quaternion): Quaternion {
  const mag = a.Length()
  if (mag === 0) {
    return a.clone()
  } else {
    return a.times_float(fround(1 / mag))
  }
}

export function Equal_Within_Epsilon_Quaternion(a: Quaternion, b: Quaternion, epsilon: number): boolean {
  return Math.abs(fround(a.X - b.X)) < epsilon && Math.abs(fround(a.Y - b.Y)) < epsilon && Math.abs(fround(a.Z - b.Z)) < epsilon && Math.abs(fround(a.W - b.W)) < epsilon
}

/**
 * Computes a "trackball" quaternion given 2D mouse coordinates.
 * Pass the x and y coordinates of the last and current position of the mouse, scaled so they are from -1.0 to 1.0.
 */
export function Trackball(x0: number, y0: number, x1: number, y1: number, sphsize: number): Quaternion {
  if (x0 === x1 && y0 === y1) {
    return new Quaternion(0, 0, 0, 1) // Zero rotation
  }

  // Compute z coordinates for projection of p1 and p2 to deformed sphere
  const p1 = new Vector3(x0, y0, project_to_sphere(sphsize, x0, y0))
  const p2 = new Vector3(x1, y1, project_to_sphere(sphsize, x1, y1))

  // Find their cross product
  const a = new Vector3()
  Vector3.Cross_Product(p2, p1, a)

  // Compute how much to rotate
  const d = p1.minus(p2)
  let t = fround(d.Length() / fround(2 * sphsize))

  // Avoid problems with out of control values
  if (t > 1) t = 1
  if (t < -1) t = -1
  const phi = fround(2 * WWMath.Asin(t))

  return Axis_To_Quat(a, phi)
}

/** Computes a quaternion based on an axis (defined by the given Vector a) and an angle about which to rotate. The angle is expressed in radians. */
export function Axis_To_Quat(a: Vector3, phi: number): Quaternion {
  const tmp = a.clone()

  tmp.Normalize()
  const q = new Quaternion(tmp.X, tmp.Y, tmp.Z, 0)

  q.Scale(WWMath.Sin(fround(phi / 2)))
  q.W = WWMath.Cos(fround(phi / 2))

  return q
}

const blend = (res: Quaternion, p: Quaternion, q: Quaternion, beta: number, alpha: number): void => {
  res.X = sum2(beta, p.X, alpha, q.X)
  res.Y = sum2(beta, p.Y, alpha, q.Y)
  res.Z = sum2(beta, p.Z, alpha, q.Z)
  res.W = sum2(beta, p.W, alpha, q.W)
}

/** Fast slerp is inaccurate but multiple times faster. It needs the tables that WWMath.Init makes. */
export function Fast_Slerp(res: Quaternion, p: Quaternion, q: Quaternion, alpha: number): void {
  let beta: number // complementary interploation parameter

  // cos theta = dot product of p and q
  let cos_t = sum4(p.X, q.X, p.Y, q.Y, p.Z, q.Z, p.W, q.W)

  // if q is on opposite hemisphere from A, use -B instead
  let qflip = false
  if (cos_t < 0) {
    cos_t = -cos_t
    qflip = true
  }

  if (fround(1 - cos_t) < fround(WWMATH_EPSILON * WWMATH_EPSILON)) {
    // if q is very close to p, just linearly interpolate between the two.
    beta = fround(1 - alpha)
  } else {
    const theta = WWMath.Fast_Acos(cos_t) // angle between p and q
    const sin_t = WWMath.Fast_Sin(theta)
    const oo_sin_t = fround(1 / sin_t)
    beta = fround(WWMath.Fast_Sin(fround(theta - fround(alpha * theta))) * oo_sin_t)
    alpha = fround(WWMath.Fast_Sin(fround(alpha * theta)) * oo_sin_t)
  }

  if (qflip) {
    alpha = -alpha
  }

  blend(res, p, q, beta, alpha)
}

/** Spherical Linear interpolation of quaternions */
export function Slerp(res: Quaternion, p: Quaternion, q: Quaternion, alpha: number): void {
  let beta: number // complementary interploation parameter

  // cos theta = dot product of p and q
  let cos_t = sum4(p.X, q.X, p.Y, q.Y, p.Z, q.Z, p.W, q.W)

  // if q is on opposite hemisphere from A, use -B instead
  let qflip = false
  if (cos_t < 0) {
    cos_t = -cos_t
    qflip = true
  }

  if (fround(1 - cos_t) < fround(WWMATH_EPSILON * WWMATH_EPSILON)) {
    // if q is very close to p, just linearly interpolate between the two.
    beta = fround(1 - alpha)
  } else {
    // normal slerp!
    const theta = WWMath.Acos(cos_t) // angle between p and q
    const sin_t = WWMath.Sin(theta)
    const oo_sin_t = fround(1 / sin_t)
    beta = fround(WWMath.Sin(fround(theta - fround(alpha * theta))) * oo_sin_t)
    alpha = fround(WWMath.Sin(fround(alpha * theta)) * oo_sin_t)
  }

  if (qflip) {
    alpha = -alpha
  }

  blend(res, p, q, beta, alpha)
}

/** Some values can be cached if you are performing multiple slerps between the same two quaternions... */
export class SlerpInfoStruct {
  SinT = 0
  Theta = 0
  Flip = false
  Linear = false
}

/** Get ready to call "Cached_Slerp". */
export function Slerp_Setup(p: Quaternion, q: Quaternion, slerpinfo: SlerpInfoStruct): void {
  // cos theta = dot product of p and q
  let cos_t = sum4(p.X, q.X, p.Y, q.Y, p.Z, q.Z, p.W, q.W)

  // if q is on opposite hemisphere from A, use -B instead
  if (cos_t < 0) {
    cos_t = -cos_t
    slerpinfo.Flip = true
  } else {
    slerpinfo.Flip = false
  }

  if (fround(1 - cos_t) < SLERP_EPSILON) {
    slerpinfo.Linear = true
    slerpinfo.Theta = 0
    slerpinfo.SinT = 0
  } else {
    slerpinfo.Linear = false
    slerpinfo.Theta = WWMath.Acos(cos_t)
    slerpinfo.SinT = WWMath.Sin(slerpinfo.Theta)
  }
}

/** This covers both functions of the C++: it writes into `set_q`, or into a new quaternion. */
export function Cached_Slerp(p: Quaternion, q: Quaternion, alpha: number, slerpinfo: SlerpInfoStruct, set_q = new Quaternion()): Quaternion {
  let beta: number // complementary interploation parameter

  if (slerpinfo.Linear) {
    // if q is very close to p, just linearly interpolate between the two.
    beta = fround(1 - alpha)
  } else {
    // normal slerp!
    const oo_sin_t = fround(1 / slerpinfo.Theta) // a fault of the C++: it should be SinT
    beta = fround(WWMath.Sin(fround(slerpinfo.Theta - fround(alpha * slerpinfo.Theta))) * oo_sin_t)
    alpha = fround(WWMath.Sin(fround(alpha * slerpinfo.Theta)) * oo_sin_t)
  }

  if (slerpinfo.Flip) {
    alpha = -alpha
  }

  blend(set_q, p, q, beta, alpha)
  return set_q
}

/** Convert a rotation matrix into a quaternion. WARNING: Matrix MUST NOT have scaling! */
export function Build_Quaternion(mat: Matrix3D | Matrix3x3 | Matrix4x4): Quaternion {
  const Row = mat.Row
  const n = Row.length === 9 ? 3 : 4
  const q = new Quaternion()

  // sum the diagonal of the rotation matrix
  const tr = fround(fround(Row[0]! + Row[n + 1]!) + Row[2 * n + 2]!)

  if (tr > 0) {
    let s = fround(Math.sqrt(tr + 1))
    q.W = fround(s * 0.5)
    s = fround(0.5 / s)

    q.X = fround(fround(Row[2 * n + 1]! - Row[n + 2]!) * s)
    q.Y = fround(fround(Row[2]! - Row[2 * n]!) * s)
    q.Z = fround(fround(Row[n]! - Row[1]!) * s)
  } else {
    let i = 0
    if (Row[n + 1]! > Row[0]!) i = 1
    if (Row[2 * n + 2]! > Row[n * i + i]!) i = 2
    const j = (i + 1) % 3
    const k = (j + 1) % 3

    let s = fround(Math.sqrt(fround(Row[n * i + i]! - fround(Row[n * j + j]! + Row[n * k + k]!)) + 1))

    q.setAt(i, fround(s * 0.5))
    if (s !== 0) {
      s = fround(0.5 / s)
    }

    q.W = fround(fround(Row[n * k + j]! - Row[n * j + k]!) * s)
    q.setAt(j, fround(fround(Row[n * j + i]! + Row[n * i + j]!) * s))
    q.setAt(k, fround(fround(Row[n * k + i]! + Row[n * i + k]!) * s))
  }

  return q
}

/** The rotation of a quaternion, written into the first three numbers of three rows that are `n` numbers long. The C++ writes this out in five functions. */
export function Set_Rotation_Rows(Row: Float32Array, n: number, q: Quaternion): void {
  const { X, Y, Z, W } = q
  Row[0] = fround(1 - 2 * sum2(Y, Y, Z, Z))
  Row[1] = fround(2 * sum2(X, Y, -Z, W))
  Row[2] = fround(2 * sum2(Z, X, Y, W))

  Row[n] = fround(2 * sum2(X, Y, Z, W))
  Row[n + 1] = fround(1 - fround(2 * sum2(Z, Z, X, X)))
  Row[n + 2] = fround(2 * sum2(Y, Z, -X, W))

  Row[2 * n] = fround(2 * sum2(Z, X, -Y, W))
  Row[2 * n + 1] = fround(2 * sum2(Y, Z, X, W))
  Row[2 * n + 2] = fround(1 - 2 * sum2(Y, Y, X, X))
}

/** Convert a quaternion into a rotation matrix */
export function Build_Matrix3(q: Quaternion): Matrix3x3 {
  const m = new Matrix3x3()
  Set_Rotation_Rows(m.Row, 3, q)
  return m
}

export function Build_Matrix3D(q: Quaternion, out: Matrix3D): Matrix3D {
  Set_Rotation_Rows(out.Row, 4, q)

  // no translation
  out.Row[3] = 0
  out.Row[7] = 0
  out.Row[11] = 0

  return out
}

export function Build_Matrix4(q: Quaternion): Matrix4x4 {
  // no translation, and the last row is 0,0,0,1
  const m = new Matrix4x4(true)
  Set_Rotation_Rows(m.Row, 4, q)
  return m
}

function project_to_sphere(r: number, x: number, y: number): number {
  const SQRT2 = fround(1.41421356)
  const d = WWMath.Sqrt(sum2(x, x, y, y))

  if (d < fround(r * fround(SQRT2 / 2))) {
    // inside sphere
    return WWMath.Sqrt(sum2(r, r, -d, d))
  } else {
    // on hyperbola
    const t = fround(r / SQRT2)
    return fround(fround(t * t) / d)
  }
}
