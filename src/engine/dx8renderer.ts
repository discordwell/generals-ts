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

// Translated to TypeScript and changed: dx8renderer.cpp and dx8renderer.h.
//
// Every model that has been drawn once lies in vertex and index buffers that it shares with others of the same format, and its triangles belong to a category for each pass, texture, shader
// and material. An object that is to be drawn only puts tasks into the categories of its model. Flush then goes from category to category, so that states change seldom.
//
// The lists are arrays: Add of MultiListClass puts something at the head, and here at the end of an array that is read backwards. Nothing is made for a picture: tasks are used again.
// Left out: strips and N-patches with their fillers, which are switched off or which no card behind a web page has, decals on meshes, which the game never makes, and what only writes into
// the log.

import { SORT_LEVEL_NONE, FlagsType } from '../formats/w3d_file.ts'
import {
  BUFFER_TYPE_DYNAMIC_DX8, BUFFER_TYPE_DYNAMIC_SORTING, D3DBLEND_DESTCOLOR, D3DFVF_DIFFUSE, D3DFVF_NORMAL, D3DFVF_SPECULAR, D3DFVF_TEX1, D3DFVF_XYZ, D3DRS_ALPHAREF, D3DRS_NORMALIZENORMALS,
  D3DRS_SRCBLEND, D3DTS_WORLD, DX8IndexBufferClass, DX8PolygonRendererClass, DX8VertexBufferClass, DX8Wrapper, DX8_FVF_XYZNUV1, DynamicVBAccessClass, DynamicVBAccessClass_WriteLockClass,
  IndexBufferClass_AppendLockClass, Matrix3D, REF_PTR_SET, RenderObjClass_Material_Override, ShaderClass, ShaderClass_DstBlendFuncType,
  ShaderClass_SrcBlendFuncType, SortingIndexBufferClass, SortingVertexBufferClass, TextureMapperClass_MAPPER_ID_LINEAR_OFFSET, Vector2, Vector3, VertexBufferClass_AppendLockClass, VertexFormatXYZNDUV2, WW3D, dynamic_fvf_type,
  type CameraClass, type IndexBufferClass, type LinearOffsetTextureMapperClass, type MaterialPassClass, type MeshClass, type MeshModelClass, type TextureClass, type VertexBufferClass, type VertexMaterialClass,
} from './all.ts'

const { DSTBLEND_ONE_MINUS_SRC_ALPHA, DSTBLEND_SRC_COLOR, DSTBLEND_ZERO } = ShaderClass_DstBlendFuncType
const { SRCBLEND_SRC_ALPHA, SRCBLEND_ZERO } = ShaderClass_SrcBlendFuncType

const MAX_PASSES = 4
const MAX_TEX_STAGES = 2
/** 'Generals' flag to signal when a mesh didn't fit in streaming vertex buffer. */
const VERTEX_BUFFER_OVERFLOW = 0xffff

type Textures = readonly (TextureClass | null)[]
const same_textures = (a: Textures, b: Textures): boolean => a[0] === b[0] && a[1] === b[1]

function Equal_Material(mat1: VertexMaterialClass | null, mat2: VertexMaterialClass | null): boolean {
  return mat1 === mat2 || (mat1 ? mat1.Get_CRC() : 0) === (mat2 ? mat2.Get_CRC() : 0)
}

function remove<T>(list: T[], item: T): void {
  const index = list.indexOf(item)
  if (index >= 0) list.splice(index, 1)
}

// Memory for the time of a call
const temp = { vertices: new Float32Array(0), normals: new Float32Array(0) }
const theShader = new ShaderClass()
const theAlphaShader = new ShaderClass()
const tmp_world = new Matrix3D()
const mesh_position = new Vector3()
const target = new Vector3()
const oldDiffuse = new Vector3()
const oldUVOffset = new Vector2()

const texture_category_delete_list = new Set<DX8TextureCategoryClass>()
const fvf_category_container_delete_list = new Set<DX8FVFCategoryContainer>()

/**
 * This is a record of a polyrenderer that needs to be rendered for this frame. Since MeshClass instances can share meshmodels (and therefore their dx8 polygon renderers) this record contains a
 * pointer to the polygon renderer and the MeshClass instance that it is being rendered for.
 */
class PolyRenderTaskClass {
  Renderer: DX8PolygonRendererClass | null = null
  Mesh: MeshClass | null = null
  NextVisible: PolyRenderTaskClass | null = null

  static free: PolyRenderTaskClass | null = null
  static make(renderer: DX8PolygonRendererClass, mesh: MeshClass, next: PolyRenderTaskClass | null): PolyRenderTaskClass {
    const task = PolyRenderTaskClass.free ?? new PolyRenderTaskClass()
    PolyRenderTaskClass.free = task.NextVisible
    task.Renderer = renderer
    task.Mesh = mesh
    task.NextVisible = next
    return task
  }
  destroy(): void {
    this.Renderer = null
    this.Mesh = null
    this.NextVisible = PolyRenderTaskClass.free
    PolyRenderTaskClass.free = this
  }
}

/** This is the record of a material pass that needs to be rendered on a particular mesh. These are linked into the FVF container which contains the mesh model. */
class MatPassTaskClass {
  MaterialPass: MaterialPassClass | null = null
  Mesh: MeshClass | null = null
  NextVisible: MatPassTaskClass | null = null

