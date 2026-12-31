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

// Translated to TypeScript and changed: GameLogic/PartitionManager.h and GameLogic/Object/PartitionManager.cpp.

import { AbleToAttackType, CellShroudStatus, CommandButton, CommandSourceType, Coord2D, Coord3D, Cos, DistanceCalculationType, FindPositionFlags, G, GeometryInfo, GeometryType, GhostObject, HUGE_DIST, ICoord2D, type Int, IterOrderType, KindOfMaskType, KindOfType, MAP_XY_FACTOR, MAX_PLAYER_COUNT, Object, ObjectID, ObjectShroudStatus, ObjectStatusMaskType, ObjectStatusTypes, PartitionData_DirtyStatus, Player, PolygonTrigger, REAL_TO_INT_CEIL, REAL_TO_INT_FLOOR, type Real, type Ref, Region3D, Relationship, ShroudLevel, SimpleObjectIterator, Sin, Snapshot, Squad, SubsystemInterface, Team, ThingTemplate, type UnsignedInt, ValueOrThreat, WWMath, Xfer, XferMode, blank, ref, sqr, untranslated } from './all.ts'

export class FindPositionOptions {
  flags: FindPositionFlags = 0 as FindPositionFlags
  minRadius: number = 0
  maxRadius: number = 0
  startAngle: number = 0
  maxZDelta: number = 0
  ignoreObject: Object | null = null
  sourceToPathToDest: Object | null = null
  relationshipObject: Object | null = null
  constructor() {  }
}

export class CollideLocAndNormal {
  loc: Coord3D = blank(() => new Coord3D())
  normal: Coord3D = blank(() => new Coord3D())
}

const fround = Math.fround

const HUGE_DIST_SQR = fround(HUGE_DIST * HUGE_DIST)

let TheContactList: PartitionContactList | null = null

/** The C++ copies the geometry. Here it stays the object's own, since only `copyOf` is written to. */
class CollideInfo {
  position: Coord3D = new Coord3D()
  geom: GeometryInfo
  angle: Real
  constructor(p: Coord3D, g: GeometryInfo, a: Real) {
    this.position.set(p)
    this.geom = g
    this.angle = a
  }
  set(p: Coord3D, g: GeometryInfo, a: Real): this {
    this.position.set(p)
    this.geom = g
    this.angle = a
    return this
  }
}

// The local variables of the functions below, so that no garbage arises. None of them is entered again before it is done.
const scratchInfo = (): CollideInfo => new CollideInfo(new Coord3D(), blank(() => new GeometryInfo(GeometryType.GEOMETRY_SPHERE, false, 0, 0, 0)), 0)
const thisInfo = scratchInfo()
const thatInfo = scratchInfo()
const amodInfo = scratchInfo()
const btmpInfo = scratchInfo()
const collideDiff = new Coord3D()
const distDiff = new Coord3D()
const rectPts = [new Coord2D(), new Coord2D(), new Coord2D(), new Coord2D()]
const rectAvg = new Coord2D()
const rectAvgTot = ref(0)
const contactInfo = new CollideLocAndNormal()
const geomInfo = new CollideLocAndNormal()
const touchedPos = new Coord3D()
const cellX1 = ref(0)
const cellY1 = ref(0)
const cellX2 = ref(0)
const cellY2 = ref(0)
const coiListHead = ref<CellAndObjectIntersection | null>(null)
const dirtyListHead = ref<PartitionData | null>(null)
/** The memory of `m_shroudLevel` and of a Short, for the xfer. */
const shroudLevelMemory = new Int16Array(2 * MAX_PLAYER_COUNT)
const shortMemory = new Int16Array(1)

function copyOf(a: CollideInfo, copy: CollideInfo): CollideInfo {
  copy.position.set(a.position)
  copy.geom.assign(a.geom)
  copy.angle = a.angle
  return copy
}

/** `cinfo` is only filled in if the result is true. Its `loc` does not lie precisely on either of the two, and its `normal` is that of the surface of `a`. */
type CollideTestProc = (a: CollideInfo, b: CollideInfo, cinfo: CollideLocAndNormal | null) => boolean

/** Gives false, and nothing else of use, if the distance is not below the greatest one. */
type DistCalcProc = (posA: Coord3D, objA: Object | null, posB: Coord3D, objB: Object | null, abDistSqr: Ref<Real>, abVec: Coord3D, maxDistSqr: Real) => boolean

function filtersAllow(filters: readonly (PartitionFilter | null)[] | null | undefined, objOther: Object): boolean {
  if (filters) {
    for (const fp of filters) {
      if (!fp) break
      if (!fp.allow(objOther)) return false
    }
  }
  // assume true if no filters rejected it
  return true
}

function vecDiff_2D(posA: Coord3D, posB: Coord3D, resultVec: Coord3D): void {
  resultVec.x = fround(posA.x - posB.x)
  resultVec.y = fround(posA.y - posB.y)
  resultVec.z = 0
}

function vecDiff_3D(posA: Coord3D, posB: Coord3D, resultVec: Coord3D): void {
  resultVec.x = fround(posA.x - posB.x)
  resultVec.y = fround(posA.y - posB.y)
  resultVec.z = fround(posA.z - posB.z)
}

const calcSqrDist_2D = (dist: Coord3D): Real => fround(sqr(dist.x) + sqr(dist.y))
const calcSqrDist_3D = (dist: Coord3D): Real => fround(fround(sqr(dist.x) + sqr(dist.y)) + sqr(dist.z))

function projectCoord3D(coord: Coord3D, unitDir: Coord3D, dist: Real): void {
  coord.x = fround(coord.x + fround(unitDir.x * dist))
  coord.y = fround(coord.y + fround(unitDir.y * dist))
  coord.z = fround(coord.z + fround(unitDir.z * dist))
}

function flipCoord3D(coord: Coord3D): void {
  coord.x = -coord.x
  coord.y = -coord.y
  coord.z = -coord.z
}

function testRotatedPointsAgainstRect(pts: readonly Coord2D[], a: CollideInfo, avg: Coord2D, avgTot: Ref<Int>): void {
  const major = a.geom.getMajorRadius()
  const minor = a.geom.getGeomType() === GeometryType.GEOMETRY_SPHERE ? a.geom.getMajorRadius() : a.geom.getMinorRadius()

  const c = Cos(-a.angle)
  const s = Sin(-a.angle)

  for (let i = 0; i < 4; ++i) {
    const pt = pts[i]!
    // convert to a delta relative to rect ctr
    const ptx = fround(pt.x - a.position.x)
    const pty = fround(pt.y - a.position.y)

    // inverse-rotate it to the right coord system
    const ptx_new = Math.abs(fround(fround(ptx * c) - fround(pty * s)))
    const pty_new = Math.abs(fround(fround(ptx * s) + fround(pty * c)))

    if (ptx_new <= major && pty_new <= minor) {
      avg.x = fround(avg.x + pt.x)
      avg.y = fround(avg.y + pt.y)
      avgTot.value += 1
    }
  }
}

/** The z of `a` is ignored. */
function rectToFourPoints(a: CollideInfo, pts: readonly Coord2D[]): void {
  const c = Cos(a.angle)
  const s = Sin(a.angle)

  const exc = fround(a.geom.getMajorRadius() * c)
  const eyc = fround(a.geom.getMinorRadius() * c)
  const exs = fround(a.geom.getMajorRadius() * s)
  const eys = fround(a.geom.getMinorRadius() * s)

  // tl
  pts[0]!.x = fround(fround(a.position.x - exc) - eys)
  pts[0]!.y = fround(fround(a.position.y + eyc) - exs)

  // tr
  pts[1]!.x = fround(fround(a.position.x + exc) - eys)
  pts[1]!.y = fround(fround(a.position.y + eyc) + exs)

  // bl
  pts[2]!.x = fround(fround(a.position.x - exc) + eys)
  pts[2]!.y = fround(fround(a.position.y - eyc) - exs)

  // br
  pts[3]!.x = fround(fround(a.position.x + exc) + eys)
  pts[3]!.y = fround(fround(a.position.y - eyc) + exs)
}

/** 2d utility routine for rect/cyl & rect/sphere collisions testing. */
function xy_collideTest_Circle_Rect(a: CollideInfo, b: CollideInfo, cinfo: CollideLocAndNormal | null): boolean {
  const result = xy_collideTest_Rect_Circle(b, a, cinfo)
  if (cinfo) flipCoord3D(cinfo.normal)
  return result
}

/** 2d utility routine for rect/cyl & rect/sphere collisions testing. */
function xy_collideTest_Rect_Circle(a: CollideInfo, b: CollideInfo, cinfo: CollideLocAndNormal | null): boolean {
  const btmp = copyOf(b, btmpInfo)
  btmp.geom.setMinorRadius(btmp.geom.getMajorRadius())
  return xy_collideTest_Rect_Rect(a, btmp, cinfo)
}

/** 2d utility routine for cyl & sphere collisions testing. */
function xy_collideTest_Circle_Circle(a: CollideInfo, b: CollideInfo, cinfo: CollideLocAndNormal | null): boolean {
  const diff = collideDiff
  vecDiff_2D(b.position, a.position, diff)
  const distSqr = calcSqrDist_2D(diff)
  const touchingDistSqr = sqr(fround(a.geom.getMajorRadius() + b.geom.getMajorRadius()))
  if (distSqr <= touchingDistSqr) {
    // calc the approximate location and normal.
    if (cinfo) {
      cinfo.normal.set(diff)
      cinfo.normal.normalize()
      cinfo.loc.set(a.position)
      projectCoord3D(cinfo.loc, cinfo.normal, a.geom.getMajorRadius())
    }

    return true
  }
  return false
}

/** 2d utility routine for rect collisions testing. */
function xy_collideTest_Rect_Rect(a: CollideInfo, b: CollideInfo, cinfo: CollideLocAndNormal | null): boolean {
  const pts = rectPts
  const avg = rectAvg
  avg.x = avg.y = 0
  const avgTot = rectAvgTot
  avgTot.value = 0

  rectToFourPoints(a, pts)
  testRotatedPointsAgainstRect(pts, b, avg, avgTot)

  rectToFourPoints(b, pts)
  testRotatedPointsAgainstRect(pts, a, avg, avgTot)

  if (avgTot.value > 0) {
    if (cinfo) {
      // this is a little hokey, but generally adequate...
      cinfo.loc.x = fround(avg.x / avgTot.value)
      cinfo.loc.y = fround(avg.y / avgTot.value)
      cinfo.loc.z = fround(fround(a.position.z + b.position.z) * 0.5)

      // the center-to-center normal: a poor guess for two rects that already intersect
      vecDiff_2D(b.position, a.position, cinfo.normal)
      cinfo.normal.normalize()
    }
    return true
  }
  return false
}

