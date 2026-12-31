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

// Translated to TypeScript and changed: mesh.cpp, mesh.h and the loader of meshes in proto.cpp.
//
// Not here is what the game never asks for: decals on meshes, Special_Render, Contains, and moving boxes against a mesh.

import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { Load_Mesh, type W3dMesh } from '../formats/w3d.ts'
import * as F from '../formats/w3d_file.ts'
import {
  BUFFER_TYPE_DYNAMIC_DX8, BUFFER_TYPE_DYNAMIC_SORTING, CollisionMath, CollisionMath_OverlapType, D3DTS_WORLD, DX8SkinFVFCategoryContainer, DX8Wrapper, DynamicIBAccessClass,
  DynamicIBAccessClass_WriteLockClass, LightEnvironmentClass, Load_Texture, MaterialPassClass, Matrix3D, MeshModelClass, OBBoxClass, OBBoxIntersectionTestClass, PrimitivePrototypeClass,
  PrototypeLoaderClass, RayCollisionTestClass, RenderInfoClass_RINFO_OVERRIDE_FLAGS, RenderObjClass, RenderObjClass_CLASSID_MESH, ShaderClass_AlphaTestType, ShaderClass_DstBlendFuncType,
  ShaderClass_SrcBlendFuncType, Vector3, WW3D, WW3DAssetManager, type AABoxClass, type AABoxIntersectionTestClass, type IndexBufferClass, type MaterialInfoClass, type PrototypeClass,
  type RenderInfoClass, type SphereClass, type TextureClass, type VertexMaterialClass,
} from './all.ts'

const { ALPHATEST_ENABLE } = ShaderClass_AlphaTestType
const { DSTBLEND_ONE, DSTBLEND_ZERO } = ShaderClass_DstBlendFuncType
const { SRCBLEND_ONE, SRCBLEND_SRC_ALPHA } = ShaderClass_SrcBlendFuncType
const { RINFO_OVERRIDE_ADDITIONAL_PASSES_ONLY, RINFO_OVERRIDE_SHADOW_RENDERING } = RenderInfoClass_RINFO_OVERRIDE_FLAGS

const sc = new Vector3()
const world = new Matrix3D()
const world_to_obj = new Matrix3D()
const mesh_position = new Vector3()
const emissive = new Vector3()
const view_dir = new Vector3()
const localbox = new OBBoxClass()
const temp_apt: number[] = []

/** Many triangles that move as one. Copies share the model until one of them is changed. */
export class MeshClass extends RenderObjClass {
  protected Model: MeshModelClass
  /** cached light environment for this mesh, or null. The mesh has its own copy, since the caller changes its for the next object. */
  protected LightEnvironment: LightEnvironmentClass | null = null
  protected m_localLightEnv: LightEnvironmentClass | null = null
  /** added for 'Generals' to allow variable alpha on meshes. */
  protected m_alphaOverride = 1
  /** added for 'Generals' to allow variable emissive on additional passes. */
  protected m_materialPassEmissiveOverride = 1
  /** added for 'Generals' to allow variable alpha on additional render passes. */
  protected m_materialPassAlphaOverride = 1
  /** offset to our first vertex in whatever vb this mesh is in. */
  protected BaseVertexOffset = 0
  /** linked list of visible skins */
  protected NextVisibleSkin: MeshClass | null = null