  static free: MatPassTaskClass | null = null
  static make(pass: MaterialPassClass, mesh: MeshClass): MatPassTaskClass {
    const task = MatPassTaskClass.free ?? new MatPassTaskClass()
    MatPassTaskClass.free = task.NextVisible
    pass.Add_Ref()
    task.MaterialPass = pass
    task.Mesh = mesh
    task.NextVisible = null
    return task
  }
  destroy(): void {
    this.MaterialPass!.Release_Ref()
    this.MaterialPass = null
    this.Mesh = null
    this.NextVisible = MatPassTaskClass.free
    MatPassTaskClass.free = this
  }
}

/**
 * This class is used for each Material-Texture-Shader combination that is encountered during rendering. Each polygon_renderer that uses the same 'TextureCategory' will be linked to the
 * 'TextureCategory' object. Then, all polygons will be rendered in 'TextureCategory' batches to reduce the number of stage changes (and most importantly, texture changes) that we cause in DX8.
 */
export class DX8TextureCategoryClass {
  private readonly pass: number
  private readonly textures: (TextureClass | null)[]
  private readonly shader: ShaderClass
  private readonly material: VertexMaterialClass | null
  private PolygonRendererList: DX8PolygonRendererClass[] = []
  private readonly container: DX8FVFCategoryContainer
  /** polygon renderers queued for rendering */
  private render_task_head: PolyRenderTaskClass | null = null
  /** Whether the container has it in its list for this picture. */
  is_visible = false
  /** Forces opaque materials to use the multiply blend - pseudo transparent effect. jba. */
  static m_gForceMultiply = false

  constructor(container: DX8FVFCategoryContainer, texs: Textures, shd: ShaderClass, mat: VertexMaterialClass | null, pass: number) {
    this.pass = pass
    this.shader = shd.clone()
    this.material = mat
    this.container = container
    this.textures = texs.map(tex => REF_PTR_SET(null, tex))
  }
  destroy(): void {
    // Unregistering the mesh where polygon renderers are connected to kills all polygon renderers
    while (this.PolygonRendererList.length > 0) TheDX8MeshRenderer.Unregister_Mesh_Type(this.PolygonRendererList[0]!.Get_Mesh_Model_Class())
    this.textures.forEach((tex, stage) => { this.textures[stage] = REF_PTR_SET(tex, null) })
    texture_category_delete_list.delete(this)
    this.Clear_Render_List()
  }

  Add_Render_Task(p_renderer: DX8PolygonRendererClass, p_mesh: MeshClass): void {
    this.render_task_head = PolyRenderTaskClass.make(p_renderer, p_mesh, this.render_task_head)
    this.container.Add_Visible_Texture_Category(this, this.pass)
  }

