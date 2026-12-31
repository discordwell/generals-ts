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

// Translated to TypeScript and changed: matpass.cpp and matpass.h.

import { DX8Wrapper, type OBBoxClass } from './all.ts'
import { RefCountClass } from './refcount.ts'
import { ShaderClass } from './shader.ts'
import type { TextureClass } from './texture.ts'
import type { VertexMaterialClass } from './vertmaterial.ts'

/** Textures, a shader and a material with which a mesh is drawn once more, on top of its own: shadows, the shroud and the like. */
export class MaterialPassClass extends RefCountClass {
  protected static EnablePerPolygonCulling = true

  protected readonly Texture: (TextureClass | null)[] = [null, null, null, null, null, null, null, null]
  protected readonly Shader = new ShaderClass(0)
  protected Material: VertexMaterialClass | null = null
  protected EnableOnTranslucentMeshes = true
  protected CullVolume: OBBoxClass | null = null

  override destroy(): void {
    for (const texture of this.Texture) texture?.Release_Ref()
    this.Texture.fill(null)
    this.Material?.Release_Ref()
    this.Material = null
  }

  /** Whoever draws in a way of its own overrides these two. */
  Install_Materials(): void {
    DX8Wrapper.Set_Material(this.Material)
    DX8Wrapper.Set_Shader(this.Shader)
    for (let i = 0; i < DX8Wrapper.Get_Current_Caps().Get_Max_Textures_Per_Pass(); ++i) DX8Wrapper.Set_Texture(i, this.Texture[i]!)
  }
  /** reset/cleanup D3D states */
  UnInstall_Materials(): void {}

  Set_Texture(tex: TextureClass | null, stage: number = 0): void {
    tex?.Add_Ref()
    this.Texture[stage]?.Release_Ref()
    this.Texture[stage] = tex
  }
  Set_Shader(shader: ShaderClass): void {
    this.Shader.set(shader)
    this.Shader.Enable_Fog('MaterialPassClass')
  }
  Set_Material(mat: VertexMaterialClass | null): void {
    mat?.Add_Ref()
    this.Material?.Release_Ref()
    this.Material = mat
  }
  Get_Texture(stage: number = 0): TextureClass | null {
    this.Texture[stage]?.Add_Ref()
    return this.Texture[stage]!
  }
  Get_Material(): VertexMaterialClass | null {
    this.Material?.Add_Ref()
    return this.Material
  }
  Peek_Texture(stage: number = 0): TextureClass | null { return this.Texture[stage]! }
  Peek_Shader(): ShaderClass { return this.Shader }
  Peek_Material(): VertexMaterialClass | null { return this.Material }

  Set_Cull_Volume(volume: OBBoxClass | null): void { this.CullVolume = volume }
  Get_Cull_Volume(): OBBoxClass | null { return this.CullVolume }
  Enable_On_Translucent_Meshes(onoff: boolean): void { this.EnableOnTranslucentMeshes = onoff }
  Is_Enabled_On_Translucent_Meshes(): boolean { return this.EnableOnTranslucentMeshes }
  static Enable_Per_Polygon_Culling(onoff: boolean): void { MaterialPassClass.EnablePerPolygonCulling = onoff }
  static Is_Per_Polygon_Culling_Enabled(): boolean { return MaterialPassClass.EnablePerPolygonCulling }
}
