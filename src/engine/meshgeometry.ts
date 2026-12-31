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

// Translated to TypeScript and changed: meshgeometry.cpp and meshgeometry.h.
//
// The vertices, normals and planes of a mesh lie in arrays of numbers, and nothing here makes an object for one of them. src/formats/w3d.ts reads the file. Not here is what nobody calls:
// Contains, Compute_Bounds, and the lists of triangles near a box for decals. A mesh without a tree of boxes gets none: its triangles are looked at one by one, with the same result.

import type { W3dAABTree, W3dMesh } from '../formats/w3d.ts'
import {
  AABTreeClass, CollisionMath, Get_Triangle, TriClass, VectorProcessorClass, WWMATH_EPSILON, Vector3, type AABoxClass, type HTreeClass, type OBBoxClass, type OBBoxIntersectionTestClass,
  type RayCollisionTestClass, type SphereClass,
} from './all.ts'
import { FlagsType } from '../formats/w3d_file.ts'

const fround = Math.fround

/** Memory that all meshes share for the time of a call. */
const temp = { planes: new Float32Array(4 * 1024) }
const tri = new TriClass()

export class MeshGeometryClass {
  MeshName = ''
  UserText: string | null = null
  /** Bits of FlagsType. */
  Flags = 0
  SortLevel = 0
  W3dAttributes = 0
  PolyCount = 0
  VertexCount = 0
  /** Three numbers of vertices for each triangle. */
  Poly: Uint16Array
  PolySurfaceType: Uint8Array
  /** X, Y and Z of each vertex. The arrays are shared by the copies of a mesh until somebody makes them unique. */
  Vertex: Float32Array
  VertexNorm: Float32Array
  VertexShadeIdx: Uint32Array | null
  /** The bone of each vertex of a skin. */
  VertexBoneLink: Uint16Array | null
  BoundBoxMin = new Vector3()
  BoundBoxMax = new Vector3()
  BoundSphereCenter = new Vector3()
  BoundSphereRadius = 1
  /** Shared by the copies too: nobody writes into it. */
  CullTree: W3dAABTree | null

  constructor(that: MeshGeometryClass | W3dMesh) {
    this.Poly = that.Poly
    this.PolySurfaceType = that.PolySurfaceType
    this.Vertex = that.Vertex
    this.VertexNorm = that.VertexNorm
    this.VertexShadeIdx = that.VertexShadeIdx
    this.VertexBoneLink = that.VertexBoneLink
    this.UserText = that.UserText
    this.Flags = that.Flags
    this.SortLevel = that.SortLevel
    this.CullTree = that.CullTree
    if (that instanceof MeshGeometryClass) {
      this.MeshName = that.MeshName
      this.W3dAttributes = that.W3dAttributes
      this.PolyCount = that.PolyCount
      this.VertexCount = that.VertexCount
      this.BoundBoxMin.set(that.BoundBoxMin)
      this.BoundBoxMax.set(that.BoundBoxMax)
      this.BoundSphereCenter.set(that.BoundSphereCenter)
      this.BoundSphereRadius = that.BoundSphereRadius
    } else {
      const { Attributes, NumTris, NumVertices, Min, Max, SphCenter, SphRadius } = that.Header
      this.MeshName = that.Name
      this.W3dAttributes = Attributes
      this.PolyCount = NumTris
      this.VertexCount = NumVertices
      this.BoundBoxMin.Set(Min.X, Min.Y, Min.Z)
      this.BoundBoxMax.Set(Max.X, Max.Y, Max.Z)
      this.BoundSphereCenter.Set(SphCenter.X, SphCenter.Y, SphCenter.Z)
      this.BoundSphereRadius = SphRadius
    }
  }

