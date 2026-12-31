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

// Translated to TypeScript and changed: meshmdl.cpp and meshmdl.h, and of meshmdlio.cpp what makes a model of the data of a file.
//
// Not here, because the game never asks for it: the other set of materials, sort levels, overbright and fog that are worked out while loading, shadows by software, and GapFillerClass with
// all of N-patches, which no graphics card behind a web page can do.
//
// References to a model are not counted. A model that the asset manager throws away releases its textures and leaves the renderer; if an object still draws it, it registers again.

import type { W3dMesh } from '../formats/w3d.ts'
import { FlagsType } from '../formats/w3d_file.ts'
import {
  MaterialInfoClass, MeshGeometryClass, MeshMatDescClass, ShaderClass, TheDX8MeshRenderer, VertexMaterialClass, W3dUtilityClass,
  type DX8FVFCategoryContainer, type DX8PolygonRendererClass, type TextureClass,
} from './all.ts'

export class MeshModelClass extends MeshGeometryClass {
  DefMatDesc: MeshMatDescClass
  MatInfo: MaterialInfoClass
  /** The parts of index buffers that draw this model, if it is registered for rendering. */
  PolygonRendererList: DX8PolygonRendererClass[] = []

  /** Textures are those of the file, in its order. The copy of a model has vertex materials of its own and shares the geometry. */
  constructor(that: MeshModelClass | W3dMesh, textures: readonly (TextureClass | null)[] = []) {
    super(that)
    if (that instanceof MeshModelClass) {
      this.DefMatDesc = that.DefMatDesc.clone()
      this.MatInfo = that.MatInfo.Clone()
      this.clone_materials(that)
    } else {
      this.DefMatDesc = new MeshMatDescClass()
      this.MatInfo = new MaterialInfoClass()
      this.install_materials(that, textures)
    }
  }
  clone(): MeshModelClass { return new MeshModelClass(this) }
  destroy(): void {
    TheDX8MeshRenderer.Unregister_Mesh_Type(this)
    this.DefMatDesc.destroy()
  }

  private install_materials(data: W3dMesh, textures: readonly (TextureClass | null)[]): void {
    const shaders = data.Shaders.map(shader => W3dUtilityClass.Convert_Shader(shader, new ShaderClass()))
    const materials = data.VertexMaterials.map(vmat => new VertexMaterialClass(vmat))
    this.DefMatDesc.Load(data.DefMatDesc, this.PolyCount, this.VertexCount, data.MatInfo.PassCount, shaders, materials, textures)
    this.DefMatDesc.Post_Load_Process(!this.Get_Flag(FlagsType.PRELIT_VERTEX))
    for (const tex of textures) if (tex) this.MatInfo.Add_Texture(tex)
    for (const vmat of materials) this.MatInfo.Add_Vertex_Material(vmat)
    // If this mesh is supposed to be two-sided, disable backface culling
    if (this.Get_Flag(FlagsType.TWO_SIDED)) this.DefMatDesc.Disable_Backface_Culling()
  }
  /** Puts this model's own vertex materials into the places of those of srcmesh. */
  private clone_materials({ MatInfo }: MeshModelClass): void {
    const { DefMatDesc } = this
    const own = new Map<VertexMaterialClass | null, VertexMaterialClass>()
    for (let i = 0; i < MatInfo.Vertex_Material_Count(); i++) own.set(MatInfo.Peek_Vertex_Material(i), this.MatInfo.Peek_Vertex_Material(i))
    const remap = (vmat: VertexMaterialClass | null): VertexMaterialClass | null => own.get(vmat) ?? vmat
    DefMatDesc.Material = DefMatDesc.Material.map(remap)
    DefMatDesc.MaterialArray = DefMatDesc.MaterialArray.map(array => array && array.map(remap))
  }

