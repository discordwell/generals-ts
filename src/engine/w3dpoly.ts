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

// Translated to TypeScript and changed: W3DPoly.h and W3DPoly.cpp.

import { type PlaneClass, Vector3, ref } from './all.ts'

const alpha = ref(0)

/** Clips a polygon to a plane, for polygons that are clipped by hand to the frustum or other geometry. */
export class ClipPolyClass {
  /** Only the first of them are the polygon: Count says how many. The others wait for the next one, so that no garbage arises. */
  readonly Verts: Vector3[] = []
  Count: number = 0

  /** Delete all vertices in polygon */
  Reset(): void { this.Count = 0 }

  /** Add a new vertex to polygon */
  Add_Vertex(point: Vector3): void { this.next().set(point) }

  private next(): Vector3 { return (this.Verts[this.Count++] ??= new Vector3()) }

  /** Clip polygon to given plane, returning new polygon in dest. */
  Clip(plane: PlaneClass, dest: ClipPolyClass): void {
    dest.Reset()

    const { Verts } = this
    const vcount = this.Count
    if (vcount <= 2) return

    // perform clipping
    let iprev = vcount - 1
    let prev_point_in_front = !(Vector3.Dot_Product(Verts[iprev]!, plane.N) > plane.D) // Note, plane normal is outward so we invert this test
    for (let i = 0; i < vcount; i++) {
      const prev = Verts[iprev]!
      const cur = Verts[i]!
      const cur_point_in_front = !(Vector3.Dot_Product(cur, plane.N) > plane.D)
      if (prev_point_in_front !== cur_point_in_front) {
        // The segment goes from one halfspace into the other. Compute the intersection and emit the point.
        plane.Compute_Intersection(prev, cur, alpha)
        Vector3.Lerp(prev, cur, alpha.value, dest.next())
      }
      if (cur_point_in_front) dest.Add_Vertex(cur)

      prev_point_in_front = cur_point_in_front
      iprev = i
    }
  }
}
