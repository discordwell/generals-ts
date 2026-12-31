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

// Translated to TypeScript and changed: static_sort_list.cpp and static_sort_list.h. References to render objects are not counted, as in rendobj.ts.

import { MAX_SORT_LEVEL } from '../formats/w3d_file.ts'
import { type RenderInfoClass, type RenderObjClass, TheDX8MeshRenderer } from './all.ts'

/** Just defines the interface for the class as used by WW3D.. */
export interface StaticSortListClass {
  Add_To_List(robj: RenderObjClass, sort_level: number): void
  Render_And_Clear(rinfo: RenderInfoClass): void
}

/** The actual implementation for the standard ww3d StaticSortList. */
export class DefaultStaticSortListClass implements StaticSortListClass {
  private MinSort = 1
  private MaxSort = MAX_SORT_LEVEL
  /** An array of lists - each object in a given list has same SortLevel. */
  private readonly SortLists: RenderObjClass[][] = Array.from({ length: MAX_SORT_LEVEL + 1 }, () => [])

  Add_To_List(robj: RenderObjClass, sort_level: number): void {
    if (sort_level < 1 || sort_level > MAX_SORT_LEVEL) return
    this.SortLists[sort_level]!.push(robj)
  }

  Render_And_Clear(rinfo: RenderInfoClass): void {
    // We go from higher sort level to lower, since lower sort level means higher priority (in
    // front), so lower sort level meshes need to be rendered later.
    for (let sort_level = this.MaxSort; sort_level >= this.MinSort; sort_level--) {
      const list = this.SortLists[sort_level]!
      if (list.length === 0) continue
      for (let i = 0; i < list.length; i++) list[i]!.Render(rinfo)
      list.length = 0
      TheDX8MeshRenderer.Flush()
    }
  }

  Get_Min_Sort(): number { return this.MinSort }
  Get_Max_Sort(): number { return this.MaxSort }
  Set_Min_Sort(value: number): void { this.MinSort = Math.min(value, MAX_SORT_LEVEL) }
  Set_Max_Sort(value: number): void { this.MaxSort = Math.min(value, MAX_SORT_LEVEL) }
}
