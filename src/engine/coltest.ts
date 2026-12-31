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

// Translated to TypeScript and changed: castres.h, coltest.h, colmathline.cpp, colmathplane.cpp and colmathfrustum.cpp. Only what a ray needs that is cast at the ground (lines against triangles
// and against boxes along the axes), and what a camera sees.

import { untranslated } from './all.ts'
import type { AABoxClass } from './aabox.ts'
import { COLL_TYPE_0, CollisionMath_OverlapType } from './enums.ts'
import type { FrustumClass } from './frustum.ts'
import type { LineSegClass } from './lineseg.ts'
import { Matrix3x3 } from './matrix3.ts'
import type { OBBoxClass } from './obbox.ts'
import type { PlaneClass } from './plane.ts'
import type { Ref } from './ref.ts'
import type { RenderObjClass } from './rendobj.ts'
import type { SphereClass } from './sphere.ts'
import type { TriClass } from './tri.ts'
import { Vector3 } from './vector3.ts'
import { WWMath } from './wwmath.ts'

const fround = Math.fround

/** Result of a volume or ray cast operation. */
export class CastResultStruct {
  /** was the inital configuration interpenetrating something? */
  StartBad = false
  /** fraction of the move up until collision */
  Fraction = 1
  /** surface normal at the collision point */
  readonly Normal = new Vector3()
  /** surface type of polygon at collision point (see W3D_SURFACE_TYPES in w3d_file.h) */
  SurfaceType = 0
  /** This signals the collision code to compute the point of collision */
  ComputeContactPoint = false
  /** This will be set to the point of collision if ComputeContactPoint is true */
  readonly ContactPoint = new Vector3()

  Reset(): void {
    this.StartBad = false
    this.Fraction = 1
    this.Normal.Set(0, 0, 0)
    this.SurfaceType = 0
    this.ComputeContactPoint = false
    this.ContactPoint.Set(0, 0, 0)
  }
}

/** A line that looks for the first object it meets. */
export class RayCollisionTestClass {
  readonly Ray: LineSegClass
  /** The caller's own. */
  Result: CastResultStruct
  CollisionType: number
  CollidedRenderObj: RenderObjClass | null = null
  CheckTranslucent: boolean
  CheckHidden: boolean

  constructor(ray: LineSegClass, res: CastResultStruct, collision_type: number = COLL_TYPE_0, check_translucent = false, check_hidden = false) {
    this.Ray = ray
    this.Result = res
    this.CollisionType = collision_type
    this.CheckTranslucent = check_translucent
    this.CheckHidden = check_hidden
  }

  // Not translated yet.
  Cull(min: Vector3, max: Vector3): boolean { return untranslated('RayCollisionTestClass::Cull') }
  Cull_AABoxClass(box: AABoxClass): boolean { return untranslated('RayCollisionTestClass::Cull(const AABoxClass &)') }
  Cast_To_Triangle(tri: TriClass): boolean { return untranslated('RayCollisionTestClass::Cast_To_Triangle') }
  set(arg0: RayCollisionTestClass): RayCollisionTestClass { return untranslated('RayCollisionTestClass::operator=') }
}

/** ContactPoint = P0 + Fraction * DP */
function setContactPoint(line: LineSegClass, res: CastResultStruct): void {
  if (res.ComputeContactPoint) res.ContactPoint.set(line.Get_P0().plus(line.Get_DP().times(res.Fraction)))
}

const BOX_SIDE_NEGATIVE = 0
const BOX_SIDE_POSITIVE = 1
const BOX_SIDE_MIDDLE = 2

// of Test_Aligned_Box, which answers in test
const test = { Min: new Vector3(), Max: new Vector3(), Fraction: 0, Inside: false, Axis: 0, Side: 0 }
/** candidate intersection plane distance for each axis */
const candidateplane = new Float32Array(3)
/** t value along the ray for each axis */
const maxt = new Float32Array(3)
/** which "side" of the box for each axis */
const quadrant = new Int32Array(3)

