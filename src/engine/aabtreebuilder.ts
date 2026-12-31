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

// Translated to TypeScript and changed: aabtreebuilder.cpp and aabtreebuilder.h. The tree is written at once as a W3dAABTree.

import type { W3dAABTree } from '../formats/w3d.ts'
import { WWMATH_EPSILON, WWMATH_FLOAT_MAX } from './wwmath.ts'

const fround = Math.fround
const MIN_POLYS_PER_NODE = 4
const SMALL_VERTEX = -100000
const BIG_VERTEX = 100000
const NUM_TRYS = 50
const COINCIDENCE_EPSILON = fround(0.001)
const AABTREE_LEAF_FLAG = 0x80000000

/** Min and max of the triangles behind a plane and of those in front of it. */
const back = new Float32Array(6)
const front = new Float32Array(6)

let seed = 1
/** rand() of the C library, as Microsoft's has it. The simulation has nothing to do with it. */
function rand(): number {
  seed = (Math.imul(seed, 214013) + 2531011) | 0
  return (seed >> 16) & 0x7fff
}

/** Makes the tree of boxes for a mesh whose file has none, or which was scaled by different numbers along the axes. */
export class AABTreeBuilderClass {
  /** Three for each triangle, and three for each vertex. */
  private Polys = new Uint16Array(0)
  private Verts = new Float32Array(0)
  private readonly Bounds: number[] = []
  private readonly FrontOrPoly0: number[] = []
  private readonly BackOrPolyCount: number[] = []
  private readonly PolyIndices: number[] = []

  Build_AABTree(polycount: number, polys: Uint16Array, verts: Float32Array): W3dAABTree {
    this.Polys = polys
    this.Verts = verts
    this.Build_Tree(Array.from({ length: polycount }, (_, i) => i))
    return {
      Bounds: new Float32Array(this.Bounds), FrontOrPoly0: new Uint32Array(this.FrontOrPoly0), BackOrPolyCount: new Uint32Array(this.BackOrPolyCount),
      PolyIndices: new Uint32Array(this.PolyIndices),
    }
  }

  /** Returns the number of the new node. A node stands before its children, and the front one with all of its own before the back one. */
  private Build_Tree(polyindices: readonly number[]): number {
    const index = this.FrontOrPoly0.length
    back.fill(WWMATH_FLOAT_MAX, 0, 3).fill(-WWMATH_FLOAT_MAX, 3)
    for (const poly_index of polyindices) this.Update_Min_Max(poly_index, back)
    this.Bounds.push(...back)
    this.FrontOrPoly0.push(0)
    this.BackOrPolyCount.push(0)

    // If there are only a few polys left, or no plane separates any, they stay in this node.
    const plane = polyindices.length > MIN_POLYS_PER_NODE ? this.Select_Splitting_Plane(polyindices) : null
    if (plane) {
      const { axis, dist } = plane
      this.FrontOrPoly0[index] = this.Build_Tree(polyindices.filter(i => !this.Is_Behind(axis, dist, i)))
      this.BackOrPolyCount[index] = this.Build_Tree(polyindices.filter(i => this.Is_Behind(axis, dist, i)))
    } else {
      this.FrontOrPoly0[index] = this.PolyIndices.length + AABTREE_LEAF_FLAG
      this.BackOrPolyCount[index] = polyindices.length
      this.PolyIndices.push(...polyindices)
    }
    return index
  }

  /** Try putting axis-aligned planes through some random vertices */
  private Select_Splitting_Plane(polyindices: readonly number[]): { axis: number; dist: number } | null {
    const polycount = polyindices.length
    let cost = WWMATH_FLOAT_MAX
    let best = null
    for (let trys = 0; trys < Math.min(NUM_TRYS, polycount); trys++) {
      const poly_index = polyindices[rand() % polycount]!
      const vert_index = rand() % 3
      const axis = rand() % 3
      const dist = this.Verts[3 * this.Polys[3 * poly_index + vert_index]! + axis]!
      const considered = this.Compute_Plane_Score(polyindices, axis, dist)
      if (considered < cost) {
        cost = considered
        best = { axis, dist }
      }
    }
    return best
  }

  /** The score of a splitting plane is based on the volumes of the resulting two children and the number of polys in each. */
  private Compute_Plane_Score(polyindices: readonly number[], axis: number, dist: number): number {
    back.fill(BIG_VERTEX, 0, 3).fill(SMALL_VERTEX, 3)
    front.set(back)
    let BackCount = 0
    for (const poly_index of polyindices) {
      const behind = this.Is_Behind(axis, dist, poly_index)
      if (behind) BackCount++
      this.Update_Min_Max(poly_index, behind ? back : front)
    }
    const FrontCount = polyindices.length - BackCount
    if (FrontCount === 0 || BackCount === 0) return WWMATH_FLOAT_MAX

    // Inflate the box a tiny amount so that we never get volumes of zero! The C++ forgets the one in front.
    for (let i = 0; i < 3; i++) {
      back[i]! -= WWMATH_EPSILON
      back[i + 3]! += WWMATH_EPSILON
    }
    const volume = (box: Float32Array): number => fround(fround(fround(box[3]! - box[0]!) * fround(box[4]! - box[1]!)) * fround(box[5]! - box[2]!))
    return fround(fround(volume(front) * FrontCount) + fround(volume(back) * BackCount))
  }

  /** A triangle on the plane or on both sides of it counts as in front. */
  private Is_Behind(axis: number, dist: number, poly_index: number): boolean {
    let neg = false
    for (let vi = 0; vi < 3; vi++) {
      const delta = fround(this.Verts[3 * this.Polys[3 * poly_index + vi]! + axis]! - dist)
      if (delta > COINCIDENCE_EPSILON) return false
      if (delta < -COINCIDENCE_EPSILON) neg = true
    }
    return neg
  }

  private Update_Min_Max(poly_index: number, box: Float32Array): void {
    for (let vi = 0; vi < 3; vi++) {
      const at = 3 * this.Polys[3 * poly_index + vi]!
      for (let axis = 0; axis < 3; axis++) {
        const value = this.Verts[at + axis]!
        if (value < box[axis]!) box[axis] = value
        if (value > box[axis + 3]!) box[axis + 3] = value
      }
    }
  }
}
