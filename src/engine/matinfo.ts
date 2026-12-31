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

// Translated to TypeScript and changed: matinfo.cpp and matinfo.h. Left out: MaterialCollectorClass, which only the tools of the artists use.

import type { MeshMatDescClass } from './all.ts'
import { toLower } from './asciistring.ts'
import { RefCountClass } from './refcount.ts'
import type { TextureClass } from './texture.ts'
import type { VertexMaterialClass } from './vertmaterial.ts'

/** MeshMatDescClass::MAX_TEX_STAGES */
const MAX_TEX_STAGES = 2

/** All materials and textures of a mesh, each once. */
export class MaterialInfoClass extends RefCountClass {
  private VertexMaterials: VertexMaterialClass[] = []
  private Textures: TextureClass[] = []

  override destroy(): void { this.Reset() }
  Reset(): void {
    for (const vmat of this.VertexMaterials) vmat.Release_Ref()
    for (const tex of this.Textures) tex.Release_Ref()
    this.VertexMaterials = []
    this.Textures = []
  }
  /** The copy has materials of its own and shares the textures. */
  Clone(): MaterialInfoClass {
    const copy = new MaterialInfoClass()
    copy.VertexMaterials = this.VertexMaterials.map(vmat => vmat.Clone())
    for (const tex of this.Textures) copy.Add_Texture(tex)
    return copy
  }

  Vertex_Material_Count(): number { return this.VertexMaterials.length }
  Texture_Count(): number { return this.Textures.length }
  Add_Vertex_Material(vmat: VertexMaterialClass): number {
    vmat.Add_Ref()
    return this.VertexMaterials.push(vmat) - 1
  }
  Add_Texture(tex: TextureClass): number {
    tex.Add_Ref()
    return this.Textures.push(tex) - 1
  }
  Get_Vertex_Material_Index(name: string): number { return this.VertexMaterials.findIndex(vmat => toLower(vmat.Get_Name()) === toLower(name)) }
  Get_Texture_Index(name: string): number { return this.Textures.findIndex(tex => toLower(tex.Get_Texture_Name()) === toLower(name)) }

  Get_Vertex_Material(index: number): VertexMaterialClass {
    const vmat = this.Peek_Vertex_Material(index)
    vmat.Add_Ref()
    return vmat
  }
  Get_Vertex_Material_char(name: string): VertexMaterialClass | null {
    const index = this.Get_Vertex_Material_Index(name)
    return index === -1 ? null : this.Get_Vertex_Material(index)
  }
  Peek_Vertex_Material(index: number): VertexMaterialClass { return this.VertexMaterials[index]! }
  Peek_Vertex_Material_char(name: string): VertexMaterialClass | null { return this.VertexMaterials[this.Get_Vertex_Material_Index(name)] ?? null }
  Replace_Material(index: number, newMaterial: VertexMaterialClass): void {
    newMaterial.Add_Ref()
    this.VertexMaterials[index]!.Release_Ref()
    this.VertexMaterials[index] = newMaterial
  }
  Reset_Texture_Mappers(): void { for (const vmat of this.VertexMaterials) vmat.Reset_Mappers() }
  Make_Vertex_Materials_Unique(): void { for (const vmat of this.VertexMaterials) vmat.Make_Unique() }
  Has_Time_Variant_Texture_Mappers(): boolean { return this.VertexMaterials.some(vmat => vmat.Are_Mappers_Time_Variant()) }

  Get_Texture(index: number): TextureClass {
    const tex = this.Peek_Texture(index)
    tex.Add_Ref()
    return tex
  }
  Get_Texture_char(name: string): TextureClass | null {
    const index = this.Get_Texture_Index(name)
    return index === -1 ? null : this.Get_Texture(index)
  }
  Peek_Texture(index: number): TextureClass { return this.Textures[index]! }
  Peek_Texture_char(name: string): TextureClass | null { return this.Textures[this.Get_Texture_Index(name)] ?? null }
  Replace_Texture(index: number, newTexture: TextureClass): void {
    newTexture.Add_Ref()
    this.Textures[index]!.Release_Ref()
    this.Textures[index] = newTexture
  }
}

/** Puts those of dest into the place of the materials and textures of src. Both have them in the same order. */
export class MaterialRemapperClass {
  private readonly SrcMatInfo: MaterialInfoClass
  private readonly TextureRemaps = new Map<TextureClass, TextureClass>()
  private readonly VertexMaterialRemaps = new Map<VertexMaterialClass, VertexMaterialClass>()

  constructor(src: MaterialInfoClass, dest: MaterialInfoClass) {
    this.SrcMatInfo = src
    // Of two that are the same the first counts.
    for (let i = src.Vertex_Material_Count() - 1; i >= 0; i--) this.VertexMaterialRemaps.set(src.Peek_Vertex_Material(i), dest.Peek_Vertex_Material(i))
    for (let i = src.Texture_Count() - 1; i >= 0; i--) this.TextureRemaps.set(src.Peek_Texture(i), dest.Peek_Texture(i))
  }

  Remap_Texture(src: TextureClass | null): TextureClass | null { return (src && this.TextureRemaps.get(src)) ?? null }
  Remap_Vertex_Material(src: VertexMaterialClass | null): VertexMaterialClass | null { return (src && this.VertexMaterialRemaps.get(src)) ?? null }

  Remap_Mesh(srcmeshmatdesc: MeshMatDescClass, destmeshmatdesc: MeshMatDescClass): void {
    // Remap the vertex materials if there is at least one of them
    if (this.SrcMatInfo.Vertex_Material_Count() >= 1) {
      for (let pass = 0; pass < srcmeshmatdesc.Get_Pass_Count(); pass++) {
        if (srcmeshmatdesc.Has_Material_Array(pass)) {
          for (let vert_index = 0; vert_index < srcmeshmatdesc.Get_Vertex_Count(); vert_index++) {
            destmeshmatdesc.Set_Material(vert_index, this.Remap_Vertex_Material(srcmeshmatdesc.Peek_Material(vert_index, pass)), pass)
          }
        } else destmeshmatdesc.Set_Single_Material(this.Remap_Vertex_Material(srcmeshmatdesc.Peek_Single_Material(pass)), pass)
      }
    }
    // Remap the textures if there is at least one of them
    if (this.SrcMatInfo.Texture_Count() >= 1) {
      for (let pass = 0; pass < srcmeshmatdesc.Get_Pass_Count(); pass++) {
        for (let stage = 0; stage < MAX_TEX_STAGES; stage++) {
          if (srcmeshmatdesc.Has_Texture_Array(pass, stage)) {
            for (let poly_index = 0; poly_index < srcmeshmatdesc.Get_Polygon_Count(); poly_index++) {
              destmeshmatdesc.Set_Texture(poly_index, this.Remap_Texture(srcmeshmatdesc.Peek_Texture(poly_index, pass, stage)), pass, stage)
            }
          } else destmeshmatdesc.Set_Single_Texture(this.Remap_Texture(srcmeshmatdesc.Peek_Single_Texture(pass, stage)), pass, stage)
        }
      }
    }
  }
}