function z_collideTest_Sphere_Nonsphere(xyproc: CollideTestProc, a: CollideInfo, b: CollideInfo, cinfo: CollideLocAndNormal | null): boolean {
  // case 1: center of sphere is within the nonsphere z-space.
  if (a.position.z >= b.position.z && a.position.z <= fround(b.position.z + b.geom.getMaxHeightAbovePosition())) {
    if (xyproc(a, b, cinfo)) {
      // a side-to-side collision; just need to adjust the z-coord of collideLoc
      if (cinfo) cinfo.loc.z = a.position.z
      return true
    }
    return false
  }

  // case 2: center of sphere is above or below nonsphere, but within
  // major-radius of top or bottom.

  // 2a: sphere is below the nonsphere
  const b_bot = b.position.z
  if (a.position.z < b_bot && fround(a.position.z + a.geom.getMajorRadius()) >= b_bot) {
    // find the radius of the slice of the sphere that is at b_bot
    const amod = copyOf(a, amodInfo)
    amod.position.z = b_bot
    amod.geom.setMajorRadius(WWMath.Sqrtf(fround(sqr(a.geom.getMajorRadius()) - sqr(fround(b_bot - a.position.z)))))
    if (xyproc(amod, b, cinfo)) return true
    return false
  }

  // 2b: sphere is above the nonsphere
  const b_top = fround(b.position.z + b.geom.getMaxHeightAbovePosition())
  if (a.position.z > b_top && fround(a.position.z - a.geom.getMajorRadius()) <= b_top) {
    const amod = copyOf(a, amodInfo)
    amod.position.z = b_top
    amod.geom.setMajorRadius(WWMath.Sqrtf(fround(sqr(a.geom.getMajorRadius()) - sqr(fround(a.position.z - b_top)))))
    if (xyproc(amod, b, cinfo)) return true
    return false
  }

  return false
}

function z_collideTest_Nonsphere_Nonsphere(xyproc: CollideTestProc, a: CollideInfo, b: CollideInfo, cinfo: CollideLocAndNormal | null): boolean {
  // note: we already know that there is a z-intersection (our caller filters that out)
  // so we need not recheck that here.

  // Preflight for close objects.
  const dSqr = fround(sqr(fround(a.position.x - b.position.x)) + sqr(fround(a.position.y - b.position.y)))
  let minRadius = a.geom.getMajorRadius()
  let r = a.geom.getMinorRadius()
  if (minRadius > r) minRadius = r
  r = b.geom.getMajorRadius()
  if (minRadius > r) minRadius = r
  r = b.geom.getMinorRadius()
  if (minRadius > r) minRadius = r

  const closeEnough = sqr(minRadius) > dSqr

  // A fault of the C++: for objects this close nobody sets the normal, nor the x and y of the place.
  if (closeEnough || xyproc(a, b, cinfo)) {
    // case 1: side-to-side collision
    // just need to adjust the z-coord of collideLoc
    if (cinfo) {
      if (b.position.z > a.position.z) cinfo.loc.z = fround(fround(fround(b.position.z + a.position.z) + a.geom.getMaxHeightAbovePosition()) * 0.5)
      else cinfo.loc.z = fround(fround(fround(a.position.z + b.position.z) + b.geom.getMaxHeightAbovePosition()) * 0.5)
    }
    return true
  }

  return false
}

function collideTest_Sphere_Sphere(a: CollideInfo, b: CollideInfo, cinfo: CollideLocAndNormal | null): boolean {
  const diff = collideDiff
  vecDiff_3D(b.position, a.position, diff)
  const distSqr = calcSqrDist_3D(diff)
  const touchingDistSqr = sqr(fround(a.geom.getMajorRadius() + b.geom.getMajorRadius()))
  if (distSqr <= touchingDistSqr) {
    if (cinfo) {
      cinfo.normal.set(diff)
      cinfo.normal.normalize()
      cinfo.loc.set(a.position)
      projectCoord3D(cinfo.loc, cinfo.normal, a.geom.getMajorRadius())
    }

    return true
  }
  return false
}

function collideTest_Sphere_Cylinder(a: CollideInfo, b: CollideInfo, cinfo: CollideLocAndNormal | null): boolean {
  return z_collideTest_Sphere_Nonsphere(xy_collideTest_Circle_Circle, a, b, cinfo)
}

function collideTest_Sphere_Box(a: CollideInfo, b: CollideInfo, cinfo: CollideLocAndNormal | null): boolean {
  return z_collideTest_Sphere_Nonsphere(xy_collideTest_Circle_Rect, a, b, cinfo)
}

function collideTest_Cylinder_Sphere(a: CollideInfo, b: CollideInfo, cinfo: CollideLocAndNormal | null): boolean {
  const result = z_collideTest_Sphere_Nonsphere(xy_collideTest_Circle_Circle, b, a, cinfo)
  if (cinfo) flipCoord3D(cinfo.normal)
  return result
}

function collideTest_Cylinder_Cylinder(a: CollideInfo, b: CollideInfo, cinfo: CollideLocAndNormal | null): boolean {
  return z_collideTest_Nonsphere_Nonsphere(xy_collideTest_Circle_Circle, a, b, cinfo)
}

function collideTest_Cylinder_Box(a: CollideInfo, b: CollideInfo, cinfo: CollideLocAndNormal | null): boolean {
  return z_collideTest_Nonsphere_Nonsphere(xy_collideTest_Circle_Rect, a, b, cinfo)
}

function collideTest_Box_Sphere(a: CollideInfo, b: CollideInfo, cinfo: CollideLocAndNormal | null): boolean {
  const result = z_collideTest_Sphere_Nonsphere(xy_collideTest_Circle_Rect, b, a, cinfo)
  if (cinfo) flipCoord3D(cinfo.normal)
  return result
}

function collideTest_Box_Cylinder(a: CollideInfo, b: CollideInfo, cinfo: CollideLocAndNormal | null): boolean {
  return z_collideTest_Nonsphere_Nonsphere(xy_collideTest_Rect_Circle, a, b, cinfo)
}

function collideTest_Box_Box(a: CollideInfo, b: CollideInfo, cinfo: CollideLocAndNormal | null): boolean {
  return z_collideTest_Nonsphere_Nonsphere(xy_collideTest_Rect_Rect, a, b, cinfo)
}

function distCalcProc_CenterAndCenter_2D(posA: Coord3D, objA: Object | null, posB: Coord3D, objB: Object | null, abDistSqr: Ref<Real>, abVec: Coord3D, maxDistSqr: Real): boolean {
  const diff = distDiff
  diff.x = fround(posB.x - posA.x)
  diff.y = fround(posB.y - posA.y)
  diff.z = 0

  abDistSqr.value = fround(sqr(diff.x) + sqr(diff.y))

  abVec.set(diff)

  return abDistSqr.value < maxDistSqr
}

function distCalcProc_BoundaryAndBoundary_2D(posA: Coord3D, objA: Object | null, posB: Coord3D, objB: Object | null, abDistSqr: Ref<Real>, abVec: Coord3D, maxDistSqr: Real): boolean {
  const diff = distDiff
  diff.x = fround(posB.x - posA.x)
  diff.y = fround(posB.y - posA.y)
  diff.z = 0

  const actualDistSqr = fround(sqr(diff.x) + sqr(diff.y))

  let shrinkFactor = 1
  let shrunkenDistSqr = actualDistSqr
  const totalRad = fround((objA ? objA.getGeometryInfo().getBoundingCircleRadius() : 0) + (objB ? objB.getGeometryInfo().getBoundingCircleRadius() : 0))

  if (totalRad > 0) {
    const actualDist = WWMath.Sqrtf(actualDistSqr)
    const shrunkenDist = fround(actualDist - totalRad)
    if (shrunkenDist <= 0) {
      shrinkFactor = 0
      shrunkenDistSqr = 0 // sorry, distances can't be negative
    } else {
      shrinkFactor = fround(shrunkenDist / actualDist)
      shrunkenDistSqr = sqr(shrunkenDist)
    }
  }

  abDistSqr.value = shrunkenDistSqr

  diff.x = fround(diff.x * shrinkFactor)
  diff.y = fround(diff.y * shrinkFactor)
  abVec.set(diff)
  return abDistSqr.value < maxDistSqr
}

function distCalcProc_CenterAndCenter_3D(posA: Coord3D, objA: Object | null, posB: Coord3D, objB: Object | null, abDistSqr: Ref<Real>, abVec: Coord3D, maxDistSqr: Real): boolean {
  const diff = distDiff
  diff.x = fround(posB.x - posA.x)
  diff.y = fround(posB.y - posA.y)
  diff.z = fround(posB.z - posA.z)

  abDistSqr.value = fround(fround(sqr(diff.x) + sqr(diff.y)) + sqr(diff.z))

  abVec.set(diff)
  return abDistSqr.value < maxDistSqr
}

function distCalcProc_BoundaryAndBoundary_3D(posA: Coord3D, objA: Object | null, posB: Coord3D, objB: Object | null, abDistSqr: Ref<Real>, abVec: Coord3D, maxDistSqr: Real): boolean {
  const geomA = objA ? objA.getGeometryInfo() : null
  const geomB = objB ? objB.getGeometryInfo() : null

  // note that object positions are defined as the bottom center of the geometry,
  // thus we must add the radius to the z coord to get the proper center of the bounding sphere.
  const diff = distDiff
  diff.x = fround(posB.x - posA.x)
  diff.y = fround(posB.y - posA.y)
  diff.z = fround(fround(posB.z + (geomB ? geomB.getZDeltaToCenterPosition() : 0)) - fround(posA.z + (geomA ? geomA.getZDeltaToCenterPosition() : 0)))

  const actualDistSqr = fround(fround(sqr(diff.x) + sqr(diff.y)) + sqr(diff.z))

  let shrinkFactor = 1
  let shrunkenDistSqr = actualDistSqr
  const totalRad = fround((geomA ? geomA.getBoundingSphereRadius() : 0) + (geomB ? geomB.getBoundingSphereRadius() : 0))
  if (totalRad > 0) {
    const actualDist = WWMath.Sqrtf(actualDistSqr)
    const shrunkenDist = fround(actualDist - totalRad)
    if (shrunkenDist <= 0) {
      shrinkFactor = 0
      shrunkenDistSqr = 0 // sorry, distances can't be negative
    } else {
      shrinkFactor = fround(shrunkenDist / actualDist)
      shrunkenDistSqr = sqr(shrunkenDist)
    }
  }

  abDistSqr.value = shrunkenDistSqr

  diff.x = fround(diff.x * shrinkFactor)
  diff.y = fround(diff.y * shrinkFactor)
  diff.z = fround(diff.z * shrinkFactor)
  abVec.set(diff)
  return abDistSqr.value < maxDistSqr
}

const theDistCalcProcs: readonly DistCalcProc[] = [
  distCalcProc_CenterAndCenter_2D,
  distCalcProc_CenterAndCenter_3D,
  distCalcProc_BoundaryAndBoundary_2D,
  distCalcProc_BoundaryAndBoundary_3D,
]

// NOTE: This *DEPENDS* on the order of the geometry enum defines
const theCollideTestProcs: readonly CollideTestProc[] = [
  collideTest_Sphere_Sphere,
  collideTest_Sphere_Cylinder,
  collideTest_Sphere_Box,
  collideTest_Cylinder_Sphere,
  collideTest_Cylinder_Cylinder,
  collideTest_Cylinder_Box,
  collideTest_Box_Sphere,
  collideTest_Box_Cylinder,
  collideTest_Box_Box,
]

class PartitionContactListNode {
  /** next node with same hash value */
  m_nextHash: PartitionContactListNode | null = null
  /** next node */
  m_next: PartitionContactListNode | null = null
  /** one object that is possibly colliding */
  m_obj: PartitionData | null = null
  /** the other object */
  m_other: PartitionData | null = null
  /** index into hash table */
  m_hashValue: Int = 0
}

const PartitionContactList_SOCKET_COUNT = 5381

/** The C++ makes a new one in each frame. Here one serves for all, and its nodes with it. */
class PartitionContactList {
  m_contactHash: (PartitionContactListNode | null)[] = Array.from({ length: PartitionContactList_SOCKET_COUNT }, () => null)
  m_contactList: PartitionContactListNode | null = null
  m_freeNodes: PartitionContactListNode | null = null

