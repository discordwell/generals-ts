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

import { RefCountClass } from './refcount.ts'
import { CRC, Matrix4x4, type Ref, TextureMapperClass, blank, untranslated } from './all.ts'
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

  // Not translated yet.
  CurrentUVOffset: Vector2 = blank(() => new Vector2())
  LastUsedSyncTime: number = 0
  StartingUVOffset: Vector2 = blank(() => new Vector2())
  ClampFix: boolean = false
  glueEnforcer(): number { return untranslated('LinearOffsetTextureMapperClass::glueEnforcer') }
  Clone(): TextureMapperClass | null { return untranslated('LinearOffsetTextureMapperClass::Clone') }
  Is_Time_Variant(): boolean { return untranslated('LinearOffsetTextureMapperClass::Is_Time_Variant') }
  Reset(): void { return untranslated('LinearOffsetTextureMapperClass::Reset') }
  Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { return untranslated('LinearOffsetTextureMapperClass::Calculate_Texture_Matrix') }
  Set_Current_UV_Offset(cur: Vector2): void { return untranslated('LinearOffsetTextureMapperClass::Set_Current_UV_Offset') }
  Get_Current_UV_Offset(cur: Vector2): void { return untranslated('LinearOffsetTextureMapperClass::Get_Current_UV_Offset') }
  Set_LastUsedSyncTime(time: number): void { return untranslated('LinearOffsetTextureMapperClass::Set_LastUsedSyncTime') }
  Get_LastUsedSyncTime(): number { return untranslated('LinearOffsetTextureMapperClass::Get_LastUsedSyncTime') }
}

/** How the surface of a mesh reflects light. Of what the file says only Ambient and Diffuse are ever changed; all else stays in Data. */
export class VertexMaterialClass extends RefCountClass {
  readonly Data: W3dVertexMaterial
  private readonly Ambient = new Vector3()
  private readonly Diffuse = new Vector3()
  /** Materials with other numbers are never drawn as one, even if they look the same. */
  private UniqueID = 0
  private Mapper: LinearOffsetTextureMapperClass | null