/** The guts of the box intersection tests. */
function Test_Aligned_Box(P0: Vector3, DP: Vector3): boolean {
  const { Min, Max } = test
  let inside = true
  for (let i = 0; i < 3; i++) {
    if (P0.at(i) < Min.at(i)) {
      quadrant[i] = BOX_SIDE_NEGATIVE
      candidateplane[i] = Min.at(i)
      inside = false
    } else if (P0.at(i) > Max.at(i)) {
      quadrant[i] = BOX_SIDE_POSITIVE
      candidateplane[i] = Max.at(i)
      inside = false
    } else quadrant[i] = BOX_SIDE_MIDDLE
  }

  // Ray started out inside the box...
  test.Inside = inside
  if (inside) {
    test.Fraction = 0
    return true
  }

  // Calculate the 3 distances to the candidate planes
  for (let i = 0; i < 3; i++) {
    if (quadrant[i] !== BOX_SIDE_MIDDLE && DP.at(i) !== 0) maxt[i] = fround(candidateplane[i]! - P0.at(i)) / DP.at(i)
    else maxt[i] = -1
  }

  // Get the largest of the maxt's for the final choice of intersection
  let intersection_plane = 0
  for (let i = 1; i < 3; i++) if (maxt[i]! > maxt[intersection_plane]!) intersection_plane = i

  // If the ray is "in front" of all of the planes, return
  if (maxt[intersection_plane]! < 0) return false

  // Check if the ray is inside the box, i.e. on the two planes which are not the intersection planes, the intersection point should be between the min and max of the box.
  for (let i = 0; i < 3; i++) {
    if (intersection_plane === i) continue
    const coord = fround(P0.at(i) + fround(maxt[intersection_plane]! * DP.at(i)))
    if (coord < Min.at(i) || coord > Max.at(i)) return false // ray is outside the box
  }

  // Fill in the intersection values
  test.Fraction = maxt[intersection_plane]!
  test.Axis = intersection_plane
  test.Side = quadrant[intersection_plane]!
  return true
}

const COINCIDENCE_EPSILON = fround(0.000001)
const { POS, NEG, ON, BOTH, OUTSIDE, INSIDE, OVERLAPPED } = CollisionMath_OverlapType
const local_normal = new Vector3()
const posfarpt = new Vector3()
const negfarpt = new Vector3()

/** gets extents of a box projected onto an axis. */
function get_far_extent(normal: Vector3, extent: Vector3, posfarpt: Vector3): void {
  posfarpt.X = WWMath.Fast_Is_Float_Positive(normal.X) ? extent.X : -extent.X
  posfarpt.Y = WWMath.Fast_Is_Float_Positive(normal.Y) ? extent.Y : -extent.Y
  posfarpt.Z = WWMath.Fast_Is_Float_Positive(normal.Z) ? extent.Z : -extent.Z
}

/** Of a box with the center that reaches to posfarpt and -posfarpt. */
function overlapFarPoints(plane: PlaneClass, center: Vector3): CollisionMath_OverlapType {
  Vector3.Subtract(center, posfarpt, negfarpt)
  posfarpt.plusEquals(center)
  if (CollisionMath.Overlap_Test_PlaneClass_Vector3(plane, negfarpt) === POS) return POS
  if (CollisionMath.Overlap_Test_PlaneClass_Vector3(plane, posfarpt) === NEG) return NEG
  return BOTH
}

