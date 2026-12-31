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

// Translated to TypeScript and changed: Geometry.cpp and Geometry.h.

import {
  Coord3D, GameLogicRandomValueReal, GeometryNames, GeometryType, INI, PI, type Real, type Ref, type Region2D, Snapshot, WWMath, type Xfer, XferType, clamp, ref, refTo, sqr,
} from './all.ts'

const fround = Math.fround

// Scratch objects. No function here is entered again before it is done with them.
const line = new Coord3D()
const lineToPt = new Coord3D()
const closest = new Coord3D()
const thisCenter = new Coord3D()

function calcDotProduct(a: Coord3D, b: Coord3D): Real {
  return fround(fround(fround(a.x * b.x) + fround(a.y * b.y)) + fround(a.z * b.z))
}

function calcDistSquared(a: Coord3D, b: Coord3D): Real {
  return fround(fround(sqr(fround(a.x - b.x)) + sqr(fround(a.y - b.y))) + sqr(fround(a.z - b.z)))
}

function calcPointToLineDistSquared(pt: Coord3D, lineStart: Coord3D, lineEnd: Coord3D): Real {
  line.x = fround(lineEnd.x - lineStart.x)
  line.y = fround(lineEnd.y - lineStart.y)
  line.z = fround(lineEnd.z - lineStart.z)

  lineToPt.x = fround(pt.x - lineStart.x)
  lineToPt.y = fround(pt.y - lineStart.y)
  lineToPt.z = fround(pt.z - lineStart.z)

  const dot = calcDotProduct(lineToPt, line)
  if (dot <= 0) {
    // angle is obtuse
    return calcDistSquared(pt, lineStart)
  }

  const lineLenSqr = calcDistSquared(lineStart, lineEnd)
  if (lineLenSqr <= dot) {
    return calcDistSquared(pt, lineEnd)
  }

  const tmp = fround(dot / lineLenSqr)

  closest.x = fround(lineStart.x + fround(tmp * line.x))
  closest.y = fround(lineStart.y + fround(tmp * line.y))
  closest.z = fround(lineStart.z + fround(tmp * line.z))

  return calcDistSquared(pt, closest)
}

const isWithin = (a: Real, b: Real, c: Real): boolean => a <= b && b <= c

/** The operator `=` is `assign`, since `set` is another function. */
export class GeometryInfo extends Snapshot {
  m_type: GeometryType = 0
  /** if true, geometry is assumed to fit in a single partition cell */
  m_isSmall: boolean = false
  m_height: Real = 0
  m_majorRadius: Real = 0
  m_minorRadius: Real = 0
  /** not in INI file -- size of bounding circle (2d) */
  m_boundingCircleRadius: Real = 0
  /** not in INI -- size of bounding sphere (3d) */
  m_boundingSphereRadius: Real = 0

  constructor(type: GeometryType, isSmall: boolean, height: Real, majorRadius: Real, minorRadius: Real) {
    super()
    this.set(type, isSmall, height, majorRadius, minorRadius)
  }
  /** operator= */
  assign(that: GeometryInfo): this {
    this.m_type = that.m_type
    this.m_isSmall = that.m_isSmall
    this.m_height = that.m_height
    this.m_majorRadius = that.m_majorRadius
    this.m_minorRadius = that.m_minorRadius
    this.m_boundingCircleRadius = that.m_boundingCircleRadius
    this.m_boundingSphereRadius = that.m_boundingSphereRadius
    return this
  }
  clone(): GeometryInfo { return new GeometryInfo(this.m_type, this.m_isSmall, this.m_height, this.m_majorRadius, this.m_minorRadius).assign(this) }

  static parseGeometryType(ini: INI, _instance: unknown, store: Ref<GeometryInfo>, _userData: unknown): void {
    store.value.m_type = INI.scanIndexList(ini.getNextToken(), GeometryNames) as GeometryType
    store.value.calcBoundingStuff()
  }

  static parseGeometryIsSmall(ini: INI, _instance: unknown, store: Ref<GeometryInfo>, _userData: unknown): void {
    store.value.m_isSmall = INI.scanBool(ini.getNextToken())
    store.value.calcBoundingStuff()
  }

  static parseGeometryHeight(ini: INI, _instance: unknown, store: Ref<GeometryInfo>, _userData: unknown): void {
    store.value.m_height = INI.scanReal(ini.getNextToken())
    store.value.calcBoundingStuff()
  }

  static parseGeometryMajorRadius(ini: INI, _instance: unknown, store: Ref<GeometryInfo>, _userData: unknown): void {
    store.value.m_majorRadius = INI.scanReal(ini.getNextToken())
    store.value.calcBoundingStuff()
  }

