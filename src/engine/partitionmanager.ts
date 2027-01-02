// The rules in here are the fallback: people play those in rust/partition. Change them there. The rest is the client, which everybody plays with: AGENTS.md beside this file.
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

import {
  ACos, AbleToAttackType, AllowPlayerRelationship, CanAttackResult, CanEnterType, CellShroudStatus, CommandButton, CommandSourceType, Coord2D, Coord3D, Cos, DisabledType,
  DiscreteCircle, DistanceCalculationType, FindPositionFlags, G, GameLogicRandomValueReal, GeometryInfo, GeometryType, GhostObject, HUGE_DIST, ICoord2D, ICoord3D, INT_TO_REAL,
  type Int, IterOrderType, KINDOFMASK_NONE, KindOfMaskType, KindOfType, Large, LargeCrowd, MAKE_KINDOF_MASK, MAP_HEIGHT_SCALE, MAP_XY_FACTOR, MAX_PLAYER_COUNT, ORIGINAL_PLAYERS, Object, ObjectShroudStatus, ObjectStatusMaskType,
  ObjectStatusTypes, PATHFIND_CELL_SIZE, PartitionData_DirtyStatus, PartitionFilterRelationship_RelationshipAllowTypes, PathfindCell_CellType, PathfindLayerEnum, Player, PlayerType, PolygonTrigger, RANDOM_START_ANGLE, REAL_TO_INT,
  REAL_TO_INT_CEIL, REAL_TO_INT_FLOOR, REAL_TO_UNSIGNEDINT, RTS, type Real, type Ref, Region3D, Relationship, STORE_DONTTOUCH, STORE_FOG, STORE_PERMANENTLY_REVEALED, 
  SimpleObjectIterator, Sin, Snapshot, Squad, SubsystemInterface, TWO_PI, ThingTemplate, type UnsignedInt, ValueOrThreat, WWMath, Xfer, XferMode, XferType, isNetworkGame, ref, refTo, sqr, realRef } from './all.ts'

export class FindPositionOptions {
  /** flags for finding the legal position */
  flags: number = FindPositionFlags.FPF_NONE
  /** min radius to search around */
  minRadius: number = 0
  /** max radius to search around */
  maxRadius: number = 0
  /** use this angle to start the search at */
  startAngle: number = RANDOM_START_ANGLE
  /** maximum delta-z we will allow. This is any z delta. */
  maxZDelta: number = fround(1e10)
  /** ignore this object in legal position checks */
  ignoreObject: Object | null = null
  /** object that must be able to path to the position chosen */
  sourceToPathToDest: Object | null = null
  /** object to use for relationship tests */
  relationshipObject: Object | null = null
  /** Not in the C++: mines are no obstacle */
  ignoreMines = false
}

export class CollideLocAndNormal {
  loc: Coord3D = new Coord3D()
  normal: Coord3D = new Coord3D()
}

const fround = Math.fround
/** 1 in the C++, and a map may say it. The game has 40, and each cell has room for what each player sees there. */
const LEAST_CELL_SIZE = 10
/** Nor is this: how high the ground is in a cell is asked step by step. */
const LARGEST_CELL_SIZE = 10_000

const HUGE_DIST_SQR = fround(HUGE_DIST * HUGE_DIST)

let TheContactList: PartitionContactList | null = null

/** The C++ copies the geometry. Here it stays the object's own, since only `copyOf` is written to. */
class CollideInfo {
  position: Coord3D = new Coord3D()
  declare geom: GeometryInfo
  declare angle: Real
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
const scratchInfo = (): CollideInfo => new CollideInfo(new Coord3D(), null as unknown as GeometryInfo, 0)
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
/** The memory of `m_shroudLevel` and of a Short, for the checksum. */
const shroudLevelMemory = new Int16Array(2 * MAX_PLAYER_COUNT)
const shroudLevelBytes = new Uint8Array(shroudLevelMemory.buffer)
const shortMemory = new Int16Array(1)
const shortBytes = new Uint8Array(shortMemory.buffer)

function copyOf(a: CollideInfo, copy: CollideInfo): CollideInfo {
  copy.position.set(a.position)
  copy.geom = copy.geom ? copy.geom.assign(a.geom) : a.geom.clone()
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
}

const PartitionContactList_SOCKET_COUNT = 16381 // 5381 in the C++

/** The C++ makes a new one in each frame. Here one serves for all, and its nodes with it. */
class PartitionContactList {
  m_contactHash: (PartitionContactListNode | null)[] = Array.from({ length: PartitionContactList_SOCKET_COUNT }, () => null)
  m_contactList: PartitionContactListNode | null = null
  m_freeNodes: PartitionContactListNode | null = null
  /** Not in the C++: counts the lists, one for each frame, and the modules that were added with all that lies around them. */
  m_listNumber: number = 0
  m_addNumber: number = 0