  constructor(src: MeshClass | MeshModelClass) {
    super(src instanceof MeshClass ? src : null)
    if (src instanceof MeshClass) {
      this.Model = src.Model
      this.BaseVertexOffset = src.BaseVertexOffset
    } else {
      this.Model = src
      this.Take_Attributes(src)
    }
  }
  override set(that: MeshClass): this {
    if (this !== that) {
      super.set(that)
      this.Model = that.Model
      this.BaseVertexOffset = that.BaseVertexOffset
      this.LightEnvironment = null
    }
    return this
  }
  /** Pull interesting stuff out of the w3d attributes bits, and say whether some of the mesh can be seen through: the end of MeshClass::Load_W3D. */
  private Take_Attributes(model: MeshModelClass): void {
    const attributes = model.Get_W3D_Attributes()
    this.Set_Collision_Type(((attributes & F.W3D_MESH_FLAG_COLLISION_TYPE_MASK) >> F.W3D_MESH_FLAG_COLLISION_TYPE_SHIFT) << 1)
    this.Set_Hidden((attributes & F.W3D_MESH_FLAG_HIDDEN) !== 0)

    // Indicate whether this mesh is translucent. The mesh is considered translucent if sorting has been enabled (alpha blending on pass 0) or if pass0 contains alpha-test.
    let is_translucent = model.Get_Flag(F.FlagsType.SORT) !== 0
    let is_alpha = false // keep track of alpha pieces that require sorting (including static sort lists).
    let is_additive = false
    for (const shader of model.DefMatDesc.Get_Shader_Array(0, false) ?? [model.Get_Single_Shader(0)]) {
      const alpha_test = shader.Get_Alpha_Test() === ALPHATEST_ENABLE
      const [src, dst] = [shader.Get_Src_Blend_Func(), shader.Get_Dst_Blend_Func()]
      is_translucent ||= alpha_test
      is_alpha ||= (dst !== DSTBLEND_ZERO || src !== SRCBLEND_ONE) && !alpha_test
      is_additive ||= dst === DSTBLEND_ONE && src === SRCBLEND_ONE
    }
    this.Set_Translucent(is_translucent)
    this.Set_Alpha(is_alpha)
    this.Set_Additive(is_additive)
  }

  Clone(): RenderObjClass { return new MeshClass(this) }
  override Class_ID(): number { return RenderObjClass_CLASSID_MESH }
  override Get_Name(): string { return this.Model.Get_Name() }
  override Set_Name(name: string): void { this.Model.Set_Name(name) }
  override Get_Num_Polys(): number { return this.Model.Get_Pass_Count() * this.Model.Get_Polygon_Count() }
  Get_W3D_Flags(): number { return this.Model.Get_W3D_Attributes() }
  Get_User_Text(): string | null { return this.Model.Get_User_Text() }
  Get_Model(): MeshModelClass { return this.Model }
  Peek_Model(): MeshModelClass { return this.Model }
  override Get_Material_Info(): MaterialInfoClass { return this.Model.MatInfo }
  override Get_Sort_Level(): number { return this.Model.Get_Sort_Level() }
  override Set_Sort_Level(level: number): void { this.Model.Set_Sort_Level(level) }
  Replace_Texture(texture: TextureClass, new_texture: TextureClass): void { this.Model.Replace_Texture(texture, new_texture) }
  Replace_VertexMaterial(vmat: VertexMaterialClass, new_vmat: VertexMaterialClass): void { this.Model.Replace_VertexMaterial(vmat, new_vmat) }

  /** Gives this mesh a model of its own. The C++ does nothing if no other mesh uses it, which cannot be known here. */
  Make_Unique(_force_meshmdl_clone: boolean = false): void { this.Model = this.Model.clone() }
  override Scale(scale: number): void {
    if (scale === 1) return
    this.Scale_float_float_float(scale, scale, scale)
  }
  override Scale_float_float_float(scalex: number, scaley: number, scalez: number): void {
    sc.Set(scalex, scaley, scalez)
    this.Make_Unique()
    this.Model.Make_Geometry_Unique()
    this.Model.Scale(sc)
    this.Invalidate_Cached_Bounding_Volumes()
    // Now update the object space bounding volumes of this object's container:
    this.Get_Container()?.Update_Obj_Space_Bounding_Volumes()
  }

  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { this.Model.Get_Bounding_Sphere(sphere) }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { this.Model.Get_Bounding_Box(box) }
  protected override Update_Cached_Bounding_Volumes(): void {
    const sphere = this.CachedBoundingSphere
    this.Get_Obj_Space_Bounding_Sphere(sphere)
    this.Get_Transform().mulVector3(sphere.Center)
    // If we are camera-aligned or -oriented, we don't know which way we are facing at this point, so the box we return needs to contain the sphere. Otherwise do the normal computation.
    if (this.Model.Get_Flag(F.FlagsType.ALIGNED | F.FlagsType.ORIENTED)) {
      this.CachedBoundingBox.Center.set(sphere.Center)
      this.CachedBoundingBox.Extent.Set(sphere.Radius, sphere.Radius, sphere.Radius)
    } else {
      this.Get_Obj_Space_Bounding_Box(this.CachedBoundingBox)
      this.CachedBoundingBox.Transform(this.Get_Transform())
    }
    this.Validate_Cached_Bounding_Volumes()
  }

