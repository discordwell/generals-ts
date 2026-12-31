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

// Translated to TypeScript and changed: aabtree.cpp and aabtree.h. The nodes lie in flat arrays, as src/formats/w3d.ts reads them from a file, and copies of a mesh share them.
// Left out is what nobody calls: boxes that are cast, rays along an axis (they ask whether a mesh contains a point), lists of the triangles in a box, and bounding boxes that are
// computed anew.

import type { W3dAABTree } from '../formats/w3d.ts'
import { TriClass, Vector3, type OBBoxIntersectionTestClass, type RayCollisionTestClass } from './all.ts'

const AABTREE_LEAF_FLAG = 0x80000000

const tri = new TriClass()
const min = new Vector3()
const max = new Vector3()

/** Of MeshGeometryClass. */
interface TreeMesh {
  Get_Vertex_Array(): Float32Array
  Get_Polygon_Array(): Uint16Array
  Get_Poly_Surface_Type(poly_index: number): number
}

/** Puts the vertices of a triangle into tri.V, which must be tri's own. */
export function Get_Triangle(loc: Float32Array, polyverts: Uint16Array, poly_index: number, tri: TriClass): void {
  for (let i = 0; i < 3; i++) {
    const at = 3 * polyverts[3 * poly_index + i]!
    tri.V[i]!.Set(loc[at]!, loc[at + 1]!, loc[at + 2]!)
  }
}

function Get_Min_Max({ Bounds }: W3dAABTree, node: number): void {
  const at = 6 * node
  min.Set(Bounds[at]!, Bounds[at + 1]!, Bounds[at + 2]!)
  max.Set(Bounds[at + 3]!, Bounds[at + 4]!, Bounds[at + 5]!)
}

function Cast_Ray_Recursive(tree: W3dAABTree, mesh: TreeMesh, node: number, raytest: RayCollisionTestClass): boolean {
  // Cull the collision test against the bounding volume of this node. If it is culled, stop descending the tree.
  Get_Min_Max(tree, node)
  if (raytest.Cull(min, max)) return false

  const front = tree.FrontOrPoly0[node]!
  const back = tree.BackOrPolyCount[node]!
  if (front >= AABTREE_LEAF_FLAG) return Cast_Ray_To_Polys(tree, mesh, front - AABTREE_LEAF_FLAG, back, raytest)
  const res = Cast_Ray_Recursive(tree, mesh, front, raytest)
  return Cast_Ray_Recursive(tree, mesh, back, raytest) || res
}
function Cast_Ray_To_Polys({ PolyIndices }: W3dAABTree, mesh: TreeMesh, poly0: number, polycount: number, raytest: RayCollisionTestClass): boolean {
  const loc = mesh.Get_Vertex_Array()
  const polyverts = mesh.Get_Polygon_Array()
  let polyhit = -1
  for (let i = poly0; i < poly0 + polycount; i++) {
    const poly_index = PolyIndices[i]!
    Get_Triangle(loc, polyverts, poly_index, tri)
    tri.Compute_Normal()
    if (raytest.Cast_To_Triangle(tri)) polyhit = poly_index
    if (raytest.Result.StartBad) return true
  }
  if (polyhit === -1) return false
  raytest.Result.SurfaceType = mesh.Get_Poly_Surface_Type(polyhit)
  return true
}

function Intersect_OBBox_Recursive(tree: W3dAABTree, mesh: TreeMesh, node: number, test: OBBoxIntersectionTestClass): boolean {
  Get_Min_Max(tree, node)
  if (test.Cull(min, max)) return false

  const front = tree.FrontOrPoly0[node]!
  const back = tree.BackOrPolyCount[node]!
  if (front < AABTREE_LEAF_FLAG) return Intersect_OBBox_Recursive(tree, mesh, front, test) || Intersect_OBBox_Recursive(tree, mesh, back, test)
  const loc = mesh.Get_Vertex_Array()
  const polyverts = mesh.Get_Polygon_Array()
  const poly0 = front - AABTREE_LEAF_FLAG
  for (let i = poly0; i < poly0 + back; i++) {
    Get_Triangle(loc, polyverts, tree.PolyIndices[i]!, tri)
    if (test.Intersect_Triangle(tri)) return true
  }
  return false
}

/** Boxes in boxes around the triangles of a mesh, so that few of them have to be looked at. */
export class AABTreeClass implements W3dAABTree {
  Bounds: Float32Array
  readonly FrontOrPoly0: Uint32Array
  readonly BackOrPolyCount: Uint32Array
  readonly PolyIndices: Uint32Array
  private readonly Mesh: TreeMesh

  /** Of a file, of an AABTreeBuilderClass or of another mesh with the same triangles. Nobody writes into the arrays. */
  constructor(that: W3dAABTree, mesh: TreeMesh) {
    this.Bounds = that.Bounds
    this.FrontOrPoly0 = that.FrontOrPoly0
    this.BackOrPolyCount = that.BackOrPolyCount
    this.PolyIndices = that.PolyIndices
    this.Mesh = mesh
  }
  /** Uniformly scale the AABTree */
  Scale(scale: number): void { this.Bounds = this.Bounds.map(bound => bound * scale) }
  Cast_Ray(raytest: RayCollisionTestClass): boolean { return Cast_Ray_Recursive(this, this.Mesh, 0, raytest) }
  Intersect_OBBox(boxtest: OBBoxIntersectionTestClass): boolean { return Intersect_OBBox_Recursive(this, this.Mesh, 0, boxtest) }
}