/** Each function that collides changes the result only if it finds something nearer than what stands there. */
export const CollisionMath = {
  Collide_LineSegClass_TriClass(line: LineSegClass, tri: TriClass, res: CastResultStruct): boolean {
    // Compute intersection of the line with the plane of the polygon
    const N = tri.N
    const D = Vector3.Dot_Product(N, tri.V[0])
    const den = Vector3.Dot_Product(N, line.Get_DP())

    // If the denominator is zero, the ray is parallel to the plane
    if (den === 0) return false
    const num = -fround(Vector3.Dot_Product(N, line.Get_P0()) - D)
    const t = fround(num / den)

    // If t is not between 0 and 1, the line containing the segment intersects the plane but the segment does not
    if (t < 0 || t > 1) return false

    // Check if this point is inside the triangle
    if (!tri.Contains_Point(line.Get_P0().plus(line.Get_DP().times(t)))) return false

    // Ok, we hit the triangle, set the collision results
    if (t < res.Fraction) {
      res.Fraction = t
      res.Normal.set(N)
      setContactPoint(line, res)
      return true
    }
    return false
  },

  Collide_LineSegClass_AABoxClass(line: LineSegClass, box: AABoxClass, res: CastResultStruct): boolean {
    Vector3.Subtract(box.Center, box.Extent, test.Min)
    Vector3.Add(box.Center, box.Extent, test.Max)

    // check ray against the box, exit if the ray totally missed the box,
    if (!Test_Aligned_Box(line.Get_P0(), line.Get_DP())) return false

    // if ray starts inside the box, note that fact and bail.
    if (test.Inside) {
      res.StartBad = true
      return true
    }

    // Now, if this intersection is before any current intersection that we've found, install our intersection
    if (test.Fraction < res.Fraction) {
      res.Fraction = test.Fraction
      res.Normal.Set(0, 0, 0)
      res.Normal.setAt(test.Axis, test.Side === BOX_SIDE_NEGATIVE ? -1 : 1)
      setContactPoint(line, res)
      return true
    }
    return false
  },

  // Where is the second operand with respect to the plane?
  Overlap_Test_PlaneClass_Vector3(plane: PlaneClass, point: Vector3): CollisionMath_OverlapType {
    const delta = fround(Vector3.Dot_Product(point, plane.N) - plane.D)
    return delta > COINCIDENCE_EPSILON ? POS : delta < -COINCIDENCE_EPSILON ? NEG : ON
  },
  Overlap_Test_PlaneClass_SphereClass(plane: PlaneClass, sphere: SphereClass): CollisionMath_OverlapType {
    const dist = fround(Vector3.Dot_Product(sphere.Center, plane.N) - plane.D)
    return dist > sphere.Radius ? POS : dist < -sphere.Radius ? NEG : BOTH
  },
  Overlap_Test_PlaneClass_AABoxClass(plane: PlaneClass, box: AABoxClass): CollisionMath_OverlapType {
    get_far_extent(plane.N, box.Extent, posfarpt)
    return overlapFarPoints(plane, box.Center)
  },
  Overlap_Test_PlaneClass_OBBoxClass(plane: PlaneClass, box: OBBoxClass): CollisionMath_OverlapType {
    // rotate the plane normal into box coordinates
    Matrix3x3.Transpose_Rotate_Vector(box.Basis, plane.N, local_normal)
    get_far_extent(local_normal, box.Extent, posfarpt)
    Matrix3x3.Rotate_Vector(box.Basis, posfarpt, posfarpt)
    return overlapFarPoints(plane, box.Center)
  },

  // Where is the second operand with respect to the frustum? They do not catch all that is outside.
  Overlap_Test_FrustumClass_Vector3(frustum: FrustumClass, point: Vector3): CollisionMath_OverlapType {
    let mask = 0
    for (let i = 0; i < 6; i++) {
      const result = CollisionMath.Overlap_Test_PlaneClass_Vector3(frustum.Planes[i]!, point)
      if (result === OUTSIDE) return OUTSIDE
      mask |= result
    }
    return mask === INSIDE ? INSIDE : OVERLAPPED
  },
  Overlap_Test_FrustumClass_SphereClass(frustum: FrustumClass, sphere: SphereClass): CollisionMath_OverlapType {
    let mask = 0
    for (let i = 0; i < 6; i++) {
      const result = CollisionMath.Overlap_Test_PlaneClass_SphereClass(frustum.Planes[i]!, sphere)
      if (result === OUTSIDE) return OUTSIDE
      mask |= result
    }
    return mask === INSIDE ? INSIDE : OVERLAPPED
  },
  Overlap_Test_FrustumClass_AABoxClass(frustum: FrustumClass, box: AABoxClass): CollisionMath_OverlapType {
    let mask = 0
    for (let i = 0; i < 6; i++) {
      const result = CollisionMath.Overlap_Test_PlaneClass_AABoxClass(frustum.Planes[i]!, box)
      if (result === OUTSIDE) return OUTSIDE
      mask |= result
    }
    return mask === INSIDE ? INSIDE : OVERLAPPED
  },
  Overlap_Test_FrustumClass_OBBoxClass(frustum: FrustumClass, box: OBBoxClass): CollisionMath_OverlapType {
    let mask = 0
    for (let i = 0; i < 6; i++) {
      const result = CollisionMath.Overlap_Test_PlaneClass_OBBoxClass(frustum.Planes[i]!, box)
      if (result === OUTSIDE) return OUTSIDE
      mask |= result
    }
    return mask === INSIDE ? INSIDE : OVERLAPPED
  },
  /** planes_passed has a bit for each plane that the box is known to be inside of, so that what is in the box need not ask again. */
  Overlap_Test_FrustumClass_AABoxClass_int(frustum: FrustumClass, box: AABoxClass, planes_passed: Ref<number>): CollisionMath_OverlapType {
    let mask = 0
    for (let i = 0; i < 6; i++) {
      const plane_bit = 1 << i
      if ((planes_passed.value & plane_bit) === 0) {
        const result = CollisionMath.Overlap_Test_PlaneClass_AABoxClass(frustum.Planes[i]!, box)
        if (result === OUTSIDE) return OUTSIDE
        if (result === INSIDE) planes_passed.value |= plane_bit
        mask |= result
      } else mask |= INSIDE
    }
    return mask === INSIDE ? INSIDE : OVERLAPPED
  },
}