  /** Adds a pair of objects. If the pair is already present (in either this order or reverse order), nothing is done. */
  addToContactList(obj: PartitionData | null, other: PartitionData | null): void {
    if (obj === other || obj === null || other === null) return

    const obj_obj = obj.getObject()
    const other_obj = other.getObject()
    if (obj_obj === null || other_obj === null) return

    // compute hash index based on object's ids.
    let hashValue = hash2ints(obj_obj.getID(), other_obj.getID())
    hashValue %= PartitionContactList_SOCKET_COUNT

    // make sure given hit has not already been recorded
    for (let cd = this.m_contactHash[hashValue]!; cd; cd = cd.m_nextHash!) {
      if ((cd.m_obj === obj && cd.m_other === other) || (cd.m_obj === other && cd.m_other === obj)) {
        // already noted
        return
      }
    }

    // new hit
    const ncd = this.m_freeNodes ?? new PartitionContactListNode()
    this.m_freeNodes = ncd.m_next
    ncd.m_obj = obj
    ncd.m_other = other
    ncd.m_hashValue = hashValue

    // add to hash table
    ncd.m_nextHash = this.m_contactHash[hashValue]!
    this.m_contactHash[hashValue] = ncd

    // add to list of contacts for this frame
    ncd.m_next = this.m_contactList
    this.m_contactList = ncd
  }

  /** Removes any contacts that refer to the given data. */
  removeSpecificPartitionData(data: PartitionData): void {
    for (let cd = this.m_contactList; cd; cd = cd.m_next) {
      if (cd.m_obj === data || cd.m_other === data) {
        cd.m_obj = null
        cd.m_other = null
      }
    }
  }

  resetContactList(): void {
    // remove items from hash table
    let cdnext: PartitionContactListNode | null
    for (let cd = this.m_contactList; cd; cd = cdnext) {
      cdnext = cd.m_next
      cd.m_obj = cd.m_other = cd.m_nextHash = null
      cd.m_next = this.m_freeNodes
      this.m_freeNodes = cd
    }

    this.m_contactHash.fill(null)
    this.m_contactList = null
  }

  /** Determines for all pairs if they truly collide, based on their geometry. If so, calls the collide actions for each object in the pair. */
  processContactList(): void {
    for (let cd = this.m_contactList; cd; cd = cd.m_next) {
      if (cd.m_obj === null || cd.m_other === null) continue

      // we know that their partitions overlap; determine if they REALLY collide
      // before proceeding...
      const cinfo = contactInfo
      cinfo.loc.zero()
      cinfo.normal.zero()
      if (!cd.m_obj.friend_collidesWith(cd.m_other, cinfo)) continue

      const obj = cd.m_obj.getObject()!
      const other = cd.m_other.getObject()!

      if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_NO_COLLISIONS) || other.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_NO_COLLISIONS)) continue

      // the onCollide() calls can remove the object(s) from the partition mgr,
      // thus destroying the partitiondata for 'em. go ahead and null these out here
      // so we won't be tempted to use 'em (since they might be bogus).
      cd.m_obj = null
      cd.m_other = null

      obj.onCollide(other, cinfo.loc, cinfo.normal)
      flipCoord3D(cinfo.normal)

      // Before checking the "other" case, make sure that the previous collision didn't
      // absorb him.
      if (!obj.isDestroyed() && !other.isDestroyed()) {
        other.onCollide(obj, cinfo.loc, cinfo.normal)
      }

      // NOTE: it is VERY IMPORTANT (for performance reasons) to not re-dirty immobile things.
      //
      // NOTE also that we re-get partitiondata from the object, since it might have been
      // removed from the partition system by the onCollide call...
      if (!obj.isDestroyed() && obj.friend_getPartitionData() !== null && !obj.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
        obj.friend_getPartitionData()!.makeDirty(false)
      }
      if (!other.isDestroyed() && other.friend_getPartitionData() !== null && !other.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
        other.friend_getPartitionData()!.makeDirty(false)
      }
    }
  }
}

const updateContactList = new PartitionContactList()

/** [a,b] always hashes to the same value as [b,a]. */
function hash2ints(a: Int, b: Int): UnsignedInt {
  if (a < b) return ((a << 16) + b) >>> 0
  else return ((b << 16) + a) >>> 0
}

function calcHeights(world: Region3D, cellSize: Real, x: Int, y: Int, loZ: Ref<Real>, hiZ: Ref<Real>): void {
  const xbase = fround(world.lo.x + fround(x * cellSize))
  const ybase = fround(world.lo.y + fround(y * cellSize))
  const ROUGH_STEP_SIZE = MAP_XY_FACTOR // no point in stepping smaller than grid scale
  const numSteps = WWMath.Ceilf(fround(cellSize / ROUGH_STEP_SIZE))
  const step = fround(cellSize / numSteps)
  loZ.value = HUGE_DIST // huge positive
  hiZ.value = -HUGE_DIST // huge negative
  for (let yy = 0; yy <= cellSize; yy = fround(yy + step)) {
    for (let xx = 0; xx <= cellSize; xx = fround(xx + step)) {
      const h = G.TheTerrainLogic!.getGroundHeight(fround(xbase + xx), fround(ybase + yy))
      if (h < loZ.value) loZ.value = h
      if (h > hiZ.value) hiZ.value = h
    }
  }
}

export class CellAndObjectIntersection {
  /** the cell being touched */
  m_cell: PartitionCell | null = null
  /** the module (and thus, Object) touching */
  m_module: PartitionData | null = null
  m_prevCoi: CellAndObjectIntersection | null = null
  m_nextCoi: CellAndObjectIntersection | null = null

  destroy(): void {}

  addCoverage(cell: PartitionCell, module: PartitionData): void {
    if (this.m_module !== null && this.m_module !== module) return

    if (this.m_cell === null) cell.friend_addToCellList(this)

    this.m_cell = cell
    this.m_module = module
  }

  removeAllCoverage(): void {
    if (this.m_module === null) return

    this.m_cell!.friend_removeFromCellList(this)
    this.m_cell = null
    this.m_module = null
  }

  getCell(): PartitionCell | null { return this.m_cell }
  getModule(): PartitionData | null { return this.m_module }
  getPrevCoi(): CellAndObjectIntersection | null { return this.m_prevCoi }
  getNextCoi(): CellAndObjectIntersection | null { return this.m_nextCoi }

  friend_addToCellList(pListHead: Ref<CellAndObjectIntersection | null>): void {
    this.m_nextCoi = pListHead.value
    if (pListHead.value) pListHead.value.m_prevCoi = this
    pListHead.value = this
  }

  friend_removeFromCellList(pListHead: Ref<CellAndObjectIntersection | null>): void {
    if (this.m_prevCoi) this.m_prevCoi.m_nextCoi = this.m_nextCoi
    else pListHead.value = this.m_nextCoi

    if (this.m_nextCoi) this.m_nextCoi.m_prevCoi = this.m_prevCoi

    this.m_prevCoi = null
    this.m_nextCoi = null
  }
}

export class SightingInfo extends Snapshot {
  m_where: Coord3D = blank(() => new Coord3D())
  m_howFar: number = 0
  m_forWhom: number = 0
  m_data: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('SightingInfo::~SightingInfo') }
  reset(): void { return untranslated('SightingInfo::reset') }
  isInvalid(): boolean { return untranslated('SightingInfo::isInvalid') }
  override crc(xfer: Xfer | null): void { return untranslated('SightingInfo::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SightingInfo::xfer') }
  override loadPostProcess(): void { return untranslated('SightingInfo::loadPostProcess') }
}

export class ShroudStatusStoreRestore {
  m_foggedOrRevealed: ((number)[])[] = Array.from({ length: 16 }, () => [])
  m_cellsWide: number = 0
}

export class PartitionCell extends Snapshot {
  /** list of COIs in this cell (may be null). */
  m_firstCoiInCell: CellAndObjectIntersection | null = null
  m_shroudLevel: ShroudLevel[] = Array.from({ length: MAX_PLAYER_COUNT }, () => new ShroudLevel())
  /** lowest and highest terrain-pt in this cell: huge positive, huge negative */
  m_loTerrainZ: number = HUGE_DIST
  m_hiTerrainZ: number = -HUGE_DIST
  m_threatValue: number[] = Array.from({ length: MAX_PLAYER_COUNT }, () => 0)
  m_cashValue: number[] = Array.from({ length: MAX_PLAYER_COUNT }, () => 0)
  /** number of COIs in this cell. */
  m_coiCount: number = 0
  /** Coordinates of this cell within the Partition Mgr (NOT in world coords) */
  m_cellX: number = 0
  m_cellY: number = 0