  Render(): void {
    for (let i = 0; i < MAX_TEX_STAGES; i++) DX8Wrapper.Set_Texture(i, this.textures[i]!)
    const vmaterial = this.material
    DX8Wrapper.Set_Material(vmaterial)

    // Setup an alpha blend version of this shader just in case it's needed. -MW
    theShader.set(this.shader)
    theAlphaShader.set(theShader)
    theAlphaShader.Set_Src_Blend_Func(SRCBLEND_SRC_ALPHA)
    theAlphaShader.Set_Dst_Blend_Func(DSTBLEND_ONE_MINUS_SRC_ALPHA)
    DX8Wrapper.Set_Shader(theShader)

    if (DX8TextureCategoryClass.m_gForceMultiply && theShader.Get_Dst_Blend_Func() === DSTBLEND_ZERO) {
      theShader.Set_Dst_Blend_Func(DSTBLEND_SRC_COLOR)
      theShader.Set_Src_Blend_Func(SRCBLEND_ZERO)
      DX8Wrapper.Set_Shader(theShader)
      DX8Wrapper.Apply_Render_State_Changes()
      DX8Wrapper.Set_DX8_Render_State(D3DRS_SRCBLEND, D3DBLEND_DESTCOLOR)
    }

    let last_prt: PolyRenderTaskClass | null = null
    for (let prt = this.render_task_head; prt;) {
      const next_prt: PolyRenderTaskClass | null = prt.NextVisible
      const mesh = prt.Mesh!
      if (mesh.Get_Base_Vertex_Offset() === VERTEX_BUFFER_OVERFLOW) {
        // skip this mesh so it gets rendered later after vertices are filled in.
        last_prt = prt
        prt = next_prt
        continue
      }
      this.Render_Task(prt.Renderer!, mesh, vmaterial)

      // remove from list, then delete
      if (last_prt) last_prt.NextVisible = next_prt
      else this.render_task_head = next_prt
      prt.destroy()
      prt = next_prt
    }
  }
  private Render_Task(renderer: DX8PolygonRendererClass, mesh: MeshClass, vmaterial: VertexMaterialClass | null): void {
    // If the user is not installing LightEnvironmentClasses, we leave the lighting render states untouched. This way they can set a couple global lights that affect the entire scene.
    const lenv = mesh.Get_Lighting_Environment()
    if (lenv) DX8Wrapper.Set_Light_Environment(lenv)

    // Support for ALIGNED and ORIENTED camera modes
    const model = mesh.Peek_Model()
    if (model.Get_Flag(FlagsType.ALIGNED)) {
      mesh.Get_Transform().Get_Translation(mesh_position)
      TheDX8MeshRenderer.Peek_Camera()!.Get_Transform().Get_Z_Vector(target)
      Vector3.Add(mesh_position, target, target)
      tmp_world.Obj_Look_At(mesh_position, target, 0)
      DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, tmp_world)
    } else if (model.Get_Flag(FlagsType.ORIENTED)) {
      mesh.Get_Transform().Get_Translation(mesh_position)
      TheDX8MeshRenderer.Peek_Camera()!.Get_Transform().Get_Translation(target)
      tmp_world.Obj_Look_At(mesh_position, target, 0)
      DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, tmp_world)
    } else if (model.Get_Flag(FlagsType.SKIN) || mesh.Is_Transform_Identity()) DX8Wrapper.Set_World_Identity()
    else DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, mesh.Get_Transform())

    if (mesh.Get_ObjectScale() !== 1) DX8Wrapper.Set_DX8_Render_State(D3DRS_NORMALIZENORMALS, 1)

    // Render mesh using either sorting or immediate pipeline
    if (model.Get_Flag(FlagsType.SORT) && WW3D.Is_Sorting_Enabled()) renderer.Render_Sorted(mesh.Get_Base_Vertex_Offset(), mesh.Get_Bounding_Sphere())
    // non-transparent mesh that will be rendered immediately. Okay to adjust the shader/material if necessary
    else if (vmaterial && (mesh.Get_Alpha_Override() !== 1 || mesh.Get_User_Data() instanceof RenderObjClass_Material_Override)) this.Render_Override(renderer, mesh, vmaterial)
    else renderer.Render(mesh.Get_Base_Vertex_Offset())

    if (mesh.Get_ObjectScale() !== 1) DX8Wrapper.Set_DX8_Render_State(D3DRS_NORMALIZENORMALS, 0)
  }
  /** mesh has material override of some kind: another opacity, or a texture that stands elsewhere, as on the tracks of a tank */
  private Render_Override(renderer: DX8PolygonRendererClass, mesh: MeshClass, vmaterial: VertexMaterialClass): void {
    const oldOpacity = vmaterial.Get_Opacity()
    vmaterial.Get_Diffuse(oldDiffuse)
    const matOverride = mesh.Get_User_Data()
    const mapper = vmaterial.Peek_Mapper()
    const oldMapper = matOverride instanceof RenderObjClass_Material_Override && mapper?.Mapper_ID() === TextureMapperClass_MAPPER_ID_LINEAR_OFFSET ? (mapper as LinearOffsetTextureMapperClass) : null
    let oldUVOffsetSyncTime = 0
    if (oldMapper) {
      oldUVOffsetSyncTime = oldMapper.Get_LastUsedSyncTime()
      oldMapper.Set_LastUsedSyncTime(WW3D.Get_Sync_Time()) // make sure zero time passes for the mapper.
      oldMapper.Get_Current_UV_Offset(oldUVOffset)
      oldMapper.Set_Current_UV_Offset((matOverride as RenderObjClass_Material_Override).customUVOffset)
    }

    const alpha = mesh.Get_Alpha_Override()
    if (alpha !== 1) {
      // additive blended mesh can't switch to alpha or we will get a black outline. so adjust diffuse color instead, and keep using additive blending.
      const additive = mesh.Is_Additive()
      if (additive) vmaterial.Set_Diffuse_float_float_float(alpha, alpha, alpha)
      vmaterial.Set_Opacity(alpha)
      DX8Wrapper.Set_Shader(additive ? theShader : theAlphaShader)
      DX8Wrapper.Apply_Render_State_Changes()
      DX8Wrapper.Set_DX8_Render_State(D3DRS_ALPHAREF, Math.trunc(0x60 * alpha))
      renderer.Render(mesh.Get_Base_Vertex_Offset())
      DX8Wrapper.Set_DX8_Render_State(D3DRS_ALPHAREF, 0x60)
      vmaterial.Set_Opacity(oldOpacity)
      vmaterial.Set_Diffuse(oldDiffuse)
      DX8Wrapper.Set_Shader(theShader)
    } else renderer.Render(mesh.Get_Base_Vertex_Offset())

    if (oldMapper) {
      oldMapper.Set_LastUsedSyncTime(oldUVOffsetSyncTime)
      oldMapper.Set_Current_UV_Offset(oldUVOffset)
    }
    DX8Wrapper.Set_Material(null) // force a reset of vertex material since we secretly changed opacity
    DX8Wrapper.Set_Material(vmaterial) // restore previous material.
  }
  Anything_To_Render(): boolean { return this.render_task_head !== null }
  Clear_Render_List(): void {
    while (this.render_task_head) {
      const next = this.render_task_head.NextVisible
      this.render_task_head.destroy()
      this.render_task_head = next
    }
  }

  Peek_Texture(stage: number): TextureClass | null { return this.textures[stage]! }
  Peek_Textures(): Textures { return this.textures }
  Peek_Material(): VertexMaterialClass | null { return this.material }
  Get_Shader(): ShaderClass { return this.shader }
  Get_Polygon_Renderer_List(): readonly DX8PolygonRendererClass[] { return this.PolygonRendererList }
  Get_Container(): DX8FVFCategoryContainer { return this.container }

  /** Adds those triangles of the mesh to the index buffer whose number in `types` is type. Returns the number of indices. */
  Add_Mesh(mmc: MeshModelClass, types: Uint8Array, type: number, vertex_offset: number, index_offset: number, index_buffer: IndexBufferClass, pass: number): number {
    // Count the polygons in the given mesh in the given pass which match this texture category
    let polygons = 0
    for (const t of types) if (t === type) polygons++
    const index_count = polygons * 3

    const p_renderer = new DX8PolygonRendererClass(index_count, mmc, this, vertex_offset, index_offset, pass)
    this.PolygonRendererList.push(p_renderer)

    const src_indices = mmc.Get_Polygon_Array()
    const lock = new IndexBufferClass_AppendLockClass(index_buffer, index_offset, index_count)
    const { u16, offset } = lock.Get_Index_Array()
    let to = offset >> 1
    let vmin = 0xffff
    let vmax = 0
    // Iterate over the polys for this pass, adding each one that matches this texture+material+shader
    for (let i = 0; i < types.length; i++) {
      if (types[i] !== type) continue
      for (let k = 0; k < 3; k++) {
        const idx = src_indices[3 * i + k]! + vertex_offset
        vmin = Math.min(vmin, idx)
        vmax = Math.max(vmax, idx)
        u16[to++] = idx
      }
    }
    lock.destroy()
    // Remember the min and max vertex indices that these polygons used (for optimization)
    p_renderer.Set_Vertex_Index_Range(vmin, vmax - vmin + 1)
    return index_count
  }

  Remove_Polygon_Renderer(p_renderer: DX8PolygonRendererClass): void {
    remove(this.PolygonRendererList, p_renderer)
    p_renderer.Set_Texture_Category(null)
    if (this.PolygonRendererList.length === 0) {
      this.container.Remove_Texture_Category(this)
      texture_category_delete_list.add(this)
    }
  }
  Add_Polygon_Renderer(p_renderer: DX8PolygonRendererClass): void {
    this.PolygonRendererList.unshift(p_renderer)
    p_renderer.Set_Texture_Category(this)
  }

  /** Force multiply blend on all objects inserted from now on. (Doesn't affect the objects that are already in the lists) */
  static SetForceMultiply(multiply: boolean): void { DX8TextureCategoryClass.m_gForceMultiply = multiply }
}

