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

// Translated to TypeScript and changed: matinfo.cpp and matinfo.h (MaterialInfoClass), and of vertmaterial.cpp and mapper.h what the game changes in a material.

import type { W3dVertexMaterial } from '../formats/w3d.ts'
import { W3DVERTMAT_STAGE0_MAPPING_LINEAR_OFFSET, W3DVERTMAT_STAGE0_MAPPING_MASK } from '../formats/w3d_file.ts'
import { toLower } from './asciistring.ts'
import type { TextureClass } from './texture.ts'
import { Vector2 } from './vector2.ts'
import { Vector3 } from './vector3.ts'

const fround = Math.fround
const VertexMaterialFile = { unique: 1 }

/** Moves a texture over the mesh. */
export class LinearOffsetTextureMapperClass {
  /** Amount to increase offset each millisec, once the game has set it. Until then the arguments in the file count. */
  UVOffsetDeltaPerMS: Vector2 | null = null

  clone(): LinearOffsetTextureMapperClass {
    const copy = new LinearOffsetTextureMapperClass()
    copy.UVOffsetDeltaPerMS = this.UVOffsetDeltaPerMS && new Vector2(this.UVOffsetDeltaPerMS.X, this.UVOffsetDeltaPerMS.Y)
    return copy
  }
  /** TextureMapperClass::MAPPER_ID_LINEAR_OFFSET */
  Mapper_ID(): number { return 1 }
  Set_UV_Offset_Delta(per_sec: Vector2): void {
    this.UVOffsetDeltaPerMS = new Vector2(fround(per_sec.X * fround(-0.001)), fround(per_sec.Y * fround(-0.001)))
  }
}

/** How the surface of a mesh reflects light. Of what the file says only Ambient and Diffuse are ever changed; all else stays in Data. */
export class VertexMaterialClass {
  readonly Data: W3dVertexMaterial
  private readonly Ambient = new Vector3()
  private readonly Diffuse = new Vector3()
  /** Materials with other numbers are never drawn as one, even if they look the same. */
  private UniqueID = 0
  private Mapper: LinearOffsetTextureMapperClass | null

  constructor(data: W3dVertexMaterial) {
    this.Data = data
    this.Mapper = (data.Info.Attributes & W3DVERTMAT_STAGE0_MAPPING_MASK) === W3DVERTMAT_STAGE0_MAPPING_LINEAR_OFFSET ? new LinearOffsetTextureMapperClass() : null
    const { Ambient, Diffuse } = data.Info
    this.Ambient.Set(fround(Ambient.R / 255), fround(Ambient.G / 255), fround(Ambient.B / 255))
    this.Diffuse.Set(fround(Diffuse.R / 255), fround(Diffuse.G / 255), fround(Diffuse.B / 255))
  }
  clone(): VertexMaterialClass {
    const copy = new VertexMaterialClass(this.Data)
    copy.Ambient.set(this.Ambient)
    copy.Diffuse.set(this.Diffuse)
    copy.UniqueID = this.UniqueID
    copy.Mapper = this.Mapper && this.Mapper.clone()
    return copy
  }
  Get_Name(): string { return this.Data.Name ?? '' }
  Get_Ambient(set_color: Vector3): void { set_color.set(this.Ambient) }
  Get_Diffuse(set_color: Vector3): void { set_color.set(this.Diffuse) }
  Set_Ambient(color: Vector3): void { this.Ambient.set(color) }
  Set_Diffuse(color: Vector3): void { this.Diffuse.set(color) }
  Make_Unique(): void { this.UniqueID = VertexMaterialFile.unique++ }
  Get_Unique_ID(): number { return this.UniqueID }
  /** The mapper of the first stage. Only a LinearOffsetTextureMapperClass is made: the others are for drawing alone. */
  Peek_Mapper(): LinearOffsetTextureMapperClass | null { return this.Mapper }
}

/** All materials and textures of a mesh, each once. */
export class MaterialInfoClass {
  private VertexMaterials: VertexMaterialClass[] = []
  private Textures: TextureClass[] = []

  /** The copy has materials of its own and shares the textures. */
  Clone(): MaterialInfoClass {
    const copy = new MaterialInfoClass()
    copy.VertexMaterials = this.VertexMaterials.map(vmat => vmat.clone())
    copy.Textures = [...this.Textures]
    return copy
  }
  Vertex_Material_Count(): number { return this.VertexMaterials.length }
  Texture_Count(): number { return this.Textures.length }
  Add_Vertex_Material(vmat: VertexMaterialClass): number { return this.VertexMaterials.push(vmat) - 1 }
  Add_Texture(tex: TextureClass): number { return this.Textures.push(tex) - 1 }
  Get_Vertex_Material_Index(name: string): number { return this.VertexMaterials.findIndex(vmat => toLower(vmat.Get_Name()) === toLower(name)) }
  Get_Texture_Index(name: string): number { return this.Textures.findIndex(tex => toLower(tex.Get_Texture_Name()) === toLower(name)) }
  Peek_Vertex_Material(index: number): VertexMaterialClass { return this.VertexMaterials[index]! }
  Peek_Texture(index: number): TextureClass { return this.Textures[index]! }
  Replace_Texture(index: number, newTexture: TextureClass): void { this.Textures[index] = newTexture }
}