  constructor() {
    super()
    for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
      // Default is "passive shroud".  1,0.
      this.m_shroudLevel[i]!.m_currentShroud = 1
      this.m_shroudLevel[i]!.m_activeShroudLevel = 0
    }
  }

  init(x: number, y: number, loZ: number, hiZ: number): void { this.m_cellX = x; this.m_cellY = y; this.m_loTerrainZ = loZ; this.m_hiTerrainZ = hiZ }

  override destroy(): void {}

  override crc(xfer: Xfer): void {
    xfer.xferUser(this.shroudLevelsToMemory(), 4 * MAX_PLAYER_COUNT)
    shortMemory[0] = this.m_cellX
    xfer.xferUser(shortMemory, 2)
    shortMemory[0] = this.m_cellY
    xfer.xferUser(shortMemory, 2)
  }

  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // xfer shroud data
    xfer.xferUser(this.shroudLevelsToMemory(), 4 * MAX_PLAYER_COUNT)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
        this.m_shroudLevel[i]!.m_currentShroud = shroudLevelMemory[2 * i]!
        this.m_shroudLevel[i]!.m_activeShroudLevel = shroudLevelMemory[2 * i + 1]!
      }
    }
  }

  override loadPostProcess(): void {}

  /** The bytes of `m_shroudLevel`. */
  private shroudLevelsToMemory(): Int16Array {
    for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
      shroudLevelMemory[2 * i] = this.m_shroudLevel[i]!.m_currentShroud
      shroudLevelMemory[2 * i + 1] = this.m_shroudLevel[i]!.m_activeShroudLevel
    }
    return shroudLevelMemory
  }

  getCoiCount(): number { return this.m_coiCount }
  getCellX(): number { return this.m_cellX }
  getCellY(): number { return this.m_cellY }

  addLooker(playerIndex: number): void {
    const oldShroud = this.getShroudStatusForPlayer(playerIndex)
    // The decreasing Algorithm: A 1 will go straight to -1, otherwise it just gets decremented
    const level = this.m_shroudLevel[playerIndex]!
    level.m_currentShroud = (Math.min(level.m_currentShroud - 1, -1) << 16) >> 16

    const newShroud = this.getShroudStatusForPlayer(playerIndex)

    if (oldShroud !== newShroud) this.shroudHasChanged(playerIndex, newShroud)
  }

  removeLooker(playerIndex: number): void {
    const oldShroud = this.getShroudStatusForPlayer(playerIndex)
    // the increasing Algorithm: a -1 goes up to min(1,activeLevel), otherwise it just gets incremented
    const level = this.m_shroudLevel[playerIndex]!
    if (level.m_currentShroud === -1) level.m_currentShroud = Math.min(level.m_activeShroudLevel, 1)
    else level.m_currentShroud = ((level.m_currentShroud + 1) << 16) >> 16
    const newShroud = this.getShroudStatusForPlayer(playerIndex)

    if (oldShroud !== newShroud) this.shroudHasChanged(playerIndex, newShroud)
  }

  addShrouder(playerIndex: number): void {
    const oldShroud = this.getShroudStatusForPlayer(playerIndex)
    // Increasing active shroud: activeLevel gets incremented, and CS is set to 1 if at zero
    const level = this.m_shroudLevel[playerIndex]!
    level.m_activeShroudLevel = ((level.m_activeShroudLevel + 1) << 16) >> 16
    if (level.m_currentShroud === 0) level.m_currentShroud = 1
    const newShroud = this.getShroudStatusForPlayer(playerIndex)

    if (oldShroud !== newShroud) this.shroudHasChanged(playerIndex, newShroud)
  }

  /** What stands at the end of the three functions above in the C++. */
  private shroudHasChanged(playerIndex: number, newShroud: CellShroudStatus): void {
    // On an edge trigger, tell all objects to think about their shroudedness
    this.invalidateShroudedStatusForAllCois(playerIndex)

    if (playerIndex === G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()) {
      // and if this is the local player, do the Client update.
      G.TheDisplay!.setShroudLevel(this.m_cellX, this.m_cellY, newShroud)
      G.TheRadar!.setShroudLevel(this.m_cellX, this.m_cellY, newShroud)
    }
  }

  removeShrouder(playerIndex: number): void {
    // Decreasing active shroud: just decrement activeLevel.  This will never result in a client change.
    // Either it was passive shroud and is now active, or it was being looked at and still is.
    const level = this.m_shroudLevel[playerIndex]!
    level.m_activeShroudLevel = ((level.m_activeShroudLevel - 1) << 16) >> 16
  }

  getShroudStatusForPlayer(playerIndex: number): CellShroudStatus {
    if (this.m_shroudLevel[playerIndex]!.m_currentShroud === 1) return CellShroudStatus.CELLSHROUD_SHROUDED
    else if (this.m_shroudLevel[playerIndex]!.m_currentShroud === 0) return CellShroudStatus.CELLSHROUD_FOGGED // ie Nobody actively looking
    else return CellShroudStatus.CELLSHROUD_CLEAR
  }

  getThreatValue(playerIndex: number): number {
    if (playerIndex >= 0 && playerIndex < MAX_PLAYER_COUNT) return this.m_threatValue[playerIndex]! >>> 0
    return 0
  }

  addThreatValue(playerIndex: number, threatValue: number): void {
    if (playerIndex >= 0 && playerIndex < MAX_PLAYER_COUNT) this.m_threatValue[playerIndex] = (this.m_threatValue[playerIndex]! + threatValue) | 0
  }

  removeThreatValue(playerIndex: number, threatValue: number): void {
    if (playerIndex >= 0 && playerIndex < MAX_PLAYER_COUNT) this.m_threatValue[playerIndex] = (this.m_threatValue[playerIndex]! - threatValue) | 0
  }

  getCashValue(playerIndex: number): number {
    if (playerIndex >= 0 && playerIndex < MAX_PLAYER_COUNT) return this.m_cashValue[playerIndex]! >>> 0
    return 0
  }

  addCashValue(playerIndex: number, cashValue: number): void {
    if (playerIndex >= 0 && playerIndex < MAX_PLAYER_COUNT) this.m_cashValue[playerIndex] = (this.m_cashValue[playerIndex]! + cashValue) | 0
  }

  removeCashValue(playerIndex: number, cashValue: number): void {
    if (playerIndex >= 0 && playerIndex < MAX_PLAYER_COUNT) this.m_cashValue[playerIndex] = (this.m_cashValue[playerIndex]! - cashValue) | 0
  }

  invalidateShroudedStatusForAllCois(playerIndex: number): void {
    for (let coi = this.m_firstCoiInCell; coi; coi = coi.getNextCoi()) {
      coi.getModule()!.invalidateShroudedStatusForPlayer(playerIndex)
    }
  }

  getLoTerrain(): number { return this.m_loTerrainZ }
  getHiTerrain(): number { return this.m_hiTerrainZ }

  getCellCenterPos(x: Ref<number>, y: Ref<number>): void {
    G.ThePartitionManager!.getCellCenterPos(this.m_cellX, this.m_cellY, x, y)
  }

  getFirstCoiInCell(): CellAndObjectIntersection | null { return this.m_firstCoiInCell }

  friend_addToCellList(coi: CellAndObjectIntersection | null): void {
    if (coi) {
      coiListHead.value = this.m_firstCoiInCell
      coi.friend_addToCellList(coiListHead)
      this.m_firstCoiInCell = coiListHead.value
      ++this.m_coiCount
    }
  }

  friend_removeFromCellList(coi: CellAndObjectIntersection | null): void {
    if (coi) {
      coiListHead.value = this.m_firstCoiInCell
      coi.friend_removeFromCellList(coiListHead)
      this.m_firstCoiInCell = coiListHead.value
      --this.m_coiCount
    }
  }
}

export class PartitionData {
  /** Object this module is for */
  m_object: Object | null = null
  /** Temporary object used when real object is gone but player thinks it's there because of fog. */
  m_ghostObject: GhostObject | null = null
  m_next: PartitionData | null = null
  m_prev: PartitionData | null = null
  m_nextDirty: PartitionData | null = null
  m_prevDirty: PartitionData | null = null
  /** number of COIs allocated (may be more than are in use) */
  m_coiArrayCount: number = 0
  /** number of COIs that are actually in use */
  m_coiInUseCount: number = 0
  m_coiArray: CellAndObjectIntersection[] = []
  m_doneFlag: number = 0
  m_dirtyStatus: PartitionData_DirtyStatus = PartitionData_DirtyStatus.NOT_DIRTY
  m_shroudedness: ObjectShroudStatus[] = Array.from({ length: MAX_PLAYER_COUNT }, () => ObjectShroudStatus.OBJECTSHROUD_INVALID)
  /** previous frames value of m_shroudedness */
  m_shroudednessPrevious: ObjectShroudStatus[] = Array.from({ length: MAX_PLAYER_COUNT }, () => ObjectShroudStatus.OBJECTSHROUD_INVALID)
  /** whether this object has ever been seen by a given player. */
  m_everSeenByPlayer: boolean[] = Array.from({ length: MAX_PLAYER_COUNT }, () => false)
  /** The last cell I thought my center was in. */
  m_lastCell: PartitionCell | null = null

  destroy(): void {
    this.removeAllTouchedCells()
    this.freeCoiArray()
    if (G.ThePartitionManager && G.ThePartitionManager.isInListDirtyModules(this)) {
      G.ThePartitionManager.removeFromDirtyModules(this)
    }
  }

  calcMaxCoiForShape(geom: GeometryType, majorRadius: number, minorRadius: number, isSmall: boolean): number {
    // The C++ lacks a break behind its case for spheres and cylinders, so that they are counted like a box.
    const diagonal = WWMath.Sqrtf(fround(fround(majorRadius * majorRadius) + fround(minorRadius * minorRadius)))
    const cells = G.ThePartitionManager!.worldToCellDist(fround(diagonal * 2)) + 1
    let result = Math.imul(cells, cells)
    if (result < 4) result = 4
    return result
  }

  calcMaxCoiForObject(): number {
    const obj = this.getObject()!

    const geom = obj.getGeometryInfo().getGeomType()
    const majorRadius = obj.getGeometryInfo().getMajorRadius()
    const minorRadius = obj.getGeometryInfo().getMinorRadius()
    const isSmall = obj.getGeometryInfo().getIsSmall()
    return this.calcMaxCoiForShape(geom, majorRadius, minorRadius, isSmall)
  }

  allocCoiArray(): void {
    this.m_coiArrayCount = this.calcMaxCoiForObject()
    this.m_coiArray = Array.from({ length: this.m_coiArrayCount }, () => new CellAndObjectIntersection())
    this.m_coiInUseCount = 0
    this.makeDirty(true)
  }

  freeCoiArray(): void {
    this.m_coiArray = []
    this.m_coiArrayCount = 0
    this.m_coiInUseCount = 0
    this.makeDirty(true)
  }

  removeAllTouchedCells(): void {
    for (let i = 0; i < this.m_coiArrayCount; ++i) {
      const coi = this.m_coiArray[i]!
      if (coi.getModule()) {
        coi.removeAllCoverage()
        --this.m_coiInUseCount
      }
    }
  }

  updateCellsTouched(): void {
    let geom: GeometryType
    let isSmall: boolean
    let pos: Coord3D
    let angle: Real, majorRadius: Real, minorRadius: Real

    const obj = this.getObject()

    if (obj) {
      geom = obj.getGeometryInfo().getGeomType()
      isSmall = obj.getGeometryInfo().getIsSmall()
      pos = touchedPos.set(obj.getPosition()!)
      angle = obj.getOrientation()
      majorRadius = obj.getGeometryInfo().getMajorRadius()
      minorRadius = obj.getGeometryInfo().getMinorRadius()
    } else if (this.m_ghostObject) {
      // we have no object using this PartitionData but we still have a GhostObject so copy its data.
      geom = this.m_ghostObject.getGeometryType()
      isSmall = this.m_ghostObject.getGeometrySmall()
      pos = touchedPos.set(this.m_ghostObject.getParentPosition()!)
      angle = this.m_ghostObject.getParentAngle()
      majorRadius = this.m_ghostObject.getGeometryMajorRadius()
      minorRadius = this.m_ghostObject.getGeometryMinorRadius()
    } else return // a repair of the reference: the original goes on with values that nobody has set

    this.removeAllTouchedCells()
    if (isSmall) {
      this.doSmallFill(pos.x, pos.y, majorRadius)
    } else {
      switch (geom) {
        case GeometryType.GEOMETRY_SPHERE:
        case GeometryType.GEOMETRY_CYLINDER: {
          this.doCircleFill(pos.x, pos.y, majorRadius)
          break
        }

        case GeometryType.GEOMETRY_BOX: {
          this.doRectFill(pos.x, pos.y, majorRadius, minorRadius, angle)
          break
        }
      }
    }

    G.ThePartitionManager!.worldToCell(pos.x, pos.y, cellX1, cellY1)
    const currentCell = G.ThePartitionManager!.getCellAt(cellX1.value, cellY1.value)
    if (obj && currentCell !== this.m_lastCell) {
      // To not expose PartitionCells, he will think in terms of points.  He will
      // unlook at a point and look at the new point.  We do the rounding and the
      // changing into PartitionCells
      obj.onPartitionCellChange()
      this.m_lastCell = currentCell
    }

    // if we have moved, our shroudedness status might be different for all players,
    // so it must all be invalidated.
    this.invalidateShroudedStatusForAllPlayers()
  }

  addSubPixToCoverage(cell: PartitionCell | null): void {
    if (cell) {
      // see if we already have a coi for this cell.
      let coiToUse: CellAndObjectIntersection | null = null
      const count = Math.min(this.m_coiInUseCount, this.m_coiArrayCount)
      for (let i = 0; i < count; ++i) {
        const coi = this.m_coiArray[i]!
        if (coi.getCell() === cell) {
          coiToUse = coi
          break
        }
      }
      if (coiToUse === null && this.m_coiInUseCount < this.m_coiArrayCount) {
        // nope, no coi for this cell, allocate a new one
        coiToUse = this.m_coiArray[this.m_coiInUseCount++]!
      }
      if (coiToUse) coiToUse.addCoverage(cell, this)
    }
  }

  doSmallFill(centerX: number, centerY: number, radius: number): void {
    const halfCellSize = fround(G.ThePartitionManager!.getCellSize() * 0.5)
    if (radius > halfCellSize) radius = halfCellSize

    G.ThePartitionManager!.worldToCell(fround(centerX - radius), fround(centerY - radius), cellX1, cellY1)
    G.ThePartitionManager!.worldToCell(fround(centerX + radius), fround(centerY + radius), cellX2, cellY2)

    for (let x = cellX1.value; x <= cellX2.value; x++) {
      for (let y = cellY1.value; y <= cellY2.value; y++) {
        const cell = G.ThePartitionManager!.getCellAt(x, y)
        if (cell) this.m_coiArray[this.m_coiInUseCount++]!.addCoverage(cell, this)
      }
    }
  }