/** Meshes of one format of vertices that share an index buffer. */
export abstract class DX8FVFCategoryContainer {
  protected readonly texture_category_list: DX8TextureCategoryClass[][] = Array.from({ length: MAX_PASSES }, () => [])
  /** The last one is the head of the C++'s list. */
  protected readonly visible_texture_category_list: DX8TextureCategoryClass[][] = Array.from({ length: MAX_PASSES }, () => [])
  protected visible_matpass_head: MatPassTaskClass | null = null
  protected visible_matpass_tail: MatPassTaskClass | null = null
  protected index_buffer: IndexBufferClass | null = null
  protected used_indices = 0
  protected readonly FVF: number
  protected readonly uv_coordinate_channels: number
  protected readonly sorting: boolean
  protected AnythingToRender = false
  /** The list of the renderer that it is in. */
  private readonly list: DX8FVFCategoryContainer[]

  constructor(list: DX8FVFCategoryContainer[], FVF: number, sorting: boolean) {
    this.list = list
    this.FVF = FVF
    this.sorting = sorting
    this.uv_coordinate_channels = (FVF & 0xf00) / D3DFVF_TEX1
    list.push(this)
  }
  destroy(): void {
    for (const categories of this.texture_category_list) for (let tex = categories.shift(); tex; tex = categories.shift()) tex.destroy()
    this.index_buffer?.Release_Ref()
    this.index_buffer = null
    fvf_category_container_delete_list.delete(this)
    remove(this.list, this)
  }

  static Define_FVF(mmc: MeshModelClass): number {
    if (mmc.Get_Flag(FlagsType.SORT) && WW3D.Is_Sorting_Enabled()) return dynamic_fvf_type
    let fvf = D3DFVF_XYZ | (mmc.Get_UV_Array_Count() * D3DFVF_TEX1)
    if (mmc.Get_Color_Array(0, false)) fvf |= D3DFVF_DIFFUSE
    if (mmc.Get_Color_Array(1, false)) fvf |= D3DFVF_SPECULAR
    if (mmc.Needs_Vertex_Normals()) fvf |= D3DFVF_NORMAL // Realtime-lit
    return fvf
  }
  Is_Sorting(): boolean { return this.sorting }
  Get_FVF(): number { return this.FVF }

