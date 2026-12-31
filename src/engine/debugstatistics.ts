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

// Translated to TypeScript and changed: WW3D2/statistics.cpp and statistics.h. Only the numbers that the game reads: what was drawn in the last picture. The list of its textures is left out.

import type { ShaderClass } from './all.ts'

const none = { dx8_skin_renders: 0, dx8_skin_polygons: 0, dx8_skin_vertices: 0, dx8_polygons: 0, dx8_vertices: 0, sorting_polygons: 0, sorting_vertices: 0, draw_calls: 0 }
const now = { ...none }
const last_frame = { ...none }

export const Debug_Statistics = {
  Record_DX8_Skin_Polys_And_Vertices(pcount: number, vcount: number): void {
    now.dx8_skin_polygons += pcount
    now.dx8_skin_vertices += vcount
    now.dx8_skin_renders++
    now.draw_calls++
  },
  /** The shader made more of them on a card with NPatches. */
  Record_DX8_Polys_And_Vertices(pcount: number, vcount: number, _shader?: ShaderClass): void {
    now.dx8_polygons += pcount
    now.dx8_vertices += vcount
    now.draw_calls++
  },
  Record_Sorting_Polys_And_Vertices(pcount: number, vcount: number): void {
    now.sorting_polygons += pcount
    now.sorting_vertices += vcount
    now.draw_calls++
  },

  Get_DX8_Skin_Renders: (): number => last_frame.dx8_skin_renders,
  Get_DX8_Skin_Polygons: (): number => last_frame.dx8_skin_polygons,
  Get_DX8_Skin_Vertices: (): number => last_frame.dx8_skin_vertices,
  Get_DX8_Polygons: (): number => last_frame.dx8_polygons,
  Get_DX8_Vertices: (): number => last_frame.dx8_vertices,
  Get_Sorting_Polygons: (): number => last_frame.sorting_polygons,
  Get_Sorting_Vertices: (): number => last_frame.sorting_vertices,
  Get_Draw_Calls: (): number => last_frame.draw_calls,

  Begin_Statistics(): void { Object.assign(now, none) },
  End_Statistics(): void { Object.assign(last_frame, now) },
}
