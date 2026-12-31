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

// Translated to TypeScript and changed: Lib/BaseType.h. The reference has cut it into Coord2D.h, Region3D.h, BaseFunctions.h and so on, and has added functions: those are here too.

import { ACos, Sqrt } from './trig.ts'
import { sum2, sum3, toInt } from './wwmath.ts'

const fround = Math.fround

/** Which game runs. The C++ is compiled once for each of the two, with RTS_GENERALS or RTS_ZEROHOUR. */
export const RTS = { GENERALS: false }

/** A 32-bit float. Whoever writes one into a field or hands one over has rounded it. */
export type Real = number
export type Int = number
export type UnsignedInt = number
export type Short = number
export type UnsignedShort = number
export type Byte = number
export type UnsignedByte = number
export type Bool = boolean

export const PI = fround(3.14159265359)
export const TWO_PI = fround(6.28318530718)

/** Of a Real. The C++ has a template: of an Int it is Math.imul(x, x), and of a double, `sqr(height * 0.5)`, it is x * x without rounding. */
export const sqr = (x: Real): Real => fround(x * x)

/** As in Electronic Arts' release, with `val` in the middle. */
export function clamp(lo: number, val: number, hi: number): number {
  if (val < lo) return lo
  else if (val > hi) return hi
  else return val
}

export function sign(x: number): Int {
  if (x > 0) return 1
  else if (x < 0) return -1
  else return 0
}

export const rad2deg = (rad: Real): Real => fround(rad * fround(180 / PI))
export const deg2rad = (deg: Real): Real => fround(deg * fround(PI / 180))

/** Halves go away from zero, as in the reference. The original rounds as the processor is set. Infinity gives the smallest int. */
export const fast_float2long_round = (f: Real): Int => toInt(f < 0 ? -Math.floor(0.5 - f) : Math.floor(f + 0.5))

const F32 = new Float32Array(1)
const I32 = new Int32Array(F32.buffer)

/** Cuts off. From 2 to the power of 32 on the C++ loses bits that are no fraction: its shift count wraps. */
export function fast_float_trunc(f: Real): Real {
  if (f > -4294967296 && f < 4294967296) return Math.trunc(f) + 0 // never -0
  F32[0] = f
  const exp = (I32[0]! >> 23) & 0xff
  I32[0]! &= 0xff800000 >> ((exp - 127) & 31)
  return F32[0]!
}

/** 0.99999994, the largest float below 1 */
const almost1 = 1 - 2 ** -24

/** A fault of the C++, in Zero Hour only: a negative whole number becomes the next lower one, so -2 becomes -3. */
export const fast_float_floor = (f: Real): Real => fast_float_trunc(f < 0 ? fround(f - almost1) : f)

/** A fault of the C++, in Zero Hour only: a positive whole number becomes the next higher one, so 2 becomes 3. */
export const fast_float_ceil = (f: Real): Real => fast_float_trunc(f >= 0 ? fround(f + almost1) : f)

export const REAL_TO_INT_CEIL = (x: Real): Int => fast_float2long_round(RTS.GENERALS ? Math.ceil(x) : fast_float_ceil(x))
export const REAL_TO_INT_FLOOR = (x: Real): Int => fast_float2long_round(RTS.GENERALS ? Math.floor(x) : fast_float_floor(x))

/** These cut off. */
export const REAL_TO_INT = (x: Real): Int => toInt(x)
export const REAL_TO_UNSIGNEDINT = (x: Real): UnsignedInt => x >>> 0
export const REAL_TO_SHORT = (x: Real): Short => (toInt(x) << 16) >> 16
export const REAL_TO_UNSIGNEDSHORT = (x: Real): UnsignedShort => toInt(x) & 0xffff
export const REAL_TO_BYTE = (x: Real): Byte => (toInt(x) << 24) >> 24
export const REAL_TO_UNSIGNEDBYTE = (x: Real): UnsignedByte => toInt(x) & 0xff
export const DOUBLE_TO_INT = (x: number): Int => toInt(x)
export const DOUBLE_TO_REAL = (x: number): Real => fround(x)
export const INT_TO_REAL = (x: Int): Real => fround(x)