  Change_Polygon_Renderer_Texture(
    polygon_renderer_list: readonly DX8PolygonRendererClass[], texture: TextureClass | null, new_texture: TextureClass | null, pass: number, stage: number,
  ): void {
    if (texture === new_texture) return
    this.Move_Polygon_Renderers(
      polygon_renderer_list, pass, src => src.Peek_Texture(stage) === texture,
      src => this.Find_Or_Make_Texture_Category(src.Peek_Textures().map((tex, s) => (s === stage ? new_texture : tex)), src.Peek_Material(), src.Get_Shader(), pass),
    )
  }
  Change_Polygon_Renderer_Material(polygon_renderer_list: readonly DX8PolygonRendererClass[], vmat: VertexMaterialClass | null, new_vmat: VertexMaterialClass | null, pass: number): void {
    if (vmat === new_vmat) return
    this.Move_Polygon_Renderers(
      polygon_renderer_list, pass, src => src.Peek_Material() === vmat,
      src => this.Find_Or_Make_Texture_Category(src.Peek_Textures(), new_vmat, src.Get_Shader(), pass),
    )
  }
  /** Moves all polygon renderers of the list that belong to a category of this pass which is to be left. */
  private Move_Polygon_Renderers(
    polygon_renderer_list: readonly DX8PolygonRendererClass[], pass: number, leaves: (src: DX8TextureCategoryClass) => boolean, destination: (src: DX8TextureCategoryClass) => DX8TextureCategoryClass,
  ): void {
    for (const pr of polygon_renderer_list) {
      const src = pr.Get_Texture_Category()!
      if (pr.Get_Pass() !== pass || !leaves(src)) continue
      const dest = destination(src)
      dest.Add_Polygon_Renderer(pr)
      src.Remove_Polygon_Renderer(pr)
      pr.Set_Texture_Category(dest)
    }
  }
  /** Tries to find a DX8TextureCategoryClass in this FVF container which matches the given textures (one per stage), material and shader combination. */
  private Find_Or_Make_Texture_Category(texs: Textures, mat: VertexMaterialClass | null, shader: ShaderClass, pass: number): DX8TextureCategoryClass {
    const list = this.texture_category_list[pass]!
    const found = list.find(category => same_textures(category.Peek_Textures(), texs) && category.Get_Shader().equals(shader) && Equal_Material(category.Peek_Material(), mat))
    if (found) return found
    const new_tex_category = new DX8TextureCategoryClass(this, texs, shader, mat, pass)
    // Add the texture category object into the list, immediately after any existing texture category object which uses the same texture. This will result in the list always having matching
    // texture categories next to each other.
    const similar = list.findIndex(category => category.Peek_Texture(0) === texs[0])
    list.splice(similar < 0 ? list.length : similar + 1, 0, new_tex_category)
    return new_tex_category
  }
  Remove_Texture_Category(tex_category: DX8TextureCategoryClass): void {
    for (const list of this.texture_category_list) remove(list, tex_category)
    // If any of the texture category lists has anything in it, no need to delete this container
    if (this.texture_category_list.every(list => list.length === 0)) fvf_category_container_delete_list.add(this)
  }

  protected Generate_Texture_Categories(mmc: MeshModelClass, vertex_offset: number): void {
    const polygon_count = mmc.Get_Polygon_Count()
    const pass_count = Math.min(mmc.Get_Pass_Count(), MAX_PASSES)
    // If we don't have an index buffer yet, allocate one. Make it hold at least 12000 entries, more if the mesh requires it.
    if (!this.index_buffer) {
      const ib_size = Math.max(12000, polygon_count * 3 * pass_count)
      this.index_buffer = this.sorting ? new SortingIndexBufferClass(ib_size) : new DX8IndexBufferClass(ib_size)
    }
    const polys = mmc.Get_Polygon_Array()
    for (let pass = 0; pass < pass_count; pass++) {
      // Which category each triangle belongs to
      const categories: DX8TextureCategoryClass[] = []
      const types = new Uint8Array(polygon_count)
      const has_arrays = mmc.Has_Texture_Array(pass, 0) || mmc.Has_Texture_Array(pass, 1) || mmc.Has_Material_Array(pass) || mmc.Has_Shader_Array(pass)
      for (let i = 0; i < (has_arrays ? polygon_count : Math.min(polygon_count, 1)); i++) {
        const texs = [mmc.Peek_Texture(i, pass, 0), mmc.Peek_Texture(i, pass, 1)]
        const category = this.Find_Or_Make_Texture_Category(texs, mmc.Peek_Material(polys[3 * i]!, pass), mmc.Get_Shader(i, pass), pass)
        let type = categories.indexOf(category)
        if (type < 0) type = categories.push(category) - 1
        types[i] = type
      }
      categories.forEach((category, type) => { this.used_indices += category.Add_Mesh(mmc, types, type, vertex_offset, this.used_indices, this.index_buffer!, pass) })
    }
  }
  /** Whether the indices of the mesh find room. */
  protected Check_If_Indices_Fit(mmc: MeshModelClass): boolean {
    return !this.index_buffer || mmc.Get_Polygon_Count() * 3 * mmc.Get_Pass_Count() <= this.index_buffer.Get_Index_Count() - this.used_indices
  }

  abstract Render(): void
  abstract Add_Mesh(mmc: MeshModelClass): void
  abstract Check_If_Mesh_Fits(mmc: MeshModelClass): boolean

  Add_Visible_Texture_Category(tex_category: DX8TextureCategoryClass, pass: number): void {
    if (!tex_category.is_visible) {
      tex_category.is_visible = true
      this.visible_texture_category_list[pass]!.push(tex_category)
    }
    this.AnythingToRender = true
  }

  /**
   * Material pass rendering. The following two functions allow procedural material passes to be applied to meshes in this FVF category. In certain cases, the game will *only* render the
   * procedural pass and not the base materials for the mesh. When this happens there can be rendering errors unless these procedural passes are rendered after all of the meshes in the scene.
   * The virtual method Add_Delayed_Material_Pass is used in this case.
   */
  Add_Visible_Material_Pass(pass: MaterialPassClass, mesh: MeshClass): void {
    const new_mpr = MatPassTaskClass.make(pass, mesh)
    if (this.visible_matpass_tail) this.visible_matpass_tail.NextVisible = new_mpr
    else this.visible_matpass_head = new_mpr
    this.visible_matpass_tail = new_mpr
    this.AnythingToRender = true
  }
  abstract Add_Delayed_Visible_Material_Pass(pass: MaterialPassClass, mesh: MeshClass): void
  abstract Render_Delayed_Procedural_Material_Passes(): void