  hLineCircle(x1: number, x2: number, y: number): void {
    for (let x = x1; x <= x2; ++x) {
      const cell = G.ThePartitionManager!.getCellAt(x, y)
      if (cell) this.addSubPixToCoverage(cell)
    }
  }

  doCircleFill(centerX: number, centerY: number, radius: number): void {
    G.ThePartitionManager!.worldToCell(centerX, centerY, cellX1, cellY1)
    const cellCenterX = cellX1.value
    const cellCenterY = cellY1.value

    let cellRadius = G.ThePartitionManager!.worldToCellDist(radius)
    if (cellRadius < 1) cellRadius = 1

    let y = cellRadius - 1
    let dec = 3 - 2 * cellRadius
    for (let x = 0; x < cellRadius; x++) {
      this.hLineCircle(cellCenterX - x, cellCenterX + x, cellCenterY + y)
      this.hLineCircle(cellCenterX - x, cellCenterX + x, cellCenterY - y)
      this.hLineCircle(cellCenterX - y, cellCenterX + y, cellCenterY + x)
      this.hLineCircle(cellCenterX - y, cellCenterX + y, cellCenterY - x)

      if (dec >= 0) {
        dec += (1 - y) << 2
        --y
      }
      dec += (x << 2) + 6
    }
  }

  doRectFill(centerX: number, centerY: number, halfsizeX: number, halfsizeY: number, angle: number): void {
    const c = Cos(angle)
    const s = Sin(angle)

    const actualCellSize = G.ThePartitionManager!.getCellSize()
    const stepSize = fround(actualCellSize * 0.5) // in theory, should be getCellSize() exactly, but needs to be smaller to avoid aliasing problems
    const ydx = fround(s * stepSize)
    const ydy = fround(-c * stepSize)
    const xdx = fround(c * stepSize)
    const xdy = fround(s * stepSize)

    const stepSizeInvTimes2 = fround(2 * fround(1 / stepSize))

    const numStepsX = REAL_TO_INT_CEIL(fround(halfsizeX * stepSizeInvTimes2))
    const numStepsY = REAL_TO_INT_CEIL(fround(halfsizeY * stepSizeInvTimes2))

    let tl_x = fround(fround(centerX - fround(halfsizeX * c)) - fround(halfsizeY * s))
    let tl_y = fround(fround(centerY + fround(halfsizeY * c)) - fround(halfsizeX * s))

    for (let iy = 0; iy < numStepsY; ++iy, tl_x = fround(tl_x + ydx), tl_y = fround(tl_y + ydy)) {
      let x = tl_x
      let y = tl_y
      for (let ix = 0; ix < numStepsX; ++ix, x = fround(x + xdx), y = fround(y + xdy)) {
        G.ThePartitionManager!.worldToCell(x, y, cellX1, cellY1)
        const cell = G.ThePartitionManager!.getCellAt(cellX1.value, cellY1.value) // might be null if off the edge
        if (cell) this.addSubPixToCoverage(cell)
      }
    }
  }

  collidesWith(that: PartitionData, cinfo: CollideLocAndNormal | null): boolean {
    const thisObj = this.getObject()!
    const thatObj = that.getObject()!

    if (thisObj.isKindOf(KindOfType.KINDOF_NO_COLLIDE) || thatObj.isKindOf(KindOfType.KINDOF_NO_COLLIDE)) return false // A collision extent of zero size is still a point and can collide, but we don't always want to.

    thisInfo.set(thisObj.getPosition()!, thisObj.getGeometryInfo(), thisObj.getOrientation())
    thatInfo.set(thatObj.getPosition()!, thatObj.getGeometryInfo(), thatObj.getOrientation())

    // invariant for all geometries: first do z collision check.
    const thisTop = fround(thisInfo.position.z + thisInfo.geom.getMaxHeightAbovePosition())
    const thisBot = fround(thisInfo.position.z - thisInfo.geom.getMaxHeightBelowPosition())
    const thatTop = fround(thatInfo.position.z + thatInfo.geom.getMaxHeightAbovePosition())
    const thatBot = fround(thatInfo.position.z - thatInfo.geom.getMaxHeightBelowPosition())
    if (thisTop >= thatBot && thisBot <= thatTop) {
      const thisGeom = thisObj.getGeometryInfo().getGeomType()
      const thatGeom = thatObj.getGeometryInfo().getGeomType()

      const collideProc = theCollideTestProcs[(thisGeom - GeometryType.GEOMETRY_FIRST) * GeometryType.GEOMETRY_NUM_TYPES + (thatGeom - GeometryType.GEOMETRY_FIRST)]!
      return collideProc(thisInfo, thatInfo, cinfo)
    } else {
      // no z-intersection -> no collision.
      return false
    }
  }

  attachToObject(object: Object): void {
    // remember who contains us
    this.m_object = object

    // we only snapshot things that are immobile and have something to draw.  Don't need ghostobjects for others.
    if (object.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
      const tmplate = object.getTemplate()!
      const drawMod = tmplate.getDrawModuleInfo()
      // Objects with default draw modules usually don't need ghostobjects so skip them to save memory.
      let makeGhostObject = true
      for (let i = 0; i < drawMod.getCount(); i++) {
        if (drawMod.getNthName(i) === 'W3DDefaultDraw') {
          makeGhostObject = false
          break
        }
      }
      if (makeGhostObject) this.m_ghostObject = G.TheGhostObjectManager!.addGhostObject(object, this)
    }

    // (re)calc maxCoi and (re)alloc cois
    this.freeCoiArray()
    this.allocCoiArray()

    object.friend_setPartitionData(this)
    this.makeDirty(true)
  }

  detachFromObject(): void {
    // this is a little hokey... if we are in the midst of processing the contact
    // list, we have to ensure that any potential collisions get removed from that
    // list, since we are about to go bye-bye. ugly, but effective. (srj)
    if (TheContactList) TheContactList.removeSpecificPartitionData(this)

    if (this.m_object) this.m_object.friend_setPartitionData(null)
    this.removeAllTouchedCells()
    this.freeCoiArray()

    // no longer attached to object
    this.m_object = null
    G.TheGhostObjectManager!.removeGhostObject(this.m_ghostObject)
    this.m_ghostObject = null
  }

  attachToGhostObject(object: GhostObject): void {
    // remember who contains us
    this.m_object = null // it's only attached to a ghost object, no parent object.
    this.m_ghostObject = object

    // (re)calc maxCoi and (re)alloc cois
    this.freeCoiArray()

    this.m_coiArrayCount = this.calcMaxCoiForShape(object.getGeometryType(), object.getGeometryMajorRadius(), object.getGeometryMinorRadius(), object.getGeometrySmall())
    this.m_coiArray = Array.from({ length: this.m_coiArrayCount }, () => new CellAndObjectIntersection())
    this.m_coiInUseCount = 0
    this.makeDirty(true)

    if (this.m_ghostObject) this.m_ghostObject.updateParentObject(null, this)
  }

  detachFromGhostObject(): void {
    // as in detachFromObject
    if (TheContactList) TheContactList.removeSpecificPartitionData(this)

    this.removeAllTouchedCells()
    this.freeCoiArray()

    // no longer attached to object
    this.m_object = null
    this.m_ghostObject = null
  }

  setNext(next: PartitionData | null): void { this.m_next = next }
  getNext(): PartitionData | null { return this.m_next }
  setPrev(prev: PartitionData | null): void { this.m_prev = prev }
  getPrev(): PartitionData | null { return this.m_prev }

  /** Marks the module as needing recalcing during next update phase: the cells that it touches and collisions, or only collisions. */
  makeDirty(needToUpdateCells: boolean): void {
    if (!G.ThePartitionManager!.isInListDirtyModules(this)) {
      if (needToUpdateCells) this.m_dirtyStatus = PartitionData_DirtyStatus.NEED_CELL_UPDATE_AND_COLLISION_CHECK
      else if (this.m_dirtyStatus === PartitionData_DirtyStatus.NOT_DIRTY) this.m_dirtyStatus = PartitionData_DirtyStatus.NEED_COLLISION_CHECK
      G.ThePartitionManager!.prependToDirtyModules(this)
    } else if (needToUpdateCells) {
      // If I am in the list already, I may be in there for a half update, so if my
      // needs have increased I'll upgrade what I want.
      this.m_dirtyStatus = PartitionData_DirtyStatus.NEED_CELL_UPDATE_AND_COLLISION_CHECK
    }
  }

  isInNeedOfUpdatingCells(): boolean { return this.m_dirtyStatus === PartitionData_DirtyStatus.NEED_CELL_UPDATE_AND_COLLISION_CHECK }
  isInNeedOfCollisionCheck(): boolean { return this.m_dirtyStatus !== PartitionData_DirtyStatus.NOT_DIRTY }

  invalidateShroudedStatusForPlayer(playerIndex: number): void { this.m_shroudedness[playerIndex] = ObjectShroudStatus.OBJECTSHROUD_INVALID }

  invalidateShroudedStatusForAllPlayers(): void {
    for (let i = 0; i < MAX_PLAYER_COUNT; i++) {
      this.invalidateShroudedStatusForPlayer(i)
    }
  }

