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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/dx8renderer.h. Take this line away when the file is translated.

import { CameraClass, DX8PolygonRendererClass, DecalMeshClass, IndexBufferClass, MaterialPassClass, MeshClass, MeshModelClass, type Ref, ShaderClass, TextureClass, VertexBufferClass, VertexMaterialClass, blank, untranslated } from './all.ts'

export class DX8TextureCategoryClass {
  pass: number = 0
  textures: (TextureClass | null)[] = Array.from({ length: 2 }, () => null)
  shader: ShaderClass = blank(() => new ShaderClass())
  material: VertexMaterialClass | null = null
  PolygonRendererList: unknown = null
  container: DX8FVFCategoryContainer | null = null
  render_task_head: unknown = null
  static m_gForceMultiply: boolean = false
  constructor(container: DX8FVFCategoryContainer | null, textures: TextureClass | null, shd: ShaderClass, mat: VertexMaterialClass | null, pass: number) { untranslated('DX8TextureCategoryClass::DX8TextureCategoryClass') }
  destroy(): void { return untranslated('DX8TextureCategoryClass::~DX8TextureCategoryClass') }
  Add_Render_Task(p_renderer: DX8PolygonRendererClass | null, p_mesh: MeshClass | null): void { return untranslated('DX8TextureCategoryClass::Add_Render_Task') }
  Render(): void { return untranslated('DX8TextureCategoryClass::Render') }
  Anything_To_Render(): boolean { return untranslated('DX8TextureCategoryClass::Anything_To_Render') }
  Clear_Render_List(): void { return untranslated('DX8TextureCategoryClass::Clear_Render_List') }
  Peek_Texture(stage: number): TextureClass | null { return untranslated('DX8TextureCategoryClass::Peek_Texture') }
  Peek_Material(): VertexMaterialClass | null { return untranslated('DX8TextureCategoryClass::Peek_Material') }
  Get_Shader(): ShaderClass { return untranslated('DX8TextureCategoryClass::Get_Shader') }
  Get_Polygon_Renderer_List(): unknown { return untranslated('DX8TextureCategoryClass::Get_Polygon_Renderer_List') }
  Add_Mesh(split_buffer: Ref<unknown>, vertex_offset: number, index_offset: number, index_buffer: IndexBufferClass | null, pass: number): number { return untranslated('DX8TextureCategoryClass::Add_Mesh') }
  Log(only_visible: boolean): void { return untranslated('DX8TextureCategoryClass::Log') }
  Remove_Polygon_Renderer(p_renderer: DX8PolygonRendererClass | null): void { return untranslated('DX8TextureCategoryClass::Remove_Polygon_Renderer') }
  Add_Polygon_Renderer(p_renderer: DX8PolygonRendererClass | null, add_after_this?: DX8PolygonRendererClass | null): void { return untranslated('DX8TextureCategoryClass::Add_Polygon_Renderer') }
  Get_Container(): DX8FVFCategoryContainer | null { return untranslated('DX8TextureCategoryClass::Get_Container') }
  static SetForceMultiply(multiply: boolean): void { return untranslated('DX8TextureCategoryClass::SetForceMultiply') }
}

