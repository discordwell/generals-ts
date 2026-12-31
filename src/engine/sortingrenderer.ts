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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/sortingrenderer.h. Take this line away when the file is translated.

import { SphereClass, untranslated } from './all.ts'

export class SortingRendererClass {
  static _EnableTriangleDraw: boolean = false
  static Flush_Sorting_Pool(): void { return untranslated('SortingRendererClass::Flush_Sorting_Pool') }
  static Insert_To_Sorting_Pool(state: unknown): void { return untranslated('SortingRendererClass::Insert_To_Sorting_Pool') }
  static Insert_Triangles(bounding_sphere: SphereClass, start_index: number, polygon_count: number, min_vertex_index: number, vertex_count: number): void { return untranslated('SortingRendererClass::Insert_Triangles') }
  static Insert_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(start_index: number, polygon_count: number, min_vertex_index: number, vertex_count: number): void { return untranslated('SortingRendererClass::Insert_Triangles(unsigned short, unsigned short, unsigned short, unsigned short)') }
  static Insert_VolumeParticle(bounding_sphere: SphereClass, start_index: number, polygon_count: number, min_vertex_index: number, vertex_count: number, layerCount: number): void { return untranslated('SortingRendererClass::Insert_VolumeParticle') }
  static Flush(): void { return untranslated('SortingRendererClass::Flush') }
  static Deinit(): void { return untranslated('SortingRendererClass::Deinit') }
  static SetMinVertexBufferSize(val: number): void { return untranslated('SortingRendererClass::SetMinVertexBufferSize') }
  static _Enable_Triangle_Draw(enable: boolean): void { return untranslated('SortingRendererClass::_Enable_Triangle_Draw') }
  static _Is_Triangle_Draw_Enabled(): boolean { return untranslated('SortingRendererClass::_Is_Triangle_Draw_Enabled') }
}