  getShroudedStatus(playerIndex: number): ObjectShroudStatus {
    if (!G.ThePartitionManager!.getUpdatedSinceLastReset()) {
      // The shroud should be invalid until update has been called.
      // I'll set myself as invalid so the next time you ask I'll recompute.  (If I just return Invalid, then the old state will persist unfairly over a reset)
      this.invalidateShroudedStatusForPlayer(playerIndex)
      return this.m_shroudedness[playerIndex]!
    }

    if (this.m_shroudedness[playerIndex] === ObjectShroudStatus.OBJECTSHROUD_INVALID) {
      let shroudedCells = 0
      let foggedCells = 0
      for (let i = 0; i < this.m_coiInUseCount; ++i) {
        const status = this.m_coiArray[i]!.getCell()!.getShroudStatusForPlayer(playerIndex)
        if (status === CellShroudStatus.CELLSHROUD_SHROUDED) ++shroudedCells
        else if (status === CellShroudStatus.CELLSHROUD_FOGGED) ++foggedCells
      }

      if (this.m_coiInUseCount === 0) {
        this.m_shroudedness[playerIndex] = ObjectShroudStatus.OBJECTSHROUD_SHROUDED // Stuff off the map have no COIs since they aren't in the PartitionCell range
        this.m_everSeenByPlayer[playerIndex] = false // force object as never seen by the player
      } else if (shroudedCells === this.m_coiInUseCount) {
        this.m_shroudedness[playerIndex] = ObjectShroudStatus.OBJECTSHROUD_SHROUDED // every cell I use is shrouded
        this.m_everSeenByPlayer[playerIndex] = false // force object as never seen by the player
        if (this.m_ghostObject && this.m_shroudednessPrevious[playerIndex] === ObjectShroudStatus.OBJECTSHROUD_FOGGED) {
          // we are shrouding an area that used to be fogged so release our memory of what was there.
          this.m_ghostObject.freeSnapShot(playerIndex)
        }
      } else if (shroudedCells + foggedCells === this.m_coiInUseCount) {
        this.m_shroudedness[playerIndex] = ObjectShroudStatus.OBJECTSHROUD_FOGGED // object is visible but fogged.
        if (this.m_object && this.m_ghostObject) {
          // object does not exist for modules holding only GhostObjects
          // fogged but may not be visible if faction unit or faction building that has not been seen before
          const player = G.ThePlayerList!.getNthPlayer(playerIndex)!
          if (player.getRelationship(this.m_object.getTeam()) === Relationship.NEUTRAL) {
            // anything neutral that moves around will not be rendered inside fog.
            if (!this.m_object.isKindOf(KindOfType.KINDOF_IMMOBILE)) this.m_shroudedness[playerIndex] = ObjectShroudStatus.OBJECTSHROUD_SHROUDED
          } else {
            // enemy unit will always be shrouded unless it's a building that's already been seen by the player.  Fogged Mines are also always
            // shroued no matter what.
            if (!(this.m_object.isKindOf(KindOfType.KINDOF_IMMOBILE) && this.m_everSeenByPlayer[playerIndex]) || this.m_object.isKindOf(KindOfType.KINDOF_MINE)) {
              this.m_shroudedness[playerIndex] = ObjectShroudStatus.OBJECTSHROUD_SHROUDED
            }
          }
          if ((this.m_shroudedness[playerIndex] as ObjectShroudStatus) === ObjectShroudStatus.OBJECTSHROUD_FOGGED) {
            // successfully applied fog to object so check if we need to freeze it's state
            if (this.m_shroudednessPrevious[playerIndex]! < ObjectShroudStatus.OBJECTSHROUD_FOGGED) {
              // object was not previously fogged but now is fogged.
              // need to record its current state so that it doesn't change
              // while fogged.
              this.m_ghostObject.snapShot(playerIndex)
            }
          }
        }
      } else if (shroudedCells === 0 && foggedCells === 0) {
        // Record that this object was seen by the player.  This info will be used to show fogged enemy faction buildings.
        this.m_everSeenByPlayer[playerIndex] = true
        this.m_shroudedness[playerIndex] = ObjectShroudStatus.OBJECTSHROUD_CLEAR
        if (this.m_ghostObject && this.m_shroudednessPrevious[playerIndex] === ObjectShroudStatus.OBJECTSHROUD_FOGGED) {
          // object was previously fogged but now is visible so we no longer
          // need a ghost object.
          this.m_ghostObject.freeSnapShot(playerIndex)
        }
      } else {
        // as above
        this.m_everSeenByPlayer[playerIndex] = true
        this.m_shroudedness[playerIndex] = ObjectShroudStatus.OBJECTSHROUD_PARTIAL_CLEAR // I am at least partially clear otherwise
        if (this.m_ghostObject && this.m_shroudednessPrevious[playerIndex] === ObjectShroudStatus.OBJECTSHROUD_FOGGED) {
          this.m_ghostObject.freeSnapShot(playerIndex)
        }
      }
      if (this.m_coiInUseCount) {
        // only remember the previous state of objects actually on the map.
        this.m_shroudednessPrevious[playerIndex] = this.m_shroudedness[playerIndex]!
      }
    }

    return this.m_shroudedness[playerIndex]!
  }

  /** The first player who has seen the object but is now looking at fogged version, or MAX_PLAYER_COUNT. */
  wasSeenByAnyPlayers(): number {
    let i = 0
    for (; i < MAX_PLAYER_COUNT; i++) {
      if (this.m_everSeenByPlayer[i] && this.m_shroudedness[i] === ObjectShroudStatus.OBJECTSHROUD_FOGGED) return i
    }
    return i
  }

  getControllingPlayerIndex(): number {
    const p = this.getObject()!.getControllingPlayer()
    if (p) return p.getPlayerIndex()

    throw new Error('ERROR_BUG')
  }

  addPossibleCollisions(ctList: PartitionContactList): void {
    for (let i = 0; i < this.m_coiInUseCount; ++i) {
      const cell = this.m_coiArray[i]!.getCell()!
      if (cell.getCoiCount() < 2) continue

      for (let coi = cell.getFirstCoiInCell(); coi; coi = coi.getNextCoi()) {
        const that = coi.getModule()
        if (this !== that) ctList.addToContactList(this, that)
      }
    }
  }

  getObject(): Object | null { return this.m_object }
  friend_setObject(object: Object | null): void { this.m_object = object }
  getGhostObject(): GhostObject | null { return this.m_ghostObject }
  friend_setGhostObject(object: GhostObject | null): void { this.m_ghostObject = object }

  /** only used to restore state after map border resizing and/or xfer! */
  friend_setShroudednessPrevious(playerIndex: number, status: ObjectShroudStatus): void {
    this.m_shroudednessPrevious[playerIndex] = status

    // if our status is anything but shrouded, assume we've never been seen by the player.
    this.m_everSeenByPlayer[playerIndex] = status === ObjectShroudStatus.OBJECTSHROUD_SHROUDED ? false : true
  }

  friend_getShroudednessPrevious(playerIndex: number): ObjectShroudStatus { return this.m_shroudednessPrevious[playerIndex]! }

  friend_removeAllTouchedCells(): void { this.removeAllTouchedCells() }
  friend_updateCellsTouched(): void { this.updateCellsTouched() }
  friend_getCoiInUseCount(): number { return this.m_coiInUseCount }
  friend_collidesWith(that: PartitionData, cinfo: CollideLocAndNormal | null): boolean { return this.collidesWith(that, cinfo) }

  friend_getDoneFlag(): number { return this.m_doneFlag }
  friend_setDoneFlag(i: number): void { this.m_doneFlag = i }

  isInListDirtyModules(pListHead: PartitionData | null): boolean {
    return pListHead === this || this.m_prevDirty !== null || this.m_nextDirty !== null
  }

  prependToDirtyModules(pListHead: Ref<PartitionData | null>): void {
    this.m_nextDirty = pListHead.value
    if (pListHead.value) pListHead.value.m_prevDirty = this
    pListHead.value = this
  }

  removeFromDirtyModules(pListHead: Ref<PartitionData | null>): void {
    this.m_dirtyStatus = PartitionData_DirtyStatus.NOT_DIRTY
    if (this.m_nextDirty) this.m_nextDirty.m_prevDirty = this.m_prevDirty
    if (this.m_prevDirty) this.m_prevDirty.m_nextDirty = this.m_nextDirty
    else pListHead.value = this.m_nextDirty
    this.m_prevDirty = null
    this.m_nextDirty = null
  }
}

export class PartitionFilter {
  allow(objOther: Object | null): boolean { return untranslated('PartitionFilter::allow = 0') }
}

export class PartitionFilterIsFlying extends PartitionFilter {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>));  }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterIsFlying::allow') }
}

export class PartitionFilterWouldCollide extends PartitionFilter {
  m_position: Coord3D = blank(() => new Coord3D())
  m_geom: GeometryInfo = null as unknown as GeometryInfo
  m_angle: number = 0
  m_desiredCollisionResult: boolean = false
  constructor(pos: Coord3D, geom: GeometryInfo, angle: number, desired: boolean) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterWouldCollide::PartitionFilterWouldCollide') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterWouldCollide::allow') }
}

export class PartitionFilterSamePlayer extends PartitionFilter {
  m_player: Player | null = null
  constructor(player: Player | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterSamePlayer::PartitionFilterSamePlayer') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterSamePlayer::allow') }
}

export class PartitionFilterRelationship extends PartitionFilter {
  m_obj: Object | null = null
  m_flags: number = 0
  constructor(obj: Object | null, flags: number) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterRelationship::PartitionFilterRelationship') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterRelationship::allow') }
}

export class PartitionFilterAcceptOnTeam extends PartitionFilter {
  m_team: Team | null = null
  constructor(team: Team | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterAcceptOnTeam::PartitionFilterAcceptOnTeam') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterAcceptOnTeam::allow') }
}

export class PartitionFilterAcceptOnSquad extends PartitionFilter {
  m_squad: Squad | null = null
  constructor(squad: Squad | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterAcceptOnSquad::PartitionFilterAcceptOnSquad') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterAcceptOnSquad::allow') }
}

export class PartitionFilterLineOfSight extends PartitionFilter {
  m_obj: Object | null = null
  constructor(obj: Object | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterLineOfSight::PartitionFilterLineOfSight') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterLineOfSight::allow') }
}

export class PartitionFilterPossibleToAttack extends PartitionFilter {
  m_obj: Object | null = null
  m_commandSource: CommandSourceType = 0 as CommandSourceType
  m_attackType: AbleToAttackType = 0 as AbleToAttackType
  constructor(t: AbleToAttackType, obj: Object | null, commandSource: CommandSourceType) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterPossibleToAttack::PartitionFilterPossibleToAttack') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterPossibleToAttack::allow') }
}

export class PartitionFilterPossibleToEnter extends PartitionFilter {
  m_obj: Object | null = null
  m_commandSource: CommandSourceType = 0 as CommandSourceType
  constructor(obj: Object | null, commandSource: CommandSourceType) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterPossibleToEnter::PartitionFilterPossibleToEnter') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterPossibleToEnter::allow') }
}

export class PartitionFilterPossibleToHijack extends PartitionFilter {
  m_obj: Object | null = null
  m_commandSource: CommandSourceType = 0 as CommandSourceType
  constructor(obj: Object | null, commandSource: CommandSourceType) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterPossibleToHijack::PartitionFilterPossibleToHijack') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterPossibleToHijack::allow') }
}

export class PartitionFilterLastAttackedBy extends PartitionFilter {
  m_lastAttackedBy: ObjectID = 0 as ObjectID
  constructor(obj: Object | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterLastAttackedBy::PartitionFilterLastAttackedBy') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterLastAttackedBy::allow') }
}

export class PartitionFilterAcceptByObjectStatus extends PartitionFilter {
  m_mustBeSet: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  m_mustBeClear: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  constructor(mustBeSet: ObjectStatusMaskType, mustBeClear: ObjectStatusMaskType) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterAcceptByObjectStatus::PartitionFilterAcceptByObjectStatus') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterAcceptByObjectStatus::allow') }
}

export class PartitionFilterRejectByObjectStatus extends PartitionFilter {
  m_mustBeSet: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  m_mustBeClear: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  constructor(mustBeSet: ObjectStatusMaskType, mustBeClear: ObjectStatusMaskType) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterRejectByObjectStatus::PartitionFilterRejectByObjectStatus') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterRejectByObjectStatus::allow') }
}

export class PartitionFilterStealthedAndUndetected extends PartitionFilter {
  m_obj: Object | null = null
  m_allow: boolean = false
  constructor(obj: Object | null, allow: boolean) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterStealthedAndUndetected::PartitionFilterStealthedAndUndetected') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterStealthedAndUndetected::allow') }
}

export class PartitionFilterAcceptByKindOf extends PartitionFilter {
  m_mustBeSet: KindOfMaskType = null as unknown as KindOfMaskType
  m_mustBeClear: KindOfMaskType = null as unknown as KindOfMaskType
  constructor(mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterAcceptByKindOf::PartitionFilterAcceptByKindOf') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterAcceptByKindOf::allow') }
}

export class PartitionFilterRejectByKindOf extends PartitionFilter {
  m_mustBeSet: KindOfMaskType = null as unknown as KindOfMaskType
  m_mustBeClear: KindOfMaskType = null as unknown as KindOfMaskType
  constructor(mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterRejectByKindOf::PartitionFilterRejectByKindOf') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterRejectByKindOf::allow') }
}

export class PartitionFilterRejectBehind extends PartitionFilter {
  m_obj: Object | null = null
  constructor(obj: Object | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterRejectBehind::PartitionFilterRejectBehind') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterRejectBehind::allow') }
}

export class PartitionFilterAlive extends PartitionFilter {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>));  }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterAlive::allow') }
}

