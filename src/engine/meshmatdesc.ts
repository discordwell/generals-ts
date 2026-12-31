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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/meshmatdesc.h. Take this line away when the file is translated.

import { CRC, MeshModelClass, ShaderClass, TextureClass, Vector2, VertexMaterialClass, blank, untranslated } from './all.ts'

export class MeshMatDescClass {
  static NullShader: ShaderClass = blank(() => new ShaderClass())
  PassCount: number = 0
  VertexCount: number = 0
  PolyCount: number = 0
  UV: (UVBufferClass | null)[] = Array.from({ length: 8 }, () => null)
  UVSource: ((number)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 2 }, () => 0))
  ColorArray: (unknown)[] = Array.from({ length: 2 }, () => null)
  DCGSource: (unknown)[] = Array.from({ length: 4 }, () => null)
  DIGSource: (unknown)[] = Array.from({ length: 4 }, () => null)
  Texture: ((TextureClass | null)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 2 }, () => null))
  Shader: (ShaderClass)[] = Array.from({ length: 4 }, () => blank(() => new ShaderClass()))
  Material: (VertexMaterialClass | null)[] = Array.from({ length: 4 }, () => null)
  TextureArray: ((TexBufferClass | null)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 2 }, () => null))
  MaterialArray: (MatBufferClass | null)[] = Array.from({ length: 4 }, () => null)
  ShaderArray: (unknown)[] = Array.from({ length: 4 }, () => null)
  /** The C++ has others: (const MeshMatDescClass &) */
  constructor() {  }
  glueEnforcer(): number { return untranslated('MeshMatDescClass::glueEnforcer') }
  destroy(): void { return untranslated('MeshMatDescClass::~MeshMatDescClass') }
  Reset(polycount: number, vertcount: number, passcount: number): void { return untranslated('MeshMatDescClass::Reset') }
  set(that: MeshMatDescClass): MeshMatDescClass { return untranslated('MeshMatDescClass::operator=') }
  Init_Alternate(def_mat_desc: MeshMatDescClass, alternate_desc: MeshMatDescClass): void { return untranslated('MeshMatDescClass::Init_Alternate') }
  Is_Empty(): boolean { return untranslated('MeshMatDescClass::Is_Empty') }
  Set_Pass_Count(passes: number): void { return untranslated('MeshMatDescClass::Set_Pass_Count') }
  Get_Pass_Count(): number { return untranslated('MeshMatDescClass::Get_Pass_Count') }
  Set_Vertex_Count(vertcount: number): void { return untranslated('MeshMatDescClass::Set_Vertex_Count') }
  Get_Vertex_Count(): number { return untranslated('MeshMatDescClass::Get_Vertex_Count') }
  Set_Polygon_Count(polycount: number): void { return untranslated('MeshMatDescClass::Set_Polygon_Count') }
  Get_Polygon_Count(): number { return untranslated('MeshMatDescClass::Get_Polygon_Count') }
  Get_UV_Array(pass: number, stage: number): Vector2 | null { return untranslated('MeshMatDescClass::Get_UV_Array') }
  Install_UV_Array(pass: number, stage: number, uvs: Vector2 | null, count: number): void { return untranslated('MeshMatDescClass::Install_UV_Array') }
  Set_UV_Source(pass: number, stage: number, sourceindex: number): void { return untranslated('MeshMatDescClass::Set_UV_Source') }
  Get_UV_Source(pass: number, stage: number): number { return untranslated('MeshMatDescClass::Get_UV_Source') }
  Get_UV_Array_Count(): number { return untranslated('MeshMatDescClass::Get_UV_Array_Count') }
  Get_UV_Array_By_Index(index: number, create?: boolean): Vector2 | null { return untranslated('MeshMatDescClass::Get_UV_Array_By_Index') }
  Get_DCG_Array(pass: number): number | null { return untranslated('MeshMatDescClass::Get_DCG_Array') }
  Get_DIG_Array(pass: number): number | null { return untranslated('MeshMatDescClass::Get_DIG_Array') }
  Set_DCG_Source(pass: number, source: unknown): void { return untranslated('MeshMatDescClass::Set_DCG_Source') }
  Set_DIG_Source(pass: number, source: unknown): void { return untranslated('MeshMatDescClass::Set_DIG_Source') }
  Get_DCG_Source(pass: number): unknown { return untranslated('MeshMatDescClass::Get_DCG_Source') }
  Get_DIG_Source(pass: number): unknown { return untranslated('MeshMatDescClass::Get_DIG_Source') }
  Get_Color_Array(array: number, create?: boolean): number | null { return untranslated('MeshMatDescClass::Get_Color_Array') }
  Set_Single_Material(vmat: VertexMaterialClass | null, pass?: number): void { return untranslated('MeshMatDescClass::Set_Single_Material') }
  Set_Single_Texture(tex: TextureClass | null, pass?: number, stage?: number): void { return untranslated('MeshMatDescClass::Set_Single_Texture') }
  Set_Single_Shader(shader: ShaderClass, pass?: number): void { return untranslated('MeshMatDescClass::Set_Single_Shader') }
  Get_Single_Material(pass?: number): VertexMaterialClass | null { return untranslated('MeshMatDescClass::Get_Single_Material') }
  Get_Single_Texture(pass?: number, stage?: number): TextureClass | null { return untranslated('MeshMatDescClass::Get_Single_Texture') }
  Get_Single_Shader(pass?: number): ShaderClass { return untranslated('MeshMatDescClass::Get_Single_Shader') }
  Peek_Single_Material(pass?: number): VertexMaterialClass | null { return untranslated('MeshMatDescClass::Peek_Single_Material') }
  Peek_Single_Texture(pass?: number, stage?: number): TextureClass | null { return untranslated('MeshMatDescClass::Peek_Single_Texture') }
  Set_Material(vidx: number, vmat: VertexMaterialClass | null, pass?: number): void { return untranslated('MeshMatDescClass::Set_Material') }
  Set_Shader(pidx: number, shader: ShaderClass, pass?: number): void { return untranslated('MeshMatDescClass::Set_Shader') }
  Set_Texture(pidx: number, tex: TextureClass | null, pass?: number, stage?: number): void { return untranslated('MeshMatDescClass::Set_Texture') }
  Has_Material_Array(pass: number): boolean { return untranslated('MeshMatDescClass::Has_Material_Array') }
  Has_Shader_Array(pass: number): boolean { return untranslated('MeshMatDescClass::Has_Shader_Array') }
  Has_Texture_Array(pass: number, stage: number): boolean { return untranslated('MeshMatDescClass::Has_Texture_Array') }
  Has_UV(pass: number, stage: number): boolean { return untranslated('MeshMatDescClass::Has_UV') }
  Has_Color_Array(array: number): boolean { return untranslated('MeshMatDescClass::Has_Color_Array') }
  Has_Texture_Data(pass: number, stage: number): boolean { return untranslated('MeshMatDescClass::Has_Texture_Data') }
  Has_Shader_Data(pass: number): boolean { return untranslated('MeshMatDescClass::Has_Shader_Data') }
  Has_Material_Data(pass: number): boolean { return untranslated('MeshMatDescClass::Has_Material_Data') }
  Get_Material(vidx: number, pass?: number): VertexMaterialClass | null { return untranslated('MeshMatDescClass::Get_Material') }
  Get_Texture(pidx: number, pass?: number, stage?: number): TextureClass | null { return untranslated('MeshMatDescClass::Get_Texture') }
  Get_Shader(pidx: number, pass?: number): ShaderClass { return untranslated('MeshMatDescClass::Get_Shader') }
  Peek_Material(vidx: number, pass?: number): VertexMaterialClass | null { return untranslated('MeshMatDescClass::Peek_Material') }
  Peek_Texture(pidx: number, pass?: number, stage?: number): TextureClass | null { return untranslated('MeshMatDescClass::Peek_Texture') }
  Get_Texture_Array(pass: number, stage: number, create?: boolean): TexBufferClass | null { return untranslated('MeshMatDescClass::Get_Texture_Array') }
  Get_Material_Array(pass: number, create?: boolean): MatBufferClass | null { return untranslated('MeshMatDescClass::Get_Material_Array') }
  Get_Shader_Array(pass: number, create?: boolean): ShaderClass | null { return untranslated('MeshMatDescClass::Get_Shader_Array') }
  Make_UV_Array_Unique(pass: number, stage: number): void { return untranslated('MeshMatDescClass::Make_UV_Array_Unique') }
  Make_Color_Array_Unique(index: number): void { return untranslated('MeshMatDescClass::Make_Color_Array_Unique') }
  Post_Load_Process(enable_lighting?: boolean, parent?: MeshModelClass | null): void { return untranslated('MeshMatDescClass::Post_Load_Process') }
  Disable_Lighting(): void { return untranslated('MeshMatDescClass::Disable_Lighting') }
  Do_Mappers_Need_Normals(): boolean { return untranslated('MeshMatDescClass::Do_Mappers_Need_Normals') }
  Configure_Material(mtl: VertexMaterialClass | null, pass: number, lighting_enabled: boolean): void { return untranslated('MeshMatDescClass::Configure_Material') }
  Disable_Backface_Culling(): void { return untranslated('MeshMatDescClass::Disable_Backface_Culling') }
  Delete_Pass(pass: number): void { return untranslated('MeshMatDescClass::Delete_Pass') }
}