/** real-valued range defined by low and high values */
export class RealRange {
  lo: Real
  hi: Real

  constructor(lo: Real = 0, hi: Real = 0) {
    this.lo = lo
    this.hi = hi
  }
  clone(): RealRange { return new RealRange(this.lo, this.hi) }
  set(a: RealRange): this { this.lo = a.lo; this.hi = a.hi; return this }

  zero(): void { this.lo = 0; this.hi = 0 }
  is(value: Real): Bool { return this.lo === value && this.hi === value }

  /** combine the given range with us such that we now encompass both ranges */
  combine(other: RealRange): void {
    this.lo = this.lo < other.lo ? this.lo : other.lo
    this.hi = this.hi > other.hi ? this.hi : other.hi
  }
}

export class Coord2D {
  x: Real
  y: Real

  constructor(x: Real = 0, y: Real = 0) {
    this.x = x
    this.y = y
  }
  clone(): Coord2D { return new Coord2D(this.x, this.y) }

  zero(): void { this.x = 0; this.y = 0 }
  is(value: Real): Bool { return this.x === value && this.y === value }

  length(): Real { return Sqrt(sum2(this.x, this.x, this.y, this.y)) }
  lengthSqr(): Real { return sum2(this.x, this.x, this.y, this.y) }

  normalize(): void {
    const len = this.length()
    if (len !== 0) {
      this.x = fround(this.x / len)
      this.y = fround(this.y / len)
    }
  }

  /** turn 2D vector into angle (where angle 0 is down the +x axis) */
  toAngle(): Real {
    const len = this.length()
    if (len === 0) return 0

    // Generals multiplies by 1/length and asks the sign of that product. Zero Hour divides.
    const lenInv = fround(1 / len)
    let c = RTS.GENERALS ? fround(this.x * lenInv) : fround(this.x / len)
    const y = RTS.GENERALS ? fround(this.y * lenInv) : this.y

    // bound it in case of numerical error
    if (c < -1) c = -1
    else if (c > 1) c = 1

    return y < 0 ? -ACos(c) : ACos(c)
  }

  add(a: Coord2D): void { this.x = fround(this.x + a.x); this.y = fround(this.y + a.y) }
  sub(a: Coord2D): void { this.x = fround(this.x - a.x); this.y = fround(this.y - a.y) }
  plusEquals(a: Coord2D): void { this.add(a) }
  minusEquals(a: Coord2D): void { this.sub(a) }
  negated(): Coord2D { return new Coord2D(-this.x, -this.y) }
  plus(b: Coord2D): Coord2D { return new Coord2D(fround(this.x + b.x), fround(this.y + b.y)) }
  minus(b: Coord2D): Coord2D { return new Coord2D(fround(this.x - b.x), fround(this.y - b.y)) }

  /** set(Real, Real) is set_Real_Real. */
  set(a: Coord2D): this { this.x = a.x; this.y = a.y; return this }
  set_Real_Real(ax: Real, ay: Real): void { this.x = ax; this.y = ay }

  updateMin(other: Coord2D): void {
    if (this.x > other.x) this.x = other.x
    if (this.y > other.y) this.y = other.y
  }

  updateMax(other: Coord2D): void {
    if (this.x < other.x) this.x = other.x
    if (this.y < other.y) this.y = other.y
  }
}

export class ICoord2D {
  x: Int
  y: Int

  constructor(x: Int = 0, y: Int = 0) {
    this.x = x
    this.y = y
  }
  clone(): ICoord2D { return new ICoord2D(this.x, this.y) }

  zero(): void { this.x = 0; this.y = 0 }
  is(value: Int): Bool { return this.x === value && this.y === value }

  length(): Int { return toInt(Math.sqrt(this.lengthSqr())) }
  lengthSqr(): Int { return (Math.imul(this.x, this.x) + Math.imul(this.y, this.y)) | 0 }

