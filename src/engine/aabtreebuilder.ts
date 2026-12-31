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

// Translated to TypeScript and changed: aabtreebuilder.cpp and aabtreebuilder.h, for meshes whose files have no tree, which are most, or which were scaled by different numbers along the axes.
//
// The C++ tries fifty random planes for each box and takes the one that gives the smallest boxes. Here the triangles are parted at the mean of their centers, along the longest side: that takes
// a fifth of the time, so that a tree can be made when it is first asked for, and which triangles a ray meets does not depend on the tree.

import type { W3dAABTree } from '../formats/w3d.ts'
import { WWMATH_FLOAT_MAX } from './wwmath.ts'

const MIN_POLYS_PER_NODE = 4
const AABTREE_LEAF_FLAG = 0x80000000

export class AABTreeBuilderClass {
  /** Three for each triangle, and three for each vertex. */
  private declare readonly Polys: Uint16Array
  private declare readonly Verts: Float32Array
  private declare readonly PolyIndices: Uint32Array
  private readonly Bounds: number[] = []
  private readonly FrontOrPoly0: number[] = []
  private readonly BackOrPolyCount: number[] = []

  constructor(polys: Uint16Array, verts: Float32Array) {
    this.Polys = polys
    this.Verts = verts
    this.PolyIndices = Uint32Array.from({ length: polys.length / 3 }, (_, i) => i)
  }
  Build_AABTree(): W3dAABTree {
    this.Build_Tree(0, this.PolyIndices.length)
    return {
      Bounds: new Float32Array(this.Bounds), FrontOrPoly0: new Uint32Array(this.FrontOrPoly0), BackOrPolyCount: new Uint32Array(this.BackOrPolyCount), PolyIndices: this.PolyIndices,
    }
  }

  /** Three times the center of a triangle. */
  private center(poly_index: number, axis: number): number {
    const { Polys, Verts } = this
    const at = 3 * poly_index
    return Verts[3 * Polys[at]! + axis]! + Verts[3 * Polys[at + 1]! + axis]! + Verts[3 * Polys[at + 2]! + axis]!
  }

  /** Makes a node of the triangles PolyIndices[first] to PolyIndices[last - 1] and returns its number. */
  private Build_Tree(first: number, last: number): number {
    const { Polys, Verts, PolyIndices } = this
    const min = [WWMATH_FLOAT_MAX, WWMATH_FLOAT_MAX, WWMATH_FLOAT_MAX]
    const max = [-WWMATH_FLOAT_MAX, -WWMATH_FLOAT_MAX, -WWMATH_FLOAT_MAX]
    for (let i = first; i < last; i++) {
      for (let corner = 0; corner < 3; corner++) {
        const vertex = 3 * Polys[3 * PolyIndices[i]! + corner]!
        for (let axis = 0; axis < 3; axis++) {
          const value = Verts[vertex + axis]!
          if (value < min[axis]!) min[axis] = value
          if (value > max[axis]!) max[axis] = value
        }
      }
    }
    const node = this.FrontOrPoly0.length
    this.Bounds.push(...min, ...max)
    this.FrontOrPoly0.push(first + AABTREE_LEAF_FLAG)
    this.BackOrPolyCount.push(last - first)
    if (last - first <= MIN_POLYS_PER_NODE) return node

    let axis = 0
    for (let i = 1; i < 3; i++) if (max[i]! - min[i]! > max[axis]! - min[axis]!) axis = i
    let sum = 0
    for (let i = first; i < last; i++) sum += this.center(PolyIndices[i]!, axis)
    const plane = sum / (last - first)
    let middle = first
    for (let i = first; i < last; i++) {
      const poly_index = PolyIndices[i]!
      if (this.center(poly_index, axis) >= plane) continue
      PolyIndices[i] = PolyIndices[middle]!
      PolyIndices[middle++] = poly_index
    }
    // All in one place: they stay together.
    if (middle === first || middle === last) return node
    this.FrontOrPoly0[node] = this.Build_Tree(first, middle)
    this.BackOrPolyCount[node] = this.Build_Tree(middle, last)
    return node
  }
}