  /**
   * Adds a pair of objects. If the pair is already present (in either this order or reverse order), nothing is done.
   * Only one of the two can have brought it, when it was added itself, so `isNew` says that neither was.
   */
  addToContactList(obj: PartitionData, other: PartitionData, isNew: boolean): void {
    // compute hash index based on object's ids.
    let hashValue = hash2ints(obj.getObject()!.getID(), other.getObject()!.getID())
    hashValue %= PartitionContactList_SOCKET_COUNT

    // make sure given hit has not already been recorded
    if (!isNew) for (let cd = this.m_contactHash[hashValue]!; cd; cd = cd.m_nextHash!) {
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
    ++this.m_listNumber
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
const addTouching = (a: Object, b: Object): void => updateContactList.addToContactList(a.friend_getPartitionData()!, b.friend_getPartitionData()!, false)

/** No point that the tests of collisions look at is farther from the centre: a circle that meets a rect is taken for a square. */
function reachOf(geom: GeometryInfo): number {
  return geom.getGeomType() === GeometryType.GEOMETRY_BOX ? geom.getBoundingCircleRadius() : 1.5 * geom.getMajorRadius()
}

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

/** One row of heights, of which every `steps` and the first of the next belong to a cell */
function rangesOfRow(heights: Uint8Array, row: number, steps: number, lowest: Uint8Array, highest: Uint8Array): void {
  for (let x = 0; x < lowest.length; x++) {
    let loZ = lowest[x]!, hiZ = highest[x]!
    for (let at = row + x * steps, last = at + steps; at <= last; at++) {
      const h = heights[at]!
      if (h < loZ) loZ = h
      if (h > hiZ) hiZ = h
    }
    lowest[x] = loZ
    highest[x] = hiZ
  }
}

/** Not in the C++: whose the object of a PartitionData is, the index of a player or this for what belongs to nobody. */
const NO_PLAYER = MAX_PLAYER_COUNT
/**
 * Not in the C++: so many columns the lists of the cells have. A match of more than it has players for, or a room on a page for so many, only the engine in Rust plays, and it tells what the one sees who sits here and no other (src/rust/fog.ts):
 * so all players share a column there, and the lists of a large map are not a quarter of a gigabyte. Every other game this engine may have to go on with by itself (RustLogic.onUnable).
 */
let COLUMNS = ORIGINAL_PLAYERS
const columnsNow = (): number => (MAX_PLAYER_COUNT > ORIGINAL_PLAYERS && ((G.ThePlayerList?.getPlayerCount() ?? 0) > ORIGINAL_PLAYERS || isNetworkGame()) ? 1 : ORIGINAL_PLAYERS)
const columnOf = (playerIndex: number): number => (COLUMNS === 1 ? 0 : playerIndex)
/** The player who sits here, -1 before there is one */
const seatOf = (): number => G.ThePlayerList?.getLocalPlayer()?.getPlayerIndex() ?? -1
const PLAYERS = MAX_PLAYER_COUNT + 1
const ALL_PLAYERS = (1 << PLAYERS) - 1

/** The players, a bit for each, of whom something can be an enemy of the object. More than one filter needs to ask Object::getRelationship, but never less. */
export function possibleEnemies(obj: Object): number {
  const team = obj.getTeam()
  if (!team) return 0
  const player = team.getControllingPlayer()!
  if (team.m_teamRelations.m_map.size !== 0 || team.m_playerRelations.m_map.size !== 0 || player.m_teamRelations.m_map.size !== 0) return ALL_PLAYERS
  return player.getEnemies()
}

export class CellAndObjectIntersection {
  /** the cell being touched */
  m_cell: PartitionCell | null = null
  /** the module (and thus, Object) touching */
  m_module: PartitionData | null = null
  m_prevCoi: CellAndObjectIntersection | null = null
  m_nextCoi: CellAndObjectIntersection | null = null

  addCoverage(cell: PartitionCell, module: PartitionData): void {
    if (this.m_module !== null && this.m_module !== module) return

    // In a large battle the cells do not know the units on the ground: whoever looks for those asks LargeCrowd.
    if (this.m_cell === null && module.m_place < 0) {
      cell.friend_addToCellList(this)
      cell.addPlayer(module.m_player)
    }

    this.m_cell = cell
    this.m_module = module
  }

  removeAllCoverage(): void {
    if (this.m_module === null) return

    if (this.m_module.m_place < 0) {
      this.m_cell!.friend_removeFromCellList(this)
      this.m_cell!.removePlayer(this.m_module.m_player)
    }
    this.m_cell = null
    this.m_module = null
  }

  getCell(): PartitionCell | null { return this.m_cell }
  getModule(): PartitionData | null { return this.m_module }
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

/** One area interaction with PartitionCells. The user decides what to do with it. */
export class SightingInfo extends Snapshot {
  m_where: Coord3D = new Coord3D()
  m_howFar: number = 0
  /** ask not for whom the sighting is masked; it masks for thee */
  m_forWhom: number = 0
  /** Threat and value use as the value.  Sighting uses it for a Timestamp */
  m_data: number = 0

  reset(): void {
    this.m_where.zero()
    this.m_howFar = 0
    this.m_forWhom = 0
    this.m_data = 0
  }

  isInvalid(): boolean {
    return this.m_howFar === 0
  }

  override crc(_xfer: Xfer): void {}

  /** 1: Initial version */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // where
    xfer.xferCoord3D(this.m_where)

    // how far
    xfer.xferReal(refTo(this, 'm_howFar'))

    // for whom
    xfer.xferPlayerMask(refTo(this, 'm_forWhom'))

    // how much
    xfer.xferUnsignedInt(refTo(this, 'm_data'))
  }

  override loadPostProcess(): void {}
}

export class ShroudStatusStoreRestore {
  m_foggedOrRevealed: ((number)[])[] = Array.from({ length: MAX_PLAYER_COUNT }, () => [])
  m_cellsWide: number = 0
}

export class PartitionCell extends Snapshot {
  /** list of COIs in this cell (may be null). */
  m_firstCoiInCell: CellAndObjectIntersection | null = null
  /** lowest and highest terrain-pt in this cell: huge positive, huge negative */
  m_loTerrainZ: number = HUGE_DIST
  m_hiTerrainZ: number = -HUGE_DIST
  /** number of COIs in this cell. */
  m_coiCount: number = 0
  /** Coordinates of this cell within the Partition Mgr (NOT in world coords) */
  m_cellX: number = 0
  m_cellY: number = 0
  /** Not in the C++: the place of this cell in PartitionManager.m_cells, m_cellPlayers and m_cellCounts. */
  declare readonly m_index: number
  declare readonly m_cellPlayers: Uint32Array
  declare readonly m_cellCounts: Uint16Array
  declare readonly m_cellShrouds: Uint8Array
  /** What the cell of the C++ has for each player lies side by side for all cells. m_shroudLevel, a ShroudLevel for each: m_currentShroud and m_activeShroudLevel. */
  declare readonly m_shroudLevels: Int16Array
  declare readonly m_threatValues: Uint32Array
  declare readonly m_cashValues: Uint32Array

  constructor(index: number, { m_cellPlayers, m_cellCounts, m_cellShrouds, m_shroudLevels, m_threatValues, m_cashValues }: PartitionManager) {
    super()
    this.m_index = index
    this.m_cellPlayers = m_cellPlayers
    this.m_cellCounts = m_cellCounts
    this.m_cellShrouds = m_cellShrouds
    this.m_shroudLevels = m_shroudLevels
    this.m_threatValues = m_threatValues
    this.m_cashValues = m_cashValues
  }

  init(x: number, y: number, loZ: number, hiZ: number): void { this.m_cellX = x; this.m_cellY = y; this.m_loTerrainZ = loZ; this.m_hiTerrainZ = hiZ }

  override destroy(): void {}

  override crc(xfer: Xfer): void {
    for (let i = 0; i < 2 * ORIGINAL_PLAYERS; ++i) shroudLevelMemory[i] = this.m_shroudLevels[this.levelOf(i >> 1) + (i & 1)]!
    xfer.xferUser(shroudLevelBytes, 4 * ORIGINAL_PLAYERS)
    shortMemory[0] = this.m_cellX
    xfer.xferUser(shortBytes, 2)
    shortMemory[0] = this.m_cellY
    xfer.xferUser(shortBytes, 2)
  }

  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // xfer shroud data
    if (COLUMNS === 1) {
      // A game of eight on a page for many: of the other players what the C++ begins with.
      for (let i = 0; i < 2 * xfer.m_players; i++) shroudLevelMemory[i] = i >> 1 === seatOf() ? this.m_shroudLevels[2 * this.m_index + (i & 1)]! : 1 - (i & 1)
      xfer.xferUser(shroudLevelBytes, 4 * xfer.m_players)
      if (seatOf() >= 0) this.setShroudLevel(seatOf(), shroudLevelMemory[2 * seatOf()]!, shroudLevelMemory[2 * seatOf() + 1]!)
    } else xfer.xferUser(this.m_shroudLevels.subarray(this.levelOf(0), this.levelOf(xfer.m_players)), 4 * xfer.m_players)
    this.noteShrouds()
  }
  /** Of a saved game */
  setShroudLevel(playerIndex: number, currentShroud: number, activeShroudLevel: number): void {
    const at = this.levelOf(playerIndex)
    this.m_shroudLevels[at] = currentShroud
    this.m_shroudLevels[at + 1] = activeShroudLevel
    this.m_cellShrouds[this.m_index * COLUMNS + columnOf(playerIndex)] = this.getShroudStatusForPlayer(playerIndex)
  }
  /** Where the ShroudLevel of a player lies in m_shroudLevels */
  levelOf(playerIndex: number): number { return 2 * (this.m_index * COLUMNS + columnOf(playerIndex)) }
  private noteShrouds(): void { for (let i = 0; i < COLUMNS; ++i) this.m_cellShrouds[this.m_index * COLUMNS + i] = this.getShroudStatusForPlayer(i) }

  override loadPostProcess(): void {}

  getCoiCount(): number { return this.m_coiCount }
  getCellX(): number { return this.m_cellX }
  getCellY(): number { return this.m_cellY }

  addLooker(playerIndex: number): void {
    const oldShroud = this.getShroudStatusForPlayer(playerIndex)
    // The decreasing Algorithm: A 1 will go straight to -1, otherwise it just gets decremented
    const level = this.m_shroudLevels, at = this.levelOf(playerIndex)
    level[at] = Math.min(level[at]! - 1, -1)

    const newShroud = this.getShroudStatusForPlayer(playerIndex)

    if (oldShroud !== newShroud) this.shroudHasChanged(playerIndex, newShroud)
  }

  removeLooker(playerIndex: number): void {
    const oldShroud = this.getShroudStatusForPlayer(playerIndex)
    // the increasing Algorithm: a -1 goes up to min(1,activeLevel), otherwise it just gets incremented
    const level = this.m_shroudLevels, at = this.levelOf(playerIndex)
    if (level[at] === -1) level[at] = Math.min(level[at + 1]!, 1)
    else level[at]! += 1
    const newShroud = this.getShroudStatusForPlayer(playerIndex)

    if (oldShroud !== newShroud) this.shroudHasChanged(playerIndex, newShroud)
  }

  addShrouder(playerIndex: number): void {
    const oldShroud = this.getShroudStatusForPlayer(playerIndex)
    // Increasing active shroud: activeLevel gets incremented, and CS is set to 1 if at zero
    const level = this.m_shroudLevels, at = this.levelOf(playerIndex)
    level[at + 1]! += 1
    if (level[at] === 0) level[at] = 1
    const newShroud = this.getShroudStatusForPlayer(playerIndex)

    if (oldShroud !== newShroud) this.shroudHasChanged(playerIndex, newShroud)
  }

  /** What a player sees of this cell another engine says: src/rust/fog.ts. */
  setShroudStatusForPlayer(playerIndex: number, status: CellShroudStatus): void {
    if (this.getShroudStatusForPlayer(playerIndex) === status) return
    this.m_shroudLevels[this.levelOf(playerIndex)] = status === CellShroudStatus.CELLSHROUD_CLEAR ? -1 : status === CellShroudStatus.CELLSHROUD_FOGGED ? 0 : 1
    this.shroudHasChanged(playerIndex, status)
  }

  /** What stands at the end of the three functions above in the C++. */
  private shroudHasChanged(playerIndex: number, newShroud: CellShroudStatus): void {
    // On an edge trigger, tell all objects to think about their shroudedness
    this.invalidateShroudedStatusForAllCois(playerIndex)
    this.m_cellShrouds[this.m_index * COLUMNS + columnOf(playerIndex)] = newShroud

    // Where all share a column the picture has to go with it, or Rust says later what stands there already and nobody draws it: the masks of players 32 apart are the same, so another one may have looked first.
    if (columnOf(playerIndex) === columnOf(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())) {
      // and if this is the local player, do the Client update.
      G.TheDisplay!.setShroudLevel(this.m_cellX, this.m_cellY, newShroud)
      G.TheRadar!.setShroudLevel(this.m_cellX, this.m_cellY, newShroud)
    }
  }

  removeShrouder(playerIndex: number): void {
    // Decreasing active shroud: just decrement activeLevel.  This will never result in a client change.
    // Either it was passive shroud and is now active, or it was being looked at and still is.
    this.m_shroudLevels[this.levelOf(playerIndex) + 1]! -= 1
  }

  getShroudStatusForPlayer(playerIndex: number): CellShroudStatus {
    const currentShroud = this.m_shroudLevels[this.levelOf(playerIndex)]
    if (currentShroud === 1) return CellShroudStatus.CELLSHROUD_SHROUDED
    else if (currentShroud === 0) return CellShroudStatus.CELLSHROUD_FOGGED // ie Nobody actively looking
    else return CellShroudStatus.CELLSHROUD_CLEAR
  }

  getThreatValue(playerIndex: number): number {
    if (playerIndex >= 0 && playerIndex < MAX_PLAYER_COUNT) return this.m_threatValues[this.m_index * COLUMNS + columnOf(playerIndex)] ?? 0
    return 0
  }

  addThreatValue(playerIndex: number, threatValue: number): void {
    if (playerIndex >= 0 && playerIndex < MAX_PLAYER_COUNT) this.m_threatValues[this.m_index * COLUMNS + columnOf(playerIndex)]! += threatValue
  }

  removeThreatValue(playerIndex: number, threatValue: number): void {
    if (playerIndex >= 0 && playerIndex < MAX_PLAYER_COUNT) this.m_threatValues[this.m_index * COLUMNS + columnOf(playerIndex)]! -= threatValue
  }

  getCashValue(playerIndex: number): number {
    if (playerIndex >= 0 && playerIndex < MAX_PLAYER_COUNT) return this.m_cashValues[this.m_index * COLUMNS + columnOf(playerIndex)] ?? 0
    return 0
  }

  addCashValue(playerIndex: number, cashValue: number): void {
    if (playerIndex >= 0 && playerIndex < MAX_PLAYER_COUNT) this.m_cashValues[this.m_index * COLUMNS + columnOf(playerIndex)]! += cashValue
  }

  removeCashValue(playerIndex: number, cashValue: number): void {
    if (playerIndex >= 0 && playerIndex < MAX_PLAYER_COUNT) this.m_cashValues[this.m_index * COLUMNS + columnOf(playerIndex)]! -= cashValue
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

  addPlayer(player: number): void {
    ++this.m_cellCounts[this.m_index * PLAYERS + player]!
    this.m_cellPlayers[this.m_index]! |= 1 << player
  }

  removePlayer(player: number): void {
    const at = this.m_index * PLAYERS + player
    --this.m_cellCounts[at]!
    if (this.m_cellCounts[at] === 0) this.m_cellPlayers[this.m_index]! &= ~(1 << player)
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
  /** Not in the C++: the index of the player who controls the object, or NO_PLAYER. */
  m_player: number = NO_PLAYER

  /** After the object has got another team, or its team another player. */
  updatePlayer(): void {
    const player = this.m_object?.getControllingPlayer()?.getPlayerIndex() ?? NO_PLAYER
    if (player === this.m_player) return
    if (this.m_place >= 0) {
      this.m_player = player
      G.ThePartitionManager!.m_crowd!.setPlayer(this.m_place, player)
      return
    }
    for (let i = 0; i < this.m_coiArrayCount; ++i) {
      const cell = this.m_coiArray[i]!.getCell()
      if (!cell) continue
      cell.removePlayer(this.m_player)
      cell.addPlayer(player)
    }
    if (this.m_coiInUseCount > 0) {
      --G.ThePartitionManager!.m_touching[this.m_player]!
      ++G.ThePartitionManager!.m_touching[player]!
    }
    this.m_player = player
  }

  /** In a large battle: the place in the arrays of LargeCrowd, or -1. */
  m_place: number = -1
  m_isAlwaysVisible = false
  /** The cells that such a unit touches */
  private m_cellsFromX: number = -1
  private m_cellsFromY: number = -1
  private m_cellsToX: number = -1
  private m_cellsToY: number = -1

  /** updateCellsTouched for a unit of LargeCrowd: at most four cells, and nothing to do as long as they are the same. */
  private updateCellsOfUnit(obj: Object): void {
    const manager = G.ThePartitionManager!, pos = obj.getPosition()!, radius = Math.min(obj.getGeometryInfo().getMajorRadius(), manager.m_cellSize * 0.5)
    const { m_cellSizeInv, m_cellCountX, m_cellCountY, m_worldExtents: { lo } } = manager
    const fromX = Math.floor((pos.x - radius - lo.x) * m_cellSizeInv), toX = Math.floor((pos.x + radius - lo.x) * m_cellSizeInv)
    const fromY = Math.floor((pos.y - radius - lo.y) * m_cellSizeInv), toY = Math.floor((pos.y + radius - lo.y) * m_cellSizeInv)
    if (this.m_coiInUseCount === 0 || fromX !== this.m_cellsFromX || fromY !== this.m_cellsFromY || toX !== this.m_cellsToX || toY !== this.m_cellsToY) {
      this.removeAllTouchedCells()
      for (let x = Math.max(0, fromX); x <= toX && x < m_cellCountX; x++) {
        for (let y = Math.max(0, fromY); y <= toY && y < m_cellCountY; y++) {
          if (this.m_coiInUseCount < this.m_coiArrayCount) this.m_coiArray[this.m_coiInUseCount++]!.addCoverage(manager.m_cells[y * m_cellCountX + x]!, this)
        }
      }
      this.m_cellsFromX = fromX
      this.m_cellsFromY = fromY
      this.m_cellsToX = toX
      this.m_cellsToY = toY
    }
    manager.worldToCell(pos.x, pos.y, cellX1, cellY1)
    const currentCell = manager.getCellAt(cellX1.value, cellY1.value)
    if (currentCell !== this.m_lastCell) {
      obj.onPartitionCellChange()
      this.m_lastCell = currentCell
    }
  }

  destroy(): void {
    this.removeAllTouchedCells()
    this.freeCoiArray()
    if (G.ThePartitionManager && G.ThePartitionManager.isInListDirtyModules(this)) {
      G.ThePartitionManager.removeFromDirtyModules(this)
    }
  }

  calcMaxCoiForShape(geom: GeometryType, majorRadius: number, minorRadius: number, isSmall: boolean): number {
    if (RTS.GENERALS && isSmall) return 4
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
    if (this.m_coiInUseCount > 0 && this.m_place < 0 && G.ThePartitionManager) --G.ThePartitionManager.m_touching[this.m_player]!
    for (let i = 0; i < this.m_coiArrayCount; ++i) {
      const coi = this.m_coiArray[i]!
      if (coi.getModule()) {
        coi.removeAllCoverage()
        --this.m_coiInUseCount
      }
    }
  }

  updateCellsTouched(): void {
    if (this.m_place >= 0) return this.updateCellsOfUnit(this.m_object!)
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
    if (this.m_coiInUseCount > 0) ++G.ThePartitionManager!.m_touching[this.m_player]!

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

    // A collision extent of zero size is still a point and can collide, but we don't always want to.
    if (thisObj.isKindOf(KindOfType.KINDOF_NO_COLLIDE) || thatObj.isKindOf(KindOfType.KINDOF_NO_COLLIDE)) return false

    // Not in the C++: most of those that share a cell are too far from each other for any of the tests below.
    const reach = reachOf(thisObj.getGeometryInfo()) + reachOf(thatObj.getGeometryInfo()) + 1
    const dx = thisObj.getPosition()!.x - thatObj.getPosition()!.x, dy = thisObj.getPosition()!.y - thatObj.getPosition()!.y
    if (dx * dx + dy * dy > reach * reach) return false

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
    this.updatePlayer()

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

    const crowd = G.ThePartitionManager!.m_crowd
    if (crowd && LargeCrowd.isMember(object)) this.m_place = crowd.add(object, this.m_player)
    this.m_isAlwaysVisible = object.isKindOf(KindOfType.KINDOF_ALWAYS_VISIBLE)
  }
  private leaveCrowd(): void {
    if (this.m_place >= 0) G.ThePartitionManager!.m_crowd?.remove(this.m_place)
    this.m_place = -1
  }

  detachFromObject(): void {
    // this is a little hokey... if we are in the midst of processing the contact
    // list, we have to ensure that any potential collisions get removed from that
    // list, since we are about to go bye-bye. ugly, but effective. (srj)
    if (TheContactList) TheContactList.removeSpecificPartitionData(this)

    if (this.m_object) this.m_object.friend_setPartitionData(null)
    this.removeAllTouchedCells()
    this.freeCoiArray()
    this.leaveCrowd()

    // no longer attached to object
    this.m_object = null
    this.updatePlayer()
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

  invalidateShroudedStatusForPlayer(playerIndex: number): void {
    this.m_shroudedness[playerIndex] = ObjectShroudStatus.OBJECTSHROUD_INVALID
    this.m_seenCells = -1
  }

  /**
   * Of a unit of LargeCrowd: how the cells that it touches lie, and what getShroudedStatus made of that for this player the last time. The cells do not tell it when they change, and it never becomes something that one remembers in
   * the fog, so as long as they lie the same the answer is the same.
   */
  private m_seenCells = -1
  private m_seenBy = -1
  /** The number of cells, 8 times that of those in the fog and 64 times that of those in the shroud. */
  private lookAtCells(playerIndex: number): number {
    const { m_cellCountX, m_cellCountY, m_cellShrouds } = G.ThePartitionManager!
    if (this.m_coiInUseCount === 0) return 0
    let sum = 0
    for (let x = Math.max(0, this.m_cellsFromX); x <= this.m_cellsToX && x < m_cellCountX; x++) {
      for (let y = Math.max(0, this.m_cellsFromY); y <= this.m_cellsToY && y < m_cellCountY; y++) {
        const status = m_cellShrouds[(y * m_cellCountX + x) * COLUMNS + columnOf(playerIndex)]
        sum += status === CellShroudStatus.CELLSHROUD_CLEAR ? 1 : status === CellShroudStatus.CELLSHROUD_FOGGED ? 9 : 65
      }
    }
    return sum
  }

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

    if (this.m_place >= 0) {
      const cells = this.lookAtCells(playerIndex)
      if (cells === this.m_seenCells && playerIndex === this.m_seenBy) return this.m_shroudedness[playerIndex]!
      this.m_seenCells = cells
      this.m_seenBy = playerIndex
    }
    if (this.m_shroudedness[playerIndex] === ObjectShroudStatus.OBJECTSHROUD_INVALID || this.m_place >= 0) {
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

  /** Not in the C++: the numbers of the last contact list to which this was added with all that lies around it, and of the last module that found it there. */
  m_inList: number = -1
  m_foundBy: number = -1

  addPossibleCollisions(ctList: PartitionContactList): void {
    // collidesWith would say no to each
    if (this.m_object!.isKindOf(KindOfType.KINDOF_NO_COLLIDE)) return

    const number = ++ctList.m_addNumber
    const isNew = this.m_inList !== ctList.m_listNumber
    this.m_foundBy = number
    for (let i = 0; i < this.m_coiInUseCount; ++i) {
      const cell = this.m_coiArray[i]!.getCell()!
      if (cell.getCoiCount() < (this.m_place < 0 ? 2 : 1)) continue

      for (let coi = cell.getFirstCoiInCell(); coi; coi = coi.getNextCoi()) {
        const that = coi.getModule()!
        if (that.m_foundBy === number) continue
        that.m_foundBy = number
        const other = that.m_object
        if (other === null || other.isKindOf(KindOfType.KINDOF_NO_COLLIDE)) continue
        ctList.addToContactList(this, that, isNew && that.m_inList !== ctList.m_listNumber)
      }
    }
    this.m_inList = ctList.m_listNumber
  }

  getObject(): Object | null { return this.m_object }
  friend_setObject(object: Object | null): void { this.m_object = object; this.updatePlayer() }
  getGhostObject(): GhostObject | null { return this.m_ghostObject }
  friend_setGhostObject(object: GhostObject | null): void { this.m_ghostObject = object }

  /** only used to restore state after map border resizing and/or xfer! */
  friend_setShroudednessPrevious(playerIndex: number, status: ObjectShroudStatus): void {
    this.m_shroudednessPrevious[playerIndex] = status
    this.m_seenCells = -1

    // if our status is anything but shrouded, assume we've never been seen by the player.
    this.m_everSeenByPlayer[playerIndex] = status === ObjectShroudStatus.OBJECTSHROUD_SHROUDED ? false : true
  }

  friend_getShroudednessPrevious(playerIndex: number): ObjectShroudStatus { return this.m_shroudednessPrevious[playerIndex]! }

  friend_updateCellsTouched(): void { this.updateCellsTouched() }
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

/** So many cells a search looks at before it asks which of the others are touched at all. */
const CELLS_ONE_BY_ONE = 3000
/** Of getTouchedCells. */
let touchedCells = new Int32Array(0)

/** A search asks this number of each object that it meets, so that it takes none twice. */
export const getClosestObjects_statics = { theIterFlag: 1, /** Not in the C++: how many searches are at work. */ depth: 0 }

// Used again and again, so that no garbage arises. Each is read before a function is called that could write to it.
const refX: Ref<number> = ref(0)
const refY: Ref<number> = ref(0)
const distSqr: Ref<number> = realRef()
const distVec = new Coord3D()
const foundVec = new Coord3D()
const angleVec = new Coord3D()
const lineOfSightFrom = new Coord3D()
const lineOfSightTo = new Coord3D()
const iPos = new ICoord3D()
const threatValueParms: ThreatValueParms = { playerIndex: 0, xCenter: 0, yCenter: 0, radius: 0, threatOrValue: 0 }
const centerPos = [new Coord3D(), new Coord3D(), new Coord3D(), new Coord3D()]
const otherPos = [new Coord3D(), new Coord3D(), new Coord3D(), new Coord3D()]

/** how fast we expand our concentric ring search for the find position methods */
const ringSpacing = 5

/**
 * An abstract class: a search asks each of its filters about each object, and one false is enough to leave the object out.
 * The filters keep the masks that they are given and do not copy them, since no caller changes one afterwards.
 */
export abstract class PartitionFilter {
  /** The object is never null. */
  abstract allow(objOther: Object): boolean
  /** Not in the C++: a bit for each player, and one for nobody, of whose objects the filter can allow any. */
  getPlayers(): number { return ALL_PLAYERS }
}

/** Reject any objects that aren't currently flying. */
export class PartitionFilterIsFlying extends PartitionFilter {
  override allow(objOther: Object): boolean {
    return objOther.isUsingAirborneLocomotor()
  }
}

export class PartitionFilterWouldCollide extends PartitionFilter {
  declare m_position: Coord3D
  /** The C++ copies it. A filter lives as long as one search, and no search changes a shape. */
  declare m_geom: GeometryInfo
  declare m_angle: number
  /** collision must match this for allow to return true */
  declare m_desiredCollisionResult: boolean

  constructor(pos: Coord3D, geom: GeometryInfo, angle: number, desired: boolean) {
    super()
    this.m_position = pos.clone()
    this.m_geom = geom
    this.m_angle = angle
    this.m_desiredCollisionResult = desired
  }

  override allow(objOther: Object): boolean {
    thisInfo.set(this.m_position, this.m_geom, this.m_angle)
    thatInfo.set(objOther.getPosition()!, objOther.getGeometryInfo(), objOther.getOrientation())

    let doesCollide: boolean

    // invariant for all geometries: first do z collision check.
    if (
      fround(thisInfo.position.z + thisInfo.geom.getMaxHeightAbovePosition()) >= thatInfo.position.z &&
      thisInfo.position.z <= fround(thatInfo.position.z + thatInfo.geom.getMaxHeightAbovePosition())
    ) {
      const thisGeom = this.m_geom.getGeomType()
      const thatGeom = objOther.getGeometryInfo().getGeomType()

      //
      // NOTE: This assumes geometry enumerations that start at GEOMETRY_FIRST AND depends on the
      // order in which they appear in the enum list
      //
      const collideProc = theCollideTestProcs[(thisGeom - GeometryType.GEOMETRY_FIRST) * GeometryType.GEOMETRY_NUM_TYPES + (thatGeom - GeometryType.GEOMETRY_FIRST)]!
      doesCollide = collideProc(thisInfo, thatInfo, geomInfo)
    } else {
      // no z-intersection -> no collision.
      doesCollide = false
    }

    return doesCollide === this.m_desiredCollisionResult
  }
}

/** Reject any objects that aren't controlled by the same player. */
export class PartitionFilterSamePlayer extends PartitionFilter {
  declare m_player: Player | null

  constructor(player: Player | null) {
    super()
    this.m_player = player
  }

  override allow(objOther: Object): boolean {
    return this.m_player === objOther.getControllingPlayer()
  }
}

/** Reject any objects that don't match the alliance affiliations compared with 'm_obj'. */
export class PartitionFilterRelationship extends PartitionFilter {
  declare m_obj: Object | null
  /** PartitionFilterRelationship_RelationshipAllowTypes */
  declare m_flags: number

  constructor(obj: Object | null, flags: number) {
    super()
    this.m_obj = obj
    this.m_flags = flags
  }

  override allow(objOther: Object): boolean {
    const r = this.m_obj!.getRelationship(objOther)

    return (this.m_flags & (1 << r)) !== 0
  }

  override getPlayers(): number { return this.m_obj && this.m_flags === PartitionFilterRelationship_RelationshipAllowTypes.ALLOW_ENEMIES ? possibleEnemies(this.m_obj) : super.getPlayers() }
}

/** Reject any objects that aren't on the specific squad. */
export class PartitionFilterAcceptOnSquad extends PartitionFilter {
  declare m_squad: Squad | null

  constructor(squad: Squad | null) {
    super()
    this.m_squad = squad
  }

  override allow(objOther: Object): boolean {
    return this.m_squad !== null && this.m_squad.isOnSquad(objOther) && !objOther.isEffectivelyDead()
  }
}

/** Reject any objects that are not within clear line-of-sight of a given object: no hills and no obstacle between them. */
export class PartitionFilterLineOfSight extends PartitionFilter {
  declare m_obj: Object | null

  constructor(obj: Object | null) {
    super()
    this.m_obj = obj
  }

  override allow(objOther: Object): boolean {
    if (!G.ThePartitionManager!.isClearLineOfSightTerrain(this.m_obj, this.m_obj!.getPosition()!, objOther, objOther.getPosition()!)) return false

    if (G.TheAI && G.TheAI.pathfinder()!.isViewBlockedByObstacle(this.m_obj, objOther)) return false

    return true
  }
}

/** Only objects that Can Possibly be attacked by the given object */
export class PartitionFilterPossibleToAttack extends PartitionFilter {
  declare m_obj: Object | null
  declare m_commandSource: CommandSourceType
  declare m_attackType: AbleToAttackType

  constructor(t: AbleToAttackType, obj: Object | null, commandSource: CommandSourceType) {
    super()
    this.m_obj = obj
    this.m_commandSource = commandSource
    this.m_attackType = t
  }

  override allow(objOther: Object): boolean {
    // we should have already filtered out isAbleToAttack!
    const result = this.m_obj!.getAbleToAttackSpecificObject(this.m_attackType, objOther, this.m_commandSource)
    return result === CanAttackResult.ATTACKRESULT_POSSIBLE || result === CanAttackResult.ATTACKRESULT_POSSIBLE_AFTER_MOVING
  }
}

/** Only objects that Can Possibly be entered by the given object */
export class PartitionFilterPossibleToEnter extends PartitionFilter {
  declare m_obj: Object | null
  declare m_commandSource: CommandSourceType

  constructor(obj: Object | null, commandSource: CommandSourceType) {
    super()
    this.m_obj = obj
    this.m_commandSource = commandSource
  }

  override allow(objOther: Object | null): boolean {
    if (!objOther || !this.m_obj) return false

    return G.TheActionManager!.canEnterObject(this.m_obj, objOther, this.m_commandSource, CanEnterType.DONT_CHECK_CAPACITY)
  }
}

/** Only objects that Can Possibly be hijacked by the given object */
export class PartitionFilterPossibleToHijack extends PartitionFilter {
  declare m_obj: Object | null
  declare m_commandSource: CommandSourceType

  constructor(obj: Object | null, commandSource: CommandSourceType) {
    super()
    this.m_obj = obj
    this.m_commandSource = commandSource
  }

  override allow(objOther: Object | null): boolean {
    if (!objOther || !this.m_obj) return false

    return G.TheActionManager!.canHijackVehicle(this.m_obj, objOther, this.m_commandSource)
  }
}

/** Just like PartitionFilterAcceptByObjectStatus, except that objects that match the given masks are REJECTED. */
export class PartitionFilterRejectByObjectStatus extends PartitionFilter {
  declare m_mustBeSet: ObjectStatusMaskType
  declare m_mustBeClear: ObjectStatusMaskType

  constructor(mustBeSet: ObjectStatusMaskType, mustBeClear: ObjectStatusMaskType) {
    super()
    this.m_mustBeSet = mustBeSet
    this.m_mustBeClear = mustBeClear
  }

  override allow(objOther: Object): boolean {
    const status = objOther.getStatusBits()

    return !(status.testForAll(this.m_mustBeSet) && status.testForNone(this.m_mustBeClear))
  }
}

/** Objects that are stealthed and not detected or disguised are accepted or rejected based on allow bool. */
export class PartitionFilterStealthedAndUndetected extends PartitionFilter {
  declare m_obj: Object | null
  declare m_allow: boolean

  constructor(obj: Object | null, allow: boolean) {
    super()
    this.m_obj = obj
    this.m_allow = allow
  }

  override allow(objOther: Object): boolean {
    const stealthed = objOther.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED)
    const detected = objOther.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED)
    const disguised = objOther.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED)

    if (stealthed && !detected) {
      if (!objOther.isKindOf(KindOfType.KINDOF_DISGUISER)) {
        //We have a stealthed & undetected object.
        return this.m_allow
      } else if (disguised || RTS.GENERALS) {
        //Exception case -- bomb trucks can't be considered stealthed units when they are disguised as the enemy.

        const update = objOther.getStealth()

        if (update && update.isDisguised()) {
          const ourPlayer = this.m_obj!.getControllingPlayer()
          const otherPlayer = G.ThePlayerList!.getNthPlayer(update.getDisguisedPlayerIndex())
          if (ourPlayer && otherPlayer) {
            if (ourPlayer.getRelationship(otherPlayer.getDefaultTeam()) === Relationship.ENEMIES) {
              //Our stealthed & undetected object is disguised as a unit perceived to be our enemy,
              //therefore it's not considered to be stealthed!
              return !this.m_allow
            }
            //Our object is disguised as a "friendly" object, therefore it's considered to be stealthed.
            return this.m_allow
          }
        }
        //Our bomb truck is not disguised therefore it's not stealthed.
        return !this.m_allow
      }
    } else {
      //This handles neutral containers that hold stealth units. This specifically fixes a bug where hunt scripts would ignore
      //this case -- units would acquire the building Jarmen Kell occupied even though it was not stealth detected.
      const contain = objOther.getContain()
      // The original does not ask whether the list is empty and reads its first element. The reference does. A tunnel of a player without tunnels has no list, and both crash.
      if (contain && contain.getContainedItemsList()?.length) {
        const victimApparentController = contain.getApparentControllingPlayer(this.m_obj!.getControllingPlayer())
        //Check if it's stealthed!
        if (contain.getStealthUnitsContained() === contain.getContainCount()) {
          //Check if the first object inside is detected (if one is detected, all are detected).
          const member = contain.getContainedItemsList()![0]
          if (member && !member.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_DETECTED)) {
            //Finally check the relationship!
            if (victimApparentController && this.m_obj!.getTeam()!.getRelationship(victimApparentController.getDefaultTeam()) === Relationship.ENEMIES) {
              //Our object is a neutral building garrisoned by enemy units we can't see, therefore it is stealthed.
              return this.m_allow
            }
          }
        }
      }
    }

    //The unit is not stealthed!
    return !this.m_allow
  }
}

/** Only objects that match the given masks are accepted. */
export class PartitionFilterAcceptByKindOf extends PartitionFilter {
  declare m_mustBeSet: KindOfMaskType
  declare m_mustBeClear: KindOfMaskType

  constructor(mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType) {
    super()
    this.m_mustBeSet = mustBeSet
    this.m_mustBeClear = mustBeClear
  }

  override allow(objOther: Object): boolean {
    return objOther.isKindOfMulti(this.m_mustBeSet, this.m_mustBeClear)
  }
}

/** Just like PartitionFilterAcceptByKindOf, except that objects that match the given masks are REJECTED. */
export class PartitionFilterRejectByKindOf extends PartitionFilter {
  declare m_mustBeSet: KindOfMaskType
  declare m_mustBeClear: KindOfMaskType

  constructor(mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType) {
    super()
    this.m_mustBeSet = mustBeSet
    this.m_mustBeClear = mustBeClear
  }

  override allow(objOther: Object): boolean {
    return !objOther.isKindOfMulti(this.m_mustBeSet, this.m_mustBeClear)
  }
}

/** Allow only living victims */
export class PartitionFilterAlive extends PartitionFilter {
  override allow(objOther: Object): boolean {
    return !objOther.isEffectivelyDead()
  }
}

/** If obj is on the map, reject all off-map objects. If obj is off the map, reject all on-map objects. */
export class PartitionFilterSameMapStatus extends PartitionFilter {
  declare m_obj: Object | null

  constructor(obj: Object | null) {
    super()
    this.m_obj = obj
  }

  override allow(objOther: Object): boolean {
    return objOther.isOffMap() === this.m_obj!.isOffMap()
  }
}

/** If obj is on the map, accept it. */
export class PartitionFilterOnMap extends PartitionFilter {
  override allow(objOther: Object): boolean {
    return !objOther.isOffMap()
  }
}

/** Reject buildings, unless they can attack, or we are the computer-controlled AI and the building is owned by the enemy. */
export class PartitionFilterRejectBuildings extends PartitionFilter {
  declare m_self: Object | null
  declare m_acquireEnemies: boolean

  constructor(o: Object | null) {
    super()
    this.m_self = o
    this.m_acquireEnemies = false
    // if I am a computer-controlled opponent, auto-aquire enemy buildings
    if (this.m_self!.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_COMPUTER) {
      this.m_acquireEnemies = true
    }
  }

  override allow(other: Object): boolean {
    // this filter allows all non-buildings
    // um, no, it clearly doesn't any more.
    // didn't the person adding the code below read the comment?
    if (!other.isKindOf(KindOfType.KINDOF_STRUCTURE)) return true

    const myPlayer = this.m_self!.getControllingPlayer()
    if (!myPlayer) return false

    // Get the controlling team of other.
    const contain = other.getContain()
    let otherPlayer = contain ? contain.getApparentControllingPlayer(myPlayer) : null

    if (!otherPlayer) otherPlayer = other.getControllingPlayer()

    if (!otherPlayer) return false

    const relationship = myPlayer.getRelationship(otherPlayer.getDefaultTeam())
    if (relationship !== Relationship.ENEMIES) return false

    // if I am a computer-controlled opponent, auto-aquire enemy buildings (if we can see them!)
    if (this.m_acquireEnemies) return true

    if (other.isKindOf(KindOfType.KINDOF_FS_BASE_DEFENSE)) {
      // Don't reject base defenses.
      return true
    }

    if (other.getContain() !== null && other.isAbleToAttack()) {
      // Don't reject garrisoned buildings that can attack
      return true
    }

    return false
  }
}

/** Accept/Reject Insignificant buildings */
export class PartitionFilterInsignificantBuildings extends PartitionFilter {
  declare m_allowNonBuildings: boolean
  declare m_allowInsignificant: boolean

  constructor(allowNonBuildings: boolean, allowInsignificant: boolean) {
    super()
    this.m_allowNonBuildings = allowNonBuildings
    this.m_allowInsignificant = allowInsignificant
  }

  override allow(other: Object): boolean {
    if (other.isStructure()) {
      if (other.isNonFactionStructure() && !this.m_allowInsignificant) {
        const cmi = other.getContain()
        if (cmi) {
          if (!cmi.isGarrisonable() || cmi.getContainCount() === 0) {
            return false
          }
        }
      }
      return true
    } else {
      if (this.m_allowNonBuildings) {
        return true
      }
    }

    return false
  }
}

/** Accept if they are clear, not fogged or shrouded */
export class PartitionFilterFreeOfFog extends PartitionFilter {
  declare m_comparisonIndex: number

  constructor(toWhom: number) {
    super()
    this.m_comparisonIndex = toWhom
  }

  override allow(other: Object): boolean {
    return other.getShroudedStatus(this.m_comparisonIndex) === ObjectShroudStatus.OBJECTSHROUD_CLEAR
  }
}

/** Accept repulsor (enemies, or flagged as repulsor). */
export class PartitionFilterRepulsor extends PartitionFilter {
  declare m_self: Object | null

  constructor(o: Object | null) {
    super()
    this.m_self = o
  }

  override allow(other: Object): boolean {
    if (other === this.m_self) {
      // don't repulse yourself. :)
      return false
    }

    // If it's flagged, it's a repulsor.
    if (other.testStatus(ObjectStatusTypes.OBJECT_STATUS_REPULSOR)) {
      return true
    }

    if (other.isEffectivelyDead()) return false // no dead enemies.

    const r = this.m_self!.getRelationship(other)
    if (r !== Relationship.ENEMIES) {
      return false // only enemies auto repulse.
    }

    if (other.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
      // always pay attention to buildings that can attack
      return other.isAbleToAttack()
    }

    if (other.isKindOf(KindOfType.KINDOF_INERT)) return false

    return other.isAbleToAttack()
  }
}

/** Reject all objects outside of the trigger area. */
export class PartitionFilterPolygonTrigger extends PartitionFilter {
  declare m_trigger: PolygonTrigger | null

  constructor(trigger: PolygonTrigger | null) {
    super()
    this.m_trigger = trigger
  }

  override allow(other: Object): boolean {
    const pos = other.getPosition()!
    iPos.x = REAL_TO_INT(pos.x)
    iPos.y = REAL_TO_INT(pos.y)
    iPos.z = 0 // Trigger areas compare on xy only.
    return this.m_trigger!.pointInTrigger(iPos)
  }
}

/** Reject all objects that aren't (or are) the player passed in at creation. */
export class PartitionFilterPlayer extends PartitionFilter {
  declare m_player: Player | null
  declare m_match: boolean

  constructor(player: Player | null, match: boolean) {
    super()
    this.m_player = player
    this.m_match = match
  }

  override allow(other: Object): boolean {
    return (this.m_player === other.getControllingPlayer()) === this.m_match
  }
}

/** Allow or reject (based on match) all Objects whose affiliation matches one of those specified by AllowPlayerRelationship. */
export class PartitionFilterPlayerAffiliation extends PartitionFilter {
  declare m_player: Player | null
  declare m_match: boolean
  declare m_affiliation: number

  constructor(player: Player | null, whichAffiliation: number, match: boolean) {
    super()
    this.m_player = player
    this.m_match = match
    this.m_affiliation = whichAffiliation
  }

  override allow(other: Object): boolean {
    const rel = this.m_player!.getRelationship(other.getTeam())
    switch (rel) {
      case Relationship.ENEMIES:
        if (this.m_affiliation & AllowPlayerRelationship.ALLOW_ENEMIES) {
          return this.m_match
        }
        break

      case Relationship.NEUTRAL:
        if (this.m_affiliation & AllowPlayerRelationship.ALLOW_NEUTRAL) {
          return this.m_match
        }
        break

      case Relationship.ALLIES:
        if (this.m_affiliation & AllowPlayerRelationship.ALLOW_ALLIES) {
          return this.m_match
        }
        break
    }

    if (other.getControllingPlayer() === this.m_player) {
      return this.m_match
    }

    return !this.m_match
  }
}

/** Accept all objects that aren't (or are) the thing passed in at creation. */
export class PartitionFilterThing extends PartitionFilter {
  declare m_tThing: ThingTemplate | null
  declare m_match: boolean

  constructor(thing: ThingTemplate | null, match: boolean) {
    super()
    this.m_tThing = thing
    this.m_match = match
  }

  override allow(other: Object): boolean {
    return this.m_tThing!.isEquivalentTo(other.getTemplate()) === this.m_match
  }
}

/** Accept all objects that can/cannot be garrisoned by anyone. */
export class PartitionFilterGarrisonable extends PartitionFilter {
  declare m_match: boolean

  constructor(match: boolean) {
    super()
    this.m_match = match
  }

  override allow(other: Object): boolean {
    const cmi = other.getContain()
    if (!cmi) {
      return !this.m_match
    }

    return cmi.isGarrisonable() === this.m_match
  }
}

/** Accept all objects that can/cannot be garrisoned by source *Player*. */
export class PartitionFilterGarrisonableByPlayer extends PartitionFilter {
  declare m_player: Player | null
  declare m_match: boolean
  declare m_commandSource: CommandSourceType

  constructor(player: Player | null, match: boolean, commandSource: CommandSourceType) {
    super()
    this.m_player = player
    this.m_match = match
    this.m_commandSource = commandSource
  }

  override allow(other: Object): boolean {
    return G.TheActionManager!.canPlayerGarrison(this.m_player, other, this.m_commandSource) === this.m_match
  }
}

/** Accept all objects that are/n't unmanned. */
export class PartitionFilterUnmannedObject extends PartitionFilter {
  declare m_match: boolean

  constructor(match: boolean) {
    super()
    this.m_match = match
  }

  override allow(other: Object): boolean {
    return other.isDisabledByType(DisabledType.DISABLED_UNMANNED) === this.m_match
  }
}

/** Accept all objects that can/cannot have object X perform a command ability on them */
export class PartitionFilterValidCommandButtonTarget extends PartitionFilter {
  declare m_source: Object | null
  declare m_commandButton: CommandButton | null
  declare m_match: boolean
  declare m_commandSource: CommandSourceType

  constructor(source: Object | null, commandButton: CommandButton | null, match: boolean, commandSource: CommandSourceType) {
    super()
    this.m_source = source
    this.m_commandButton = commandButton
    this.m_match = match
    this.m_commandSource = commandSource
  }

  override allow(other: Object): boolean {
    return this.m_commandButton!.isValidToUseOn(this.m_source, other, null, this.m_commandSource) === this.m_match
  }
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
  /**
   * Not in the C++: for each cell the players who have something in it, a bit for each, and how much that is, and for each player how many of his modules touch a cell.
   * With them getClosestObjects passes by what is empty or belongs to nobody it looks for, and ends when it has met everything.
   */
  m_cellPlayers: Uint32Array = new Uint32Array(0)
  m_cellCounts: Uint16Array = new Uint16Array(0)
  /** How each cell lies for each player, a CellShroudStatus for each */
  m_cellShrouds: Uint8Array = new Uint8Array(0)
  /** What else each cell has for each player, see PartitionCell */
  m_shroudLevels: Int16Array = new Int16Array(0)
  m_threatValues: Uint32Array = new Uint32Array(0)
  m_cashValues: Uint32Array = new Uint32Array(0)
  readonly m_touching: Int32Array = new Int32Array(PLAYERS)
  /** In a large battle only: the units on the ground, and what else moves in this frame and can touch them */
  m_crowd: LargeCrowd | null = null
  private readonly m_movedThings: PartitionData[] = []
  m_dirtyModules: PartitionData | null = null
  /** Used to force a return of OBJECTSHROUD_INVALID before update has been called. */
  m_updatedSinceLastReset: boolean = false
  m_pendingUndoShroudReveals: SightingInfo[] = []
  m_maxGcoRadius: number = 0
  /** The cells around a cell, radius by radius: x and y in turn. */
  m_radiusVec: Int32Array = new Int32Array(0)
  /** For each radius the number of cells up to it. */
  m_radiusEnd: Int32Array = new Int32Array(0)
  /** The way back: the place in m_radiusVec for each distance of two cells, row by row. */
  m_radiusPlace: Int32Array = new Int32Array(0)

  /** With `iterArg` ALL satisfactory objects go into the iterator, and none is returned. Without it the closest one is. */
  getClosestObjects(
    obj: Object | null, pos: Coord3D | null, maxDist: number, dc: DistanceCalculationType, filters: (PartitionFilter | null)[] | null,
    iterArg: SimpleObjectIterator | null, closestDistArg: Ref<number> | null, closestVecArg: Coord3D | null,
  ): Object | null {
    const distProc = theDistCalcProcs[dc]!

    let objPos: Coord3D
    let objToUse: Object | null
    if (pos) {
      objPos = pos
      objToUse = null
    } else {
      objPos = obj!.getPosition()!
      objToUse = obj
    }
    this.worldToCell(objPos.x, objPos.y, refX, refY)
    const cellCenterX = refX.value
    const cellCenterY = refY.value

    let closestObj: Object | null = null
    let closestDistSqr = fround(maxDist * maxDist) // if it's not closer than this, we shouldn't consider it anyway...
    let closestX = 0
    let closestY = 0
    let closestZ = 0

    let maxRadius = this.m_maxGcoRadius
    if (maxDist < HUGE_DIST) {
      // don't go outwards any farther than necessary.
      maxRadius = Math.min(this.m_maxGcoRadius, this.worldToCellDist(maxDist))
    }
    let end = this.m_radiusEnd[maxRadius] ?? 0

    let foundAny = false

    // A filter can start another search. That one leaves its own number behind, with which this one goes on, as in the C++: what the other has met is passed by, and what this one
    // has met is met again.
    const statics = getClosestObjects_statics
    const theIterFlag = (statics.theIterFlag = (statics.theIterFlag + 1) | 0)
    const { m_cells, m_cellPlayers, m_cellCountX, m_cellCountY, m_radiusVec } = this
    // A search that a filter has started leaves traces in the one that goes on, so it meets everybody.
    let players = ALL_PLAYERS
    if (filters && statics.depth === 0) {
      for (const filter of filters) {
        const wanted = filter ? filter.getPlayers() : ALL_PLAYERS
        players &= wanted
        if (wanted === ALL_PLAYERS) break
      }
    }
    let notYetMet = 0
    for (let i = 0; i < PLAYERS; ++i) if (players & (1 << i)) notYetMet += this.m_touching[i]!
    const own = obj ? obj.friend_getPartitionData() : null
    if (own && own.m_place < 0 && own.m_coiInUseCount > 0 && players & (1 << own.m_player)) --notYetMet

    // In a large battle the units on the ground stand in arrays, and the cells have only what is left. Of the units none is touched but the nearest ones, until the filters allow one.
    if (this.m_crowd) {
      const ownRadius = objToUse ? objToUse.getGeometryInfo().getBoundingSphereRadius() : 0
      const near = this.m_crowd.nearby(statics.depth, objPos.x, objPos.y, maxDist + ownRadius, players, iterArg === null)
      for (let n = 0; ; ++n) {
        const place: number = iterArg ? (n < near.count ? near.who[n]! : -1) : near.next(closestObj ? Math.sqrt(closestDistSqr) + ownRadius : Infinity)
        if (place < 0) break
        const thisObj: Object | null = this.m_crowd.objects[place]!
        if (thisObj === null || thisObj === obj || !distProc(objPos, objToUse, thisObj.getPosition()!, thisObj, distSqr, foundVec, closestDistSqr)) continue
        const thisDistSqr = distSqr.value
        const { x: foundX, y: foundY, z: foundZ } = foundVec
        ++statics.depth
        const allowed = filtersAllow(filters, thisObj)
        --statics.depth
        if (!allowed) continue
        if (iterArg) iterArg.insert(thisObj, thisDistSqr)
        else {
          closestObj = thisObj
          closestDistSqr = thisDistSqr
          closestX = foundX
          closestY = foundY
          closestZ = foundZ
        }
      }
      if (closestObj) end = this.m_radiusEnd[Math.min(maxRadius, this.worldToCellDist(Math.sqrt(closestDistSqr)))] ?? 0
    }
    let touched: Int32Array | null = null

    /*
      m_radiusVec contains a list of the cells (foo) that could
      contain objects that are <= (curRadius * cellSize) distance away from cell (0,0), and m_radiusEnd where it ends for each curRadius.
      A search that has looked at many of them goes on with those only that something touches, in the same order: most of a map is empty.
    */
    for (let next = 0; notYetMet > 0; ++next) {
      let it = next
      if (next >= CELLS_ONE_BY_ONE) {
        if (touched === null) touched = this.getTouchedCells(cellCenterX, cellCenterY, next, players)
        if (next - CELLS_ONE_BY_ONE >= touched.length) break
        it = touched[next - CELLS_ONE_BY_ONE]!
      }
      if (it >= end) break

      const x = cellCenterX + m_radiusVec[2 * it]!
      const y = cellCenterY + m_radiusVec[2 * it + 1]!
      if (x < 0 || y < 0 || x >= m_cellCountX || y >= m_cellCountY) continue
      const thisCell = y * m_cellCountX + x
      if ((m_cellPlayers[thisCell]! & players) === 0) continue

      for (let thisCoi = m_cells[thisCell]!.getFirstCoiInCell(); thisCoi; thisCoi = thisCoi.getNextCoi()) {
        const thisMod = thisCoi.getModule()!
        if ((players & (1 << thisMod.m_player)) === 0) continue

        const thisObj = thisMod.getObject()

        // never compare against ourself.
        if (thisObj === obj || thisObj === null) continue

        // since an object can exist in multiple COIs, we use this to avoid processing
        // the same one more than once.
        if (thisMod.friend_getDoneFlag() === statics.theIterFlag) continue
        thisMod.friend_setDoneFlag(statics.theIterFlag)
        --notYetMet

        if (!distProc(objPos, objToUse, thisObj.getPosition()!, thisObj, distSqr, foundVec, closestDistSqr)) continue
        const thisDistSqr = distSqr.value
        const { x: foundX, y: foundY, z: foundZ } = foundVec

        ++statics.depth
        const allowed = filtersAllow(filters, thisObj)
        --statics.depth
        if (statics.theIterFlag !== theIterFlag) notYetMet = Infinity // there was another search: nobody knows
        if (!allowed) continue

        // ok, this is within the range, and the filters allow it.
        // add it to the iter, if we have one....
        if (iterArg) {
          iterArg.insert(thisObj, thisDistSqr)
        } else {
          // hey, this is the new closest object! cool.
          // (note that we can't break out now 'cuz we have to finish examining the
          // rest of curRadius)
          closestObj = thisObj
          closestDistSqr = thisDistSqr
          closestX = foundX
          closestY = foundY
          closestZ = foundZ

          if (!foundAny) {
            // if not adding to iterArg, we want to stop once we have the closest object.
            let curRadius = 0
            while (this.m_radiusEnd[curRadius]! <= it) ++curRadius
            end = this.m_radiusEnd[curRadius]!
          }
          foundAny = true
        }
      } // next coi
    } // next cell

    if (closestVecArg) {
      closestVecArg.set_Real_Real_Real(closestX, closestY, closestZ)
    }
    if (closestDistArg) {
      closestDistArg.value = WWMath.Sqrtf(closestDistSqr)
    }

    return closestObj // might be null...
  }
  /** Not in the C++: the places in m_radiusVec, from `first` on and in their order, of the cells that something touches, as seen from a cell. */
  private getTouchedCells(centerX: number, centerY: number, first: number, players: number): Int32Array {
    const { m_cellPlayers, m_cellCountX, m_cellCountY, m_radiusPlace } = this
    const width = 2 * m_cellCountX - 1
    const fromX = Math.max(0, centerX - m_cellCountX + 1)
    const toX = Math.min(m_cellCountX, centerX + m_cellCountX)
    const fromY = Math.max(0, centerY - m_cellCountY + 1)
    const toY = Math.min(m_cellCountY, centerY + m_cellCountY)
    let count = 0
    for (let y = fromY; y < toY; ++y) {
      const row = y * m_cellCountX
      const places = (y - centerY + m_cellCountY - 1) * width + m_cellCountX - 1 - centerX
      for (let x = fromX; x < toX; ++x) {
        if ((m_cellPlayers[row + x]! & players) === 0) continue
        const place = m_radiusPlace[places + x]!
        if (place >= first) touchedCells[count++] = place
      }
    }
    return touchedCells.slice(0, count).sort() // a copy, since a filter can start another search
  }
  shutdown(): void {
    this.m_updatedSinceLastReset = false
    this.removeAllDirtyModules()

    this.m_radiusVec = this.m_radiusEnd = this.m_radiusPlace = new Int32Array(0)

    this.resetPendingUndoShroudRevealQueue()

    this.m_cells = []

    this.m_cellSize = this.m_cellSizeInv = 0
    this.m_cellCountX = 0
    this.m_cellCountY = 0
    this.m_totalCellCount = 0
    this.m_worldExtents.lo.zero()
    this.m_worldExtents.hi.zero()
  }
  /** used to validate the positions for findPositionAround family of methods */
  tryPosition(center: Coord3D, dist: number, angle: number, options: FindPositionOptions, result: Coord3D): boolean {
    // compute the spot on the terrain we've picked
    const pos = new Coord3D()
    pos.x = fround(fround(dist * Cos(angle)) + center.x)
    pos.y = fround(fround(dist * Sin(angle)) + center.y)

    let layer: PathfindLayerEnum = PathfindLayerEnum.LAYER_GROUND
    if ((options.flags & FindPositionFlags.FPF_USE_HIGHEST_LAYER) !== 0) {
      pos.z = 99999
      layer = G.TheTerrainLogic!.getHighestLayerForDestination(pos)
      pos.z = G.TheTerrainLogic!.getLayerHeight(pos.x, pos.y, layer)
      // ensure we are slightly above the bridge, to account for fudge & sloppy art
      if (layer !== PathfindLayerEnum.LAYER_GROUND) pos.z = fround(pos.z + 1)
    } else {
      pos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)
    }

    if (Math.abs(fround(pos.z - center.z)) > options.maxZDelta) return false

    //
    // we don't usually find positions on cliffs.
    // someday, add bit options for this, like for water.
    //
    if (G.TheTerrainLogic!.isCliffCell(pos.x, pos.y) && layer === PathfindLayerEnum.LAYER_GROUND) return false

    //
    // srj sez:
    // we don't usually find positions on impassable areas.
    // someday, add bit options for this, like for water.
    //
    {
      const cellX = REAL_TO_INT_FLOOR(fround(pos.x / PATHFIND_CELL_SIZE))
      const cellY = REAL_TO_INT_FLOOR(fround(pos.y / PATHFIND_CELL_SIZE))
      const cell = G.TheAI!.pathfinder()!.getCell(layer, cellX, cellY)
      if (!cell || cell.getType() === PathfindCell_CellType.CELL_IMPASSABLE) {
        return false
      }
      if ((options.flags & FindPositionFlags.FPF_CLEAR_CELLS_ONLY) !== 0 && cell.getType() !== PathfindCell_CellType.CELL_CLEAR) return false
    }

    //
    // we don't usually find positions in the water unless we explicitly say that's OK,
    // or if the option is set we can only pick position underwater
    //
    if ((options.flags & FindPositionFlags.FPF_IGNORE_WATER) === 0) {
      const isUnderwater = G.TheTerrainLogic!.isUnderwater(pos.x, pos.y)

      //
      // if we want water spots only and this is underwater it's no good, otherwise we want
      // the default behavior where underwater spots are invalid
      //
      if ((options.flags & FindPositionFlags.FPF_WATER_ONLY) !== 0 && (!isUnderwater || layer !== PathfindLayerEnum.LAYER_GROUND)) return false
      else if (isUnderwater && layer === PathfindLayerEnum.LAYER_GROUND) return false
    }

    // object checks
    if ((options.flags & FindPositionFlags.FPF_IGNORE_ALL_OBJECTS) === 0) {
      //
      // iterate the potential collisions at this location using a
      // very small sphere geometry around the point
      //
      const geometry = new GeometryInfo(GeometryType.GEOMETRY_SPHERE, true, 5, 5, 5)
      const iter = this.iteratePotentialCollisions(pos, geometry, angle, true)
      let overlap = false

      for (let them = iter.first(); them; them = iter.next()) {
        // if this is the ignore object, ignore it
        if (them === options.ignoreObject) continue // continue in the object iterator for loop
        if (options.ignoreMines && them.isKindOf(KindOfType.KINDOF_MINE)) continue

        // relationship checks
        if (options.relationshipObject) {
          // if this is an ally/neutral unit and we ignore those, do so
          if (
            (options.flags & FindPositionFlags.FPF_IGNORE_ALLY_OR_NEUTRAL_UNITS) !== 0 &&
            options.relationshipObject.getRelationship(them) !== Relationship.ENEMIES &&
            (them.isKindOf(KindOfType.KINDOF_INFANTRY) || them.isKindOf(KindOfType.KINDOF_VEHICLE))
          ) continue

          // if this is an ally/neutral structure and we ignore those, do so
          if (
            (options.flags & FindPositionFlags.FPF_IGNORE_ALLY_OR_NEUTRAL_STRUCTURES) !== 0 &&
            options.relationshipObject.getRelationship(them) !== Relationship.ENEMIES &&
            them.isKindOf(KindOfType.KINDOF_STRUCTURE)
          ) continue

          // if this is an enemy unit and we ignore those, do so
          if (
            (options.flags & FindPositionFlags.FPF_IGNORE_ENEMY_UNITS) !== 0 &&
            options.relationshipObject.getRelationship(them) === Relationship.ENEMIES &&
            (them.isKindOf(KindOfType.KINDOF_INFANTRY) || them.isKindOf(KindOfType.KINDOF_VEHICLE))
          ) continue

          // if this is an enemy structure and we ignore those, do so
          if (
            (options.flags & FindPositionFlags.FPF_IGNORE_ENEMY_STRUCTURES) !== 0 &&
            options.relationshipObject.getRelationship(them) === Relationship.ENEMIES &&
            them.isKindOf(KindOfType.KINDOF_STRUCTURE)
          ) continue
        }

        //
        // if we have a source that must path to the destination we will ignore that too
        // NOTE: If needed, we can reorganize the meaning of this method to be
        // more explicit on when to pay attention to any 'source' objects and when not too
        // but for now we're keeping the API very simple for the kinds of queries
        // that we're likely to do for an RTS (CBD)
        //
        if (them === options.sourceToPathToDest) continue // continue in the object iterator for loop

        // oops, we have overlapped something
        overlap = true
        break
      }

      iter.destroy()
      if (overlap) return false
    }

    //
    // finally ... if sourceToPathDest is valid ... the source object must be able to
    // find a path the the position we have selected.  We want to do this last because
    // a pathfind can sometimes be an relatively expensive operation
    //
    if (options.sourceToPathToDest) {
      const ai = options.sourceToPathToDest.getAIUpdateInterface()

      // check for path existence
      if (ai && !G.TheAI!.pathfinder()!.clientSafeQuickDoesPathExist(ai.getLocomotorSet(), options.sourceToPathToDest.getPosition(), pos)) return false
    }

    // save result and return TRUE for position found
    result.set(pos)
    return true
  }
  /** Uses Bresenham line algorithm from www.gamedev.net. */
  iterateCellsAlongLine<T>(pos: Coord3D, posOther: Coord3D, proc: (cell: PartitionCell, userData: T) => number, userData: T): number {
    this.worldToCell(pos.x, pos.y, refX, refY)
    const startX = refX.value
    const startY = refY.value
    this.worldToCell(posOther.x, posOther.y, refX, refY)
    const endX = refX.value
    const endY = refY.value

    const deltaX = Math.abs(endX - startX) // The difference between the x's
    const deltaY = Math.abs(endY - startY) // The difference between the y's
    let x = startX // Start x off at the first pixel
    let y = startY // Start y off at the first pixel

    let xinc1 = endX >= startX ? 1 : -1
    let xinc2 = xinc1
    let yinc1 = endY >= startY ? 1 : -1
    let yinc2 = yinc1
    let den: number
    let num: number
    let numadd: number
    let numpixels: number
    if (deltaX >= deltaY) {
      // There is at least one x-value for every y-value
      xinc1 = 0 // Don't change the x when numerator >= denominator
      yinc2 = 0 // Don't change the y for every iteration
      den = deltaX
      num = deltaX >> 1
      numadd = deltaY
      numpixels = deltaX // There are more x-values than y-values
    } else {
      // There is at least one y-value for every x-value
      xinc2 = 0 // Don't change the x for every iteration
      yinc1 = 0 // Don't change the y when numerator >= denominator
      den = deltaY
      num = deltaY >> 1
      numadd = deltaX
      numpixels = deltaY // There are more y-values than x-values
    }

    for (let curpixel = 0; curpixel <= numpixels; curpixel++) {
      const cell = this.getCellAt(x, y) // might be null if off the edge
      if (cell) {
        const ret = proc(cell, userData)
        if (ret !== 0) return ret // bail early
      }

      num += numadd // Increase the numerator by the top of the fraction
      if (num >= den) {
        // Check if numerator >= denominator
        num -= den // Calculate the new numerator value
        x += xinc1 // Change the x as appropriate
        y += yinc1 // Change the y as appropriate
      }
      x += xinc2 // Change the x as appropriate
      y += yinc2 // Change the y as appropriate
    }

    return 0
  }
  /** Returns the index of the cell for which `proc` returned non-zero, or -1. */
  iterateCellsBreadthFirst<T>(pos: Coord3D, proc: (cell: PartitionCell, userData: T) => number, userData: T): number {
    // starting at pos, iterate the cells in the following manner:
    // left, up, right, down
    // using Breadth-first search.
    this.worldToCell(pos.x, pos.y, refX, refY)

    const { m_cells, m_cellCountX, m_cellCountY } = this
    // 0 means not done, 1 means done.
    const bitField = new Uint8Array(m_cellCountX * m_cellCountY)
    const cellQ: PartitionCell[] = []

    const add = (index: number): void => {
      // A fault of the C++: below the last row it reads the memory behind the cells, where each program has something else. Here nothing is there.
      if (index < 0 || index >= bitField.length) return
      if (!bitField[index]) {
        bitField[index] = 1
        cellQ.push(m_cells[index]!)
      }
    }

    let curX = refX.value
    let curY = refY.value

    // mark the starting cell done
    add(curY * m_cellCountX + curX)

    for (let front = 0; front < cellQ.length; ++front) {
      // first, add the neighbors
      // left
      if (curX - 1 >= 0) add(curY * m_cellCountX + curX - 1)

      // top
      if (curY - 1 >= 0) add((curY - 1) * m_cellCountX + curX)

      // right
      if (curX + 1 < m_cellCountX) add(curY * m_cellCountX + curX + 1)

      // bottom
      if (curY + 1 > 0) add((curY + 1) * m_cellCountX + curX)

      // now process the current top.
      const curCell = cellQ[front]!
      curX = curCell.getCellX()
      curY = curCell.getCellY()

      if (proc(curCell, userData) !== 0) return curCell.getCellY() * m_cellCountX + curCell.getCellX()
    }

    return -1
  }
  /** What calcHeights of the C++ finds for each cell: the lowest and the highest of the heights along a grid in it. */
  private initCells(): void {
    const { lo } = this.m_worldExtents
    const steps = this.m_cellSize / MAP_XY_FACTOR
    if (!Number.isInteger(steps) || lo.x % MAP_XY_FACTOR || lo.y % MAP_XY_FACTOR) {
      const loZ = ref(0)
      const hiZ = ref(0)
      for (let x = 0; x < this.m_cellCountX; x++) {
        for (let y = 0; y < this.m_cellCountY; y++) {
          calcHeights(this.m_worldExtents, this.m_cellSize, x, y, loZ, hiZ)
          this.getCellAt(x, y)!.init(x, y, loZ.value, hiZ.value)
        }
      }
      return
    }
    // These are the corners of the ground. Two cells share those between them.
    const width = this.m_cellCountX * steps + 1
    const heights = G.TheTerrainLogic!.getCornerHeights(lo.x / MAP_XY_FACTOR, lo.y / MAP_XY_FACTOR, width, this.m_cellCountY * steps + 1)
    const lowest = new Uint8Array(this.m_cellCountX), highest = new Uint8Array(this.m_cellCountX)
    for (let y = 0, i = 0; y < this.m_cellCountY; y++) {
      lowest.fill(255)
      highest.fill(0)
      for (let yy = 0, row = y * steps * width; yy <= steps; yy++, row += width) rangesOfRow(heights, row, steps, lowest, highest)
      for (let x = 0; x < this.m_cellCountX; x++, i++) this.m_cells[i]!.init(x, y, lowest[x]! * MAP_HEIGHT_SCALE, highest[x]! * MAP_HEIGHT_SCALE)
    }
  }
  /**
   * Out of calcMinRadius: if obj "A" is in cell 0, and obj "B" is in cell i of a row, the square of the smallest distance along the row they could be from each other.
   * Note that each object can be anywhere within a given cell (not just in the center!), so objects in adjacent cells can be nearly-zero distance apart!
   */
  private minDistancesSqr(count: number): Float64Array {
    const halfCell = fround(this.m_cellSize * 0.5)
    return Float64Array.from({ length: count }, (_, i) => {
      const x = fround(i * this.m_cellSize)
      let min = Infinity // double, not real
      for (const center of [-halfCell, halfCell]) for (const other of [fround(x - halfCell), fround(x + halfCell)]) min = Math.min(min, fround(center - other) * fround(center - other))
      return min
    })
  }
  calcRadiusVec(): void {
    const cellSize = this.getCellSize()
    const cx = this.getCellCountX()
    const cy = this.getCellCountY()

    // double, not real
    const dx = cx * cellSize
    const dy = cy * cellSize
    const maxPossibleDist = WWMath.Sqrt_double(dx * dx + dy * dy)

    this.m_maxGcoRadius = REAL_TO_INT_CEIL(fround(maxPossibleDist / cellSize))

    // The smallest distance that two things in two cells could be from each other, in integral multiples of cellSize. It is the same to all four sides.
    const alongX = this.minDistancesSqr(cx), alongY = this.minDistancesSqr(cy)
    const radii = new Int32Array(cx * cy)
    for (let y = 0, i = 0; y < cy; y++) for (let x = 0; x < cx; x++, i++) radii[i] = REAL_TO_INT_CEIL(fround(WWMath.Sqrtf(fround(alongX[x]! + alongY[y]!)) / cellSize))

    /*
      m_radiusVec has for each radius a list of the cells (foo) that could contain objects that are <= (curRadius * cellSize) distance away from cell (0,0).
      How many there are for each, then where the list of each begins, and then the cells, row by row.
    */
    const ends = this.m_radiusEnd = new Int32Array(this.m_maxGcoRadius + 1)
    const places = new Int32Array(this.m_maxGcoRadius + 1)
    const row = 2 * cx - 1
    for (let y = 0, i = 0; y < cy; y++) for (let x = 0; x < cx; x++, i++) if (radii[i]! < ends.length) ends[radii[i]!]! += (x ? 2 : 1) * (y ? 2 : 1)
    for (let radius = 1; radius < ends.length; radius++) ends[radius]! += places[radius] = ends[radius - 1]!
    this.m_radiusVec = new Int32Array(2 * ends.at(-1)!)
    this.m_radiusPlace = new Int32Array(row * (2 * cy - 1)).fill(0x7fffffff)
    for (let y = -cy + 1; y < cy; y++) {
      for (let x = -cx + 1; x < cx; x++) {
        const radius = radii[Math.abs(y) * cx + Math.abs(x)]!
        if (radius >= ends.length) continue
        const place = places[radius]!++
        this.m_radiusVec[2 * place] = x
        this.m_radiusVec[2 * place + 1] = y
        this.m_radiusPlace[(y + cy - 1) * row + x + cx - 1] = place
      }
    }
    touchedCells = new Int32Array(cx * cy)
  }
  /** keep popping and processing until you get to one that is in the future */
  processPendingUndoShroudRevealQueue(considerTimestamp: boolean = true): void {
    //Keep going until the front one is in the future.  UndoShroudReveal on each one you process.
    //Again, you know these are in order, because we control the adding of the Constant in-the-queue time.
    let compareTime: number
    if (considerTimestamp) compareTime = G.TheGameLogic!.getFrame()
    else compareTime = 0xffffffff

    const queue = this.m_pendingUndoShroudReveals
    while (queue.length !== 0 && queue[0]!.m_data < compareTime) {
      const thisInfo = queue[0]!

      this.undoShroudReveal(thisInfo.m_where.x, thisInfo.m_where.y, thisInfo.m_howFar, thisInfo.m_forWhom)

      thisInfo.destroy()
      queue.shift()
    }
  }
  /** Just delete everything in the queue without doing anything with them */
  resetPendingUndoShroudRevealQueue(): void {
    const queue = this.m_pendingUndoShroudReveals
    while (queue.length !== 0) {
      queue[0]!.destroy()
      queue.shift()
    }
  }
  override init(): void {
    this.m_cellSize = G.TheWritableGlobalData!.m_partitionCellSize
    if (!(this.m_cellSize >= LEAST_CELL_SIZE)) this.m_cellSize = LEAST_CELL_SIZE
    if (this.m_cellSize > LARGEST_CELL_SIZE) this.m_cellSize = LARGEST_CELL_SIZE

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
      this.m_cellPlayers = new Uint32Array(this.m_totalCellCount)
      this.m_cellCounts = new Uint16Array(this.m_totalCellCount * PLAYERS)
      const { lo, hi } = this.m_worldExtents
      this.m_crowd = Large.on ? new LargeCrowd(lo.x, lo.y, hi.x, hi.y) : null
      COLUMNS = columnsNow()
      this.m_cellShrouds = new Uint8Array(this.m_totalCellCount * COLUMNS).fill(CellShroudStatus.CELLSHROUD_SHROUDED)
      this.m_shroudLevels = new Int16Array(2 * this.m_cellShrouds.length)
      for (let i = 0; i < this.m_shroudLevels.length; i += 2) this.m_shroudLevels[i] = 1 // Default is "passive shroud".  1,0.
      // For computer players, and there are none where another machine plays: 130 MB on a map for sixty-four.
      const ofPlayers = G.TheGameLogic?.m_onlyShows ? 0 : this.m_cellShrouds.length
      this.m_threatValues = new Uint32Array(ofPlayers)
      this.m_cashValues = new Uint32Array(ofPlayers)
      this.m_cells = []
      for (let i = 0; i < this.m_totalCellCount; i++) this.m_cells.push(new PartitionCell(i, this))
      this.initCells()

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

      if (dirty.m_place >= 0) this.m_crowd!.moved(dirty.m_place)
      if (updateEm) dirty.friend_updateCellsTouched()

      if (collideEm && !dirty.getObject()!.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
        dirty.addPossibleCollisions(ctList)
        if (this.m_crowd && dirty.m_place < 0 && !dirty.getObject()!.isKindOf(KindOfType.KINDOF_NO_COLLIDE)) this.m_movedThings.push(dirty)
      }
    }

    if (this.m_crowd) {
      this.m_crowd.settle()
      this.m_crowd.touching(addTouching)
      for (const thing of this.m_movedThings) this.m_crowd.touchedBy(thing.getObject()!, addTouching)
      this.m_movedThings.length = 0
    }
    ctList.processContactList()
    TheContactList = null

    this.processPendingUndoShroudRevealQueue()

    ctList.resetContactList()
  }
  crc(xfer: Xfer): void {
    for (let i = 0; i < this.m_totalCellCount; ++i) {
      this.m_cells[i]!.crc(xfer)
    }
  }
  /**
   * 1: Initial version
   * 2: m_pendingUndoShroudReveals stores Unlooks waiting to happen.
   */
  xfer(xfer: Xfer): void {
    // version
    const currentVersion = 2
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // cell size information
    const cellSize = ref(this.m_cellSize)
    xfer.xferReal(cellSize)

    //
    // cell size should match what we have allocated in the partition manager, if it doesn't
    // we need to increment the version here and edit this code to be able to load
    // the old cell size if changed after we release
    //
    if (cellSize.value !== this.m_cellSize) throw new Error('SC_INVALID_DATA')

    // cell count
    const totalCellCount = ref(this.m_totalCellCount)
    xfer.xferInt(totalCellCount)

    // total cell count better match what we have allocated for cells in the partition manager
    if (totalCellCount.value !== this.m_totalCellCount) throw new Error('SC_INVALID_DATA')

    // xfer each cell information
    if (xfer.m_players > ORIGINAL_PLAYERS) this.xferRuns(xfer)
    else {
      for (let i = 0; i < totalCellCount.value; ++i) {
        xfer.xferSnapshot(this.m_cells[i]!)
      }
    }

    // when loading tell the partition manager to rethink and refresh all shroud information
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      // tell partition manager to re-evaluate shroud things when next asked
      this.m_updatedSinceLastReset = false

      // refresh the shroud for the local player which will update the radar and everything
      this.refreshShroudForLocalPlayer()
    }

    if (version.value >= 2) {
      const queue = this.m_pendingUndoShroudReveals
      const queueSize = ref(queue.length)
      xfer.xferInt(queueSize)
      // This xfer thing is still cool.  On save, I just wrote the number of elements.  On load, the first line
      // above was a decoy, and the second found out the size.

      if (xfer.getXferMode() === XferMode.XFER_LOAD) {
        // During load there is a setTeam call for each guy on a sub-team, and that results
        // in a queued unlook, so we actually have stuff in here at the start.
        for (let infoIndex = 0; infoIndex < queueSize.value; infoIndex++) {
          const newInfo = new SightingInfo()
          xfer.xferSnapshot(newInfo)
          queue.push(newInfo)
        }
      } else {
        for (let infoIndex = 0; infoIndex < queueSize.value; infoIndex++) {
          xfer.xferSnapshot(queue[infoIndex]!)
        }
      }
    } else {
      // Version 1 save games will just not have any SightingInfos in the queue to be undone.
    }
  }
  /** Not in the C++: of many players each knows little of a large map. So for one after the other how many cells in a row have the same, as in rust/partition/src/sight.rs. */
  private xferRuns(xfer: Xfer): void {
    const levels = this.m_shroudLevels, [count, currentShroud, activeShroudLevel] = [ref(0), ref(0), ref(0)], cells = this.m_cells, isLoading = xfer.getXferMode() === XferMode.XFER_LOAD
    for (let player = 0; player < xfer.m_players; player++) {
      // Of the others this page knows nothing.
      const isHere = player === seatOf()
      for (let i = 0; i < cells.length; i += count.value) {
        const at = cells[i]!.levelOf(player)
        currentShroud.value = isHere ? levels[at]! : 1
        activeShroudLevel.value = isHere ? levels[at + 1]! : 0
        for (count.value = isHere ? 1 : cells.length; i + count.value < cells.length && !isLoading; count.value++) {
          const next = cells[i + count.value]!.levelOf(player)
          if (levels[next] !== currentShroud.value || levels[next + 1] !== activeShroudLevel.value) break
        }
        xfer.xferUnsignedInt(count)
        xfer.xferShort(currentShroud)
        xfer.xferShort(activeShroudLevel)
        if (!isLoading) continue
        if (count.value === 0 || i + count.value > cells.length) throw new Error('SC_INVALID_DATA')
        if (isHere) for (const cell of cells.slice(i, i + count.value)) cell.setShroudLevel(player, currentShroud.value, activeShroudLevel.value)
      }
    }
  }
  loadPostProcess(): void {}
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
  /** recreate partition data needed to hold object (only used to restore after PM reset). */
  registerGhostObject(object: GhostObject | null): void {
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
    mod.attachToGhostObject(object)
  }
  /** release partition data held for ghost object. */
  unRegisterGhostObject(object: GhostObject | null): void {
    // sanity
    if (object === null) return

    // get the partition module
    const mod = object.friend_getPartitionData()
    if (mod === null) return

    // detach the module from the object
    mod.detachFromGhostObject()

    // remove module from master list
    const next = mod.getNext()
    const prev = mod.getPrev()
    if (next) next.setPrev(prev)
    if (prev) prev.setNext(next)
    else this.m_moduleList = next

    // delete module
    mod.destroy()
  }
  /** process every pending one regardless of timestamp */
  processEntirePendingUndoShroudRevealQueue(): void {
    // Something major is about to happen, so we need to rush through our queue and get everything in order.
    // Examples are map resize, full map undo-reveal, stuff like that.

    // Don't like duplicating code, so route to original function.
    this.processPendingUndoShroudRevealQueue(false)
  }
  getCellCountX(): number { return this.m_cellCountX }
  getCellCountY(): number { return this.m_cellCountY }
  getCellAt(x: number, y: number): PartitionCell | null {
    return x < 0 || y < 0 || x >= this.m_cellCountX || y >= this.m_cellCountY ? null : this.m_cells[y * this.m_cellCountX + x]!
  }
  /**
   * This is the main accessor of the shroud system.  At this level, allies are taken
   * into consideration as specified by the caller.  Look/Unlook are the ones sending Ally info, as that
   * is in Object where Allies make sense.  AddLooker literally just adds a looker for the player you specify.
   * This way, Full map reveals and Observer mode active look will not carry over to all
   * allies.  They'll use the RevealWholeDamnMap series, which call addLooker directly.
   */
  doShroudReveal(centerX: number, centerY: number, radius: number, playerMask: number): void {
    affectShroud(this, centerX, centerY, radius, playerMask, hLineAddLooker)
  }
  undoShroudReveal(centerX: number, centerY: number, radius: number, playerMask: number): void {
    affectShroud(this, centerX, centerY, radius, playerMask, hLineRemoveLooker)
  }
  /** Queueing does not give you control of the timestamp to enforce the queue.  I own the delay, you don't. */
  queueUndoShroudReveal(centerX: number, centerY: number, radius: number, playerMask: number): void {
    const now = G.TheGameLogic!.getFrame()
    const newInfo = new SightingInfo()

    newInfo.m_where.x = centerX
    newInfo.m_where.y = centerY
    newInfo.m_howFar = radius
    newInfo.m_forWhom = playerMask
    newInfo.m_data = (now + G.TheWritableGlobalData!.m_unlookPersistDuration) >>> 0

    this.m_pendingUndoShroudReveals.push(newInfo)
  }
  doShroudCover(centerX: number, centerY: number, radius: number, playerMask: number): void {
    affectShroud(this, centerX, centerY, radius, playerMask, hLineAddShrouder)
  }
  undoShroudCover(centerX: number, centerY: number, radius: number, playerMask: number): void {
    affectShroud(this, centerX, centerY, radius, playerMask, hLineRemoveShrouder)
  }
  doThreatAffect(centerX: number, centerY: number, radius: number, threatVal: number, playerMask: number): void {
    affectThreatOrValue(this, centerX, centerY, radius, threatVal, playerMask, hLineAddThreat)
  }
  undoThreatAffect(centerX: number, centerY: number, radius: number, threatVal: number, playerMask: number): void {
    affectThreatOrValue(this, centerX, centerY, radius, threatVal, playerMask, hLineRemoveThreat)
  }
  doValueAffect(centerX: number, centerY: number, radius: number, valueVal: number, playerMask: number): void {
    affectThreatOrValue(this, centerX, centerY, radius, valueVal, playerMask, hLineAddValue)
  }
  undoValueAffect(centerX: number, centerY: number, radius: number, valueVal: number, playerMask: number): void {
    affectThreatOrValue(this, centerX, centerY, radius, valueVal, playerMask, hLineRemoveValue)
  }
  getCellCenterPos(x: number, y: number, xx: Ref<number>, yy: Ref<number>): void {
    const half = fround(this.m_cellSize * 0.5)
    xx.value = fround(fround(this.m_worldExtents.lo.x + fround(x * this.m_cellSize)) + half)
    yy.value = fround(fround(this.m_worldExtents.lo.y + fround(y * this.m_cellSize)) + half)
  }
  worldToCell(wx: number, wy: number, cx: Ref<number>, cy: Ref<number>): void {
    cx.value = REAL_TO_INT_FLOOR(fround(fround(wx - this.m_worldExtents.lo.x) * this.m_cellSizeInv))
    cy.value = REAL_TO_INT_FLOOR(fround(fround(wy - this.m_worldExtents.lo.y) * this.m_cellSizeInv))
  }
  worldToCellDist(w: number): number { return REAL_TO_INT_CEIL(fround(w * this.m_cellSizeInv)) }
  getClosestObject(
    obj: Object | null, maxDist: number, dc: DistanceCalculationType, filters: (PartitionFilter | null)[] | null = null,
    closestDist: Ref<number> | null = null, closestDistVec: Coord3D | null = null,
  ): Object | null {
    return this.getClosestObjects(obj, null, maxDist, dc, filters, null, closestDist, closestDistVec)
  }
  getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(
    pos: Coord3D | null, maxDist: number, dc: DistanceCalculationType, filters: (PartitionFilter | null)[] | null = null,
    closestDist: Ref<number> | null = null, closestDistVec: Coord3D | null = null,
  ): Object | null {
    return this.getClosestObjects(null, pos, maxDist, dc, filters, null, closestDist, closestDistVec)
  }
  getRelativeAngle2D(obj: Object | null, otherObj: Object | null): number {
    return this.getRelativeAngle2D_Object_Coord3D(obj, otherObj!.getPosition())
  }
  getRelativeAngle2D_Object_Coord3D(obj: Object | null, pos: Coord3D | null): number {
    const v = angleVec

    // compute vector to given position
    const objPos = obj!.getPosition()!
    v.x = fround(pos!.x - objPos.x)
    v.y = fround(pos!.y - objPos.y)
    v.z = 0

    const dist = WWMath.Sqrtf(fround(sqr(v.x) + sqr(v.y)))

    // normalize
    if (dist === 0) return 0

    const dir = obj!.getUnitDirectionVector2D()!

    const distInv = fround(1 / dist)
    v.x = fround(v.x * distInv)
    v.y = fround(v.y * distInv)
    v.z = fround(v.z * distInv)

    // dot of two unit vectors is cos of angle
    let c = fround(fround(dir.x * v.x) + fround(dir.y * v.y)) // + dir->z*v.z;

    // bound it in case of numerical error
    if (c < -1) c = -1
    else if (c > 1) c = 1

    let value = ACos(c)

    // Determine sign by checking Z component of dir cross v
    // Note this is assumes 2D, and is identical to dotting the perpendicular of v with dir
    const perpZ = fround(fround(dir.x * v.y) - fround(dir.y * v.x))
    if (perpZ < 0) value = -value

    // note: to make this 3D, 'dir' and 'v' can be normalized and dotted just as they are
    // to test sign, compute N = dir X v, then P = N x dir, then S = P . v, where sign of
    // S is sign of angle - MSB

    return value
  }
  getVectorTo(obj: Object | null, otherObj: Object | null, dc: DistanceCalculationType, vec: Coord3D): void {
    theDistCalcProcs[dc]!(obj!.getPosition()!, obj, otherObj!.getPosition()!, otherObj, distSqr, vec, HUGE_DIST_SQR)
  }
  getVectorTo_Object_Coord3D_DistanceCalculationType_Coord3D(obj: Object | null, pos: Coord3D | null, dc: DistanceCalculationType, vec: Coord3D): void {
    theDistCalcProcs[dc]!(obj!.getPosition()!, obj, pos!, null, distSqr, vec, HUGE_DIST_SQR)
  }
  /** The square of the distance, meaning we save a sqrt() call if you don't need it. */
  getDistanceSquared(obj: Object | null, otherObj: Object | null, dc: DistanceCalculationType, vec: Coord3D | null = null): number {
    theDistCalcProcs[dc]!(obj!.getPosition()!, obj, otherObj!.getPosition()!, otherObj, distSqr, distVec, HUGE_DIST_SQR)
    if (vec) vec.set(distVec)
    return distSqr.value
  }
  getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(obj: Object | null, pos: Coord3D | null, dc: DistanceCalculationType, vec: Coord3D | null = null): number {
    theDistCalcProcs[dc]!(obj!.getPosition()!, obj, pos!, null, distSqr, distVec, HUGE_DIST_SQR)
    if (vec) vec.set(distVec)
    return distSqr.value
  }
  /** Gets the distance if obj were at goalPos.  Used to calculate attack position paths. */
  getGoalDistanceSquared(obj: Object | null, goalPos: Coord3D | null, otherObj: Object | null, dc: DistanceCalculationType, vec: Coord3D | null = null): number {
    theDistCalcProcs[dc]!(goalPos!, obj, otherObj!.getPosition()!, otherObj, distSqr, distVec, HUGE_DIST_SQR)
    if (vec) vec.set(distVec)
    return distSqr.value
  }
  getGoalDistanceSquared_Object_Coord3D_Coord3D_DistanceCalculationType_Coord3D(
    obj: Object | null, goalPos: Coord3D | null, otherPos: Coord3D | null, dc: DistanceCalculationType, vec: Coord3D | null = null,
  ): number {
    theDistCalcProcs[dc]!(goalPos!, obj, otherPos!, null, distSqr, distVec, HUGE_DIST_SQR)
    if (vec) vec.set(distVec)
    return distSqr.value
  }
  /**
   * note that the 2d positions aren't guaranteed to be the actual spot within the cell where the terrain
   * is lowest or highest.... just the center of the relevant cell. this function is used for rough-n-quick
   * estimates only.
   */
  estimateTerrainExtremesAlongLine(
    pos: Coord3D, posOther: Coord3D, minZ: Ref<number> | null, maxZ: Ref<number> | null, minZPos: Coord2D | null, maxZPos: Coord2D | null,
  ): boolean {
    const data: TerrainExtremeData = { minZ, maxZ, minZPos, maxZPos, isValid: false }
    if (minZ) minZ.value = HUGE_DIST
    if (maxZ) maxZ.value = -HUGE_DIST
    this.iterateCellsAlongLine(pos, posOther, checkTerrainExtreme, data)
    return data.isValid
  }
  iterateObjectsInRange(
    obj: Object | null, maxDist: number, dc: DistanceCalculationType, filters: (PartitionFilter | null)[] | null = null,
    order: IterOrderType = IterOrderType.ITER_FASTEST,
  ): SimpleObjectIterator {
    const iter = new SimpleObjectIterator()

    this.getClosestObjects(obj, null, maxDist, dc, filters, iter, null, null)

    iter.sort(order)
    return iter
  }
  iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
    pos: Coord3D | null, maxDist: number, dc: DistanceCalculationType, filters: (PartitionFilter | null)[] | null = null,
    order: IterOrderType = IterOrderType.ITER_FASTEST,
  ): SimpleObjectIterator {
    const iter = new SimpleObjectIterator()

    this.getClosestObjects(null, pos, maxDist, dc, filters, iter, null, null)

    iter.sort(order)
    return iter
  }
  iterateAllObjects(filters: (PartitionFilter | null)[] | null = null): SimpleObjectIterator {
    const iter = new SimpleObjectIterator()

    // no distance constraints; we're gonna have to process 'em all anyway,
    // so go thru in the fastest way we know how.
    let nextMod: PartitionData | null
    for (let mod = this.m_moduleList; mod; mod = nextMod) {
      nextMod = mod.getNext()
      const obj = mod.getObject()
      if (obj && filtersAllow(filters, obj)) {
        iter.insert(obj)
      }
    }

    return iter
  }
  /** return the Objects that would (or would not) collide with the given geometry. */
  iteratePotentialCollisions(pos: Coord3D | null, geom: GeometryInfo, angle: number, use2D: boolean = false): SimpleObjectIterator {
    let maxDist = geom.getBoundingSphereRadius()
    maxDist = fround(maxDist * fround(1.1)) // just a little slop

    const iter = new SimpleObjectIterator()

    const filter = new PartitionFilterWouldCollide(pos!, geom, angle, true)

    this.getClosestObjects(
      null, pos, maxDist, use2D ? DistanceCalculationType.FROM_BOUNDINGSPHERE_2D : DistanceCalculationType.FROM_BOUNDINGSPHERE_3D, [filter], iter, null, null,
    )

    return iter
  }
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
  /**
   * This method will attempt to find a legal postion from the center position specified,
   * at least minRadis away from it, but no more than maxRadius away.
   *
   * Return TRUE if position is found and that position is returned in 'result'
   * return FALSE no legal position exists or invalid params
   */
  findPositionAround(center: Coord3D | null, options: FindPositionOptions | null, result: Coord3D | null): boolean {
    // sanity
    if (center === null || result === null || options === null) return false

    const extent = new Region3D()
    G.TheTerrainLogic!.getMaximumPathfindExtent(extent)
    // If the goal is off the map, it is a scripted setup, so just
    // use the center.
    if (!extent.isInRegionNoZ(center)) {
      result.set(center)
      return true
    }

    // pick a random angle from the center location to start at
    let startAngle: number
    if (options.startAngle === RANDOM_START_ANGLE) startAngle = GameLogicRandomValueReal(0, TWO_PI)
    else startAngle = options.startAngle

    // start the search at the most inner ring (minRadius) and expand to outer most ring (maxRadius)
    // Not in the C++: nor beyond the map, where no place is ever good. A number of a file can be so large that a step more is the same one again, for ever.
    const farthest = Math.min(options.maxRadius, fround(extent.width() + extent.height()))
    for (let dist = options.minRadius; dist <= farthest; dist = fround(dist + ringSpacing)) {
      //
      // given the spacing that we've been using for the angles on the 'idea' inner circle,
      // we will need more points on larger circles to cover more ground
      //
      let angleSpacing: number
      if (dist === options.minRadius) angleSpacing = TWO_PI
      else angleSpacing = fround(fround(ringSpacing / fround(dist + 1)) * fround(TWO_PI / 6)) // larger float = more samples

      //
      // on this "ring", try all the angles available to us in a circle ... we'll start at
      // the 'startAngle', then try 'angleSpacing' to the left, then 'angleSpacing' to the
      // right, then '2 angleSpacings' to the left etc., ping ponging around the start angle
      // until we've done them all the way around the circle
      //

      // how many samples will we test
      const samples = REAL_TO_INT_CEIL(fround(fround(TWO_PI / angleSpacing) / 2))
      for (let i = 0; i < samples; ++i) {
        // try one "side"
        if (this.tryPosition(center, dist, fround(startAngle + fround(angleSpacing * i)), options, result)) return true

        //
        // try the other "side" ... note for the first point at minRadius this position is
        // the same so we won't test it again in that case
        //
        if (i !== 0)
          if (this.tryPosition(center, dist, fround(startAngle - fround(angleSpacing * i)), options, result)) return true
      }
    }

    // no position was able to be found
    return false
  }
  getCellSize(): number { return this.m_cellSize }
  /**
   * return true iff there is clear line-of-sight between the two positions.
   * this only takes terrain into account; it does not consider objects, units,
   * trees, buildings, etc.
   */
  isClearLineOfSightTerrain(obj: Object | null, objPos: Coord3D, other: Object | null, otherPos: Coord3D): boolean {
    const pos = lineOfSightFrom
    const posOther = lineOfSightTo

    if (obj) {
      pos.set(obj.getPosition()!)
      // note that we want to measure from the top of the collision
      // shape, not the bottom! (most objects have eyes a lot closer
      // to their head than their feet. if we have really odd critters
      // with eye-feet, we'll need to change this assumption.)
      pos.z = fround(pos.z + obj.getGeometryInfo().getMaxHeightAbovePosition())
    } else {
      pos.set(objPos)
    }

    if (other) {
      posOther.set(other.getPosition()!)
      // as above
      posOther.z = fround(posOther.z + other.getGeometryInfo().getMaxHeightAbovePosition())
    } else {
      posOther.set(otherPos)
    }

    return G.TheTerrainLogic!.isClearLineOfSight(pos, posOther)
  }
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
  /** Reveals the map for the given player, but does not override Shroud generation.  (Script) */
  revealMapForPlayer(playerIndex: number): void {
    // By looking and then stopping on every cell, I clear all Passive Shroud
    // By adding a looker directly I don't hit the Ally logic of the normal look/doShroudReveal
    for (let i = 0; i < this.m_totalCellCount; ++i) {
      this.m_cells[i]!.addLooker(playerIndex)
      this.m_cells[i]!.removeLooker(playerIndex)
    }
  }
  /** Reveals the map for the given player, AND permanently disables all Shroud generation (Observer Mode). */
  revealMapForPlayerPermanently(playerIndex: number): void {
    // By skipping the removeLooker, I consider myself as actively looking at everything,
    // so Shroud generation will no longer function
    // By adding a looker directly I don't hit the Ally logic of the normal look/doShroudReveal
    for (let i = 0; i < this.m_totalCellCount; ++i) {
      this.m_cells[i]!.addLooker(playerIndex)
    }
  }
  /** Adds a layer of permanent blindness.  Used solely to undo the permanent reveal for debugging */
  undoRevealMapForPlayerPermanently(playerIndex: number): void {
    //First make sure no lingering looks will leave holes when they aren't wanted.
    this.processEntirePendingUndoShroudRevealQueue()

    // This will have amusing consequences if done without a preceding revealMapForPlayerPermanently.
    // Everything you own can become shrouded.
    for (let i = 0; i < this.m_totalCellCount; ++i) {
      this.m_cells[i]!.removeLooker(playerIndex)
    }
  }
  /** Resets the shroud for the given player with passive shroud (can re-explore). */
  shroudMapForPlayer(playerIndex: number): void {
    //First make sure no lingering looks will leave holes when they aren't wanted.
    this.processEntirePendingUndoShroudRevealQueue()

    // By pulsing a blast of shroud like this, we will set everything not actively looked at as Passive Shroud
    for (let i = 0; i < this.m_totalCellCount; ++i) {
      this.m_cells[i]!.addShrouder(playerIndex)
      this.m_cells[i]!.removeShrouder(playerIndex)
    }
  }
  /**
   * this doesn't change the actual shroud values in logic, just pushes them
   * back out to the display... this should generally only be used when the local
   * player changes.
   */
  refreshShroudForLocalPlayer(): void {
    // This is a drawing refresh only, and so is allowed to use the Local Player.
    G.TheDisplay!.clearShroud()
    G.TheRadar!.clearShroud()

    // The original asks for the player also without cells.
    if (this.m_totalCellCount === 0) return

    const playerIndex = G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()
    for (let i = 0; i < this.m_totalCellCount; ++i) {
      const cell = this.m_cells[i]!
      const x = cell.getCellX()
      const y = cell.getCellY()
      const status = cell.getShroudStatusForPlayer(playerIndex)
      G.TheDisplay!.setShroudLevel(x, y, status)
      G.TheRadar!.setShroudLevel(x, y, status)
      cell.invalidateShroudedStatusForAllCois(playerIndex)
    }
  }
  /** Shrouded has no absolute meaning.  It only makes sense to say "Shrouded for him". */
  getShroudStatusForPlayer(playerIndex: number, x: number, y: number): CellShroudStatus {
    if (playerIndex < 0) return CellShroudStatus.CELLSHROUD_SHROUDED // Safety.  There are no Negative players, but PlayerIndex is typedef'd to Int, not UnsignedInt

    const cell = this.getCellAt(x, y)
    return cell ? cell.getShroudStatusForPlayer(playerIndex) : CellShroudStatus.CELLSHROUD_SHROUDED
  }
  getShroudStatusForPlayer_Int_Coord3D(playerIndex: number, loc: Coord3D | null): CellShroudStatus {
    this.worldToCell(loc!.x, loc!.y, refX, refY)

    return this.getShroudStatusForPlayer(playerIndex, refX.value, refY.value)
  }
  getPropShroudStatusForPlayer(playerIndex: number, loc: Coord3D | null): ObjectShroudStatus {
    this.worldToCell(fround(loc!.x - fround(this.m_cellSize * 0.5)), fround(loc!.y - fround(this.m_cellSize * 0.5)), refX, refY)
    const x = refX.value
    const y = refY.value

    const cellStat = this.getShroudStatusForPlayer(playerIndex, x, y)
    if (cellStat !== this.getShroudStatusForPlayer(playerIndex, x + 1, y)) {
      return ObjectShroudStatus.OBJECTSHROUD_PARTIAL_CLEAR
    }
    if (cellStat !== this.getShroudStatusForPlayer(playerIndex, x + 1, y + 1)) {
      return ObjectShroudStatus.OBJECTSHROUD_PARTIAL_CLEAR
    }
    if (cellStat !== this.getShroudStatusForPlayer(playerIndex, x, y + 1)) {
      return ObjectShroudStatus.OBJECTSHROUD_PARTIAL_CLEAR
    }
    if (cellStat === CellShroudStatus.CELLSHROUD_SHROUDED) {
      return ObjectShroudStatus.OBJECTSHROUD_SHROUDED
    }
    if (cellStat === CellShroudStatus.CELLSHROUD_CLEAR) {
      return ObjectShroudStatus.OBJECTSHROUD_CLEAR
    }
    return ObjectShroudStatus.OBJECTSHROUD_FOGGED
  }
  getGroundOrStructureHeight(posx: number, posy: number): number {
    // get the terrain height
    const terrainHeightHere = G.TheTerrainLogic!.getGroundHeight(posx, posy)

    // scan all objects in the radius of our extent and find the tallest height among them
    const filter1 = new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_STRUCTURE), KINDOFMASK_NONE)
    const pos = new Coord3D(posx, posy, terrainHeightHere)
    const RANGE = 1
    const iter = this.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
      pos, RANGE, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D, [filter1],
    )

    let tallestHeight = 0
    for (let obj = iter.first(); obj; obj = iter.next()) {
      // store the height of the tallest object under us
      const thisHeight = obj.getGeometryInfo().getMaxHeightAbovePosition()
      if (thisHeight > tallestHeight) tallestHeight = thisHeight
    }

    iter.destroy()
    return fround(terrainHeightHere + tallestHeight)
  }
  getMostValuableLocation(playerIndex: number, whichPlayerTypes: number, valType: ValueOrThreat, outLocation: Coord3D | null): void {
    if (!outLocation) return

    const playerMask = G.ThePlayerList!.getPlayersWithRelationship(playerIndex, whichPlayerTypes)
    if (playerMask === 0) return

    const cellCount = this.m_cellCountX * this.m_cellCountY

    const allPlayerMasks = getAllPlayerMasks()

    let greatestValueCell = -1
    let maxCellValue = -1
    for (let i = 0; i < cellCount; ++i) {
      let cellValue = 0

      for (let player = 0; player < MAX_PLAYER_COUNT; ++player) {
        if ((allPlayerMasks[player]! & playerMask) !== 0) {
          if (valType === ValueOrThreat.VOT_CashValue) {
            cellValue = (cellValue + this.m_cells[i]!.getCashValue(player)) | 0
          } else {
            cellValue = (cellValue + this.m_cells[i]!.getThreatValue(player)) | 0
          }
        }
      }

      if (cellValue > maxCellValue) {
        maxCellValue = cellValue
        greatestValueCell = i
      }
    }

    if (greatestValueCell === -1 || maxCellValue === -1) return

    outLocation.set_Real_Real_Real(
      fround(this.m_cells[greatestValueCell]!.getCellX() * G.TheWritableGlobalData!.m_partitionCellSize),
      fround(this.m_cells[greatestValueCell]!.getCellY() * G.TheWritableGlobalData!.m_partitionCellSize),
      0,
    )
  }
  getNearestGroupWithValue(
    playerIndex: number, whichPlayerTypes: number, valType: ValueOrThreat, sourceLocation: Coord3D | null, valueRequired: number, _greaterThan: boolean,
    outLocation: Coord3D | null,
  ): void {
    if (!(sourceLocation && outLocation)) return

    const playerMask = G.ThePlayerList!.getPlayersWithRelationship(playerIndex, whichPlayerTypes)
    if (playerMask === 0) return

    const parms: CellValueProcParms = {
      valueRequired,
      greaterThan: valueRequired !== 0, // a fault of the C++, which means the parameter greaterThan
      valueType: valType,
      allowedPlayersMasks: playerMask,
      allPlayersMask: getAllPlayerMasks(),
    }

    const nearestGreat = this.iterateCellsBreadthFirst(sourceLocation, cellValueProc, parms)
    if (nearestGreat !== -1) {
      outLocation.x = fround(this.m_cells[nearestGreat]!.getCellX() * G.TheWritableGlobalData!.m_partitionCellSize)
      outLocation.y = fround(this.m_cells[nearestGreat]!.getCellY() * G.TheWritableGlobalData!.m_partitionCellSize)
      outLocation.z = 0
    }

    // all done
  }
  /**
   * If storeToFog is true, then we are writing STORE_FOG.
   * If storeToFog is false, then we are writing STORE_PERMANENTLY_REVEALED
   */
  storeFoggedCells(outPartitionStore: ShroudStatusStoreRestore, storeToFog: boolean): void {
    if (storeToFog) {
      // This is the first pass
      outPartitionStore.m_cellsWide = this.m_cellCountX

      // Resize all of our arrays.
      for (let p = 0; p < MAX_PLAYER_COUNT; ++p) {
        outPartitionStore.m_foggedOrRevealed[p] = new Array<number>(this.m_totalCellCount).fill(STORE_DONTTOUCH)
      }
    }

    for (let p = 0; p < MAX_PLAYER_COUNT; ++p) {
      const store = outPartitionStore.m_foggedOrRevealed[p]!
      if (store.length !== this.m_totalCellCount) continue

      for (let j = 0; j < this.m_cellCountY; ++j) {
        for (let i = 0; i < this.m_cellCountX; ++i) {
          const cell = j * this.m_cellCountX + i

          if (storeToFog && this.m_cells[cell]!.getShroudStatusForPlayer(p) === CellShroudStatus.CELLSHROUD_FOGGED) {
            store[cell] = STORE_FOG
          }

          if (!storeToFog && this.m_cells[cell]!.getShroudStatusForPlayer(p) === CellShroudStatus.CELLSHROUD_CLEAR) {
            store[cell] = STORE_PERMANENTLY_REVEALED
          }
        }
      }
    }
  }
  restoreFoggedCells(inPartitionStore: ShroudStatusStoreRestore, restoreToFog: boolean): void {
    const storeWidth = inPartitionStore.m_cellsWide
    const storeHeight = Math.trunc(inPartitionStore.m_foggedOrRevealed[0]!.length / storeWidth)

    for (let p = 0; p < MAX_PLAYER_COUNT; ++p) {
      for (let j = 0; j < storeHeight; ++j) {
        if (j >= this.m_cellCountY) {
          // A fault of the C++: this ends it for the players that follow too.
          return
        }

        for (let i = 0; i < storeWidth; ++i) {
          if (i >= this.m_cellCountX) {
            // Skip to the next line. This info will be thrown away.
            break
          }

          const byteToRestore = inPartitionStore.m_foggedOrRevealed[p]![j * storeWidth + i]
          if (byteToRestore === STORE_DONTTOUCH) {
            continue
          }

          const cell = this.m_cells[j * this.m_cellCountX + i]!
          if (byteToRestore === STORE_FOG && restoreToFog) {
            // restore the fog status of this cell
            cell.addLooker(p)
            cell.removeLooker(p)
          }

          if (byteToRestore === STORE_PERMANENTLY_REVEALED && !restoreToFog) {
            // Add an extra looker.
            cell.addLooker(p)
          }
        }
      }
    }
  }
}

