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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/matinfo.h. Take this line away when the file is translated.

import { MaterialInfoClass, MeshMatDescClass, MeshModelClass, ShaderClass, TextureClass, VertexMaterialClass, blank, untranslated } from './all.ts'

export class MaterialRemapperClass {
  SrcMatInfo: MaterialInfoClass | null = null
  DestMatInfo: MaterialInfoClass | null = null
  TextureCount: number = 0
  TextureRemaps: MaterialRemapperClass_TextureRemapStruct | null = null
  VertexMaterialCount: number = 0
  VertexMaterialRemaps: MaterialRemapperClass_VmatRemapStruct | null = null
  LastSrcVmat: VertexMaterialClass | null = null
  LastDestVmat: VertexMaterialClass | null = null
  LastSrcTex: TextureClass | null = null
  LastDestTex: TextureClass | null = null
  constructor(src: MaterialInfoClass | null, dest: MaterialInfoClass | null) { untranslated('MaterialRemapperClass::MaterialRemapperClass') }
  destroy(): void { return untranslated('MaterialRemapperClass::~MaterialRemapperClass') }
  Remap_Texture(src: TextureClass | null): TextureClass | null { return untranslated('MaterialRemapperClass::Remap_Texture') }
  Remap_Vertex_Material(src: VertexMaterialClass | null): VertexMaterialClass | null { return untranslated('MaterialRemapperClass::Remap_Vertex_Material') }
  Remap_Mesh(srcmeshmatdesc: MeshMatDescClass | null, destmeshmatdesc: MeshMatDescClass | null): void { return untranslated('MaterialRemapperClass::Remap_Mesh') }
}

export class MaterialRemapperClass_VmatRemapStruct {
  Src: VertexMaterialClass | null = null
  Dest: VertexMaterialClass | null = null
}

export class MaterialRemapperClass_TextureRemapStruct {
  Src: TextureClass | null = null
  Dest: TextureClass | null = null
}

export class MaterialCollectorClass {
  Shaders: unknown = null
  VertexMaterials: unknown = null
  Textures: unknown = null
  LastShader: ShaderClass = blank(() => new ShaderClass())
  LastMaterial: VertexMaterialClass | null = null
  LastTexture: TextureClass | null = null
  constructor() {  }
  destroy(): void { return untranslated('MaterialCollectorClass::~MaterialCollectorClass') }
  Reset(): void { return untranslated('MaterialCollectorClass::Reset') }
  Collect_Materials(mesh: MeshModelClass | null): void { return untranslated('MaterialCollectorClass::Collect_Materials') }
  Add_Texture(tex: TextureClass | null): void { return untranslated('MaterialCollectorClass::Add_Texture') }
  Add_Shader(shader: ShaderClass): void { return untranslated('MaterialCollectorClass::Add_Shader') }
  Add_Vertex_Material(vmat: VertexMaterialClass | null): void { return untranslated('MaterialCollectorClass::Add_Vertex_Material') }
  Get_Shader_Count(): number { return untranslated('MaterialCollectorClass::Get_Shader_Count') }
  Get_Vertex_Material_Count(): number { return untranslated('MaterialCollectorClass::Get_Vertex_Material_Count') }
  Get_Texture_Count(): number { return untranslated('MaterialCollectorClass::Get_Texture_Count') }
  Peek_Shader(i: number): ShaderClass { return untranslated('MaterialCollectorClass::Peek_Shader') }
  Peek_Texture(i: number): TextureClass | null { return untranslated('MaterialCollectorClass::Peek_Texture') }
  Peek_Vertex_Material(i: number): VertexMaterialClass | null { return untranslated('MaterialCollectorClass::Peek_Vertex_Material') }
  Find_Shader(shader: ShaderClass): number { return untranslated('MaterialCollectorClass::Find_Shader') }
  Find_Texture(tex: TextureClass | null): number { return untranslated('MaterialCollectorClass::Find_Texture') }
  Find_Vertex_Material(mat: VertexMaterialClass | null): number { return untranslated('MaterialCollectorClass::Find_Vertex_Material') }
}