  /** Gets the vertices, and the normals, as the skeleton of the container has moved them. */
  Get_Deformed_Vertices(dst_vert: Float32Array, dst_norm: Float32Array | null = null): void {
    this.Model.get_deformed_vertices(dst_vert, dst_norm, this.Container!.Get_HTree()!)
  }

  /** If this mesh model has never been rendered, we need to generate the DX8 datastructures */
  Render(rinfo: RenderInfoClass): void {
    if (!this.Is_Not_Hidden_At_All()) return
    const model = this.Model
    const sort_level = model.Get_Sort_Level()
    // If static sort lists are enabled and this mesh has a sort level, put it on the list instead of rendering it.
    if (WW3D.Are_Static_Sort_Lists_Enabled() && sort_level !== F.SORT_LEVEL_NONE) {
      this.Take_Overrides(rinfo)
      WW3D.Add_To_Static_Sort_List(this, sort_level)
      return
    }
    const skin = model.Get_Flag(F.FlagsType.SKIN) !== 0
    if (!skin && CollisionMath.Overlap_Test_FrustumClass_AABoxClass(rinfo.Camera.Get_Frustum(), this.Get_Bounding_Box()) === CollisionMath_OverlapType.OUTSIDE) return
    if (!model.Has_Polygon_Renderers()) model.Register_For_Rendering()
    const fvf_container = model.Peek_FVF_Category_Container()
    if (!fvf_container) return // it has no triangles
    if (sort_level === F.SORT_LEVEL_NONE) this.Take_Overrides(rinfo) // sorting ones get their environment set above.

    // Check if we should render the base passes. One special case here: if the mesh is translucent (alpha) and the base passes are disabled but we are rendering a shadow, we go ahead and
    // render the base pass. This is an ugly way to get our tree shadows and other alpha textured shadows to work.
    const flags = rinfo.Current_Override_Flags()
    const additional_only = (flags & RINFO_OVERRIDE_ADDITIONAL_PASSES_ONLY) !== 0
    let render_base_passes = !additional_only
    if (flags & RINFO_OVERRIDE_SHADOW_RENDERING) {
      const shader = model.Get_Single_Shader()
      if (shader.Get_Alpha_Test() === ALPHATEST_ENABLE || shader.Get_Src_Blend_Func() === SRCBLEND_SRC_ALPHA) render_base_passes = true
    }
    let rendered_something = render_base_passes
    if (render_base_passes) {
      // Link each polygon renderer for this mesh into the visible list
      const list = model.PolygonRendererList
      for (let i = 0; i < list.length; i++) list[i]!.Get_Texture_Category()!.Add_Render_Task(list[i]!, this)
    }

    // If the rendering context specifies procedural material passes, register them for rendering
    for (let i = 0; i < rinfo.Additional_Pass_Count(); i++) {
      const matpass = rinfo.Peek_Additional_Pass(i)!
      if (this.Is_Translucent() && !matpass.Is_Enabled_On_Translucent_Meshes()) continue
      if (additional_only) fvf_container.Add_Delayed_Visible_Material_Pass(matpass, this)
      else fvf_container.Add_Visible_Material_Pass(matpass, this)
      rendered_something = true
    }

    // If we rendered something and this is a skin, then link it into the visible skin list so that its vertices will be deformed and copied into the vertex buffer
    if (rendered_something && skin && fvf_container instanceof DX8SkinFVFCategoryContainer) fvf_container.Add_Visible_Skin(this)
  }
  /** Plug in lighting, and the custom alpha */
  private Take_Overrides(rinfo: RenderInfoClass): void {
    this.Set_Lighting_Environment(rinfo.light_environment)
    this.m_alphaOverride = rinfo.alphaOverride
    this.m_materialPassAlphaOverride = rinfo.materialPassAlphaOverride
    this.m_materialPassEmissiveOverride = rinfo.materialPassEmissiveOverride
  }