  Get_W3D_Attributes(): number { return this.W3dAttributes }
  Get_Pass_Count(): number { return this.DefMatDesc.Get_Pass_Count() }
  Get_UV_Array(pass: number = 0, stage: number = 0): Float32Array | null { return this.DefMatDesc.Get_UV_Array(pass, stage) }
  Get_UV_Array_Count(): number { return this.DefMatDesc.Get_UV_Array_Count() }
  /** U and V of each vertex. */
  Get_UV_Array_By_Index(index: number): Float32Array | null { return this.DefMatDesc.Get_UV_Array_By_Index(index, false) }
  Get_DCG_Array(pass: number): Uint32Array | null { return this.DefMatDesc.Get_DCG_Array(pass) }
  Get_Color_Array(array_index: number, create: boolean = true): Uint32Array | null { return this.DefMatDesc.Get_Color_Array(array_index, create) }
  Set_Single_Material(vmat: VertexMaterialClass | null, pass: number = 0): void { this.DefMatDesc.Set_Single_Material(vmat, pass) }
  Set_Single_Texture(tex: TextureClass | null, pass: number = 0, stage: number = 0): void { this.DefMatDesc.Set_Single_Texture(tex, pass, stage) }
  Set_Single_Shader(shader: ShaderClass, pass: number = 0): void { this.DefMatDesc.Set_Single_Shader(shader, pass) }
  Peek_Single_Material(pass: number = 0): VertexMaterialClass | null { return this.DefMatDesc.Peek_Single_Material(pass) }
  Peek_Single_Texture(pass: number = 0, stage: number = 0): TextureClass | null { return this.DefMatDesc.Peek_Single_Texture(pass, stage) }
  /** The shader is the model's own. */
  Get_Single_Shader(pass: number = 0): ShaderClass { return this.DefMatDesc.Get_Single_Shader(pass) }
  Set_Material(vidx: number, vmat: VertexMaterialClass | null, pass: number = 0): void { this.DefMatDesc.Set_Material(vidx, vmat, pass) }
  Set_Shader(pidx: number, shader: ShaderClass, pass: number = 0): void { this.DefMatDesc.Set_Shader(pidx, shader, pass) }
  Set_Texture(pidx: number, tex: TextureClass | null, pass: number = 0, stage: number = 0): void { this.DefMatDesc.Set_Texture(pidx, tex, pass, stage) }
  Has_Material_Array(pass: number): boolean { return this.DefMatDesc.Has_Material_Array(pass) }
  Has_Shader_Array(pass: number): boolean { return this.DefMatDesc.Has_Shader_Array(pass) }
  Has_Texture_Array(pass: number, stage: number): boolean { return this.DefMatDesc.Has_Texture_Array(pass, stage) }
  Get_Shader(pidx: number, pass: number = 0): ShaderClass { return this.DefMatDesc.Get_Shader(pidx, pass) }
  Peek_Material(vidx: number, pass: number = 0): VertexMaterialClass | null { return this.DefMatDesc.Peek_Material(vidx, pass) }
  Peek_Texture(pidx: number, pass: number = 0, stage: number = 0): TextureClass | null { return this.DefMatDesc.Peek_Texture(pidx, pass, stage) }

  Replace_Texture(texture: TextureClass, new_texture: TextureClass): void {
    const { DefMatDesc } = this
    // If this mesh model has been initialized for rendering we need to tell the rendering system to change texturing as well.
    const fvf_category = this.Peek_FVF_Category_Container()
    for (let stage = 0; stage < 2; stage++) {
      for (let pass = 0; pass < this.Get_Pass_Count(); pass++) {
        const textures = DefMatDesc.Get_Texture_Array(pass, stage, false)
        textures?.forEach((tex, i) => { if (tex === texture) DefMatDesc.Set_Texture(i, new_texture, pass, stage) })
        if (DefMatDesc.Peek_Single_Texture(pass, stage) === texture) DefMatDesc.Set_Single_Texture(new_texture, pass, stage)
        fvf_category?.Change_Polygon_Renderer_Texture(this.PolygonRendererList, texture, new_texture, pass, stage)
      }
    }
  }
  Replace_VertexMaterial(vmat: VertexMaterialClass, new_vmat: VertexMaterialClass): void {
    const { DefMatDesc } = this
    const fvf_category = this.Peek_FVF_Category_Container()
    for (let pass = 0; pass < this.Get_Pass_Count(); pass++) {
      const materials = DefMatDesc.Get_Material_Array(pass, false)
      materials?.forEach((mtl, i) => { if (mtl === vmat) materials[i] = new_vmat })
      if (DefMatDesc.Peek_Single_Material(pass) === vmat) DefMatDesc.Set_Single_Material(new_vmat, pass)
      fvf_category?.Change_Polygon_Renderer_Material(this.PolygonRendererList, vmat, new_vmat, pass)
    }
  }
  Make_Geometry_Unique(): void {
    this.Vertex = this.Vertex.slice()
    this.VertexNorm = this.VertexNorm.slice()
  }
  Make_Color_Array_Unique(array_index: number = 0): void { this.DefMatDesc.Make_Color_Array_Unique(array_index) }

  Register_For_Rendering(): void { TheDX8MeshRenderer.Register_Mesh_Type(this) }
  Has_Polygon_Renderers(): boolean { return this.PolygonRendererList.length > 0 }
  Peek_FVF_Category_Container(): DX8FVFCategoryContainer | null { return this.PolygonRendererList[0]?.Get_Texture_Category()!.Get_Container() ?? null }
  Needs_Vertex_Normals(): boolean { return !this.Get_Flag(FlagsType.PRELIT_MASK) || this.DefMatDesc.Do_Mappers_Need_Normals() }
}