  static parseGeometryMinorRadius(ini: INI, _instance: unknown, store: Ref<GeometryInfo>, _userData: unknown): void {
    store.value.m_minorRadius = INI.scanReal(ini.getNextToken())
    store.value.calcBoundingStuff()
  }

  set(type: GeometryType, isSmall: boolean, height: Real, majorRadius: Real, minorRadius: Real): void {
    this.m_type = type
    this.m_isSmall = isSmall

    switch (this.m_type) {
      case GeometryType.GEOMETRY_SPHERE:
        this.m_majorRadius = majorRadius
        this.m_minorRadius = majorRadius
        this.m_height = majorRadius
        break

      case GeometryType.GEOMETRY_CYLINDER:
        this.m_majorRadius = majorRadius
        this.m_minorRadius = majorRadius
        this.m_height = height
        break

      case GeometryType.GEOMETRY_BOX:
        this.m_majorRadius = majorRadius
        this.m_minorRadius = minorRadius
        this.m_height = height
        break
    }

    this.calcBoundingStuff()
  }

  // bleah, icky but needed for legacy code
  setMajorRadius(majorRadius: Real): void {
    this.m_majorRadius = majorRadius
    this.calcBoundingStuff()
  }

  // bleah, icky but needed for legacy code
  setMinorRadius(minorRadius: Real): void {
    this.m_minorRadius = minorRadius
    this.calcBoundingStuff()
  }

  getGeomType(): GeometryType { return this.m_type }
  getIsSmall(): boolean { return this.m_isSmall }
  /** x-axis */
  getMajorRadius(): Real { return this.m_majorRadius }
  /** y-axis */
  getMinorRadius(): Real { return this.m_minorRadius }

  getBoundingCircleRadius(): Real { return this.m_boundingCircleRadius }
  getBoundingSphereRadius(): Real { return this.m_boundingSphereRadius }

  /** Treats everything as a sphere. */
  isIntersectedByLineSegment(loc: Coord3D, from: Coord3D, to: Coord3D): boolean {
    const distSquared = calcPointToLineDistSquared(loc, from, to)
    return distSquared <= sqr(this.getBoundingSphereRadius())
  }

  /** given an object with this geom, located at 'pos', and another obj with the given pos & geom, calc the min and max pitches from this to that. */
  calcPitches(thisPos: Coord3D, that: GeometryInfo, thatPos: Coord3D, minPitch: Ref<number>, maxPitch: Ref<number>): void {
    this.getCenterPosition(thisPos, thisCenter)

    const dxy = WWMath.Sqrt(fround(sqr(fround(thatPos.x - thisCenter.x)) + sqr(fround(thatPos.y - thisCenter.y))))

    let dz: Real

    dz = fround(fround(thatPos.z + that.getMaxHeightAbovePosition()) - thisCenter.z)
    maxPitch.value = WWMath.Atan2(dz, dxy)

    dz = fround(fround(thatPos.z - that.getMaxHeightBelowPosition()) - thisCenter.z)
    minPitch.value = WWMath.Atan2(dz, dxy)
  }

  /** given an object with this geom, SET how far above the object's canonical position its max z should extend. */
  setMaxHeightAbovePosition(z: Real): void {
    switch (this.m_type) {
      case GeometryType.GEOMETRY_SPHERE:
        this.m_majorRadius = z
        break

      case GeometryType.GEOMETRY_BOX:
      case GeometryType.GEOMETRY_CYLINDER:
        this.m_height = z
        break
    }

    this.calcBoundingStuff()
  }

  /** given an object with this geom, how far above the object's canonical position does its max z extend? */
  getMaxHeightAbovePosition(): Real {
    switch (this.m_type) {
      case GeometryType.GEOMETRY_SPHERE:
        return this.m_majorRadius

      case GeometryType.GEOMETRY_BOX:
      case GeometryType.GEOMETRY_CYLINDER:
        return this.m_height
    }

    return 0
  }

  /** given an object with this geom, how far below the object's canonical position does its max z extend? */
  getMaxHeightBelowPosition(): Real {
    switch (this.m_type) {
      case GeometryType.GEOMETRY_SPHERE:
        return this.m_majorRadius

      case GeometryType.GEOMETRY_BOX:
      case GeometryType.GEOMETRY_CYLINDER:
        return 0
    }

    return 0
  }

  /** given an object with this geom, how far above/below the object's canonical position is its center? */
  getZDeltaToCenterPosition(): Real {
    return this.m_type === GeometryType.GEOMETRY_SPHERE ? 0 : fround(this.m_height * 0.5)
  }

  /** given an object with this geom, located at 'pos', where is the "center" of the geometry? */
  getCenterPosition(pos: Coord3D, center: Coord3D): void {
    center.set(pos)
    center.z = fround(center.z + this.getZDeltaToCenterPosition())
  }

