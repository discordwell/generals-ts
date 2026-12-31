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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/dynamesh.h. Take this line away when the file is translated.

import { AABoxClass, MaterialInfoClass, MeshGeometryClass, MeshMatDescClass, PolygonInfoClass, type Ref, RenderInfoClass, RenderObjClass, ShaderClass, SphereClass, TextureClass, Vector2, Vector3, Vector4, VertexMaterialClass, blank, untranslated } from './all.ts'

export class DynamicMeshModel extends MeshGeometryClass {
  DynamicMeshPNum: number = 0
  DynamicMeshVNum: number = 0
  MatDesc: MeshMatDescClass | null = null
  MatInfo: MaterialInfoClass | null = null
  /** The C++ has others: (unsigned int, unsigned int, MaterialInfoClass *) and (const DynamicMeshModel &) */
  constructor(max_polys: number, max_verts: number) { super(...([] as unknown as ConstructorParameters<typeof MeshGeometryClass>)); untranslated('DynamicMeshModel::DynamicMeshModel') }
  glueEnforcer(): number { return untranslated('DynamicMeshModel::glueEnforcer') }
  override destroy(): void { return untranslated('DynamicMeshModel::~DynamicMeshModel') }
  Compute_Plane_Equations_void(): void { return untranslated('DynamicMeshModel::Compute_Plane_Equations()') }
  Compute_Vertex_Normals_void(): void { return untranslated('DynamicMeshModel::Compute_Vertex_Normals()') }
  override Compute_Bounds(verts: Vector3 | null): void { return untranslated('DynamicMeshModel::Compute_Bounds') }
  Reset(): void { return untranslated('DynamicMeshModel::Reset') }
  Render(rinfo: RenderInfoClass): void { return untranslated('DynamicMeshModel::Render') }
  Set_Counts(pnum: number, vnum: number): void { return untranslated('DynamicMeshModel::Set_Counts') }
  Get_Color_Array(color_array_index: number): number | null { return untranslated('DynamicMeshModel::Get_Color_Array') }
  Get_UV_Array(uv_array_index: number): Vector2 | null { return untranslated('DynamicMeshModel::Get_UV_Array') }
  Set_Single_Material(vmat: VertexMaterialClass | null, pass?: number): void { return untranslated('DynamicMeshModel::Set_Single_Material') }
  Set_Single_Texture(tex: TextureClass | null, pass?: number, stage?: number): void { return untranslated('DynamicMeshModel::Set_Single_Texture') }
  Set_Single_Shader(shader: ShaderClass, pass?: number): void { return untranslated('DynamicMeshModel::Set_Single_Shader') }
  Set_Material(vidx: number, vmat: VertexMaterialClass | null, pass?: number): void { return untranslated('DynamicMeshModel::Set_Material') }
  Set_Shader(pidx: number, shader: ShaderClass, pass?: number): void { return untranslated('DynamicMeshModel::Set_Shader') }
  Set_Texture(pidx: number, tex: TextureClass | null, pass?: number, stage?: number): void { return untranslated('DynamicMeshModel::Set_Texture') }
  Set_Pass_Count(passes: number): void { return untranslated('DynamicMeshModel::Set_Pass_Count') }
  Get_Pass_Count(): number { return untranslated('DynamicMeshModel::Get_Pass_Count') }
  Initialize_Texture_Array(pass: number, stage: number, texture?: TextureClass | null): void { return untranslated('DynamicMeshModel::Initialize_Texture_Array') }
  Initialize_Material_Array(pass: number, vmat?: VertexMaterialClass | null): void { return untranslated('DynamicMeshModel::Initialize_Material_Array') }
  Peek_Material_Info(): MaterialInfoClass | null { return untranslated('DynamicMeshModel::Peek_Material_Info') }
  Get_Material_Info(): MaterialInfoClass | null { return untranslated('DynamicMeshModel::Get_Material_Info') }
  Set_Material_Info(mat_info: MaterialInfoClass | null): void { return untranslated('DynamicMeshModel::Set_Material_Info') }
  Get_Non_Const_Polygon_Array(): unknown { return untranslated('DynamicMeshModel::Get_Non_Const_Polygon_Array') }
  Get_Non_Const_Vertex_Normal_Array(): Vector3 | null { return untranslated('DynamicMeshModel::Get_Non_Const_Vertex_Normal_Array') }
}