interface ThreatValueParms {
  playerIndex: number
  xCenter: number
  yCenter: number
  radius: number
  threatOrValue: number
}

interface CellValueProcParms {
  valueRequired: number
  greaterThan: boolean
  valueType: ValueOrThreat
  allPlayersMask: number[]
  allowedPlayersMasks: number
}

interface TerrainExtremeData {
  minZ: Ref<number> | null
  maxZ: Ref<number> | null
  minZPos: Coord2D | null
  maxZPos: Coord2D | null
  isValid: boolean
}

function getAllPlayerMasks(): number[] {
  const allPlayerMasks = new Array<number>(MAX_PLAYER_COUNT).fill(0)
  const totalPlayerCount = G.ThePlayerList!.getPlayerCount()

  for (let i = 0; i < totalPlayerCount; ++i) {
    const player = G.ThePlayerList!.getNthPlayer(i)
    if (!player) {
      continue
    }

    allPlayerMasks[i] = player.getPlayerMask()
  }
  return allPlayerMasks
}

/** Not in the C++. In so many cells from this one all of the map lies. A larger circle, as a map can ask for, has no more cells on it, and takes for ever. */
const wholeMapFrom = ({ m_cellCountX, m_cellCountY }: PartitionManager, x: number, y: number): number => m_cellCountX + m_cellCountY + Math.abs(x) + Math.abs(y)