  /** Render a procedural material pass on this mesh */
  Render_Material_Pass(pass: MaterialPassClass, ib: IndexBufferClass): void {
    if (this.LightEnvironment) DX8Wrapper.Set_Light_Environment(this.LightEnvironment)
    const skin = this.Model.Get_Flag(F.FlagsType.SKIN) !== 0
    if (!skin && pass.Get_Cull_Volume() && MaterialPassClass.Is_Per_Polygon_Culling_Enabled()) {
      this.Render_Culled_Material_Pass(pass, pass.Get_Cull_Volume()!)
      return
    }

    // The material may be shared, so what is changed for this mesh instance has to be restored
    const mat = pass.Peek_Material()
    const changes_opacity = mat !== null && this.m_materialPassAlphaOverride !== 1
    const changes_emissive = mat !== null && this.m_materialPassEmissiveOverride !== 1
    const oldOpacity = changes_opacity ? mat.Get_Opacity() : 1
    if (changes_opacity) mat.Set_Opacity(this.m_materialPassAlphaOverride)
    if (changes_emissive) {
      mat.Get_Emissive(emissive)
      const factor = this.m_materialPassEmissiveOverride
      mat.Set_Emissive_float_float_float(factor * emissive.X, factor * emissive.Y, factor * emissive.Z)
    }

    pass.Install_Materials()
    DX8Wrapper.Set_Index_Buffer(ib, 0)
    if (skin) DX8Wrapper.Set_World_Identity()
    else DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, this.Transform)
    // Meshes can have multiple passes, and here only the first counts: we just want to draw the geometry once.
    const list = this.Model.PolygonRendererList
    for (let i = 0; i < list.length; i++) if (list[i]!.Get_Pass() === 0) list[i]!.Render(this.BaseVertexOffset)