  add(a: ICoord2D): void { this.x = (this.x + a.x) | 0; this.y = (this.y + a.y) | 0 }
  sub(a: ICoord2D): void { this.x = (this.x - a.x) | 0; this.y = (this.y - a.y) | 0 }
  plusEquals(a: ICoord2D): void { this.add(a) }
  minusEquals(a: ICoord2D): void { this.sub(a) }
  negated(): ICoord2D { return new ICoord2D(-this.x | 0, -this.y | 0) }
  plus(b: ICoord2D): ICoord2D { return new ICoord2D((this.x + b.x) | 0, (this.y + b.y) | 0) }
  minus(b: ICoord2D): ICoord2D { return new ICoord2D((this.x - b.x) | 0, (this.y - b.y) | 0) }

  /** set(Int, Int) is set_Int_Int. */
  set(a: ICoord2D): this { this.x = a.x; this.y = a.y; return this }
  set_Int_Int(ax: Int, ay: Int): void { this.x = ax; this.y = ay }

  updateMin(other: ICoord2D): void {
    if (this.x > other.x) this.x = other.x
    if (this.y > other.y) this.y = other.y
  }

  updateMax(other: ICoord2D): void {
    if (this.x < other.x) this.x = other.x
    if (this.y < other.y) this.y = other.y
  }
}

export class Coord3D {
  x: Real
  y: Real
  z: Real

  constructor(x: Real = 0, y: Real = 0, z: Real = 0) {
    this.x = x
    this.y = y
    this.z = z
  }
  clone(): Coord3D { return new Coord3D(this.x, this.y, this.z) }

  asCoord2D(): Coord2D { return new Coord2D(this.x, this.y) }

  length(): Real { return Sqrt(sum3(this.x, this.x, this.y, this.y, this.z, this.z)) }
  lengthSqr(): Real { return sum3(this.x, this.x, this.y, this.y, this.z, this.z) }

  normalize(): void {
    const len = this.length()
    if (len !== 0) {
      this.x = fround(this.x / len)
      this.y = fround(this.y / len)
      this.z = fround(this.z / len)
    }
  }

  static crossProduct(a: Coord3D, b: Coord3D, r: Coord3D): void {
    r.x = sum2(a.y, b.z, -a.z, b.y)
    r.y = sum2(a.z, b.x, -a.x, b.z)
    r.z = sum2(a.x, b.y, -a.y, b.x)
  }

  zero(): void { this.x = 0; this.y = 0; this.z = 0 }
  is(value: Real): Bool { return this.x === value && this.y === value && this.z === value }

  add(a: Coord3D): void { this.x = fround(this.x + a.x); this.y = fround(this.y + a.y); this.z = fround(this.z + a.z) }
  sub(a: Coord3D): void { this.x = fround(this.x - a.x); this.y = fround(this.y - a.y); this.z = fround(this.z - a.z) }
  plusEquals(a: Coord3D): void { this.add(a) }
  minusEquals(a: Coord3D): void { this.sub(a) }
  negated(): Coord3D { return new Coord3D(-this.x, -this.y, -this.z) }
  plus(b: Coord3D): Coord3D { return new Coord3D(fround(this.x + b.x), fround(this.y + b.y), fround(this.z + b.z)) }
  minus(b: Coord3D): Coord3D { return new Coord3D(fround(this.x - b.x), fround(this.y - b.y), fround(this.z - b.z)) }

  /** set(Real, Real, Real) is set_Real_Real_Real. */
  set(a: Coord3D): this { this.x = a.x; this.y = a.y; this.z = a.z; return this }
  set_Real_Real_Real(ax: Real, ay: Real, az: Real): void { this.x = ax; this.y = ay; this.z = az }

  scale(scale: Real): void { this.x = fround(this.x * scale); this.y = fround(this.y * scale); this.z = fround(this.z * scale) }

  equals(r: Coord3D): Bool { return this.x === r.x && this.y === r.y && this.z === r.z }

  updateMin(other: Coord3D): void {
    if (this.x > other.x) this.x = other.x
    if (this.y > other.y) this.y = other.y
    if (this.z > other.z) this.z = other.z
  }

  updateMax(other: Coord3D): void {
    if (this.x < other.x) this.x = other.x
    if (this.y < other.y) this.y = other.y
    if (this.z < other.z) this.z = other.z
  }
}