/** What the four functions for the shroud share: they differ only in the line that is drawn for each player of the mask. */
function affectShroud(
  manager: PartitionManager, centerX: number, centerY: number, radius: number, playerMask: number,
  hLine: (x1: number, x2: number, y: number, playerIndex: number) => void,
): void {
  manager.worldToCell(centerX, centerY, refX, refY)

  let cellRadius = manager.worldToCellDist(radius)
  if (cellRadius < 1) cellRadius = 1

  const circle = new DiscreteCircle(refX.value, refY.value, Math.min(cellRadius, wholeMapFrom(manager, refX.value, refY.value)))

  for (let currentIndex = G.ThePlayerList!.getPlayerCount() - 1; currentIndex >= 0; currentIndex--) {
    // Object's Look is the one who knows about allies.  Anyone can pask a player mask to me and all
    // of those players will have an active looker applied to a bunch of cells
    const currentPlayer = G.ThePlayerList!.getNthPlayer(currentIndex)!
    if ((playerMask & currentPlayer.getPlayerMask()) !== 0) {
      circle.drawCircle(hLine, currentIndex)
    }
  }
}

/** And the four for threat and value. */
function affectThreatOrValue(
  manager: PartitionManager, centerX: number, centerY: number, radius: number, threatOrValue: number, playerMask: number,
  hLine: (x1: number, x2: number, y: number, parms: ThreatValueParms) => void,
): void {
  manager.worldToCell(centerX, centerY, refX, refY)
  const fCellCenterX = INT_TO_REAL(refX.value)
  const fCellCenterY = INT_TO_REAL(refY.value)

  let cellRadius = manager.worldToCellDist(radius)
  if (cellRadius < 1) cellRadius = 1

  const fCellRadius = INT_TO_REAL(cellRadius + 1)

  const circle = new DiscreteCircle(refX.value, refY.value, Math.min(cellRadius, wholeMapFrom(manager, refX.value, refY.value)))

  threatValueParms.radius = fCellRadius
  threatValueParms.threatOrValue = threatOrValue
  threatValueParms.xCenter = fCellCenterX
  threatValueParms.yCenter = fCellCenterY

  for (let currentIndex = G.ThePlayerList!.getPlayerCount() - 1; currentIndex >= 0; currentIndex--) {
    const currentPlayer = G.ThePlayerList!.getNthPlayer(currentIndex)!
    if ((playerMask & currentPlayer.getPlayerMask()) !== 0) {
      threatValueParms.playerIndex = currentIndex
      circle.drawCircle(hLine, threatValueParms)
    }
  }
}