export class DX8FVFCategoryContainer {
  texture_category_list: (unknown)[] = Array.from({ length: 4 }, () => null)
  visible_texture_category_list: (unknown)[] = Array.from({ length: 4 }, () => null)
  visible_matpass_head: unknown = null
  visible_matpass_tail: unknown = null
  index_buffer: IndexBufferClass | null = null
  used_indices: number = 0
  FVF: number = 0
  passes: number = 0
  uv_coordinate_channels: number = 0
  sorting: boolean = false
  AnythingToRender: boolean = false
  AnyDelayedPassesToRender: boolean = false
  constructor(FVF: number, sorting: boolean) { untranslated('DX8FVFCategoryContainer::DX8FVFCategoryContainer') }
  Generate_Texture_Categories(split_table: Ref<unknown>, vertex_offset: number): void { return untranslated('DX8FVFCategoryContainer::Generate_Texture_Categories') }
  Insert_To_Texture_Category(split_table: Ref<unknown>, textures: TextureClass | null, mat: VertexMaterialClass | null, shader: ShaderClass, pass: number, vertex_offset: number): void { return untranslated('DX8FVFCategoryContainer::Insert_To_Texture_Category') }
  Anything_To_Render(): boolean { return untranslated('DX8FVFCategoryContainer::Anything_To_Render') }
  Any_Delayed_Passes_To_Render(): boolean { return untranslated('DX8FVFCategoryContainer::Any_Delayed_Passes_To_Render') }
  Render_Procedural_Material_Passes(): void { return untranslated('DX8FVFCategoryContainer::Render_Procedural_Material_Passes') }
  Find_Matching_Texture_Category(texture: TextureClass | null, pass: number, stage: number, ref_category: DX8TextureCategoryClass | null): DX8TextureCategoryClass | null { return untranslated('DX8FVFCategoryContainer::Find_Matching_Texture_Category') }
  Find_Matching_Texture_Category_VertexMaterialClass_unsignedint_DX8TextureCategoryClass(vmat: VertexMaterialClass | null, pass: number, ref_category: DX8TextureCategoryClass | null): DX8TextureCategoryClass | null { return untranslated('DX8FVFCategoryContainer::Find_Matching_Texture_Category(VertexMaterialClass *, unsigned int, DX8TextureCategoryClass *)') }
  destroy(): void { return untranslated('DX8FVFCategoryContainer::~DX8FVFCategoryContainer') }
  static Define_FVF(mmc: MeshModelClass | null, enable_lighting: boolean): number { return untranslated('DX8FVFCategoryContainer::Define_FVF') }
  Is_Sorting(): boolean { return untranslated('DX8FVFCategoryContainer::Is_Sorting') }
  Change_Polygon_Renderer_Texture(polygon_renderer_list: Ref<unknown>, texture: TextureClass | null, new_texture: TextureClass | null, pass: number, stage: number): void { return untranslated('DX8FVFCategoryContainer::Change_Polygon_Renderer_Texture') }
  Change_Polygon_Renderer_Material(polygon_renderer_list: Ref<unknown>, vmat: VertexMaterialClass | null, new_vmat: VertexMaterialClass | null, pass: number): void { return untranslated('DX8FVFCategoryContainer::Change_Polygon_Renderer_Material') }
  Remove_Texture_Category(tex_category: DX8TextureCategoryClass | null): void { return untranslated('DX8FVFCategoryContainer::Remove_Texture_Category') }
  Render(): void { return untranslated('DX8FVFCategoryContainer::Render = 0') }
  Add_Mesh(mmc: MeshModelClass | null): void { return untranslated('DX8FVFCategoryContainer::Add_Mesh = 0') }
  Log(only_visible: boolean): void { return untranslated('DX8FVFCategoryContainer::Log = 0') }
  Check_If_Mesh_Fits(mmc: MeshModelClass | null): boolean { return untranslated('DX8FVFCategoryContainer::Check_If_Mesh_Fits = 0') }
  Get_FVF(): number { return untranslated('DX8FVFCategoryContainer::Get_FVF') }
  Add_Visible_Texture_Category(tex_category: DX8TextureCategoryClass | null, pass: number): void { return untranslated('DX8FVFCategoryContainer::Add_Visible_Texture_Category') }
  Add_Visible_Material_Pass(pass: MaterialPassClass | null, mesh: MeshClass | null): void { return untranslated('DX8FVFCategoryContainer::Add_Visible_Material_Pass') }
  Add_Delayed_Visible_Material_Pass(pass: MaterialPassClass | null, mesh: MeshClass | null): void { return untranslated('DX8FVFCategoryContainer::Add_Delayed_Visible_Material_Pass = 0') }
  Render_Delayed_Procedural_Material_Passes(): void { return untranslated('DX8FVFCategoryContainer::Render_Delayed_Procedural_Material_Passes = 0') }
}

export class DX8RigidFVFCategoryContainer extends DX8FVFCategoryContainer {
  vertex_buffer: VertexBufferClass | null = null
  used_vertices: number = 0
  delayed_matpass_head: unknown = null
  delayed_matpass_tail: unknown = null
  constructor(FVF: number, sorting: boolean) { super(...([] as unknown as ConstructorParameters<typeof DX8FVFCategoryContainer>)); untranslated('DX8RigidFVFCategoryContainer::DX8RigidFVFCategoryContainer') }
  override destroy(): void { return untranslated('DX8RigidFVFCategoryContainer::~DX8RigidFVFCategoryContainer') }
  override Add_Mesh(mmc: MeshModelClass | null): void { return untranslated('DX8RigidFVFCategoryContainer::Add_Mesh') }
  override Log(only_visible: boolean): void { return untranslated('DX8RigidFVFCategoryContainer::Log') }
  override Check_If_Mesh_Fits(mmc: MeshModelClass | null): boolean { return untranslated('DX8RigidFVFCategoryContainer::Check_If_Mesh_Fits') }
  override Render(): void { return untranslated('DX8RigidFVFCategoryContainer::Render') }
  override Add_Delayed_Visible_Material_Pass(pass: MaterialPassClass | null, mesh: MeshClass | null): void { return untranslated('DX8RigidFVFCategoryContainer::Add_Delayed_Visible_Material_Pass') }
  override Render_Delayed_Procedural_Material_Passes(): void { return untranslated('DX8RigidFVFCategoryContainer::Render_Delayed_Procedural_Material_Passes') }
}