  expandFootprint(radius: Real): void {
    this.m_majorRadius = fround(this.m_majorRadius + radius)
    this.m_minorRadius = fround(this.m_minorRadius + radius)
    this.calcBoundingStuff()
  }

  get2DBounds(geomCenter: Coord3D, angle: Real, bounds: Region2D): void {
    switch (this.m_type) {
      case GeometryType.GEOMETRY_SPHERE:
      case GeometryType.GEOMETRY_CYLINDER: {
        bounds.lo.x = fround(geomCenter.x - this.m_majorRadius)
        bounds.lo.y = fround(geomCenter.y - this.m_majorRadius)
        bounds.hi.x = fround(geomCenter.x + this.m_majorRadius)
        bounds.hi.y = fround(geomCenter.y + this.m_majorRadius)
        break
      }

      case GeometryType.GEOMETRY_BOX: {
        const c = WWMath.Cos(angle)
        const s = WWMath.Sin(angle)
        const exc = fround(this.m_majorRadius * c)
        const eyc = fround(this.m_minorRadius * c)
        const exs = fround(this.m_majorRadius * s)
        const eys = fround(this.m_minorRadius * s)
        let x: Real, y: Real
        x = fround(fround(geomCenter.x - exc) - eys)
        y = fround(fround(geomCenter.y + eyc) - exs)
        bounds.lo.x = x
        bounds.lo.y = y
        bounds.hi.x = x
        bounds.hi.y = y

        x = fround(fround(geomCenter.x + exc) - eys)
        y = fround(fround(geomCenter.y + eyc) + exs)
        if (bounds.lo.x > x) bounds.lo.x = x
        if (bounds.lo.y > y) bounds.lo.y = y
        if (bounds.hi.x < x) bounds.hi.x = x
        if (bounds.hi.y < y) bounds.hi.y = y

        x = fround(fround(geomCenter.x + exc) + eys)
        y = fround(fround(geomCenter.y - eyc) + exs)
        if (bounds.lo.x > x) bounds.lo.x = x
        if (bounds.lo.y > y) bounds.lo.y = y
        if (bounds.hi.x < x) bounds.hi.x = x
        if (bounds.hi.y < y) bounds.hi.y = y

        x = fround(fround(geomCenter.x - exc) + eys)
        y = fround(fround(geomCenter.y - eyc) - exs)
        if (bounds.lo.x > x) bounds.lo.x = x
        if (bounds.lo.y > y) bounds.lo.y = y
        if (bounds.hi.x < x) bounds.hi.x = x
        if (bounds.hi.y < y) bounds.hi.y = y

        break
      }
    }
  }

  clipPointToFootprint(geomCenter: Coord3D, ptToClip: Coord3D): void {
    switch (this.m_type) {
      case GeometryType.GEOMETRY_SPHERE:
      case GeometryType.GEOMETRY_CYLINDER: {
        const dx = fround(ptToClip.x - geomCenter.x)
        const dy = fround(ptToClip.y - geomCenter.y)
        const radius = WWMath.Sqrt(fround(sqr(dx) + sqr(dy)))
        if (radius > this.m_majorRadius) {
          const ratio = fround(this.m_majorRadius / radius)
          ptToClip.x = fround(geomCenter.x + fround(dx * ratio))
          ptToClip.y = fround(geomCenter.y + fround(dy * ratio))
        }
        break
      }

      case GeometryType.GEOMETRY_BOX: {
        ptToClip.x = clamp(fround(geomCenter.x - this.m_majorRadius), ptToClip.x, fround(geomCenter.x + this.m_majorRadius))
        ptToClip.y = clamp(fround(geomCenter.y - this.m_minorRadius), ptToClip.y, fround(geomCenter.y + this.m_minorRadius))
        break
      }
    }
  }

  isPointInFootprint(geomCenter: Coord3D, pt: Coord3D): boolean {
    switch (this.m_type) {
      case GeometryType.GEOMETRY_SPHERE:
      case GeometryType.GEOMETRY_CYLINDER: {
        const dx = fround(pt.x - geomCenter.x)
        const dy = fround(pt.y - geomCenter.y)
        const radius = WWMath.Sqrt(fround(sqr(dx) + sqr(dy)))
        return radius <= this.m_majorRadius
      }

      case GeometryType.GEOMETRY_BOX: {
        return isWithin(fround(geomCenter.x - this.m_majorRadius), pt.x, fround(geomCenter.x + this.m_majorRadius)) &&
          isWithin(fround(geomCenter.y - this.m_minorRadius), pt.y, fround(geomCenter.y + this.m_minorRadius))
      }
    }
    return false
  }