function checkTerrainExtreme(cell: PartitionCell, data: TerrainExtremeData): number {
  data.isValid = true

  if (data.minZ) {
    const tmp = cell.getLoTerrain()
    if (tmp < data.minZ.value) {
      data.minZ.value = tmp
      if (data.minZPos) {
        cell.getCellCenterPos(refTo(data.minZPos, 'x'), refTo(data.minZPos, 'y'))
      }
    }
  }

  if (data.maxZ) {
    const tmp = cell.getHiTerrain()
    if (tmp > data.maxZ.value) {
      data.maxZ.value = tmp
      if (data.maxZPos) {
        cell.getCellCenterPos(refTo(data.maxZPos, 'x'), refTo(data.maxZPos, 'y'))
      }
    }
  }

  return 0 // zero to continue
}

function cellValueProc(cell: PartitionCell, parms: CellValueProcParms): number {
  let val = 0
  for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
    if ((parms.allowedPlayersMasks & parms.allPlayersMask[i]!) !== 0) {
      if (parms.valueType === ValueOrThreat.VOT_CashValue) {
        val = (val + cell.getCashValue(i)) >>> 0
      } else {
        val = (val + cell.getThreatValue(i)) >>> 0
      }
    }
  }

  // compared without a sign, as in the C++
  const valueRequired = parms.valueRequired >>> 0
  if ((val > valueRequired && parms.greaterThan) || (val < valueRequired && !parms.greaterThan)) {
    return 1
  }

  return 0
}

