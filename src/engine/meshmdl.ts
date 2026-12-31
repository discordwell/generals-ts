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

// Translated to TypeScript and changed: meshmdl.cpp, meshmdl.h, meshgeometry.cpp and meshgeometry.h, as far as the asset manager and HLodClass need them.
//
// src/formats/w3d.ts reads the file, and all models made of it share its data. Collisions, deformed skins and all that prepares drawing are not here.

import type { W3dAABTree, W3dMesh } from '../formats/w3d.ts'
import { FlagsType } from '../formats/w3d_file.ts'
import type { AABoxClass } from './aabox.ts'
import { MaterialInfoClass, VertexMaterialClass } from './matinfo.ts'
import type { SphereClass } from './sphere.ts'
import type { TextureClass } from './texture.ts'
import { Vector3 } from './vector3.ts'
import { WWMATH_EPSILON } from './wwmath.ts'

const fround = Math.fround

export class MeshModelClass {
  /** What the file holds: triangles, bones of the vertices, colours, passes. Vertices, normals, tree and flags are taken from the fields below. */
  readonly Data: W3dMesh
  private MeshName: string
  private Flags: number
  private SortLevel: number
  /** Three numbers for each vertex. Shared until somebody makes the geometry unique. */
  private Vertex: Float32Array
  private VertexNorm: Float32Array
  private readonly BoundBoxMin = new Vector3()
  private readonly BoundBoxMax = new Vector3()
  private readonly BoundSphereCenter = new Vector3()
  private BoundSphereRadius: number
  /** null if there is none, or if it has to be made anew. */
  CullTree: W3dAABTree | null
  MatInfo: MaterialInfoClass
  /** What the numbers in Data.DefMatDesc and Data.AlternateMatDesc stand for. */
  Textures: (TextureClass | null)[]
  VertexMaterials: VertexMaterialClass[]

  /** Textures are those of the file, in its order. */
  constructor(data: W3dMesh, textures: (TextureClass | null)[]) {
    const { Header } = data
    this.Data = data
    this.MeshName = data.Name
    this.Flags = data.Flags
    this.SortLevel = data.SortLevel
    this.Vertex = data.Vertex
    this.VertexNorm = data.VertexNorm
    this.BoundBoxMin.Set(Header.Min.X, Header.Min.Y, Header.Min.Z)
    this.BoundBoxMax.Set(Header.Max.X, Header.Max.Y, Header.Max.Z)
    this.BoundSphereCenter.Set(Header.SphCenter.X, Header.SphCenter.Y, Header.SphCenter.Z)
    this.BoundSphereRadius = Header.SphRadius
    this.CullTree = data.CullTree
    this.Textures = textures
    this.VertexMaterials = data.VertexMaterials.map(vmat => new VertexMaterialClass(vmat))
    this.MatInfo = new MaterialInfoClass()
    for (const vmat of this.VertexMaterials) this.MatInfo.Add_Vertex_Material(vmat)
    for (const tex of textures) if (tex) this.MatInfo.Add_Texture(tex)
  }
  /** The copy has vertex materials of its own and shares the geometry. */
  clone(): MeshModelClass {
    const copy = new MeshModelClass(this.Data, [...this.Textures])
    copy.MeshName = this.MeshName
    copy.Flags = this.Flags
    copy.SortLevel = this.SortLevel
    copy.Vertex = this.Vertex
    copy.VertexNorm = this.VertexNorm
    copy.BoundBoxMin.set(this.BoundBoxMin)
    copy.BoundBoxMax.set(this.BoundBoxMax)
    copy.BoundSphereCenter.set(this.BoundSphereCenter)
    copy.BoundSphereRadius = this.BoundSphereRadius
    copy.CullTree = this.CullTree
    copy.MatInfo = this.MatInfo.Clone()
    copy.VertexMaterials = this.VertexMaterials.map((_, i) => copy.MatInfo.Peek_Vertex_Material(i))
    return copy
  }

  Get_Name(): string { return this.MeshName }
  Set_Name(newname: string): void { this.MeshName = newname }
  Get_User_Text(): string | null { return this.Data.UserText }
  Get_W3D_Attributes(): number { return this.Data.Header.Attributes }
  Get_Flag(flag: number): number { return this.Flags & flag }
  Set_Flag(flag: number, onoff: boolean): void {
    if (onoff) this.Flags |= flag
    else this.Flags &= ~flag
  }
  Get_Sort_Level(): number { return this.SortLevel }
  Set_Sort_Level(level: number): void { this.SortLevel = (level << 24) >> 24 }
  Get_Pass_Count(): number { return this.Data.MatInfo.PassCount }
  Get_Polygon_Count(): number { return this.Data.Header.NumTris }
  Get_Vertex_Count(): number { return this.Data.Header.NumVertices }
  /** Three numbers of vertices for each triangle. */
  Get_Polygon_Array(): Uint16Array { return this.Data.Poly }
  /** X, Y and Z of each vertex, one after the other. */
  Get_Vertex_Array(): Float32Array { return this.Vertex }
  Get_Vertex_Normal_Array(): Float32Array { return this.VertexNorm }
  /** U and V of each vertex. 0 is the first array of the file; the C++ counts equal arrays once. */
  Get_UV_Array_By_Index(index: number): Float32Array {
    return this.Data.DefMatDesc.Passes.flatMap(pass => pass.Stages.flatMap(stage => stage.UV ?? []))[index] ?? new Float32Array(2 * this.Get_Vertex_Count())
  }

  Get_Bounding_Box(set_box: AABoxClass): void { set_box.Init_Min_Max(this.BoundBoxMin, this.BoundBoxMax) }
  Get_Bounding_Sphere(set_sphere: SphereClass): void { set_sphere.Init(this.BoundSphereCenter, this.BoundSphereRadius) }

  Replace_Texture(texture: TextureClass, new_texture: TextureClass): void {
    this.Textures = this.Textures.map(tex => (tex === texture ? new_texture : tex))
  }
  Make_Geometry_Unique(): void {
    this.Vertex = this.Vertex.slice()
    this.VertexNorm = this.VertexNorm.slice()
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
}
