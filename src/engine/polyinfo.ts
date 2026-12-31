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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/polyinfo.h. Take this line away when the file is translated.

import { ShaderClass, TextureClass, VertexMaterialClass, untranslated } from './all.ts'

export class PolygonInfoClass {
  Texture: TextureClass | null = null
  VertexMaterial: VertexMaterialClass | null = null
  Shader: ShaderClass | null = null
  constructor(texture?: TextureClass | null, vertexMaterial?: VertexMaterialClass | null, shader?: ShaderClass | null) { untranslated('PolygonInfoClass::PolygonInfoClass') }
  Peek_Texture(): TextureClass | null { return untranslated('PolygonInfoClass::Peek_Texture') }
  Peek_Vertex_Material(): VertexMaterialClass | null { return untranslated('PolygonInfoClass::Peek_Vertex_Material') }
  Peek_Shader(): ShaderClass | null { return untranslated('PolygonInfoClass::Peek_Shader') }
  Set_Texture(texture: TextureClass | null): void { return untranslated('PolygonInfoClass::Set_Texture') }
  Set_Vertex_Material(vertexMaterial: VertexMaterialClass | null): void { return untranslated('PolygonInfoClass::Set_Vertex_Material') }
  Set_Shader(shader: ShaderClass | null): void { return untranslated('PolygonInfoClass::Set_Shader') }
  Set(texture: TextureClass | null, vertexMaterial: VertexMaterialClass | null, shader: ShaderClass | null): void { return untranslated('PolygonInfoClass::Set') }
  destroy(): void { return untranslated('PolygonInfoClass::~PolygonInfoClass') }
}