export class DynamicMeshClass extends RenderObjClass {
  Model: DynamicMeshModel | null = null
  VertexMaterialIdx: (number)[] = Array.from({ length: 4 }, () => 0)
  MultiVertexMaterial: (boolean)[] = Array.from({ length: 4 }, () => false)
  TextureIdx: (number)[] = Array.from({ length: 4 }, () => 0)
  MultiTexture: (boolean)[] = Array.from({ length: 4 }, () => false)
  CurVertexColor: (Vector4)[] = Array.from({ length: 2 }, () => blank(() => new Vector4()))
  MultiVertexColor: (boolean)[] = Array.from({ length: 2 }, () => false)
  PolyCount: number = 0
  VertCount: number = 0
  TriVertexCount: number = 0
  FanVertex: number = 0
  TriMode: number = 0
  SortLevel: unknown = null
  /** The C++ has others: (int, int, MaterialInfoClass *) and (const DynamicMeshClass &) */
  constructor(max_poly: number, max_vert: number) { super(...([] as unknown as ConstructorParameters<typeof RenderObjClass>)); untranslated('DynamicMeshClass::DynamicMeshClass') }
  override destroy(): void { return untranslated('DynamicMeshClass::~DynamicMeshClass') }
  override Class_ID(): number { return untranslated('DynamicMeshClass::Class_ID') }
  Peek_Material_Info(): MaterialInfoClass | null { return untranslated('DynamicMeshClass::Peek_Material_Info') }
  override Get_Material_Info(): MaterialInfoClass | null { return untranslated('DynamicMeshClass::Get_Material_Info') }
  Set_Material_Info(mat_info: MaterialInfoClass | null): void { return untranslated('DynamicMeshClass::Set_Material_Info') }
  override Get_Num_Polys(): number { return untranslated('DynamicMeshClass::Get_Num_Polys') }
  Get_Num_Vertices(): number { return untranslated('DynamicMeshClass::Get_Num_Vertices') }
  override Get_Sort_Level(): number { return untranslated('DynamicMeshClass::Get_Sort_Level') }
  override Set_Sort_Level(level: number): void { return untranslated('DynamicMeshClass::Set_Sort_Level') }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { return untranslated('DynamicMeshClass::Get_Obj_Space_Bounding_Sphere') }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { return untranslated('DynamicMeshClass::Get_Obj_Space_Bounding_Box') }
  Set_Vertex_Material(idx: number, pass?: number): number { return untranslated('DynamicMeshClass::Set_Vertex_Material') }
  Set_Vertex_Material_VertexMaterialClass_bool_int(material: VertexMaterialClass | null, dont_search?: boolean, pass?: number): number { return untranslated('DynamicMeshClass::Set_Vertex_Material(VertexMaterialClass *, bool, int)') }
  Set_Pass_Count(passes: number): void { return untranslated('DynamicMeshClass::Set_Pass_Count') }
  Get_Pass_Count(): number { return untranslated('DynamicMeshClass::Get_Pass_Count') }
  Set_Texture(idx: number, pass?: number): number { return untranslated('DynamicMeshClass::Set_Texture') }
  Set_Texture_TextureClass_bool_int(texture: TextureClass | null, dont_search?: boolean, pass?: number): number { return untranslated('DynamicMeshClass::Set_Texture(TextureClass *, bool, int)') }
  Set_Shader(shader: ShaderClass, pass?: number): number { return untranslated('DynamicMeshClass::Set_Shader') }
  Set_Polygon_Info(polyInfo: PolygonInfoClass, dont_search_texture?: boolean, dont_search_vertex_material?: boolean, pass?: number): void { return untranslated('DynamicMeshClass::Set_Polygon_Info') }
  Set_Vertex_Color(color: Vector4, color_array_index?: number): number { return untranslated('DynamicMeshClass::Set_Vertex_Color') }
  Set_Vertex_Color_Vector3_int(color: Vector3, color_array_index?: number): number { return untranslated('DynamicMeshClass::Set_Vertex_Color(const Vector3 &, int)') }
  Reset_Flags(): void { return untranslated('DynamicMeshClass::Reset_Flags') }
  Reset_Native_Mesh(): void { return untranslated('DynamicMeshClass::Reset_Native_Mesh') }
  Reset_Mesh_Counters(): void { return untranslated('DynamicMeshClass::Reset_Mesh_Counters') }
  Reset(): void { return untranslated('DynamicMeshClass::Reset') }
  Resize(max_polys: number, max_verts: number): void { return untranslated('DynamicMeshClass::Resize') }
  Begin_Tri_Strip(): void { return untranslated('DynamicMeshClass::Begin_Tri_Strip') }
  Begin_Tri_Fan(): void { return untranslated('DynamicMeshClass::Begin_Tri_Fan') }
  Begin_Vertex(): void { return untranslated('DynamicMeshClass::Begin_Vertex') }
  Location(x: number, y: number, z: number): void { return untranslated('DynamicMeshClass::Location') }
  Location_Inline(x: number, y: number, z: number): void { return untranslated('DynamicMeshClass::Location_Inline') }
  Location_Inline_Vector3(v: Vector3): void { return untranslated('DynamicMeshClass::Location_Inline(Vector3 &)') }
  Get_Location(index: number): Vector3 { return untranslated('DynamicMeshClass::Get_Location') }
  Normal(x: number, y: number, z: number): void { return untranslated('DynamicMeshClass::Normal') }
  Normal_Vector3(v: Vector3): void { return untranslated('DynamicMeshClass::Normal(Vector3 &)') }
  Get_Normal(index: number): Vector3 { return untranslated('DynamicMeshClass::Get_Normal') }
  Color(r: number, g: number, b: number, a: number, color_array_index?: number): void { return untranslated('DynamicMeshClass::Color') }
  Color_Vector4_int(v: Vector4, color_array_index?: number): void { return untranslated('DynamicMeshClass::Color(const Vector4 &, int)') }
  Color_unsignedint_int(v: number, color_array_index?: number): void { return untranslated('DynamicMeshClass::Color(unsigned int, int)') }
  Get_Color(index: number, color_array_index?: number): number { return untranslated('DynamicMeshClass::Get_Color') }
  UV(u: number, v: number, uv_array_index?: number): void { return untranslated('DynamicMeshClass::UV') }
  UV_Vector2_int(v: Vector2, uv_array_index?: number): void { return untranslated('DynamicMeshClass::UV(Vector2 &, int)') }
  Get_UV(index: number, uv_array_index?: number): Vector2 { return untranslated('DynamicMeshClass::Get_UV') }
  End_Vertex(): boolean { return untranslated('DynamicMeshClass::End_Vertex') }
  Vertex(x: number, y: number, z: number, u: number, v: number): boolean { return untranslated('DynamicMeshClass::Vertex') }
  Vertex_Vector2(v: Vector2): boolean { return untranslated('DynamicMeshClass::Vertex(Vector2)') }
  End_Tri_Strip(): void { return untranslated('DynamicMeshClass::End_Tri_Strip') }
  End_Tri_Fan(): void { return untranslated('DynamicMeshClass::End_Tri_Fan') }
  Move_Vertex(index: number, x: number, y: number, z: number): void { return untranslated('DynamicMeshClass::Move_Vertex') }
  Get_Vertex(index: number, x: Ref<number>, y: Ref<number>, z: Ref<number>): void { return untranslated('DynamicMeshClass::Get_Vertex') }
  Translate_Vertices(offset: Vector3): void { return untranslated('DynamicMeshClass::Translate_Vertices') }
  Change_Vertex_Color(index: number, color: Vector4, color_array_index: number): void { return untranslated('DynamicMeshClass::Change_Vertex_Color') }
  Set_Dirty_Bounds(): void { return untranslated('DynamicMeshClass::Set_Dirty_Bounds') }
  Clear_Dirty_Bounds(): void { return untranslated('DynamicMeshClass::Clear_Dirty_Bounds') }
  Set_Dirty_Planes(): void { return untranslated('DynamicMeshClass::Set_Dirty_Planes') }
  Clear_Dirty_Planes(): void { return untranslated('DynamicMeshClass::Clear_Dirty_Planes') }
  Set_Dirty_Vertex_Normals(): void { return untranslated('DynamicMeshClass::Set_Dirty_Vertex_Normals') }
  Clear_Dirty_Vertex_Normals(): void { return untranslated('DynamicMeshClass::Clear_Dirty_Vertex_Normals') }
  Disable_Sort(): void { return untranslated('DynamicMeshClass::Disable_Sort') }
  Enable_Sort(): void { return untranslated('DynamicMeshClass::Enable_Sort') }
  Sort_Enabled(): boolean { return untranslated('DynamicMeshClass::Sort_Enabled') }
  Disable_Bounding_Box(): void { return untranslated('DynamicMeshClass::Disable_Bounding_Box') }
  Enable_Bounding_Box(): void { return untranslated('DynamicMeshClass::Enable_Bounding_Box') }
  Test_Bounding_Box(): boolean { return untranslated('DynamicMeshClass::Test_Bounding_Box') }
  Disable_Bounding_Sphere(): void { return untranslated('DynamicMeshClass::Disable_Bounding_Sphere') }
  Enable_Bounding_Sphere(): void { return untranslated('DynamicMeshClass::Enable_Bounding_Sphere') }
  Test_Bounding_Sphere(): boolean { return untranslated('DynamicMeshClass::Test_Bounding_Sphere') }
  Set_Dirty(): void { return untranslated('DynamicMeshClass::Set_Dirty') }
  Peek_Model(): DynamicMeshModel | null { return untranslated('DynamicMeshClass::Peek_Model') }
  Switch_To_Multi_Vertex_Color(color_array_index?: number): void { return untranslated('DynamicMeshClass::Switch_To_Multi_Vertex_Color') }
  Flip_Face(): boolean { return untranslated('DynamicMeshClass::Flip_Face') }
  override Clone(): RenderObjClass { return untranslated('DynamicMeshClass::Clone') }
  override Render(_rinfo: RenderInfoClass): void { return untranslated('DynamicMeshClass::Render') }
}