export class DX8SkinFVFCategoryContainer extends DX8FVFCategoryContainer {
  VisibleVertexCount: number = 0
  VisibleSkinHead: MeshClass | null = null
  VisibleSkinTail: MeshClass | null = null
  constructor(sorting: boolean) { super(...([] as unknown as ConstructorParameters<typeof DX8FVFCategoryContainer>)); untranslated('DX8SkinFVFCategoryContainer::DX8SkinFVFCategoryContainer') }
  override destroy(): void { return untranslated('DX8SkinFVFCategoryContainer::~DX8SkinFVFCategoryContainer') }
  override Render(): void { return untranslated('DX8SkinFVFCategoryContainer::Render') }
  override Add_Mesh(mmc: MeshModelClass | null): void { return untranslated('DX8SkinFVFCategoryContainer::Add_Mesh') }
  override Log(only_visible: boolean): void { return untranslated('DX8SkinFVFCategoryContainer::Log') }
  override Check_If_Mesh_Fits(mmc: MeshModelClass | null): boolean { return untranslated('DX8SkinFVFCategoryContainer::Check_If_Mesh_Fits') }
  Add_Visible_Skin(mesh: MeshClass | null): void { return untranslated('DX8SkinFVFCategoryContainer::Add_Visible_Skin') }
  override Add_Delayed_Visible_Material_Pass(pass: MaterialPassClass | null, mesh: MeshClass | null): void { return untranslated('DX8SkinFVFCategoryContainer::Add_Delayed_Visible_Material_Pass') }
  override Render_Delayed_Procedural_Material_Passes(): void { return untranslated('DX8SkinFVFCategoryContainer::Render_Delayed_Procedural_Material_Passes') }
  Reset(): void { return untranslated('DX8SkinFVFCategoryContainer::Reset') }
  clearVisibleSkinList(): void { return untranslated('DX8SkinFVFCategoryContainer::clearVisibleSkinList') }
}

export class DX8MeshRendererClass {
  enable_lighting: boolean = false
  camera: CameraClass | null = null
  texture_category_container_lists_rigid: unknown = null
  texture_category_container_list_skin: unknown = null
  visible_decal_meshes: DecalMeshClass | null = null
  constructor() {  }
  destroy(): void { return untranslated('DX8MeshRendererClass::~DX8MeshRendererClass') }
  Init(): void { return untranslated('DX8MeshRendererClass::Init') }
  Shutdown(): void { return untranslated('DX8MeshRendererClass::Shutdown') }
  Flush(): void { return untranslated('DX8MeshRendererClass::Flush') }
  Clear_Pending_Delete_Lists(): void { return untranslated('DX8MeshRendererClass::Clear_Pending_Delete_Lists') }
  Log_Statistics_String(only_visible: boolean): void { return untranslated('DX8MeshRendererClass::Log_Statistics_String') }
  static Request_Log_Statistics(): void { return untranslated('DX8MeshRendererClass::Request_Log_Statistics') }
  Register_Mesh_Type(mmc: MeshModelClass | null): void { return untranslated('DX8MeshRendererClass::Register_Mesh_Type') }
  Unregister_Mesh_Type(mmc: MeshModelClass | null): void { return untranslated('DX8MeshRendererClass::Unregister_Mesh_Type') }
  Set_Camera(cam: CameraClass | null): void { return untranslated('DX8MeshRendererClass::Set_Camera') }
  Peek_Camera(): CameraClass | null { return untranslated('DX8MeshRendererClass::Peek_Camera') }
  Add_To_Render_List(decalmesh: DecalMeshClass | null): void { return untranslated('DX8MeshRendererClass::Add_To_Render_List') }
  Enable_Lighting(enable: boolean): void { return untranslated('DX8MeshRendererClass::Enable_Lighting') }
  Invalidate(shutdown?: boolean): void { return untranslated('DX8MeshRendererClass::Invalidate') }
  Render_Decal_Meshes(): void { return untranslated('DX8MeshRendererClass::Render_Decal_Meshes') }
}

export const TheDX8MeshRenderer = new DX8MeshRendererClass()
