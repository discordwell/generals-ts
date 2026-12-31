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

// Translated to TypeScript and changed: mesh.cpp, mesh.h and the loader of meshes in proto.cpp, as far as the asset manager and HLodClass need them. Drawing, decals and collisions are
// not translated yet.

import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { Load_Mesh, type W3dMesh } from '../formats/w3d.ts'
import * as F from '../formats/w3d_file.ts'
import {
  Load_Texture, MeshModelClass, PrimitivePrototypeClass, PrototypeLoaderClass, RenderObjClass, RenderObjClass_CLASSID_MESH, Vector3, WW3DAssetManager, untranslated,
  type AABoxClass, type MaterialInfoClass, type PrototypeClass, type SphereClass, type TextureClass,
} from './all.ts'

const sc = new Vector3()

/** Many triangles that move as one. Copies share the model until one of them is changed. */
export class MeshClass extends RenderObjClass {
  protected Model: MeshModelClass

  constructor(src: MeshClass | MeshModelClass) {
    super(src instanceof MeshClass ? src : null)
    this.Model = src instanceof MeshClass ? src.Model : src
    if (src instanceof MeshModelClass) this.Take_Attributes(src)
  }
  override set(that: MeshClass): this {
    if (this !== that) {
      super.set(that)
      this.Model = that.Model
    }
    return this
  }
  /** Pull interesting stuff out of the w3d attributes bits, and say whether some of the mesh can be seen through: the end of MeshClass::Load_W3D. */
  private Take_Attributes(model: MeshModelClass): void {
    const attributes = model.Get_W3D_Attributes()
    this.Set_Collision_Type(((attributes & F.W3D_MESH_FLAG_COLLISION_TYPE_MASK) >> F.W3D_MESH_FLAG_COLLISION_TYPE_SHIFT) << 1)
    this.Set_Hidden((attributes & F.W3D_MESH_FLAG_HIDDEN) !== 0)

    let is_translucent = model.Get_Flag(F.FlagsType.SORT) !== 0
    let is_alpha = false
    let is_additive = false
    const { DefMatDesc, Shaders } = model.Data
    for (const id of DefMatDesc.Passes[0]?.ShaderIds ?? []) {
      const shader = Shaders[id]
      if (!shader) continue
      const { AlphaTest, DestBlend, SrcBlend } = shader
      const test = AlphaTest === F.W3DSHADER_ALPHATEST_ENABLE
      is_translucent ||= test
      is_alpha ||= (DestBlend !== F.W3DSHADER_DESTBLENDFUNC_ZERO || SrcBlend !== F.W3DSHADER_SRCBLENDFUNC_ONE) && !test
      is_additive ||= DestBlend === F.W3DSHADER_DESTBLENDFUNC_ONE && SrcBlend === F.W3DSHADER_SRCBLENDFUNC_ONE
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

  Render(): void { untranslated('MeshClass::Render') }
  override Special_Render(): void { untranslated('MeshClass::Special_Render') }
  override Create_Decal(): void { untranslated('MeshClass::Create_Decal') }
  override Delete_Decal(): void { untranslated('MeshClass::Delete_Decal') }
  override Cast_Ray(): boolean { return untranslated('MeshClass::Cast_Ray') }
  override Cast_AABox(): boolean { return untranslated('MeshClass::Cast_AABox') }
  override Cast_OBBox(): boolean { return untranslated('MeshClass::Cast_OBBox') }
  override Intersect_AABox(): boolean { return untranslated('MeshClass::Intersect_AABox') }
  override Intersect_OBBox(): boolean { return untranslated('MeshClass::Intersect_OBBox') }
}

/** A mesh from the data of a file, with textures from the asset manager. */
export function Create_Mesh(data: W3dMesh): MeshClass {
  const manager = WW3DAssetManager.Get_Instance()!
  const textures = data.Textures.map(texture => Load_Texture(texture, (name, mip_level_count) => manager.Get_Texture(name, mip_level_count)))
  return new MeshClass(new MeshModelClass(data, textures))
}

export class MeshLoaderClass extends PrototypeLoaderClass {
  Chunk_Type(): number { return F.W3D_CHUNK_MESH }
  Load_W3D(cload: ChunkLoadClass): PrototypeClass | null {
    const mesh = Load_Mesh(cload)
    return mesh && new PrimitivePrototypeClass(Create_Mesh(mesh))
  }
}
export const _MeshLoader = new MeshLoaderClass()