export class ICoord3D {
  x: Int
  y: Int
  z: Int

  constructor(x: Int = 0, y: Int = 0, z: Int = 0) {
    this.x = x
    this.y = y
    this.z = z
  }
  clone(): ICoord3D { return new ICoord3D(this.x, this.y, this.z) }

  asICoord2D(): ICoord2D { return new ICoord2D(this.x, this.y) }

  length(): Int { return toInt(Math.sqrt(this.lengthSqr())) }
  lengthSqr(): Int { return (Math.imul(this.x, this.x) + Math.imul(this.y, this.y) + Math.imul(this.z, this.z)) | 0 }

  zero(): void { this.x = 0; this.y = 0; this.z = 0 }
  is(value: Int): Bool { return this.x === value && this.y === value && this.z === value }

  add(a: ICoord3D): void { this.x = (this.x + a.x) | 0; this.y = (this.y + a.y) | 0; this.z = (this.z + a.z) | 0 }
  sub(a: ICoord3D): void { this.x = (this.x - a.x) | 0; this.y = (this.y - a.y) | 0; this.z = (this.z - a.z) | 0 }
  plusEquals(a: ICoord3D): void { this.add(a) }
  minusEquals(a: ICoord3D): void { this.sub(a) }
  negated(): ICoord3D { return new ICoord3D(-this.x | 0, -this.y | 0, -this.z | 0) }
  plus(b: ICoord3D): ICoord3D { return new ICoord3D((this.x + b.x) | 0, (this.y + b.y) | 0, (this.z + b.z) | 0) }
  minus(b: ICoord3D): ICoord3D { return new ICoord3D((this.x - b.x) | 0, (this.y - b.y) | 0, (this.z - b.z) | 0) }

  /** set(Int, Int, Int) is set_Int_Int_Int. */
  set(a: ICoord3D): this { this.x = a.x; this.y = a.y; this.z = a.z; return this }
  set_Int_Int_Int(ax: Int, ay: Int, az: Int): void { this.x = ax; this.y = ay; this.z = az }

  updateMin(other: ICoord3D): void {
    if (this.x > other.x) this.x = other.x
    if (this.y > other.y) this.y = other.y
    if (this.z > other.z) this.z = other.z
  }

  updateMax(other: ICoord3D): void {
    if (this.x < other.x) this.x = other.x
    if (this.y < other.y) this.y = other.y
    if (this.z < other.z) this.z = other.z
  }
}

/** bounds of 2D rectangular region */
export class Region2D {
  readonly lo = new Coord2D()
  readonly hi = new Coord2D()

  clone(): Region2D { return new Region2D().set(this) }
  set(a: Region2D): this { this.lo.set(a.lo); this.hi.set(a.hi); return this }

  /** Keep only the overlapping portion of both regions. */
  intersectWith(other: Region2D): void { this.lo.updateMax(other.lo); this.hi.updateMin(other.hi) }

  /** Expand to include the point. With a region it is uniteWith_Region2D. */
  uniteWith(point: Coord2D): void { this.lo.updateMin(point); this.hi.updateMax(point) }
  uniteWith_Region2D(other: Region2D): void { this.lo.updateMin(other.lo); this.hi.updateMax(other.hi) }

  zero(): void { this.lo.zero(); this.hi.zero() }
  is(value: Real): Bool { return this.lo.is(value) && this.hi.is(value) }

  width(): Real { return fround(this.hi.x - this.lo.x) }
  height(): Real { return fround(this.hi.y - this.lo.y) }

  /** With the border. The others: contains_Real_Real and contains_Region2D, and the same for containsWithin, which is without the border. */
  contains(point: Coord2D): Bool { return this.contains_Real_Real(point.x, point.y) }
  containsWithin(point: Coord2D): Bool { return this.containsWithin_Real_Real(point.x, point.y) }
  contains_Real_Real(x: Real, y: Real): Bool { return this.lo.x <= x && x <= this.hi.x && this.lo.y <= y && y <= this.hi.y }
  containsWithin_Real_Real(x: Real, y: Real): Bool { return this.lo.x < x && x < this.hi.x && this.lo.y < y && y < this.hi.y }
  contains_Region2D(other: Region2D): Bool {
    return this.lo.x <= other.lo.x && other.hi.x <= this.hi.x && this.lo.y <= other.lo.y && other.hi.y <= this.hi.y
  }
  containsWithin_Region2D(other: Region2D): Bool {
    return this.lo.x < other.lo.x && other.hi.x < this.hi.x && this.lo.y < other.lo.y && other.hi.y < this.hi.y
  }
}

