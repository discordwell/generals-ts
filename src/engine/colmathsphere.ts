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

// Translated to TypeScript and changed: colmathsphere.cpp, where a sphere is with respect to another one. Nobody calls the rest.

import { CollisionMath_OverlapType } from './enums.ts'
import type { SphereClass } from './sphere.ts'
import { Vector3 } from './vector3.ts'

const fround = Math.fround
const COINCIDENCE_EPSILON = fround(0.000001)
const distance = new Vector3()

/** For CollisionMath. */
export const colmathsphere = {
  Overlap_Test_SphereClass_SphereClass(sphere: SphereClass, sphere2: SphereClass): CollisionMath_OverlapType {
    const radius = fround(sphere.Radius + sphere2.Radius)
    Vector3.Subtract(sphere2.Center, sphere.Center, distance)
    const dist2 = distance.Length2()
    if (dist2 === 0 && sphere.Radius === sphere2.Radius) return CollisionMath_OverlapType.OVERLAPPED
    if (dist2 <= fround(fround(radius * radius) - COINCIDENCE_EPSILON)) return CollisionMath_OverlapType.INSIDE
    return CollisionMath_OverlapType.OUTSIDE
  },
}
