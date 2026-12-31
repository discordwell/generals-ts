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

// Translated to TypeScript and changed: colmathplane.cpp and colmathplane.h, without lines and triangles, which nobody holds against a plane.

import type { AABoxClass } from './aabox.ts'
import { CollisionMath_OverlapType } from './enums.ts'
import { Matrix3x3 } from './matrix3.ts'
import type { OBBoxClass } from './obbox.ts'
import type { PlaneClass } from './plane.ts'
import type { SphereClass } from './sphere.ts'
import { Vector3 } from './vector3.ts'
import { WWMath } from './wwmath.ts'

const fround = Math.fround
const COINCIDENCE_EPSILON = fround(0.000001)
const { POS, NEG, ON, BOTH } = CollisionMath_OverlapType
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
  if (colmathplane.Overlap_Test_PlaneClass_Vector3(plane, negfarpt) === POS) return POS
  if (colmathplane.Overlap_Test_PlaneClass_Vector3(plane, posfarpt) === NEG) return NEG
  return BOTH
}

/** For CollisionMath: where is the second with respect to the plane? */
export const colmathplane = {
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
}