function hLineAddLooker(x1: number, x2: number, y: number, playerIndex: number): void {
  const { m_cells, m_cellCountX, m_cellCountY } = G.ThePartitionManager!
  if (y < 0 || y >= m_cellCountY || x1 >= m_cellCountX || x2 < 0) return

  for (let x = x1, cell = y * m_cellCountX + x1; x <= x2; ++x, ++cell) {
    if (x < 0 || x >= m_cellCountX) continue
    m_cells[cell]!.addLooker(playerIndex)
  }
}

function hLineRemoveLooker(x1: number, x2: number, y: number, playerIndex: number): void {
  const { m_cells, m_cellCountX, m_cellCountY } = G.ThePartitionManager!
  if (y < 0 || y >= m_cellCountY || x1 >= m_cellCountX || x2 < 0) return

  for (let x = x1, cell = y * m_cellCountX + x1; x <= x2; ++x, ++cell) {
    if (x < 0 || x >= m_cellCountX) continue
    m_cells[cell]!.removeLooker(playerIndex)
  }
}

function hLineAddShrouder(x1: number, x2: number, y: number, playerIndex: number): void {
  const { m_cells, m_cellCountX, m_cellCountY } = G.ThePartitionManager!
  if (y < 0 || y >= m_cellCountY || x1 >= m_cellCountX || x2 < 0) return

  for (let x = x1, cell = y * m_cellCountX + x1; x <= x2; ++x, ++cell) {
    if (x < 0 || x >= m_cellCountX) continue
    m_cells[cell]!.addShrouder(playerIndex)
  }
}