export class PartitionFilterSameMapStatus extends PartitionFilter {
  m_obj: Object | null = null
  constructor(obj: Object | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterSameMapStatus::PartitionFilterSameMapStatus') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterSameMapStatus::allow') }
}

export class PartitionFilterOnMap extends PartitionFilter {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>));  }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterOnMap::allow') }
}

export class PartitionFilterRejectBuildings extends PartitionFilter {
  m_self: Object | null = null
  m_acquireEnemies: boolean = false
  constructor(o: Object | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterRejectBuildings::PartitionFilterRejectBuildings') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterRejectBuildings::allow') }
}

export class PartitionFilterInsignificantBuildings extends PartitionFilter {
  m_allowNonBuildings: boolean = false
  m_allowInsignificant: boolean = false
  constructor(allowNonBuildings: boolean, allowInsignificant: boolean) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterInsignificantBuildings::PartitionFilterInsignificantBuildings') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterInsignificantBuildings::allow') }
}

export class PartitionFilterFreeOfFog extends PartitionFilter {
  m_comparisonIndex: number = 0
  constructor(toWhom: number) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterFreeOfFog::PartitionFilterFreeOfFog') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterFreeOfFog::allow') }
}

export class PartitionFilterRepulsor extends PartitionFilter {
  m_self: Object | null = null
  constructor(o: Object | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterRepulsor::PartitionFilterRepulsor') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterRepulsor::allow') }
}

export class PartitionFilterIrregularArea extends PartitionFilter {
  m_area: Coord3D | null = null
  m_numPointsInArea: number = 0
  constructor(area: Coord3D | null, numPointsInArea: number) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterIrregularArea::PartitionFilterIrregularArea') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterIrregularArea::allow') }
}

export class PartitionFilterPolygonTrigger extends PartitionFilter {
  m_trigger: PolygonTrigger | null = null
  constructor(trigger: PolygonTrigger | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterPolygonTrigger::PartitionFilterPolygonTrigger') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterPolygonTrigger::allow') }
}

export class PartitionFilterPlayer extends PartitionFilter {
  m_player: Player | null = null
  m_match: boolean = false
  constructor(player: Player | null, match: boolean) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterPlayer::PartitionFilterPlayer') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterPlayer::allow') }
}

export class PartitionFilterPlayerAffiliation extends PartitionFilter {
  m_player: Player | null = null
  m_match: boolean = false
  m_affiliation: number = 0
  constructor(player: Player | null, whichAffiliation: number, match: boolean) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterPlayerAffiliation::PartitionFilterPlayerAffiliation') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterPlayerAffiliation::allow') }
}

export class PartitionFilterThing extends PartitionFilter {
  m_tThing: ThingTemplate | null = null
  m_match: boolean = false
  constructor(thing: ThingTemplate | null, match: boolean) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterThing::PartitionFilterThing') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterThing::allow') }
}

export class PartitionFilterGarrisonable extends PartitionFilter {
  m_player: Player | null = null
  m_match: boolean = false
  constructor(match: boolean) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterGarrisonable::PartitionFilterGarrisonable') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterGarrisonable::allow') }
}

export class PartitionFilterGarrisonableByPlayer extends PartitionFilter {
  m_player: Player | null = null
  m_match: boolean = false
  m_commandSource: CommandSourceType = 0 as CommandSourceType
  constructor(player: Player | null, match: boolean, commandSource: CommandSourceType) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterGarrisonableByPlayer::PartitionFilterGarrisonableByPlayer') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterGarrisonableByPlayer::allow') }
}

export class PartitionFilterUnmannedObject extends PartitionFilter {
  m_match: boolean = false
  constructor(match: boolean) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterUnmannedObject::PartitionFilterUnmannedObject') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterUnmannedObject::allow') }
}

export class PartitionFilterValidCommandButtonTarget extends PartitionFilter {
  m_source: Object | null = null
  m_commandButton: CommandButton | null = null
  m_match: boolean = false
  m_commandSource: CommandSourceType = 0 as CommandSourceType
  constructor(source: Object | null, commandButton: CommandButton | null, match: boolean, commandSource: CommandSourceType) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterValidCommandButtonTarget::PartitionFilterValidCommandButtonTarget') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterValidCommandButtonTarget::allow') }
}

export class PartitionManager extends SubsystemInterface implements Snapshot {
  /** master partition module list */
  m_moduleList: PartitionData | null = null
  /** should be same as TheTerrainLogic->getExtents() */
  m_worldExtents: Region3D = new Region3D()
  /** edge size of each cell, in world coord space */
  m_cellSize: number = 0
  /** 1/cellSize (used for efficiency) */
  m_cellSizeInv: number = 0
  m_cellCountX: number = 0
  m_cellCountY: number = 0
  m_totalCellCount: number = 0
  m_cells: PartitionCell[] = []
  m_dirtyModules: PartitionData | null = null
  /** Used to force a return of OBJECTSHROUD_INVALID before update has been called. */
  m_updatedSinceLastReset: boolean = false
  m_pendingUndoShroudReveals: SightingInfo[] = []
  m_maxGcoRadius: number = 0
  m_radiusVec: ICoord2D[][] = []

