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

// Translated to TypeScript and changed: dx8polygonrenderer.cpp and dx8polygonrenderer.h. Left out: strips, which the makers had switched off (ENABLE_STRIPING), and what writes into the log.

import { DX8Wrapper, SortingRendererClass, type DX8TextureCategoryClass, type MeshModelClass, type SphereClass } from './all.ts'

/**
 * This is a record of a batch/range of polygons to be rendered. These hang off of the DX8TextureCategoryClass's and are rendered after the system installs a vertex buffer and textures in the
 * DX8 wrapper.
 */
export class DX8PolygonRendererClass {
  private readonly mmc: MeshModelClass
  private texture_category: DX8TextureCategoryClass | null
  /** absolute index of index 0 for our parent mesh */
  private readonly index_offset: number
  /** absolute index of vertex 0 for our parent mesh */
  private readonly vertex_offset: number
  private readonly index_count: number
  /** relative index of the first vertex our polys reference */
  private min_vertex_index = 0
  /** range to the last vertex our polys reference */
  private vertex_index_range = 0
  private readonly pass: number

  constructor(index_count: number, mmc: MeshModelClass, tex_cat: DX8TextureCategoryClass, vertex_offset: number, index_offset: number, pass: number) {
    this.mmc = mmc
    this.texture_category = tex_cat
    this.index_offset = index_offset
    this.vertex_offset = vertex_offset
    this.index_count = index_count
    this.pass = pass
    mmc.PolygonRendererList.push(this)
  }
  destroy(): void { this.texture_category?.Remove_Polygon_Renderer(this) }

  Render(base_vertex_offset: number): void {
    DX8Wrapper.Set_Index_Buffer_Index_Offset(base_vertex_offset)
    DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(this.index_offset, this.index_count / 3, this.min_vertex_index, this.vertex_index_range)
  }
  Render_Sorted(base_vertex_offset: number, bounding_sphere: SphereClass): void {
    DX8Wrapper.Set_Index_Buffer_Index_Offset(base_vertex_offset)
    SortingRendererClass.Insert_Triangles(bounding_sphere, this.index_offset, this.index_count / 3, this.min_vertex_index, this.vertex_index_range)
  }
  Set_Vertex_Index_Range(min_vertex_index: number, vertex_index_range: number): void {
    this.min_vertex_index = min_vertex_index
    this.vertex_index_range = vertex_index_range
  }

  Get_Vertex_Offset(): number { return this.vertex_offset }
  Get_Index_Offset(): number { return this.index_offset }
  Get_Pass(): number { return this.pass }
  Get_Mesh_Model_Class(): MeshModelClass { return this.mmc }
  Get_Texture_Category(): DX8TextureCategoryClass | null { return this.texture_category }
  Set_Texture_Category(tc: DX8TextureCategoryClass | null): void { this.texture_category = tc }
}