function hLineRemoveShrouder(x1: number, x2: number, y: number, playerIndex: number): void {
  const { m_cells, m_cellCountX, m_cellCountY } = G.ThePartitionManager!
  if (y < 0 || y >= m_cellCountY || x1 >= m_cellCountX || x2 < 0) return

  for (let x = x1, cell = y * m_cellCountX + x1; x <= x2; ++x, ++cell) {
    if (x < 0 || x >= m_cellCountX) continue
    m_cells[cell]!.removeShrouder(playerIndex)
  }
}

/** WWMath::Pow( x, 2 ), kept for whole numbers of cells */
const squares: number[] = []
function squareOf(x: number): number {
  const place = x < 0 ? -2 * x - 1 : 2 * x
  if (place < 512 && (place | 0) === place) return squares[place] ??= WWMath.Pow(x, 2)
  return WWMath.Pow(x, 2)
}

/** Threat and value grow weaker towards the edge of the circle. The four functions below have this in their loops. */
function threatOrValueAt(x: number, y: number, parms: ThreatValueParms): number {
  const distance = fround(WWMath.Sqrt_double(squareOf(fround(x - parms.xCenter)) + squareOf(fround(y - parms.yCenter))))
  let mulVal = fround(1 - fround(distance / parms.radius))
  if (mulVal < 0) mulVal = 0
  else if (mulVal > 1) mulVal = 1

  return REAL_TO_UNSIGNEDINT(fround(fround(parms.threatOrValue) * mulVal))
}

