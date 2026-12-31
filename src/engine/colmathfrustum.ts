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

// Translated to TypeScript and changed: colmathfrustum.cpp and colmathfrustum.h, as far as somebody calls them.

import type { AABoxClass } from './aabox.ts'
import { colmathplane } from './colmathplane.ts'
import { CollisionMath_OverlapType } from './enums.ts'
import type { FrustumClass } from './frustum.ts'
import type { OBBoxClass } from './obbox.ts'
import type { Ref } from './ref.ts'
import type { SphereClass } from './sphere.ts'
import type { Vector3 } from './vector3.ts'

const { OUTSIDE, INSIDE, OVERLAPPED } = CollisionMath_OverlapType

/** For CollisionMath: where is the second with respect to the frustum? The tests do not catch all that is outside. */
export const colmathfrustum = {
  Overlap_Test_FrustumClass_Vector3(frustum: FrustumClass, point: Vector3): CollisionMath_OverlapType {
    let mask = 0
    for (let i = 0; i < 6; i++) {
      const result = colmathplane.Overlap_Test_PlaneClass_Vector3(frustum.Planes[i]!, point)
      if (result === OUTSIDE) return OUTSIDE
      mask |= result
    }
    return mask === INSIDE ? INSIDE : OVERLAPPED
  },
  Overlap_Test_FrustumClass_SphereClass(frustum: FrustumClass, sphere: SphereClass): CollisionMath_OverlapType {
    let mask = 0
    for (let i = 0; i < 6; i++) {
      const result = colmathplane.Overlap_Test_PlaneClass_SphereClass(frustum.Planes[i]!, sphere)
      if (result === OUTSIDE) return OUTSIDE
      mask |= result
    }
    return mask === INSIDE ? INSIDE : OVERLAPPED
  },
  Overlap_Test_FrustumClass_AABoxClass(frustum: FrustumClass, box: AABoxClass): CollisionMath_OverlapType {
    let mask = 0
    for (let i = 0; i < 6; i++) {
      const result = colmathplane.Overlap_Test_PlaneClass_AABoxClass(frustum.Planes[i]!, box)
      if (result === OUTSIDE) return OUTSIDE
      mask |= result
    }
    return mask === INSIDE ? INSIDE : OVERLAPPED
  },
  Overlap_Test_FrustumClass_OBBoxClass(frustum: FrustumClass, box: OBBoxClass): CollisionMath_OverlapType {
    let mask = 0
    for (let i = 0; i < 6; i++) {
      const result = colmathplane.Overlap_Test_PlaneClass_OBBoxClass(frustum.Planes[i]!, box)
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
        const result = colmathplane.Overlap_Test_PlaneClass_AABoxClass(frustum.Planes[i]!, box)
        if (result === OUTSIDE) return OUTSIDE
        if (result === INSIDE) planes_passed.value |= plane_bit
        mask |= result
      } else mask |= INSIDE
    }
    return mask === INSIDE ? INSIDE : OVERLAPPED
  },
}