export class MatBufferClass {
  /** The C++ has others: (const MatBufferClass &) */
  constructor(count: number, msg: string | null) { untranslated('MatBufferClass::MatBufferClass') }
  glueEnforcer(): number { return untranslated('MatBufferClass::glueEnforcer') }
  destroy(): void { return untranslated('MatBufferClass::~MatBufferClass') }
  Set_Element(index: number, mat: VertexMaterialClass | null): void { return untranslated('MatBufferClass::Set_Element') }
  Get_Element(index: number): VertexMaterialClass | null { return untranslated('MatBufferClass::Get_Element') }
  Peek_Element(index: number): VertexMaterialClass | null { return untranslated('MatBufferClass::Peek_Element') }
  set(that: MatBufferClass): MatBufferClass { return untranslated('MatBufferClass::operator=') }
}

export class TexBufferClass {
  /** The C++ has others: (const TexBufferClass &) */
  constructor(count: number, msg: string | null) { untranslated('TexBufferClass::TexBufferClass') }
  glueEnforcer(): number { return untranslated('TexBufferClass::glueEnforcer') }
  destroy(): void { return untranslated('TexBufferClass::~TexBufferClass') }
  Set_Element(index: number, mat: TextureClass | null): void { return untranslated('TexBufferClass::Set_Element') }
  Get_Element(index: number): TextureClass | null { return untranslated('TexBufferClass::Get_Element') }
  Peek_Element(index: number): TextureClass | null { return untranslated('TexBufferClass::Peek_Element') }
  set(that: TexBufferClass): TexBufferClass { return untranslated('TexBufferClass::operator=') }
}

export class UVBufferClass {
  CRC: number = 0
  /** The C++ has others: (const UVBufferClass &) */
  constructor(count: number, msg: string | null) { untranslated('UVBufferClass::UVBufferClass') }
  glueEnforcer(): number { return untranslated('UVBufferClass::glueEnforcer') }
  equals(that: UVBufferClass): boolean { return untranslated('UVBufferClass::operator==') }
  Is_Equal_To(that: UVBufferClass): boolean { return untranslated('UVBufferClass::Is_Equal_To') }
  Update_CRC(): void { return untranslated('UVBufferClass::Update_CRC') }
  Get_CRC(): number { return untranslated('UVBufferClass::Get_CRC') }
  set(that: UVBufferClass): UVBufferClass { return untranslated('UVBufferClass::operator=') }
}
