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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/matpass.h. Take this line away when the file is translated.

import { OBBoxClass, RefCountClass, ShaderClass, TextureClass, VertexMaterialClass, blank, untranslated } from './all.ts'

export class MaterialPassClass extends RefCountClass {
  Texture: (TextureClass | null)[] = Array.from({ length: 8 }, () => null)
  Shader: ShaderClass = blank(() => new ShaderClass())
  Material: VertexMaterialClass | null = null
  EnableOnTranslucentMeshes: boolean = false
  CullVolume: OBBoxClass | null = null
  static EnablePerPolygonCulling: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof RefCountClass>));  }
  override destroy(): void { return untranslated('MaterialPassClass::~MaterialPassClass') }
  Install_Materials(): void { return untranslated('MaterialPassClass::Install_Materials') }
  UnInstall_Materials(): void { return untranslated('MaterialPassClass::UnInstall_Materials') }
  Set_Texture(Texture: TextureClass | null, stage?: number): void { return untranslated('MaterialPassClass::Set_Texture') }
  Set_Shader(shader: ShaderClass): void { return untranslated('MaterialPassClass::Set_Shader') }
  Set_Material(mat: VertexMaterialClass | null): void { return untranslated('MaterialPassClass::Set_Material') }
  Get_Texture(stage?: number): TextureClass | null { return untranslated('MaterialPassClass::Get_Texture') }
  Get_Material(): VertexMaterialClass | null { return untranslated('MaterialPassClass::Get_Material') }
  Peek_Texture(stage?: number): TextureClass | null { return untranslated('MaterialPassClass::Peek_Texture') }
  Peek_Shader(): ShaderClass { return untranslated('MaterialPassClass::Peek_Shader') }
  Peek_Material(): VertexMaterialClass | null { return untranslated('MaterialPassClass::Peek_Material') }
  Set_Cull_Volume(volume: OBBoxClass | null): void { return untranslated('MaterialPassClass::Set_Cull_Volume') }
  Get_Cull_Volume(): OBBoxClass | null { return untranslated('MaterialPassClass::Get_Cull_Volume') }
  Enable_On_Translucent_Meshes(onoff: boolean): void { return untranslated('MaterialPassClass::Enable_On_Translucent_Meshes') }
  Is_Enabled_On_Translucent_Meshes(): boolean { return untranslated('MaterialPassClass::Is_Enabled_On_Translucent_Meshes') }
  static Enable_Per_Polygon_Culling(onoff: boolean): void { return untranslated('MaterialPassClass::Enable_Per_Polygon_Culling') }
  static Is_Per_Polygon_Culling_Enabled(): boolean { return untranslated('MaterialPassClass::Is_Per_Polygon_Culling_Enabled') }
}