function hLineAddThreat(x1: number, x2: number, y: number, parms: ThreatValueParms): void {
  const { m_cells, m_cellCountX, m_cellCountY } = G.ThePartitionManager!
  if (y < 0 || y >= m_cellCountY || x1 >= m_cellCountX || x2 < 0) return

  for (let x = x1, cell = y * m_cellCountX + x1; x <= x2; ++x, ++cell) {
    if (x < 0 || x >= m_cellCountX) continue
    m_cells[cell]!.addThreatValue(parms.playerIndex, threatOrValueAt(x, y, parms))
  }
}

function hLineRemoveThreat(x1: number, x2: number, y: number, parms: ThreatValueParms): void {
  const { m_cells, m_cellCountX, m_cellCountY } = G.ThePartitionManager!
  if (y < 0 || y >= m_cellCountY || x1 >= m_cellCountX || x2 < 0) return

  for (let x = x1, cell = y * m_cellCountX + x1; x <= x2; ++x, ++cell) {
    if (x < 0 || x >= m_cellCountX) continue
    m_cells[cell]!.removeThreatValue(parms.playerIndex, threatOrValueAt(x, y, parms))
  }
}

function hLineAddValue(x1: number, x2: number, y: number, parms: ThreatValueParms): void {
  const { m_cells, m_cellCountX, m_cellCountY } = G.ThePartitionManager!
  if (y < 0 || y >= m_cellCountY || x1 >= m_cellCountX || x2 < 0) return

  for (let x = x1, cell = y * m_cellCountX + x1; x <= x2; ++x, ++cell) {
    if (x < 0 || x >= m_cellCountX) continue
    m_cells[cell]!.addCashValue(parms.playerIndex, threatOrValueAt(x, y, parms))
  }
}

function hLineRemoveValue(x1: number, x2: number, y: number, parms: ThreatValueParms): void {
  const { m_cells, m_cellCountX, m_cellCountY } = G.ThePartitionManager!
  if (y < 0 || y >= m_cellCountY || x1 >= m_cellCountX || x2 < 0) return

  for (let x = x1, cell = y * m_cellCountX + x1; x <= x2; ++x, ++cell) {
    if (x < 0 || x >= m_cellCountX) continue
    m_cells[cell]!.removeCashValue(parms.playerIndex, threatOrValueAt(x, y, parms))
  }
}