  Get_Name(): string { return this.MeshName }
  Set_Name(newname: string): void { this.MeshName = newname }
  Get_User_Text(): string | null { return this.UserText }
  Get_Flag(flag: number): number { return this.Flags & flag }
  Set_Flag(flag: number, onoff: boolean): void {
    if (onoff) this.Flags |= flag
    else this.Flags &= ~flag
  }
  Get_Sort_Level(): number { return this.SortLevel }
  Set_Sort_Level(level: number): void { this.SortLevel = (level << 24) >> 24 }
  Get_Polygon_Count(): number { return this.PolyCount }
  Get_Vertex_Count(): number { return this.VertexCount }
  /** Three numbers of vertices for each triangle. */
  Get_Polygon_Array(): Uint16Array { return this.Poly }
  Get_Poly_Surface_Type(poly_index: number): number { return this.PolySurfaceType[poly_index]! }
  /** X, Y and Z of each vertex, one after the other. */
  Get_Vertex_Array(): Float32Array { return this.Vertex }
  Get_Vertex_Normal_Array(): Float32Array {
    if (this.Get_Flag(FlagsType.DIRTY_VNORMALS)) this.Compute_Vertex_Normals(this.VertexNorm)
    return this.VertexNorm
  }
  /** Normal and negative distance of each triangle. All meshes share the array: it is good until the next call. */
  Get_Plane_Array(): Float32Array {
    if (temp.planes.length < 4 * this.PolyCount) temp.planes = new Float32Array(4 * this.PolyCount)
    this.Compute_Plane_Equations(temp.planes)
    return temp.planes
  }
  Get_Vertex_Bone_Links(): Uint16Array | null { return this.VertexBoneLink }
  Get_Bounding_Box(set_box: AABoxClass): void { set_box.Init_Min_Max(this.BoundBoxMin, this.BoundBoxMax) }
  Get_Bounding_Sphere(set_sphere: SphereClass): void { set_sphere.Init(this.BoundSphereCenter, this.BoundSphereRadius) }
  Has_Cull_Tree(): boolean { return this.CullTree !== null }

  Compute_Plane_Equations(peq: Float32Array): void {
    const { Poly, Vertex, PolyCount } = this
    for (let pidx = 0; pidx < PolyCount; pidx++) {
      const p0 = 3 * Poly[3 * pidx]!
      const p1 = 3 * Poly[3 * pidx + 1]!
      const p2 = 3 * Poly[3 * pidx + 2]!
      const x = Vertex[p0]!, y = Vertex[p0 + 1]!, z = Vertex[p0 + 2]!
      const ax = Vertex[p1]! - x, ay = Vertex[p1 + 1]! - y, az = Vertex[p1 + 2]! - z
      const bx = Vertex[p2]! - x, by = Vertex[p2 + 1]! - y, bz = Vertex[p2 + 2]! - z
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx
      const len2 = nx * nx + ny * ny + nz * nz
      if (len2 !== 0) {
        const oolen = 1 / Math.sqrt(len2)
        nx *= oolen
        ny *= oolen
        nz *= oolen
      }
      peq[4 * pidx] = nx
      peq[4 * pidx + 1] = ny
      peq[4 * pidx + 2] = nz
      peq[4 * pidx + 3] = -(x * nx + y * ny + z * nz)
    }
    this.Set_Flag(FlagsType.DIRTY_PLANES, false)
  }
  /** Smooths over the triangles that meet in a vertex, or in the vertex that the shade indices give for it. */
  Compute_Vertex_Normals(vnorm: Float32Array): void {
    const { Poly, PolyCount, VertexCount, VertexShadeIdx } = this
    if (PolyCount === 0 || VertexCount === 0) return
    const peq = this.Get_Plane_Array()
    vnorm.fill(0)
    for (let i = 0; i < 3 * PolyCount; i++) {
      const vidx = Poly[i]!
      const to = 3 * (VertexShadeIdx ? VertexShadeIdx[vidx]! : vidx)
      const plane = 4 * Math.trunc(i / 3)
      for (let axis = 0; axis < 3; axis++) vnorm[to + axis]! += peq[plane + axis]!
    }
    if (VertexShadeIdx) VertexShadeIdx.forEach((from, vidx) => { if (from !== vidx) vnorm.copyWithin(3 * vidx, 3 * from, 3 * from + 3) })
    VectorProcessorClass.Normalize(vnorm, VertexCount)
    this.Set_Flag(FlagsType.DIRTY_VNORMALS, false)
  }