  protected Render_Procedural_Material_Passes(): void {
    let last_mpr: MatPassTaskClass | null = null
    for (let mpr = this.visible_matpass_head; mpr;) {
      const next_mpr: MatPassTaskClass | null = mpr.NextVisible
      if (mpr.Mesh!.Get_Base_Vertex_Offset() === VERTEX_BUFFER_OVERFLOW) last_mpr = mpr // skip this mesh so it gets rendered later after vertices are filled in.
      else {
        mpr.Mesh!.Render_Material_Pass(mpr.MaterialPass!, this.index_buffer!)
        // remove from list, then delete
        if (last_mpr) last_mpr.NextVisible = next_mpr
        else this.visible_matpass_head = next_mpr
        mpr.destroy()
      }
      mpr = next_mpr
    }
    this.visible_matpass_tail = last_mpr
  }
}

/** This is an FVFCategoryContainer for rigid (non-skin) meshes */
export class DX8RigidFVFCategoryContainer extends DX8FVFCategoryContainer {
  private vertex_buffer: VertexBufferClass | null = null
  private used_vertices = 0
  private delayed_matpass_head: MatPassTaskClass | null = null
  private delayed_matpass_tail: MatPassTaskClass | null = null

  override destroy(): void {
    super.destroy()
    this.vertex_buffer?.Release_Ref()
    this.vertex_buffer = null
  }

  Check_If_Mesh_Fits(mmc: MeshModelClass): boolean {
    if (!this.vertex_buffer) return true // No VB created - mesh will fit as a new vb will be created when inserting
    return mmc.Get_Vertex_Count() <= this.vertex_buffer.Get_Vertex_Count() - this.used_vertices && this.Check_If_Indices_Fit(mmc)
  }

  Add_Mesh(mmc: MeshModelClass): void {
    const { FVF } = this
    const needed_vertices = mmc.Get_Vertex_Count()
    // This FVFCategoryContainer doesn't have a vertex buffer yet so allocate one big enough to contain this mesh.
    if (!this.vertex_buffer) {
      const vb_size = Math.max(4000, needed_vertices)
      this.vertex_buffer = this.sorting ? new SortingVertexBufferClass(vb_size) : new DX8VertexBufferClass(FVF, vb_size)
    }

    // Append this mesh's vertices to the vertex buffer.
    const lock = new VertexBufferClass_AppendLockClass(this.vertex_buffer, this.used_vertices, needed_vertices)
    const { f32, u32, offset } = lock.Get_Vertex_Array()
    const fi = this.vertex_buffer.FVF_Info()
    const size = fi.Get_FVF_Size() >> 2
    const first = offset >> 2
    const locs = mmc.Get_Vertex_Array()
    const norms = FVF & D3DFVF_NORMAL ? mmc.Get_Vertex_Normal_Array() : null
    for (let i = 0, to = first; i < 3 * needed_vertices; i += 3, to += size) {
      f32[to] = locs[i]!
      f32[to + 1] = locs[i + 1]!
      f32[to + 2] = locs[i + 2]!
      if (!norms) continue
      f32[to + 3] = norms[i]!
      f32[to + 4] = norms[i + 1]!
      f32[to + 5] = norms[i + 2]!
    }
    const colors = (bit: number, bytes: number, array: Uint32Array | null): void => {
      if (!(FVF & bit)) return
      for (let i = 0, to = first + (bytes >> 2); i < needed_vertices; i++, to += size) u32[to] = array ? array[i]! : 0xffffffff
    }
    colors(D3DFVF_DIFFUSE, fi.Get_Diffuse_Offset(), mmc.Get_Color_Array(0, false))
    colors(D3DFVF_SPECULAR, fi.Get_Specular_Offset(), mmc.Get_Color_Array(1, false))

    // Append the UV coordinates to the vertex buffer
    for (let j = 0; j < this.uv_coordinate_channels; j++) {
      const uvs = mmc.Get_UV_Array_By_Index(j)
      if (!uvs) continue
      for (let i = 0, to = first + (fi.Get_Tex_Offset(j) >> 2); i < 2 * needed_vertices; i += 2, to += size) {
        f32[to] = uvs[i]!
        f32[to + 1] = uvs[i + 1]!
      }
    }
    lock.destroy()

    this.Generate_Texture_Categories(mmc, this.used_vertices)
    this.used_vertices += needed_vertices
  }

  /** Generic render function for rigid meshes */
  Render(): void {
    if (!this.AnythingToRender) return
    this.AnythingToRender = false
    DX8Wrapper.Set_Vertex_Buffer(this.vertex_buffer)
    DX8Wrapper.Set_Index_Buffer(this.index_buffer, 0)
    for (const list of this.visible_texture_category_list) {
      for (let tex = list.pop(); tex; tex = list.pop()) {
        tex.is_visible = false
        tex.Render()
      }
    }
    this.Render_Procedural_Material_Passes()
  }