export class DynamicScreenMeshClass extends DynamicMeshClass {
  override Clone(): RenderObjClass { return untranslated('DynamicScreenMeshClass::Clone') }
  override Render(rinfo: RenderInfoClass): void { return untranslated('DynamicScreenMeshClass::Render') }
  Aspect: number = 0
  /** The C++ has others: (const DynamicScreenMeshClass &) */
  constructor(max_poly: number, max_vert: number, aspect?: number) { super(...([] as unknown as ConstructorParameters<typeof DynamicMeshClass>)); untranslated('DynamicScreenMeshClass::DynamicScreenMeshClass') }
  override destroy(): void { return untranslated('DynamicScreenMeshClass::~DynamicScreenMeshClass') }
  override Class_ID(): number { return untranslated('DynamicScreenMeshClass::Class_ID') }
  override Location(x: number, y: number, z?: number): void { return untranslated('DynamicScreenMeshClass::Location') }
  override Move_Vertex(index: number, x: number, y: number, z?: number): void { return untranslated('DynamicScreenMeshClass::Move_Vertex') }
  override Set_Position(v: Vector3): void { return untranslated('DynamicScreenMeshClass::Set_Position') }
  override Reset(): void { return untranslated('DynamicScreenMeshClass::Reset') }
  Set_Aspect(aspect: number): void { return untranslated('DynamicScreenMeshClass::Set_Aspect') }
  override Flip_Face(): boolean { return untranslated('DynamicScreenMeshClass::Flip_Face') }
}