  /** note that the pt is generated using game logic random, not game client random! */
  makeRandomOffsetWithinFootprint(pt: Coord3D): void {
    switch (this.m_type) {
      case GeometryType.GEOMETRY_SPHERE:
      case GeometryType.GEOMETRY_CYLINDER: {
        // this is a better technique than the more obvious radius-and-angle
        // one, because the latter tends to clump more towards the center.
        const maxDistSqr = sqr(this.m_majorRadius)
        let distSqr: Real
        do {
          pt.x = GameLogicRandomValueReal(-this.m_majorRadius, this.m_majorRadius)
          pt.y = GameLogicRandomValueReal(-this.m_majorRadius, this.m_majorRadius)
          pt.z = 0
          distSqr = fround(sqr(pt.x) + sqr(pt.y))
        } while (distSqr > maxDistSqr)
        break
      }

      case GeometryType.GEOMETRY_BOX: {
        pt.x = GameLogicRandomValueReal(-this.m_majorRadius, this.m_majorRadius)
        pt.y = GameLogicRandomValueReal(-this.m_minorRadius, this.m_minorRadius)
        pt.z = 0
        break
      }
    }
  }

  /** Chooses a random point on the extent border. */
  makeRandomOffsetOnPerimeter(pt: Coord3D): void {
    switch (this.m_type) {
      case GeometryType.GEOMETRY_SPHERE:
      case GeometryType.GEOMETRY_CYLINDER: {
        //Kris: Did not have time nor need to support non-box extents. I added this feature for script placement
        //      of boobytraps.
        // pt.z stays what it was.
        pt.x = 0
        pt.y = 0
        break
      }

      case GeometryType.GEOMETRY_BOX: {
        if (GameLogicRandomValueReal(0, 1) < 0.5) {
          //Pick random point on x axis.
          pt.x = GameLogicRandomValueReal(-this.m_majorRadius, this.m_majorRadius)

          //Min or max the y axis value
          if (GameLogicRandomValueReal(0, 1) < 0.5) pt.y = -this.m_minorRadius
          else pt.y = this.m_minorRadius
        } else {
          //Pick random point on y axis.
          pt.y = GameLogicRandomValueReal(-this.m_minorRadius, this.m_minorRadius)

          //Min or max the x axis value
          if (GameLogicRandomValueReal(0, 1) < 0.5) pt.x = -this.m_majorRadius
          else pt.x = this.m_majorRadius
        }
        pt.z = 0
        break
      }
    }
  }

  getFootprintArea(): Real {
    switch (this.m_type) {
      case GeometryType.GEOMETRY_SPHERE:
      case GeometryType.GEOMETRY_CYLINDER: {
        return fround(PI * sqr(this.m_boundingCircleRadius))
      }

      case GeometryType.GEOMETRY_BOX: {
        return fround(fround(4 * this.m_majorRadius) * this.m_minorRadius)
      }
    }

    return 0
  }

  calcBoundingStuff(): void {
    switch (this.m_type) {
      case GeometryType.GEOMETRY_SPHERE: {
        this.m_boundingSphereRadius = this.m_majorRadius
        this.m_boundingCircleRadius = this.m_majorRadius
        break
      }
      case GeometryType.GEOMETRY_CYLINDER: {
        this.m_boundingCircleRadius = this.m_majorRadius

        this.m_boundingSphereRadius = fround(this.m_height * 0.5)
        if (this.m_boundingSphereRadius < this.m_majorRadius) this.m_boundingSphereRadius = this.m_majorRadius
        break
      }

      case GeometryType.GEOMETRY_BOX: {
        this.m_boundingCircleRadius = WWMath.Sqrt(fround(sqr(this.m_majorRadius) + sqr(this.m_minorRadius)))
        // The half height is a double, and with it the last sum and the root.
        const halfHeight = this.m_height * 0.5
        this.m_boundingSphereRadius = fround(WWMath.Sqrt_double(fround(sqr(this.m_majorRadius) + sqr(this.m_minorRadius)) + halfHeight * halfHeight))
        break
      }
    }
  }

  override crc(_xfer: Xfer): void {}

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // type
    xfer.xferUser_Ref(refTo(this, 'm_type'), XferType.Enum)

    // is small
    xfer.xferBool(refTo(this, 'm_isSmall'))

    // height
    xfer.xferReal(refTo(this, 'm_height'))

    // major radius
    xfer.xferReal(refTo(this, 'm_majorRadius'))

    // minor radius
    xfer.xferReal(refTo(this, 'm_minorRadius'))

    // bouncing circle radius
    xfer.xferReal(refTo(this, 'm_boundingCircleRadius'))

    // bounding sphere radius
    xfer.xferReal(refTo(this, 'm_boundingSphereRadius'))
  }

  override loadPostProcess(): void {}
}