  /**
   * This method adds a material pass which must be rendered after all of the other rendering is complete. This is needed whenever a mesh turns off its base passes and renders a translucent
   * pass on its geometry.
   */
  Add_Delayed_Visible_Material_Pass(pass: MaterialPassClass, mesh: MeshClass): void {
    const new_mpr = MatPassTaskClass.make(pass, mesh)
    if (this.delayed_matpass_tail) this.delayed_matpass_tail.NextVisible = new_mpr
    else this.delayed_matpass_head = new_mpr
    this.delayed_matpass_tail = new_mpr
  }
  Render_Delayed_Procedural_Material_Passes(): void {
    if (!this.delayed_matpass_head) return
    DX8Wrapper.Set_Vertex_Buffer(this.vertex_buffer)
    DX8Wrapper.Set_Index_Buffer(this.index_buffer, 0)
    for (let mpr: MatPassTaskClass | null = this.delayed_matpass_head; mpr;) {
      mpr.Mesh!.Render_Material_Pass(mpr.MaterialPass!, this.index_buffer!)
      const next_mpr: MatPassTaskClass | null = mpr.NextVisible
      mpr.destroy()
      mpr = next_mpr
    }
    this.delayed_matpass_head = this.delayed_matpass_tail = null
  }
}

/** This is an FVFCategoryContainer for skin meshes: their vertices are computed anew for each picture. */
export class DX8SkinFVFCategoryContainer extends DX8FVFCategoryContainer {
  private VisibleVertexCount = 0
  private VisibleSkinHead: MeshClass | null = null
  private VisibleSkinTail: MeshClass | null = null

  constructor(list: DX8FVFCategoryContainer[], sorting: boolean) { super(list, DX8_FVF_XYZNUV1, sorting) }
  override destroy(): void {
    this.clearVisibleSkinList()
    super.destroy()
  }

  Check_If_Mesh_Fits(mmc: MeshModelClass): boolean { return this.Check_If_Indices_Fit(mmc) }
  Add_Mesh(mmc: MeshModelClass): void { this.Generate_Texture_Categories(mmc, 0) }

  Render(): void {
    if (!this.AnythingToRender) return
    this.AnythingToRender = false
    DX8Wrapper.Set_Vertex_Buffer(null) // Free up the reference to the current vertex buffer (in case it is the dynamic, which may have to be resized)

    // 'Generals' customization to allow more than 65535 vertices: clamp vertex count to maximum size that can be indexed by 16-bit index
    const maxVertexCount = Math.min(this.VisibleVertexCount, 65535)
    const vb = new DynamicVBAccessClass(this.sorting ? BUFFER_TYPE_DYNAMIC_SORTING : BUFFER_TYPE_DYNAMIC_DX8, dynamic_fvf_type, maxVertexCount)
    let remainingMesh = this.VisibleSkinHead
    while (remainingMesh) {
      const lock = new DynamicVBAccessClass_WriteLockClass(vb)
      const { f32, u32, offset } = lock.Get_Formatted_Vertex_Array()
      let vertex_offset = 0
      let mesh: MeshClass | null = remainingMesh
      remainingMesh = null
      for (; mesh; mesh = mesh.Peek_Next_Visible_Skin()) {
        const mesh_vertex_count = mesh.Peek_Model().Get_Vertex_Count()
        // 'Generals' mod to deal with cases where not all meshes fit in VB. One that has been drawn already is passed over again, since it has no tasks any more.
        if (remainingMesh || vertex_offset + mesh_vertex_count > maxVertexCount) {
          mesh.Set_Base_Vertex_Offset(VERTEX_BUFFER_OVERFLOW)
          remainingMesh ??= mesh
          continue
        }
        DX8SkinFVFCategoryContainer.Write_Vertices(mesh, f32, u32, (offset >> 2) + vertex_offset * VertexFormatXYZNDUV2.SIZE)
        mesh.Set_Base_Vertex_Offset(vertex_offset)
        vertex_offset += mesh_vertex_count
      }
      lock.destroy()

      DX8Wrapper.Set_Vertex_Buffer_DynamicVBAccessClass(vb)
      DX8Wrapper.Set_Index_Buffer(this.index_buffer, 0)
      // Flush the meshes which fit in the vertex buffer, applying all texture variations
      for (const list of this.visible_texture_category_list) for (let i = list.length - 1; i >= 0; i--) list[i]!.Render()
      this.Render_Procedural_Material_Passes()
    }
    vb.destroy()

    // remove all the rendered data from queues
    for (const list of this.visible_texture_category_list) for (let tex = list.pop(); tex; tex = list.pop()) tex.is_visible = false
    this.clearVisibleSkinList()
  }
  private static Write_Vertices(mesh: MeshClass, f32: Float32Array, u32: Uint32Array, first: number): void {
    const mmc = mesh.Peek_Model()
    const count = mmc.Get_Vertex_Count()
    if (temp.vertices.length < 3 * count) {
      temp.vertices = new Float32Array(3 * count)
      temp.normals = new Float32Array(3 * count)
    }
    const { vertices, normals } = temp
    const uv0 = mmc.Get_UV_Array_By_Index(0)
    const uv1 = mmc.Get_UV_Array_By_Index(1)
    const diffuse = mmc.Get_Color_Array(0, false)
    mesh.Get_Deformed_Vertices(vertices, normals)
    for (let v = 0, to = first; v < count; v++, to += VertexFormatXYZNDUV2.SIZE) {
      f32[to] = vertices[3 * v]!
      f32[to + 1] = vertices[3 * v + 1]!
      f32[to + 2] = vertices[3 * v + 2]!
      f32[to + 3] = normals[3 * v]!
      f32[to + 4] = normals[3 * v + 1]!
      f32[to + 5] = normals[3 * v + 2]!
      u32[to + 6] = diffuse ? diffuse[v]! : 0xffffffff // white as in the reference, and not 0, which nobody sees where a mesh is not lit
      f32[to + 7] = uv0 ? uv0[2 * v]! : 0
      f32[to + 8] = uv0 ? uv0[2 * v + 1]! : 0
      f32[to + 9] = uv1 ? uv1[2 * v]! : 0
      f32[to + 10] = uv1 ? uv1[2 * v + 1]! : 0
    }
  }

