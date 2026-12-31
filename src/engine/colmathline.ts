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

// Translated to TypeScript and changed: colmathline.cpp. Lines meet triangles and boxes; nobody casts them at spheres or planes.

import type { AABoxClass } from './aabox.ts'
import type { CastResultStruct } from './castres.ts'
import type { LineSegClass } from './lineseg.ts'
import { Matrix3x3 } from './matrix3.ts'
import type { OBBoxClass } from './obbox.ts'
import type { TriClass } from './tri.ts'
import { Vector3 } from './vector3.ts'

const fround = Math.fround

/** ContactPoint = P0 + Fraction * DP */
function setContactPoint(line: LineSegClass, res: CastResultStruct): void {
  if (res.ComputeContactPoint) line.Compute_Point(res.Fraction, res.ContactPoint)
}
/** In the original the point stays as it was when a line starts inside a box. */
function startsInside(line: LineSegClass, res: CastResultStruct): true {
  res.StartBad = true
  if (res.ComputeContactPoint) res.ContactPoint.set(line.Get_P0())
  return true
}
const ipoint = new Vector3()
const localP0 = new Vector3()
const localDP = new Vector3()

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

/** For CollisionMath. Each function changes the result only if it finds something nearer than what stands there. */
export const colmathline = {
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
    line.Compute_Point(t, ipoint)
    if (!tri.Contains_Point(ipoint)) return false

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
    if (test.Inside) return startsInside(line, res)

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

  Collide_LineSegClass_OBBoxClass(line: LineSegClass, box: OBBoxClass, res: CastResultStruct): boolean {
    Vector3.Subtract(box.Center, box.Extent, test.Min)
    Vector3.Add(box.Center, box.Extent, test.Max)
    Vector3.Subtract(line.Get_P0(), box.Center, localP0)
    Matrix3x3.Transpose_Rotate_Vector(box.Basis, localP0, localP0)
    localP0.plusEquals(box.Center)
    Matrix3x3.Transpose_Rotate_Vector(box.Basis, line.Get_DP(), localDP)

    // check ray against the box, exit if the ray totally missed the box,
    if (!Test_Aligned_Box(localP0, localDP)) return false

    // if ray starts inside the box, don't collide
    if (test.Inside) return startsInside(line, res)

    // Now, if this intersection is before any current intersection that we've found, install our intersection
    if (test.Fraction < res.Fraction) {
      res.Fraction = test.Fraction
      const { Basis } = box
      res.Normal.Set(Basis.at(0, test.Axis), Basis.at(1, test.Axis), Basis.at(2, test.Axis))
      if (test.Side === BOX_SIDE_NEGATIVE) res.Normal.timesEquals(-1)
      setContactPoint(line, res)
      return true
    }
    return false
  },
}
