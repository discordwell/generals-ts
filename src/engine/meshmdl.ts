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

import { DX8FVFCategoryContainer, DecalGeneratorClass, GapFillerClass, HTreeClass, MatBufferClass, Matrix3D, MeshClass, MeshMatDescClass, type Ref, ShaderClass, SpecialRenderInfoClass, TexBufferClass, Vector2, untranslated } from './all.ts'
import type { W3dAABTree, W3dMesh } from '../formats/w3d.ts'
import { FlagsType } from '../formats/w3d_file.ts'
import type { AABoxClass } from './aabox.ts'
import { MaterialInfoClass } from './matinfo.ts'
import { VertexMaterialClass } from './vertmaterial.ts'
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

  // Not translated yet.
  DefMatDesc: MeshMatDescClass | null = null
  AlternateMatDesc: MeshMatDescClass | null = null
  CurMatDesc: MeshMatDescClass | null = null
  PolygonRendererList: unknown = null
  GapFiller: GapFillerClass | null = null
  HasBeenInUse: boolean = false
  glueEnforcer(): number { return untranslated('MeshModelClass::glueEnforcer') }
  destroy(): void { return untranslated('MeshModelClass::~MeshModelClass') }
  set_MeshModelClass(that: MeshModelClass): MeshModelClass { return untranslated('MeshModelClass::operator=(const MeshModelClass &)') }
  Reset(polycount: number, vertcount: number, passcount: number): void { return untranslated('MeshModelClass::Reset') }
  Register_For_Rendering(): void { return untranslated('MeshModelClass::Register_For_Rendering') }
  Shadow_Render(rinfo: SpecialRenderInfoClass, tm: Matrix3D, htree: HTreeClass | null): void { return untranslated('MeshModelClass::Shadow_Render') }
  Set_Pass_Count(passes: number): void { return untranslated('MeshModelClass::Set_Pass_Count') }
  Get_UV_Array(pass?: number, stage?: number): Vector2 | null { return untranslated('MeshModelClass::Get_UV_Array') }
  Get_UV_Array_Count(): number { return untranslated('MeshModelClass::Get_UV_Array_Count') }
  Get_DCG_Array(pass: number): number | null { return untranslated('MeshModelClass::Get_DCG_Array') }
  Get_DIG_Array(pass: number): number | null { return untranslated('MeshModelClass::Get_DIG_Array') }
  Get_DCG_Source(pass: number): unknown { return untranslated('MeshModelClass::Get_DCG_Source') }
  Get_DIG_Source(pass: number): unknown { return untranslated('MeshModelClass::Get_DIG_Source') }
  Get_Color_Array(array_index: number, create?: boolean): Uint32Array | null { return untranslated('MeshModelClass::Get_Color_Array') }
  Set_Single_Material(vmat: VertexMaterialClass | null, pass?: number): void { return untranslated('MeshModelClass::Set_Single_Material') }
  Set_Single_Texture(tex: TextureClass | null, pass?: number, stage?: number): void { return untranslated('MeshModelClass::Set_Single_Texture') }
  Set_Single_Shader(shader: ShaderClass, pass?: number): void { return untranslated('MeshModelClass::Set_Single_Shader') }
  Get_Single_Material(pass?: number): VertexMaterialClass | null { return untranslated('MeshModelClass::Get_Single_Material') }
  Get_Single_Texture(pass?: number, stage?: number): TextureClass | null { return untranslated('MeshModelClass::Get_Single_Texture') }
  Get_Single_Shader(pass?: number): ShaderClass { return untranslated('MeshModelClass::Get_Single_Shader') }
  Peek_Single_Material(pass?: number): VertexMaterialClass | null { return untranslated('MeshModelClass::Peek_Single_Material') }
  Peek_Single_Texture(pass?: number, stage?: number): TextureClass | null { return untranslated('MeshModelClass::Peek_Single_Texture') }
  Set_Material(vidx: number, vmat: VertexMaterialClass | null, pass?: number): void { return untranslated('MeshModelClass::Set_Material') }
  Set_Shader(pidx: number, shader: ShaderClass, pass?: number): void { return untranslated('MeshModelClass::Set_Shader') }
  Set_Texture(pidx: number, tex: TextureClass | null, pass?: number, stage?: number): void { return untranslated('MeshModelClass::Set_Texture') }
  Has_Material_Array(pass: number): boolean { return untranslated('MeshModelClass::Has_Material_Array') }
  Has_Shader_Array(pass: number): boolean { return untranslated('MeshModelClass::Has_Shader_Array') }
  Has_Texture_Array(pass: number, stage: number): boolean { return untranslated('MeshModelClass::Has_Texture_Array') }
  Get_Material(vidx: number, pass?: number): VertexMaterialClass | null { return untranslated('MeshModelClass::Get_Material') }
  Get_Texture(pidx: number, pass?: number, stage?: number): TextureClass | null { return untranslated('MeshModelClass::Get_Texture') }
  Get_Shader(pidx: number, pass?: number): ShaderClass { return untranslated('MeshModelClass::Get_Shader') }
  Peek_Material(vidx: number, pass?: number): VertexMaterialClass | null { return untranslated('MeshModelClass::Peek_Material') }
  Peek_Texture(pidx: number, pass?: number, stage?: number): TextureClass | null { return untranslated('MeshModelClass::Peek_Texture') }
  Replace_VertexMaterial(vmat: VertexMaterialClass | null, new_vmat: VertexMaterialClass | null): void { return untranslated('MeshModelClass::Replace_VertexMaterial') }
  Make_UV_Array_Unique(pass?: number, stage?: number): void { return untranslated('MeshModelClass::Make_UV_Array_Unique') }
  Make_Color_Array_Unique(array_index?: number): void { return untranslated('MeshModelClass::Make_Color_Array_Unique') }
  Load_W3D(cload: Ref<unknown>): unknown { return untranslated('MeshModelClass::Load_W3D') }
  Create_Decal(generator: DecalGeneratorClass | null, parent: MeshClass | null): void { return untranslated('MeshModelClass::Create_Decal') }
  Delete_Decal(decal_id: number): void { return untranslated('MeshModelClass::Delete_Decal') }
  Enable_Alternate_Material_Description(onoff: boolean): void { return untranslated('MeshModelClass::Enable_Alternate_Material_Description') }
  Is_Alternate_Material_Description_Enabled(): boolean { return untranslated('MeshModelClass::Is_Alternate_Material_Description_Enabled') }
  Peek_FVF_Category_Container(): DX8FVFCategoryContainer | null { return untranslated('MeshModelClass::Peek_FVF_Category_Container') }
  Needs_Vertex_Normals(): boolean { return untranslated('MeshModelClass::Needs_Vertex_Normals') }
  Init_For_NPatch_Rendering(): void { return untranslated('MeshModelClass::Init_For_NPatch_Rendering') }
  Get_Gap_Filler(): GapFillerClass | null { return untranslated('MeshModelClass::Get_Gap_Filler') }
  Has_Polygon_Renderers(): boolean { return untranslated('MeshModelClass::Has_Polygon_Renderers') }
  Set_HTree(htree: HTreeClass | null): void { return untranslated('MeshModelClass::Set_HTree') }
  Get_Texture_Array(pass: number, stage: number, create?: boolean): TexBufferClass | null { return untranslated('MeshModelClass::Get_Texture_Array') }
  Get_Material_Array(pass: number, create?: boolean): MatBufferClass | null { return untranslated('MeshModelClass::Get_Material_Array') }
  Get_Shader_Array(pass: number, create?: boolean): ShaderClass | null { return untranslated('MeshModelClass::Get_Shader_Array') }
  Register_Type(): number { return untranslated('MeshModelClass::Register_Type') }
  read_chunks_ChunkLoadClass_MeshLoadContextClass(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_chunks(ChunkLoadClass &, MeshLoadContextClass *)') }
  read_texcoords(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_texcoords') }
  read_materials(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_materials') }
  read_v2_materials(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_v2_materials') }
  read_v3_materials(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_v3_materials') }
  read_per_tri_materials(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_per_tri_materials') }
  read_vertex_colors(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_vertex_colors') }
  read_material_info(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_material_info') }
  read_shaders(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_shaders') }
  read_vertex_materials(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_vertex_materials') }
  read_textures(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_textures') }
  read_material_pass(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_material_pass') }
  read_vertex_material_ids(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_vertex_material_ids') }
  read_shader_ids(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_shader_ids') }
  read_scg(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_scg') }
  read_dig(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_dig') }
  read_dcg(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_dcg') }
  read_texture_stage(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_texture_stage') }
  read_texture_ids(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_texture_ids') }
  read_stage_texcoords(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_stage_texcoords') }
  read_per_face_texcoord_ids(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_per_face_texcoord_ids') }
  read_prelit_material(cload: Ref<unknown>, context: unknown): unknown { return untranslated('MeshModelClass::read_prelit_material') }
  post_process(): void { return untranslated('MeshModelClass::post_process') }
  post_process_fog(): void { return untranslated('MeshModelClass::post_process_fog') }
  get_sort_flags(pass: number): number { return untranslated('MeshModelClass::get_sort_flags') }
  get_sort_flags_void(): number { return untranslated('MeshModelClass::get_sort_flags()') }
  compute_static_sort_levels(): void { return untranslated('MeshModelClass::compute_static_sort_levels') }
  modify_for_overbright(): void { return untranslated('MeshModelClass::modify_for_overbright') }
  install_materials(loadinfo: unknown): void { return untranslated('MeshModelClass::install_materials') }
  clone_materials(srcmesh: MeshModelClass): void { return untranslated('MeshModelClass::clone_materials') }
  install_alternate_material_desc(context: unknown): void { return untranslated('MeshModelClass::install_alternate_material_desc') }
}