  Add_Visible_Skin(mesh: MeshClass): void {
    if (mesh.Peek_Next_Visible_Skin() !== null || mesh === this.VisibleSkinTail) return
    this.VisibleSkinTail ??= mesh
    mesh.Set_Next_Visible_Skin(this.VisibleSkinHead)
    this.VisibleSkinHead = mesh
    this.VisibleVertexCount += mesh.Peek_Model().Get_Vertex_Count()
  }
  private clearVisibleSkinList(): void {
    while (this.VisibleSkinHead) {
      const next: MeshClass | null = this.VisibleSkinHead.Peek_Next_Visible_Skin()
      this.VisibleSkinHead.Set_Next_Visible_Skin(null)
      this.VisibleSkinHead = next
    }
    this.VisibleSkinTail = null
    this.VisibleVertexCount = 0
  }

  /** Since skins are already rendered after the rigid meshes, this simply routes into the Add_Visible_Material_Pass method and no extra overhead is added. */
  Add_Delayed_Visible_Material_Pass(pass: MaterialPassClass, mesh: MeshClass): void { this.Add_Visible_Material_Pass(pass, mesh) }
  Render_Delayed_Procedural_Material_Passes(): void {}
}

/**
 * This object is controller for the entire DX8 mesh rendering system. It organizes mesh fragments into groups based on FVF, texture, and material. During rendering, a list of the visible mesh
 * fragments is composed and rendered. There is a global instance of this class called TheDX8MeshRenderer that should be used for all mesh rendering.
 */
export class DX8MeshRendererClass {
  private camera: CameraClass | null = null
  /** One list for each format of vertices. */
  private texture_category_container_lists_rigid: DX8FVFCategoryContainer[][] = []
  private texture_category_container_list_skin: DX8FVFCategoryContainer[] = []

  Init(): void {}
  Shutdown(): void {
    this.Invalidate()
    this.Clear_Pending_Delete_Lists()
  }

  Clear_Pending_Delete_Lists(): void {
    for (const category of texture_category_delete_list) category.destroy()
    for (const container of fvf_category_container_delete_list) container.destroy()
  }

  Unregister_Mesh_Type(mmc: MeshModelClass): void {
    while (mmc.PolygonRendererList.length > 0) mmc.PolygonRendererList.shift()!.destroy()
  }
  Register_Mesh_Type(mmc: MeshModelClass): void {
    const sorting = mmc.Get_Flag(FlagsType.SORT) !== 0 && WW3D.Is_Sorting_Enabled() && mmc.Get_Sort_Level() === SORT_LEVEL_NONE
    const fits = (container: DX8FVFCategoryContainer): boolean => container.Is_Sorting() === sorting && container.Check_If_Mesh_Fits(mmc)

    if (mmc.Get_Flag(FlagsType.SKIN) && mmc.VertexBoneLink) {
      const list = this.texture_category_container_list_skin
      const container = list.find(fits) ?? new DX8SkinFVFCategoryContainer(list, sorting)
      container.Add_Mesh(mmc)
      return
    }
    // Search for an existing FVF Category Container that matches this mesh. Future meshes that use this FVF will also be able to use this container.
    const fvf = DX8FVFCategoryContainer.Define_FVF(mmc)
    let list = this.texture_category_container_lists_rigid.find(list => list.length === 0 || list[0]!.Get_FVF() === fvf)
    if (!list) this.texture_category_container_lists_rigid.push(list = [])
    const container = list.find(fits) ?? new DX8RigidFVFCategoryContainer(list, fvf, sorting)
    container.Add_Mesh(mmc)
  }

  Set_Camera(cam: CameraClass | null): void { this.camera = cam }
  Peek_Camera(): CameraClass | null { return this.camera }

  /** Render all meshes that are added to visible lists */
  Flush(): void {
    if (!this.camera) return
    // Render the FVF categories. Note that it is critical that skins be rendered *after* the rigid meshes. This is caused by the fact that an object may have its base passes disabled and a
    // translucent procedural material pass rendered instead. In this case, technically we have to delay rendering of the material pass but for skins we just render these passes as we go
    // because we can assume that the bulk of the meshes have already been drawn (there would be extra overhead involved in solving this for skins)
    for (const list of this.texture_category_container_lists_rigid) for (const container of list) container.Render()
    for (const container of this.texture_category_container_list_skin) container.Render()
    // Render the translucent procedural material passes that were applied to meshes that had their base passes disabled.
    for (const list of this.texture_category_container_lists_rigid) for (const container of list) container.Render_Delayed_Procedural_Material_Passes()
    DX8Wrapper.Set_Vertex_Buffer(null)
    DX8Wrapper.Set_Index_Buffer(null, 0)
  }

  /** This should be called at the beginning of a game or menu or after a major modifications to the scene... */
  Invalidate(): void {
    for (const list of this.texture_category_container_lists_rigid) while (list.length > 0) list[0]!.destroy()
    while (this.texture_category_container_list_skin.length > 0) this.texture_category_container_list_skin[0]!.destroy()
    this.texture_category_container_lists_rigid = []
  }
}

export const TheDX8MeshRenderer = new DX8MeshRendererClass()