export class IRegion2D {
  readonly lo = new ICoord2D()
  readonly hi = new ICoord2D()

  clone(): IRegion2D { return new IRegion2D().set(this) }
  set(a: IRegion2D): this { this.lo.set(a.lo); this.hi.set(a.hi); return this }

  /** Keep only the overlapping portion of both regions. */
  intersectWith(other: IRegion2D): void { this.lo.updateMax(other.lo); this.hi.updateMin(other.hi) }

  /** Expand to include the point. With a region it is uniteWith_IRegion2D. */
  uniteWith(point: ICoord2D): void { this.lo.updateMin(point); this.hi.updateMax(point) }
  uniteWith_IRegion2D(other: IRegion2D): void { this.lo.updateMin(other.lo); this.hi.updateMax(other.hi) }

  zero(): void { this.lo.zero(); this.hi.zero() }
  is(value: Int): Bool { return this.lo.is(value) && this.hi.is(value) }

  width(): Int { return (this.hi.x - this.lo.x) | 0 }
  height(): Int { return (this.hi.y - this.lo.y) | 0 }

  /** With the border. The others: contains_Int_Int and contains_IRegion2D, and the same for containsWithin, which is without the border. */
  contains(point: ICoord2D): Bool { return this.contains_Int_Int(point.x, point.y) }
  containsWithin(point: ICoord2D): Bool { return this.containsWithin_Int_Int(point.x, point.y) }
  contains_Int_Int(x: Int, y: Int): Bool { return this.lo.x <= x && x <= this.hi.x && this.lo.y <= y && y <= this.hi.y }
  containsWithin_Int_Int(x: Int, y: Int): Bool { return this.lo.x < x && x < this.hi.x && this.lo.y < y && y < this.hi.y }
  contains_IRegion2D(other: IRegion2D): Bool {
    return this.lo.x <= other.lo.x && other.hi.x <= this.hi.x && this.lo.y <= other.lo.y && other.hi.y <= this.hi.y
  }
  containsWithin_IRegion2D(other: IRegion2D): Bool {
    return this.lo.x < other.lo.x && other.hi.x < this.hi.x && this.lo.y < other.lo.y && other.hi.y < this.hi.y
  }
}

/** axis-aligned bounding box */
export class Region3D {
  readonly lo = new Coord3D()
  readonly hi = new Coord3D()

  clone(): Region3D { return new Region3D().set(this) }
  set(a: Region3D): this { this.lo.set(a.lo); this.hi.set(a.hi); return this }

  /** Keep only the overlapping portion of both regions. */
  intersectWith(other: Region3D): void { this.lo.updateMax(other.lo); this.hi.updateMin(other.hi) }

  /** Expand to include the point. With a region it is uniteWith_Region3D. */
  uniteWith(point: Coord3D): void { this.lo.updateMin(point); this.hi.updateMax(point) }
  uniteWith_Region3D(other: Region3D): void { this.lo.updateMin(other.lo); this.hi.updateMax(other.hi) }

  zero(): void { this.lo.zero(); this.hi.zero() }
  is(value: Real): Bool { return this.lo.is(value) && this.hi.is(value) }

  width(): Real { return fround(this.hi.x - this.lo.x) }
  height(): Real { return fround(this.hi.y - this.lo.y) }
  depth(): Real { return fround(this.hi.z - this.lo.z) }

  /** Set XY from a 2D region and leave Z unchanged. */
  setXY(region: Region2D): void {
    this.lo.x = region.lo.x
    this.lo.y = region.lo.y
    this.hi.x = region.hi.x
    this.hi.y = region.hi.y
  }

