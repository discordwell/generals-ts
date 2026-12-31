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

// Translated to TypeScript and changed: coltest.h. Only lines are cast. Moving boxes are left out, because nobody calls them.

import type { AABoxClass } from './aabox.ts'
import type { CastResultStruct } from './castres.ts'
import { CollisionMath } from './colmath.ts'
import { COLL_TYPE_0, CollisionMath_OverlapType } from './enums.ts'
import { LineSegClass } from './lineseg.ts'
import type { Matrix3D } from './matrix3d.ts'
import type { RenderObjClass } from './rendobj.ts'
import type { TriClass } from './tri.ts'
import type { Vector3 } from './vector3.ts'

/** A line that looks for the first object it meets. The class for lines alone: boxes that move are cast by nobody, so CollisionTestClass is one with it. */
export class RayCollisionTestClass {
  readonly Ray = new LineSegClass()
  /** The caller's own. */
  Result: CastResultStruct
  CollisionType: number
  CollidedRenderObj: RenderObjClass | null = null
  CheckTranslucent: boolean
  CheckHidden: boolean

  constructor(ray: LineSegClass, res: CastResultStruct, collision_type?: number, check_translucent?: boolean, check_hidden?: boolean)
  /** The same test in another coordinate system, with the same result. */
  constructor(raytest: RayCollisionTestClass, tm: Matrix3D)
  constructor(from: LineSegClass | RayCollisionTestClass, res: CastResultStruct | Matrix3D, collision_type: number = COLL_TYPE_0, check_translucent = false, check_hidden = false) {
    if (from instanceof RayCollisionTestClass) {
      this.Ray.Set_LineSegClass_Matrix3D(from.Ray, res as Matrix3D)
      this.Result = from.Result
      this.CollisionType = from.CollisionType
      this.CollidedRenderObj = from.CollidedRenderObj
      this.CheckTranslucent = from.CheckTranslucent
      this.CheckHidden = from.CheckHidden
    } else {
      this.Ray.set(from)
      this.Result = res as CastResultStruct
      this.CollisionType = collision_type
      this.CheckTranslucent = check_translucent
      this.CheckHidden = check_hidden
    }
  }

  Cull(min: Vector3, max: Vector3): boolean { return CollisionMath.Overlap_Test_Vector3_Vector3_LineSegClass(min, max, this.Ray) === CollisionMath_OverlapType.POS }
  Cull_AABoxClass(box: AABoxClass): boolean { return CollisionMath.Overlap_Test_AABoxClass_LineSegClass(box, this.Ray) === CollisionMath_OverlapType.POS }
  Cast_To_Triangle(tri: TriClass): boolean { return CollisionMath.Collide_LineSegClass_TriClass(this.Ray, tri, this.Result) }
}
