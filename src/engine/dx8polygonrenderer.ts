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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/dx8polygonrenderer.h. Take this line away when the file is translated.

import { DX8TextureCategoryClass, MeshModelClass, SphereClass, untranslated } from './all.ts'

export class DX8PolygonRendererClass {
  mmc: MeshModelClass | null = null
  texture_category: DX8TextureCategoryClass | null = null
  index_offset: number = 0
  vertex_offset: number = 0
  index_count: number = 0
  min_vertex_index: number = 0
  vertex_index_range: number = 0
  strip: boolean = false
  pass: number = 0
  /** The C++ has others: (const DX8PolygonRendererClass &, MeshModelClass *) */
  constructor(index_count: number, mmc_: MeshModelClass | null, tex_cat: DX8TextureCategoryClass | null, vertex_offset: number, index_offset: number, strip: boolean, pass: number) { untranslated('DX8PolygonRendererClass::DX8PolygonRendererClass') }
  destroy(): void { return untranslated('DX8PolygonRendererClass::~DX8PolygonRendererClass') }
  Render(base_vertex_offset: number): void { return untranslated('DX8PolygonRendererClass::Render') }
  Render_Sorted(base_vertex_offset: number, bounding_sphere: SphereClass): void { return untranslated('DX8PolygonRendererClass::Render_Sorted') }
  Set_Vertex_Index_Range(min_vertex_index_: number, vertex_index_range_: number): void { return untranslated('DX8PolygonRendererClass::Set_Vertex_Index_Range') }
  Get_Vertex_Offset(): number { return untranslated('DX8PolygonRendererClass::Get_Vertex_Offset') }
  Get_Index_Offset(): number { return untranslated('DX8PolygonRendererClass::Get_Index_Offset') }
  Get_Pass(): number { return untranslated('DX8PolygonRendererClass::Get_Pass') }
  Get_Mesh_Model_Class(): MeshModelClass | null { return untranslated('DX8PolygonRendererClass::Get_Mesh_Model_Class') }
  Get_Texture_Category(): DX8TextureCategoryClass | null { return untranslated('DX8PolygonRendererClass::Get_Texture_Category') }
  Set_Texture_Category(tc: DX8TextureCategoryClass | null): void { return untranslated('DX8PolygonRendererClass::Set_Texture_Category') }
  Log(): void { return untranslated('DX8PolygonRendererClass::Log') }
}