  /** Changes the vertices in place: make the geometry unique before. */
  Scale(sc: Vector3): void {
    for (let i = 0; i < this.Vertex.length; i += 3) {
      this.Vertex[i]! *= sc.X
      this.Vertex[i + 1]! *= sc.Y
      this.Vertex[i + 2]! *= sc.Z
    }
    this.BoundBoxMin.Scale(sc)
    this.BoundBoxMax.Scale(sc)
    this.BoundSphereCenter.Scale(sc)
    this.BoundSphereRadius = fround(this.BoundSphereRadius * Math.max(sc.X, sc.Y, sc.Z))

    // If scaling uniformly normals are OK:
    if (sc.X !== sc.Y || sc.Y !== sc.Z) this.Set_Flag(FlagsType.DIRTY_VNORMALS, true)
    this.Set_Flag(FlagsType.DIRTY_PLANES, true)

    // If the scale is uniform, we can scale the cull tree. Otherwise it is invalid.
    if (this.CullTree) {
      const uniform = Math.abs(fround(sc.X - sc.Y)) < WWMATH_EPSILON && Math.abs(fround(sc.X - sc.Z)) < WWMATH_EPSILON
      this.CullTree = uniform ? { ...this.CullTree, Bounds: this.CullTree.Bounds.map(bound => bound * sc.X) } : null
    }
  }

  /** The vertices of a skin where its bones have carried them, in the space of the world. */
  get_deformed_vertices(dst_vert: Float32Array, dst_norm: Float32Array | null, htree: HTreeClass): void {
    const { Vertex, VertexNorm, VertexCount } = this
    const bonelink = this.VertexBoneLink!
    for (let vi = 0; vi < VertexCount;) {
      // Vertices of one bone follow each other
      const idx = bonelink[vi]!
      let cnt = vi + 1
      while (cnt < VertexCount && bonelink[cnt] === idx) cnt++
      const tm = htree.Get_Transform(idx)
      VectorProcessorClass.Transform(dst_vert, Vertex, tm, vi, cnt - vi)
      if (dst_norm) VectorProcessorClass.Rotate(dst_norm, VertexNorm, tm, vi, cnt - vi)
      vi = cnt
    }
  }

  /** Adds the triangles to apt that touch the box and are turned against viewdir. */
  Generate_Rigid_APT(local_box: OBBoxClass, viewdir: Vector3, apt: number[]): void {
    const { Poly, PolyCount, Vertex } = this
    const norms = this.Get_Plane_Array()
    for (let poly_counter = 0; poly_counter < PolyCount; poly_counter++) {
      const plane = 4 * poly_counter
      tri.N.Set(norms[plane]!, norms[plane + 1]!, norms[plane + 2]!)
      if (Vector3.Dot_Product(tri.N, viewdir) >= 0) continue
      Get_Triangle(Vertex, Poly, poly_counter, tri)
      if (CollisionMath.Intersection_Test_OBBoxClass_TriClass(local_box, tri)) apt.push(poly_counter)
    }
  }

  Cast_Ray(raytest: RayCollisionTestClass): boolean {
    if (this.CullTree) return AABTreeClass.Cast_Ray(this.CullTree, this, raytest)
    let polyhit = -1
    for (let srtri = 0; srtri < this.PolyCount; srtri++) {
      Get_Triangle(this.Vertex, this.Poly, srtri, tri)
      tri.Compute_Normal()
      if (raytest.Cast_To_Triangle(tri)) polyhit = srtri
      if (raytest.Result.StartBad) return true
    }
    if (polyhit === -1) return false
    raytest.Result.SurfaceType = this.Get_Poly_Surface_Type(polyhit)
    return true
  }
  Intersect_OBBox(boxtest: OBBoxIntersectionTestClass): boolean {
    if (this.CullTree) return AABTreeClass.Intersect_OBBox(this.CullTree, this, boxtest)
    for (let srtri = 0; srtri < this.PolyCount; srtri++) {
      Get_Triangle(this.Vertex, this.Poly, srtri, tri)
      if (boxtest.Intersect_Triangle(tri)) return true
    }
    return false
  }
}