  /** Set XY from any amount of points and leave Z unchanged. */
  setXYFromPoints(points: readonly Coord3D[], count: Int): void {
    const { lo, hi } = this
    lo.x = points[0]!.x
    lo.y = points[0]!.y
    hi.x = points[0]!.x
    hi.y = points[0]!.y
    for (let i = 1; i < count; ++i) {
      const { x, y } = points[i]!
      if (x < lo.x) lo.x = x
      if (y < lo.y) lo.y = y
      if (x > hi.x) hi.x = x
      if (y > hi.y) hi.y = y
    }
  }

  setFromPoints(points: readonly Coord3D[], count: Int): void {
    this.lo.set(points[0]!)
    this.hi.set(points[0]!)
    for (let i = 1; i < count; ++i) {
      this.uniteWith(points[i]!)
    }
  }

  /** The names in Electronic Arts' release for containsWithin, with and without z. */
  isInRegionNoZ(query: Coord3D): Bool { return this.lo.x < query.x && query.x < this.hi.x && this.lo.y < query.y && query.y < this.hi.y }
  isInRegionWithZ(query: Coord3D): Bool { return this.containsWithin_Coord3D(query) }

  /**
   * With the border, and z does not count. The others: contains_Coord3D, contains_Real_Real_Real and contains_Region3D,
   * and the same for containsWithin, which is without the border.
   */
  contains(point: Coord2D): Bool { return this.lo.x <= point.x && point.x <= this.hi.x && this.lo.y <= point.y && point.y <= this.hi.y }
  containsWithin(point: Coord2D): Bool { return this.lo.x < point.x && point.x < this.hi.x && this.lo.y < point.y && point.y < this.hi.y }
  contains_Coord3D(point: Coord3D): Bool { return this.contains_Real_Real_Real(point.x, point.y, point.z) }
  containsWithin_Coord3D(point: Coord3D): Bool { return this.containsWithin_Real_Real_Real(point.x, point.y, point.z) }
  contains_Real_Real_Real(x: Real, y: Real, z: Real): Bool {
    return this.lo.x <= x && x <= this.hi.x && this.lo.y <= y && y <= this.hi.y && this.lo.z <= z && z <= this.hi.z
  }
  containsWithin_Real_Real_Real(x: Real, y: Real, z: Real): Bool {
    return this.lo.x < x && x < this.hi.x && this.lo.y < y && y < this.hi.y && this.lo.z < z && z < this.hi.z
  }
  contains_Region3D(other: Region3D): Bool {
    return this.lo.x <= other.lo.x && other.hi.x <= this.hi.x && this.lo.y <= other.lo.y && other.hi.y <= this.hi.y && this.lo.z <= other.lo.z && other.hi.z <= this.hi.z
  }
  containsWithin_Region3D(other: Region3D): Bool {
    return this.lo.x < other.lo.x && other.hi.x < this.hi.x && this.lo.y < other.lo.y && other.hi.y < this.hi.y && this.lo.z < other.lo.z && other.hi.z < this.hi.z
  }
}

export class IRegion3D {
  readonly lo = new ICoord3D()
  readonly hi = new ICoord3D()

  clone(): IRegion3D { return new IRegion3D().set(this) }
  set(a: IRegion3D): this { this.lo.set(a.lo); this.hi.set(a.hi); return this }

  /** Keep only the overlapping portion of both regions. */
  intersectWith(other: IRegion3D): void { this.lo.updateMax(other.lo); this.hi.updateMin(other.hi) }

  /** Expand to include the point. With a region it is uniteWith_IRegion3D. */
  uniteWith(point: ICoord3D): void { this.lo.updateMin(point); this.hi.updateMax(point) }
  uniteWith_IRegion3D(other: IRegion3D): void { this.lo.updateMin(other.lo); this.hi.updateMax(other.hi) }

  zero(): void { this.lo.zero(); this.hi.zero() }
  is(value: Int): Bool { return this.lo.is(value) && this.hi.is(value) }

  width(): Int { return (this.hi.x - this.lo.x) | 0 }
  height(): Int { return (this.hi.y - this.lo.y) | 0 }
  depth(): Int { return (this.hi.z - this.lo.z) | 0 }

