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

// Translated to TypeScript and changed: matinfo.cpp and matinfo.h. Left out: MaterialCollectorClass and MaterialRemapperClass, which nothing calls.

import { RefCountClass } from './refcount.ts'
import type { TextureClass } from './texture.ts'
import type { VertexMaterialClass } from './vertmaterial.ts'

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

  Peek_Vertex_Material(index: number): VertexMaterialClass { return this.VertexMaterials[index]! }

  Peek_Texture(index: number): TextureClass { return this.Textures[index]! }
  Replace_Texture(index: number, newTexture: TextureClass): void {
    newTexture.Add_Ref()
    this.Textures[index]!.Release_Ref()
    this.Textures[index] = newTexture
  }
}
