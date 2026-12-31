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

// Translated to TypeScript and changed: inttest.h. AABoxIntersectionTestClass is what one gives a render object, OBBoxIntersectionTestClass the same box in the coordinate system of a mesh.

import { AABoxClass } from './aabox.ts'
import { CollisionMath } from './colmath.ts'
import type { Matrix3D } from './matrix3d.ts'
import { OBBoxClass } from './obbox.ts'
import type { TriClass } from './tri.ts'
import type { Vector3 } from './vector3.ts'

const fround = Math.fround

/** Does the box lie outside of the one with these corners? */
function Cull(box: AABoxClass, cull_min: Vector3, cull_max: Vector3): boolean {
  const { Center, Extent } = box
  if (fround(Center.X - Extent.X) > cull_max.X || fround(Center.X + Extent.X) < cull_min.X) return true
  if (fround(Center.Y - Extent.Y) > cull_max.Y || fround(Center.Y + Extent.Y) < cull_min.Y) return true
  if (fround(Center.Z - Extent.Z) > cull_max.Z || fround(Center.Z + Extent.Z) < cull_min.Z) return true
  return false
}

export class IntersectionTestClass {
  CollisionType: number
  constructor(collision_type: number) { this.CollisionType = collision_type }
}

export class AABoxIntersectionTestClass extends IntersectionTestClass {
  /** world space aabox that we want to test with */
  readonly Box: AABoxClass
  constructor(box: AABoxClass, collision_type: number) {
    super(collision_type)
    this.Box = box.clone()
  }
  Cull(cull_min: Vector3, cull_max: Vector3): boolean { return Cull(this.Box, cull_min, cull_max) }
}

export class OBBoxIntersectionTestClass extends IntersectionTestClass {
  readonly Box = new OBBoxClass()
  /** axis aligned bounding box of it */
  readonly BoundingBox = new AABoxClass()

  constructor(that: AABoxIntersectionTestClass, tm: Matrix3D) {
    super(that.CollisionType)
    tm.mulVector3(that.Box.Center, this.Box.Center)
    this.Box.Extent.set(that.Box.Extent)
    this.Box.Basis.Set_Matrix3D(tm)
    this.BoundingBox.Center.set(this.Box.Center)
    this.Box.Basis.Rotate_AABox_Extent(this.Box.Extent, this.BoundingBox.Extent)
  }
  Cull(cull_min: Vector3, cull_max: Vector3): boolean { return Cull(this.BoundingBox, cull_min, cull_max) }
  Intersect_Triangle(tri: TriClass): boolean { return CollisionMath.Intersection_Test_OBBoxClass_TriClass(this.Box, tri) }
}