  constructor(data: W3dVertexMaterial) {
    super()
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

  // Not translated yet.
  MaterialDyn: unknown = null
  Flags: number = 0
  AmbientColorSource: number = 0
  EmissiveColorSource: number = 0
  DiffuseColorSource: number = 0
  Name: unknown = null
  UVSource: (number)[] = Array.from({ length: 8 }, () => 0)
  CRC: number = 0
  CRCDirty: boolean = false
  UseLighting: boolean = false
  static Presets: (VertexMaterialClass | null)[] = Array.from({ length: 2 }, () => null)
  glueEnforcer(): number { return untranslated('VertexMaterialClass::glueEnforcer') }
  override destroy(): void { return untranslated('VertexMaterialClass::~VertexMaterialClass') }
  set(src: VertexMaterialClass): VertexMaterialClass { return untranslated('VertexMaterialClass::operator=') }
  Clone(): VertexMaterialClass | null { return untranslated('VertexMaterialClass::Clone') }
  Set_Name(name: string | null): void { return untranslated('VertexMaterialClass::Set_Name') }
  Set_Flag(flag: unknown, onoff: boolean): void { return untranslated('VertexMaterialClass::Set_Flag') }
  Get_Flag(flag: unknown): number { return untranslated('VertexMaterialClass::Get_Flag') }
  Get_Shininess(): number { return untranslated('VertexMaterialClass::Get_Shininess') }
  Set_Shininess(shin: number): void { return untranslated('VertexMaterialClass::Set_Shininess') }
  Get_Opacity(): number { return untranslated('VertexMaterialClass::Get_Opacity') }
  Set_Opacity(o: number): void { return untranslated('VertexMaterialClass::Set_Opacity') }
  Set_Ambient_float_float_float(r: number, g: number, b: number): void { return untranslated('VertexMaterialClass::Set_Ambient(float, float, float)') }
  Set_Diffuse_float_float_float(r: number, g: number, b: number): void { return untranslated('VertexMaterialClass::Set_Diffuse(float, float, float)') }
  Get_Specular(set_color: Vector3 | null): void { return untranslated('VertexMaterialClass::Get_Specular') }
  Set_Specular(color: Vector3): void { return untranslated('VertexMaterialClass::Set_Specular') }
  Set_Specular_float_float_float(r: number, g: number, b: number): void { return untranslated('VertexMaterialClass::Set_Specular(float, float, float)') }
  Get_Emissive(set_color: Vector3 | null): void { return untranslated('VertexMaterialClass::Get_Emissive') }
  Set_Emissive(color: Vector3): void { return untranslated('VertexMaterialClass::Set_Emissive') }
  Set_Emissive_float_float_float(r: number, g: number, b: number): void { return untranslated('VertexMaterialClass::Set_Emissive(float, float, float)') }
  Set_Lighting(lighting: boolean): void { return untranslated('VertexMaterialClass::Set_Lighting') }
  Get_Lighting(): boolean { return untranslated('VertexMaterialClass::Get_Lighting') }
  Set_Ambient_Color_Source(src: unknown): void { return untranslated('VertexMaterialClass::Set_Ambient_Color_Source') }
  Get_Ambient_Color_Source(): unknown { return untranslated('VertexMaterialClass::Get_Ambient_Color_Source') }
  Set_Emissive_Color_Source(src: unknown): void { return untranslated('VertexMaterialClass::Set_Emissive_Color_Source') }
  Get_Emissive_Color_Source(): unknown { return untranslated('VertexMaterialClass::Get_Emissive_Color_Source') }
  Set_Diffuse_Color_Source(src: unknown): void { return untranslated('VertexMaterialClass::Set_Diffuse_Color_Source') }
  Get_Diffuse_Color_Source(): unknown { return untranslated('VertexMaterialClass::Get_Diffuse_Color_Source') }
  Set_UV_Source(stage: number, array_index: number): void { return untranslated('VertexMaterialClass::Set_UV_Source') }
  Get_UV_Source(stage: number): number { return untranslated('VertexMaterialClass::Get_UV_Source') }
  Set_Mapper(mapper: TextureMapperClass | null, stage?: number): void { return untranslated('VertexMaterialClass::Set_Mapper') }
  Get_Mapper(stage?: number): TextureMapperClass | null { return untranslated('VertexMaterialClass::Get_Mapper') }
  Reset_Mappers(): void { return untranslated('VertexMaterialClass::Reset_Mappers') }
  Load_W3D(cload: Ref<unknown>): unknown { return untranslated('VertexMaterialClass::Load_W3D') }
  Save_W3D(csave: Ref<unknown>): unknown { return untranslated('VertexMaterialClass::Save_W3D') }
  Parse_W3dVertexMaterialStruct(vmat: unknown): void { return untranslated('VertexMaterialClass::Parse_W3dVertexMaterialStruct') }
  Parse_Mapping_Args(vmat: unknown, mapping0_arg_buffer: string | null, mapping1_arg_buffer: string | null): void { return untranslated('VertexMaterialClass::Parse_Mapping_Args') }
  Init_From_Material3(mat3: unknown): void { return untranslated('VertexMaterialClass::Init_From_Material3') }
  Get_CRC(): number { return untranslated('VertexMaterialClass::Get_CRC') }
  Do_Mappers_Need_Normals(): boolean { return untranslated('VertexMaterialClass::Do_Mappers_Need_Normals') }
  Are_Mappers_Time_Variant(): boolean { return untranslated('VertexMaterialClass::Are_Mappers_Time_Variant') }
  static Init(): void { return untranslated('VertexMaterialClass::Init') }
  static Shutdown(): void { return untranslated('VertexMaterialClass::Shutdown') }
  static Get_Preset(type: unknown): VertexMaterialClass | null { return untranslated('VertexMaterialClass::Get_Preset') }
  Apply(): void { return untranslated('VertexMaterialClass::Apply') }
  static Apply_Null(): void { return untranslated('VertexMaterialClass::Apply_Null') }
  Compute_CRC(): number { return untranslated('VertexMaterialClass::Compute_CRC') }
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

  // Not translated yet.
  glueEnforcer(): number { return untranslated('MaterialInfoClass::glueEnforcer') }
  destroy(): void { return untranslated('MaterialInfoClass::~MaterialInfoClass') }
  Reset(): void { return untranslated('MaterialInfoClass::Reset') }
  Get_Vertex_Material(index: number): VertexMaterialClass | null { return untranslated('MaterialInfoClass::Get_Vertex_Material') }
  Get_Vertex_Material_char(name: string | null): VertexMaterialClass | null { return untranslated('MaterialInfoClass::Get_Vertex_Material(const char *)') }
  Peek_Vertex_Material_char(name: string | null): VertexMaterialClass | null { return untranslated('MaterialInfoClass::Peek_Vertex_Material(const char *)') }
  Replace_Material(index: number, newMaterial: VertexMaterialClass | null): void { return untranslated('MaterialInfoClass::Replace_Material') }
  Reset_Texture_Mappers(): void { return untranslated('MaterialInfoClass::Reset_Texture_Mappers') }
  Make_Vertex_Materials_Unique(): void { return untranslated('MaterialInfoClass::Make_Vertex_Materials_Unique') }
  Has_Time_Variant_Texture_Mappers(): boolean { return untranslated('MaterialInfoClass::Has_Time_Variant_Texture_Mappers') }
  Get_Texture(index: number): TextureClass | null { return untranslated('MaterialInfoClass::Get_Texture') }
  Get_Texture_char(name: string | null): TextureClass | null { return untranslated('MaterialInfoClass::Get_Texture(const char *)') }
  Peek_Texture_char(name: string | null): TextureClass | null { return untranslated('MaterialInfoClass::Peek_Texture(const char *)') }
  Free(): void { return untranslated('MaterialInfoClass::Free') }
}