  getClosestObjects(obj: Object | null, pos: Coord3D | null, maxDist: number, dc: DistanceCalculationType, filters: (PartitionFilter | null)[] | null, iter: SimpleObjectIterator | null, closestDistArg: Ref<number> | null, closestVecArg: Coord3D | null): Object | null { return untranslated('PartitionManager::getClosestObjects') }
  shutdown(): void {
    this.m_updatedSinceLastReset = false
    this.removeAllDirtyModules()

    this.m_radiusVec.length = 0

    this.resetPendingUndoShroudRevealQueue()

    this.m_cells = []

    this.m_cellSize = this.m_cellSizeInv = 0
    this.m_cellCountX = 0
    this.m_cellCountY = 0
    this.m_totalCellCount = 0
    this.m_worldExtents.lo.zero()
    this.m_worldExtents.hi.zero()
  }
  tryPosition(center: Coord3D | null, dist: number, angle: number, options: FindPositionOptions | null, result: Coord3D | null): boolean { return untranslated('PartitionManager::tryPosition') }
  iterateCellsAlongLine(pos: Coord3D, posOther: Coord3D, proc: ((...args: any[]) => any) | null, userData: void | null): number { return untranslated('PartitionManager::iterateCellsAlongLine') }
  iterateCellsBreadthFirst(pos: Coord3D | null, proc: ((...args: any[]) => any) | null, userData: void | null): number { return untranslated('PartitionManager::iterateCellsBreadthFirst') }
  calcMinRadius(cur: ICoord2D): number { return untranslated('PartitionManager::calcMinRadius') }
  calcRadiusVec(): void { return untranslated('PartitionManager::calcRadiusVec') }
  processPendingUndoShroudRevealQueue(considerTimestamp?: boolean): void { return untranslated('PartitionManager::processPendingUndoShroudRevealQueue') }
  resetPendingUndoShroudRevealQueue(): void { return untranslated('PartitionManager::resetPendingUndoShroudRevealQueue') }
  override destroy(): void {
    this.shutdown()
    super.destroy()
  }
  override init(): void {
    this.m_cellSize = G.TheWritableGlobalData!.m_partitionCellSize
    if (this.m_cellSize < 1) this.m_cellSize = 1

    this.m_cellSizeInv = fround(1 / this.m_cellSize)

    if (G.TheTerrainLogic) {
      G.TheTerrainLogic.getExtent(this.m_worldExtents)
      // you'd think it wouldn't be legal for terrainlogic to have zero area, but apparently
      // that's what it resets itself to. let's just make the world a simple place and pretend
      // it's nonzero in area, so that we can proceed without crashing.
      if (this.m_worldExtents.width() < 1) this.m_worldExtents.hi.x = fround(this.m_worldExtents.lo.x + 1)
      if (this.m_worldExtents.height() < 1) this.m_worldExtents.hi.y = fround(this.m_worldExtents.lo.y + 1)
      this.m_cellCountX = REAL_TO_INT_CEIL(fround(this.m_worldExtents.width() * this.m_cellSizeInv))
      this.m_cellCountY = REAL_TO_INT_CEIL(fround(this.m_worldExtents.height() * this.m_cellSizeInv))
      this.m_totalCellCount = Math.imul(this.m_cellCountX, this.m_cellCountY)
      this.m_cells = Array.from({ length: this.m_totalCellCount }, () => new PartitionCell())
      const loZ = ref(0)
      const hiZ = ref(0)
      for (let x = 0; x < this.m_cellCountX; x++) {
        for (let y = 0; y < this.m_cellCountY; y++) {
          calcHeights(this.m_worldExtents, this.m_cellSize, x, y, loZ, hiZ)
          this.getCellAt(x, y)!.init(x, y, loZ.value, hiZ.value)
        }
      }

      this.calcRadiusVec()
    } else {
      this.m_cellSize = this.m_cellSizeInv = 0
      this.m_cellCountX = 0
      this.m_cellCountY = 0
      this.m_totalCellCount = 0
      this.m_cells = []
      this.m_worldExtents.lo.zero()
      this.m_worldExtents.hi.zero()
    }
  }
  override reset(): void {
    this.resetPendingUndoShroudRevealQueue()

    this.shutdown()
  }
  override update(): void {
    if (!this.m_updatedSinceLastReset) this.m_updatedSinceLastReset = true

    const ctList = updateContactList
    TheContactList = ctList
    while (this.m_dirtyModules) {
      // save it.
      const dirty = this.m_dirtyModules

      // get this BEFORE removing from dirty list, since that clears the
      // flag in question.
      const updateEm = dirty.isInNeedOfUpdatingCells()
      const collideEm = dirty.isInNeedOfCollisionCheck() && dirty.getObject() !== null // only update collisions if we have object

      // detach it from the dirty list.
      this.removeFromDirtyModules(dirty)

      if (updateEm) dirty.friend_updateCellsTouched()

      if (collideEm && !dirty.getObject()!.isKindOf(KindOfType.KINDOF_IMMOBILE)) dirty.addPossibleCollisions(ctList)
    }

    ctList.processContactList()
    TheContactList = null

    this.processPendingUndoShroudRevealQueue()

    ctList.resetContactList()
  }
  crc(xfer: Xfer | null): void { return untranslated('PartitionManager::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('PartitionManager::xfer') }
  loadPostProcess(): void { return untranslated('PartitionManager::loadPostProcess') }
  getUpdatedSinceLastReset(): boolean { return this.m_updatedSinceLastReset }
  registerObject(object: Object | null): void {
    // sanity
    if (object === null) return

    // if object is already part of this system get out of here
    if (object.friend_getPartitionData() !== null) return

    // allocate a new module of partition data
    const mod = new PartitionData()

    // link the module to the list in the partition manager
    mod.setPrev(null)
    mod.setNext(this.m_moduleList)
    if (this.m_moduleList) this.m_moduleList.setPrev(mod)
    this.m_moduleList = mod

    // add module to object
    mod.attachToObject(object)
  }
  unRegisterObject(object: Object | null): void {
    // sanity
    if (object === null) return

    // get the partition module
    const mod = object.friend_getPartitionData()
    if (mod === null) return

    // need to figure out if any players have a fogged memory of this object.
    // if so, we can't remove it from the shroud system just yet.
    const ghost = mod.getGhostObject()
    if (ghost !== null && mod.wasSeenByAnyPlayers() < MAX_PLAYER_COUNT) {
      if (TheContactList) TheContactList.removeSpecificPartitionData(mod)
      object.friend_setPartitionData(null)
      mod.friend_setObject(null)
      // Tell the ghost object that its parent is dead.
      ghost.updateParentObject(null, mod)
      return
    }

    // detach the module from the object
    mod.detachFromObject()

    // remove module from master list
    const next = mod.getNext()
    const prev = mod.getPrev()
    if (next) next.setPrev(prev)
    if (prev) prev.setNext(next)
    else this.m_moduleList = next

    // delete module
    mod.destroy()
  }
  registerGhostObject(object: GhostObject | null): void { return untranslated('PartitionManager::registerGhostObject') }
  unRegisterGhostObject(object: GhostObject | null): void { return untranslated('PartitionManager::unRegisterGhostObject') }
  processEntirePendingUndoShroudRevealQueue(): void { return untranslated('PartitionManager::processEntirePendingUndoShroudRevealQueue') }
  getCellCountX(): number { return this.m_cellCountX }
  getCellCountY(): number { return this.m_cellCountY }
  getCellAt(x: number, y: number): PartitionCell | null {
    return x < 0 || y < 0 || x >= this.m_cellCountX || y >= this.m_cellCountY ? null : this.m_cells[y * this.m_cellCountX + x]!
  }
  doShroudReveal(centerX: number, centerY: number, radius: number, playerMask: number): void { return untranslated('PartitionManager::doShroudReveal') }
  undoShroudReveal(centerX: number, centerY: number, radius: number, playerMask: number): void { return untranslated('PartitionManager::undoShroudReveal') }
  queueUndoShroudReveal(centerX: number, centerY: number, radius: number, playerMask: number): void { return untranslated('PartitionManager::queueUndoShroudReveal') }
  doShroudCover(centerX: number, centerY: number, radius: number, playerMask: number): void { return untranslated('PartitionManager::doShroudCover') }
  undoShroudCover(centerX: number, centerY: number, radius: number, playerMask: number): void { return untranslated('PartitionManager::undoShroudCover') }
  doThreatAffect(centerX: number, centerY: number, radius: number, threatVal: number, playerMask: number): void { return untranslated('PartitionManager::doThreatAffect') }
  undoThreatAffect(centerX: number, centerY: number, radius: number, threatVal: number, playerMask: number): void { return untranslated('PartitionManager::undoThreatAffect') }
  doValueAffect(centerX: number, centerY: number, radius: number, valueVal: number, playerMask: number): void { return untranslated('PartitionManager::doValueAffect') }
  undoValueAffect(centerX: number, centerY: number, radius: number, valueVal: number, playerMask: number): void { return untranslated('PartitionManager::undoValueAffect') }
  getCellCenterPos(x: number, y: number, xx: Ref<number>, yy: Ref<number>): void { return untranslated('PartitionManager::getCellCenterPos') }
  worldToCell(wx: number, wy: number, cx: Ref<number>, cy: Ref<number>): void {
    cx.value = REAL_TO_INT_FLOOR(fround(fround(wx - this.m_worldExtents.lo.x) * this.m_cellSizeInv))
    cy.value = REAL_TO_INT_FLOOR(fround(fround(wy - this.m_worldExtents.lo.y) * this.m_cellSizeInv))
  }
  worldToCellDist(w: number): number { return REAL_TO_INT_CEIL(fround(w * this.m_cellSizeInv)) }
  getClosestObject(obj: Object | null, maxDist: number, dc: DistanceCalculationType, filters?: (PartitionFilter | null)[] | null, closestDist?: Ref<number> | null, closestDistVec?: Coord3D | null): Object | null { return untranslated('PartitionManager::getClosestObject') }
  getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(pos: Coord3D | null, maxDist: number, dc: DistanceCalculationType, filters?: (PartitionFilter | null)[] | null, closestDist?: Ref<number> | null, closestDistVec?: Coord3D | null): Object | null { return untranslated('PartitionManager::getClosestObject(const Coord3D *, Real, DistanceCalculationType, PartitionFilter **, Real *, Coord3D *)') }
  getRelativeAngle2D(obj: Object | null, otherObj: Object | null): number { return untranslated('PartitionManager::getRelativeAngle2D') }
  getRelativeAngle2D_Object_Coord3D(obj: Object | null, pos: Coord3D | null): number { return untranslated('PartitionManager::getRelativeAngle2D(const Object *, const Coord3D *)') }
  getVectorTo(obj: Object | null, otherObj: Object | null, dc: DistanceCalculationType, vec: Coord3D): void { return untranslated('PartitionManager::getVectorTo') }
  getVectorTo_Object_Coord3D_DistanceCalculationType_Coord3D(obj: Object | null, pos: Coord3D | null, dc: DistanceCalculationType, vec: Coord3D): void { return untranslated('PartitionManager::getVectorTo(const Object *, const Coord3D *, DistanceCalculationType, Coord3D &)') }
  getDistanceSquared(obj: Object | null, otherObj: Object | null, dc: DistanceCalculationType, vec?: Coord3D | null): number { return untranslated('PartitionManager::getDistanceSquared') }
  getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(obj: Object | null, pos: Coord3D | null, dc: DistanceCalculationType, vec?: Coord3D | null): number { return untranslated('PartitionManager::getDistanceSquared(const Object *, const Coord3D *, DistanceCalculationType, Coord3D *)') }
  getGoalDistanceSquared(obj: Object | null, goalPos: Coord3D | null, otherObj: Object | null, dc: DistanceCalculationType, vec?: Coord3D | null): number { return untranslated('PartitionManager::getGoalDistanceSquared') }
  getGoalDistanceSquared_Object_Coord3D_Coord3D_DistanceCalculationType_Coord3D(obj: Object | null, goalPos: Coord3D | null, otherPos: Coord3D | null, dc: DistanceCalculationType, vec?: Coord3D | null): number { return untranslated('PartitionManager::getGoalDistanceSquared(const Object *, const Coord3D *, const Coord3D *, DistanceCalculationType, Coord3D *)') }
  estimateTerrainExtremesAlongLine(startWorld: Coord3D, endWorld: Coord3D, minZ: Ref<number> | null, maxZ: Ref<number> | null, minZPos: Coord2D | null, maxZPos: Coord2D | null): boolean { return untranslated('PartitionManager::estimateTerrainExtremesAlongLine') }
  iterateObjectsInRange(obj: Object | null, maxDist: number, dc: DistanceCalculationType, filters?: (PartitionFilter | null)[] | null, order?: IterOrderType): SimpleObjectIterator | null { return untranslated('PartitionManager::iterateObjectsInRange') }
  iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(pos: Coord3D | null, maxDist: number, dc: DistanceCalculationType, filters?: (PartitionFilter | null)[] | null, order?: IterOrderType): SimpleObjectIterator | null { return untranslated('PartitionManager::iterateObjectsInRange(const Coord3D *, Real, DistanceCalculationType, PartitionFilter **, IterOrderType)') }
  iterateAllObjects(filters?: (PartitionFilter | null)[] | null): SimpleObjectIterator | null { return untranslated('PartitionManager::iterateAllObjects') }
  iteratePotentialCollisions(pos: Coord3D | null, geom: GeometryInfo, angle: number, use2D?: boolean): SimpleObjectIterator | null { return untranslated('PartitionManager::iteratePotentialCollisions') }
  isColliding(a: Object | null, b: Object | null): boolean { return untranslated('PartitionManager::isColliding') }
  geomCollidesWithGeom(pos1: Coord3D, geom1: GeometryInfo, angle1: number, pos2: Coord3D, geom2: GeometryInfo, angle2: number): boolean {
    thisInfo.set(pos1, geom1, angle1)
    thatInfo.set(pos2, geom2, angle2)

    // invariant for all geometries: first do z collision check.
    if (fround(thisInfo.position.z + thisInfo.geom.getMaxHeightAbovePosition()) >= thatInfo.position.z && thisInfo.position.z <= fround(thatInfo.position.z + thatInfo.geom.getMaxHeightAbovePosition())) {
      const thisGeom = geom1.getGeomType()
      const thatGeom = geom2.getGeomType()

      const collideProc = theCollideTestProcs[(thisGeom - GeometryType.GEOMETRY_FIRST) * GeometryType.GEOMETRY_NUM_TYPES + (thatGeom - GeometryType.GEOMETRY_FIRST)]!
      return collideProc(thisInfo, thatInfo, geomInfo)
    } else {
      // no z-intersection -> no collision.
      return false
    }
  }
  findPositionAround(center: Coord3D | null, options: FindPositionOptions | null, result: Coord3D | null): boolean { return untranslated('PartitionManager::findPositionAround') }
  getCellSize(): number { return this.m_cellSize }
  getCellSizeInv(): number { return this.m_cellSizeInv }
  isClearLineOfSightTerrain(obj: Object | null, objPos: Coord3D, other: Object | null, otherPos: Coord3D): boolean { return untranslated('PartitionManager::isClearLineOfSightTerrain') }
  isInListDirtyModules(o: PartitionData): boolean { return o.isInListDirtyModules(this.m_dirtyModules) }
  prependToDirtyModules(o: PartitionData): void {
    dirtyListHead.value = this.m_dirtyModules
    o.prependToDirtyModules(dirtyListHead)
    this.m_dirtyModules = dirtyListHead.value
  }
  removeFromDirtyModules(o: PartitionData): void {
    dirtyListHead.value = this.m_dirtyModules
    o.removeFromDirtyModules(dirtyListHead)
    this.m_dirtyModules = dirtyListHead.value
  }
  removeAllDirtyModules(): void {
    while (this.m_dirtyModules) {
      const tmp = this.m_dirtyModules
      this.removeFromDirtyModules(tmp)
    }
  }
  revealMapForPlayer(playerIndex: number): void { return untranslated('PartitionManager::revealMapForPlayer') }
  revealMapForPlayerPermanently(playerIndex: number): void { return untranslated('PartitionManager::revealMapForPlayerPermanently') }
  undoRevealMapForPlayerPermanently(playerIndex: number): void { return untranslated('PartitionManager::undoRevealMapForPlayerPermanently') }
  shroudMapForPlayer(playerIndex: number): void { return untranslated('PartitionManager::shroudMapForPlayer') }
  refreshShroudForLocalPlayer(): void { return untranslated('PartitionManager::refreshShroudForLocalPlayer') }
  getShroudStatusForPlayer(playerIndex: number, x: number, y: number): CellShroudStatus { return untranslated('PartitionManager::getShroudStatusForPlayer') }
  getShroudStatusForPlayer_Int_Coord3D(playerIndex: number, loc: Coord3D | null): CellShroudStatus { return untranslated('PartitionManager::getShroudStatusForPlayer(Int, const Coord3D *)') }
  getPropShroudStatusForPlayer(playerIndex: number, loc: Coord3D | null): ObjectShroudStatus { return untranslated('PartitionManager::getPropShroudStatusForPlayer') }
  getGroundOrStructureHeight(posx: number, posy: number): number { return untranslated('PartitionManager::getGroundOrStructureHeight') }
  getMostValuableLocation(playerIndex: number, whichPlayerTypes: number, valType: ValueOrThreat, outLocation: Coord3D | null): void { return untranslated('PartitionManager::getMostValuableLocation') }
  getNearestGroupWithValue(playerIndex: number, whichPlayerTypes: number, valType: ValueOrThreat, sourceLocation: Coord3D | null, valueRequired: number, greaterThan: boolean, outLocation: Coord3D | null): void { return untranslated('PartitionManager::getNearestGroupWithValue') }
  storeFoggedCells(outPartitionStore: ShroudStatusStoreRestore, storeToFog: boolean): void { return untranslated('PartitionManager::storeFoggedCells') }
  restoreFoggedCells(inPartitionStore: ShroudStatusStoreRestore, restoreToFog: boolean): void { return untranslated('PartitionManager::restoreFoggedCells') }
}