    if (changes_opacity) mat.Set_Opacity(oldOpacity)
    if (changes_emissive) mat.Set_Emissive(emissive)
    pass.UnInstall_Materials()
  }
  /** The same for the triangles that lie in the cull volume and face it. */
  private Render_Culled_Material_Pass(pass: MaterialPassClass, volume: OBBoxClass): void {
    const model = this.Model
    this.Get_Transform().Get_Orthogonal_Inverse(world_to_obj)
    OBBoxClass.Transform(world_to_obj, volume, localbox)
    localbox.Basis.Get_Z_Vector(view_dir)
    view_dir.Set(-view_dir.X, -view_dir.Y, -view_dir.Z)
    temp_apt.length = 0
    model.Generate_Rigid_APT(localbox, view_dir, temp_apt)
    if (temp_apt.length === 0) return

    const buftype = model.Get_Flag(F.FlagsType.SORT) && WW3D.Is_Sorting_Enabled() ? BUFFER_TYPE_DYNAMIC_SORTING : BUFFER_TYPE_DYNAMIC_DX8
    const dynamic_ib = new DynamicIBAccessClass(buftype, temp_apt.length * 3)
    const lock = new DynamicIBAccessClass_WriteLockClass(dynamic_ib)
    const { u16, offset } = lock.Get_Index_Array()
    const polys = model.Get_Polygon_Array()
    let to = offset >> 1
    let min_v = model.Get_Vertex_Count()
    let max_v = 0
    for (const poly of temp_apt) {
      for (let k = 0; k < 3; k++) {
        const v = polys[3 * poly + k]!
        u16[to++] = v
        min_v = Math.min(v, min_v)
        max_v = Math.max(v, max_v)
      }
    }
    lock.destroy()

    pass.Install_Materials()
    DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, this.Get_Transform())
    DX8Wrapper.Set_Index_Buffer_DynamicIBAccessClass_unsignedshort(dynamic_ib, model.PolygonRendererList[0]!.Get_Vertex_Offset())
    DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, temp_apt.length, min_v, max_v - min_v + 1)
    pass.UnInstall_Materials()
    dynamic_ib.destroy()
  }

  Set_Lighting_Environment(light_env: LightEnvironmentClass | null): void {
    this.LightEnvironment = light_env && (this.m_localLightEnv ??= new LightEnvironmentClass()).set(light_env)
  }
  Get_Lighting_Environment(): LightEnvironmentClass | null { return this.LightEnvironment }
  Get_Alpha_Override(): number { return this.m_alphaOverride }
  Set_Next_Visible_Skin(next_visible: MeshClass | null): void { this.NextVisibleSkin = next_visible }
  Peek_Next_Visible_Skin(): MeshClass | null { return this.NextVisibleSkin }
  Set_Base_Vertex_Offset(base: number): void { this.BaseVertexOffset = base }
  Get_Base_Vertex_Offset(): number { return this.BaseVertexOffset }

  override Cast_Ray(raytest: RayCollisionTestClass): boolean {
    if ((this.Get_Collision_Type() & raytest.CollisionType) === 0) return false
    // This is a hack to make the ray cast ignore translucent meshes
    if (raytest.CheckTranslucent && this.Is_Alpha()) return false
    if (this.Is_Hidden() && !raytest.CheckHidden) return false
    if (this.Is_Animation_Hidden()) return false
    if (raytest.Result.StartBad) return false

    world.set(this.Get_Transform())
    // if aligned or oriented rotate the mesh so that it's aligned to the ray
    if (this.Model.Get_Flag(F.FlagsType.ALIGNED)) {
      world.Get_Translation(mesh_position)
      world.Obj_Look_At(mesh_position, mesh_position.minus(raytest.Ray.Get_Dir()), 0)
    } else if (this.Model.Get_Flag(F.FlagsType.ORIENTED)) {
      world.Get_Translation(mesh_position)
      world.Obj_Look_At(mesh_position, raytest.Ray.Get_P0(), 0)
    }
    world.Get_Inverse(world_to_obj)

    const hit = this.Model.Cast_Ray(new RayCollisionTestClass(raytest, world_to_obj))
    if (hit) {
      // transform result back into original coordinate system
      const { Result } = raytest
      raytest.CollidedRenderObj = this
      Matrix3D.Rotate_Vector(world, Result.Normal, Result.Normal)
      if (Result.ComputeContactPoint) Matrix3D.Transform_Vector(world, Result.ContactPoint, Result.ContactPoint)
    }
    return hit
  }
  override Intersect_AABox(boxtest: AABoxIntersectionTestClass): boolean {
    if ((this.Get_Collision_Type() & boxtest.CollisionType) === 0) return false
    this.Get_Transform().Get_Orthogonal_Inverse(world_to_obj)
    return this.Model.Intersect_OBBox(new OBBoxIntersectionTestClass(boxtest, world_to_obj))
  }
}

/** A mesh from the data of a file, with textures from the asset manager. */
export function Create_Mesh(data: W3dMesh): MeshClass {
  const manager = WW3DAssetManager.Get_Instance()!
  const textures = data.Textures.map(texture => Load_Texture(texture, (name, mip_level_count, texture_format) => manager.Get_Texture(name, mip_level_count, texture_format)))
  const mesh = new MeshClass(new MeshModelClass(data, textures))
  for (const tex of textures) tex?.Release_Ref()
  return mesh
}

export class MeshLoaderClass extends PrototypeLoaderClass {
  Chunk_Type(): number { return F.W3D_CHUNK_MESH }
  Load_W3D(cload: ChunkLoadClass): PrototypeClass | null {
    const mesh = Load_Mesh(cload)
    return mesh && new PrimitivePrototypeClass(Create_Mesh(mesh))
  }
}
export const _MeshLoader = new MeshLoaderClass()
