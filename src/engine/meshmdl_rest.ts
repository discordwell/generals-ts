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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/meshmdl.h. Take this line away when the file is translated.

import { MeshModelClass, ShaderClass, TextureClass, VertexMaterialClass, untranslated } from './all.ts'

export class GapFillerClass {
  PolygonArray: unknown = null
  PolygonCount: number = 0
  ArraySize: number = 0
  TextureArray: ((TextureClass | null)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 2 }, () => null))
  MaterialArray: (VertexMaterialClass | null)[] = Array.from({ length: 4 }, () => null)
  ShaderArray: (ShaderClass | null)[] = Array.from({ length: 4 }, () => null)
  mmc: MeshModelClass | null = null
  /** The C++ has others: (const GapFillerClass &) */
  constructor(mmc: MeshModelClass | null) { untranslated('GapFillerClass::GapFillerClass') }
  glueEnforcer(): number { return untranslated('GapFillerClass::glueEnforcer') }
  set(that: GapFillerClass): GapFillerClass { return untranslated('GapFillerClass::operator=') }
  destroy(): void { return untranslated('GapFillerClass::~GapFillerClass') }
  Get_Polygon_Array(): unknown { return untranslated('GapFillerClass::Get_Polygon_Array') }
  Get_Polygon_Count(): number { return untranslated('GapFillerClass::Get_Polygon_Count') }
  Get_Texture_Array(pass: number, stage: number): TextureClass | null { return untranslated('GapFillerClass::Get_Texture_Array') }
  Get_Material_Array(pass: number): VertexMaterialClass | null { return untranslated('GapFillerClass::Get_Material_Array') }
  Get_Shader_Array(pass: number): ShaderClass | null { return untranslated('GapFillerClass::Get_Shader_Array') }
  Add_Polygon(polygon_index: number, vidx1: number, vidx2: number, vidx3: number): void { return untranslated('GapFillerClass::Add_Polygon') }
  Shrink_Buffers(): void { return untranslated('GapFillerClass::Shrink_Buffers') }
}