  /**
   * With the border, and z does not count. The others: contains_ICoord3D, contains_Int_Int_Int and contains_IRegion3D,
   * and the same for containsWithin, which is without the border.
   */
  contains(point: ICoord2D): Bool { return this.lo.x <= point.x && point.x <= this.hi.x && this.lo.y <= point.y && point.y <= this.hi.y }
  containsWithin(point: ICoord2D): Bool { return this.lo.x < point.x && point.x < this.hi.x && this.lo.y < point.y && point.y < this.hi.y }
  contains_ICoord3D(point: ICoord3D): Bool { return this.contains_Int_Int_Int(point.x, point.y, point.z) }
  containsWithin_ICoord3D(point: ICoord3D): Bool { return this.containsWithin_Int_Int_Int(point.x, point.y, point.z) }
  contains_Int_Int_Int(x: Int, y: Int, z: Int): Bool {
    return this.lo.x <= x && x <= this.hi.x && this.lo.y <= y && y <= this.hi.y && this.lo.z <= z && z <= this.hi.z
  }
  containsWithin_Int_Int_Int(x: Int, y: Int, z: Int): Bool {
    return this.lo.x < x && x < this.hi.x && this.lo.y < y && y < this.hi.y && this.lo.z < z && z < this.hi.z
  }
  contains_IRegion3D(other: IRegion3D): Bool {
    return this.lo.x <= other.lo.x && other.hi.x <= this.hi.x && this.lo.y <= other.lo.y && other.hi.y <= this.hi.y && this.lo.z <= other.lo.z && other.hi.z <= this.hi.z
  }
  containsWithin_IRegion3D(other: IRegion3D): Bool {
    return this.lo.x < other.lo.x && other.hi.x < this.hi.x && this.lo.y < other.lo.y && other.hi.y < this.hi.y && this.lo.z < other.lo.z && other.hi.z < this.hi.z
  }
}

/** range between 0 and 1. The arithmetic that the reference has added is left out. */
export class RGBColor {
  red: Real
  green: Real
  blue: Real

  constructor(red: Real = 0, green: Real = 0, blue: Real = 0) {
    this.red = red
    this.green = green
    this.blue = blue
  }
  clone(): RGBColor { return new RGBColor(this.red, this.green, this.blue) }
  set(a: RGBColor): this { this.red = a.red; this.green = a.green; this.blue = a.blue; return this }

  getAsInt(): Int {
    return (toInt(this.red * 255) << 16) | (toInt(this.green * 255) << 8) | (toInt(this.blue * 255) << 0)
  }

  setFromInt(c: Int): void {
    this.red = fround(((c >> 16) & 0xff) / 255)
    this.green = fround(((c >> 8) & 0xff) / 255)
    this.blue = fround(((c >> 0) & 0xff) / 255)
  }
}

/** range between 0.0 and 1.0 */
export class RGBAColorReal {
  red: Real
  green: Real
  blue: Real
  alpha: Real

  constructor(red: Real = 0, green: Real = 0, blue: Real = 0, alpha: Real = 0) {
    this.red = red
    this.green = green
    this.blue = blue
    this.alpha = alpha
  }
  clone(): RGBAColorReal { return new RGBAColorReal(this.red, this.green, this.blue, this.alpha) }
  set(a: RGBAColorReal): this { this.red = a.red; this.green = a.green; this.blue = a.blue; this.alpha = a.alpha; return this }
}

/** range between 0 and 255 */
export class RGBAColorInt {
  red: UnsignedInt
  green: UnsignedInt
  blue: UnsignedInt
  alpha: UnsignedInt

  constructor(red: UnsignedInt = 0, green: UnsignedInt = 0, blue: UnsignedInt = 0, alpha: UnsignedInt = 0) {
    this.red = red
    this.green = green
    this.blue = blue
    this.alpha = alpha
  }
  clone(): RGBAColorInt { return new RGBAColorInt(this.red, this.green, this.blue, this.alpha) }
  set(a: RGBAColorInt): this { this.red = a.red; this.green = a.green; this.blue = a.blue; this.alpha = a.alpha; return this }
}
