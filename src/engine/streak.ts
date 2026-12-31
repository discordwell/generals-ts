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

// Translated to TypeScript and changed: streak.h and streak.cpp. All but what stands here is the same as in segline.cpp, a second time in the C++ and inherited here.

import { type RenderInfoClass, type RenderObjClass, type ShaderClass, SphereClass, type TextureClass, type Vector3 } from './all.ts'
import { SegmentedLineClass } from './segline.ts'
import { StreakRendererClass } from './streakrender.ts'

const bounding_sphere = new SphereClass()

/** A segmented line that can have a width and a colour for each point. */
export class StreakLineClass extends SegmentedLineClass {
  /** The array of whoever set it */
  Personalities: Uint32Array | null = null
  /** Four numbers for each point. A streak without widths or without colours is drawn as a segmented line. */
  PointColors = new Float32Array(8)
  NumColors = 0
  PointWidths = new Float32Array(2)
  NumWidths = 0
  readonly StreakRenderer: StreakRendererClass

  constructor(src: StreakLineClass | null = null) {
    super(src)
    this.StreakRenderer = new StreakRendererClass(src && src.StreakRenderer)
    if (!src) return
    this.Personalities = src.Personalities
    this.PointColors = src.PointColors.slice()
    this.NumColors = src.NumColors
    this.PointWidths = src.PointWidths.slice()
    this.NumWidths = src.NumWidths
  }
  override destroy(): void {
    this.StreakRenderer.destroy()
    super.destroy()
  }
  override Clone(): RenderObjClass { return new StreakLineClass(this) }

  Set_Locs(num_points: number, locs: Float32Array): void {
    if (num_points < 2) return
    this.Reserve(num_points)
    for (let i = 0; i < num_points * 3; i++) this.PointLocations[i] = locs[i]!
    this.NumPoints = num_points
    this.Invalidate_Cached_Bounding_Volumes()
  }
  Set_Widths(num_points: number, widths: Float32Array): void {
    if (num_points < 2) return
    if (this.PointWidths.length < num_points) this.PointWidths = new Float32Array(num_points)
    for (let i = 0; i < num_points; i++) this.PointWidths[i] = widths[i]!
    this.NumWidths = num_points
  }
  Set_Colors(num_points: number, colors: Float32Array): void {
    if (num_points < 2) return
    if (this.PointColors.length < num_points * 4) this.PointColors = new Float32Array(num_points * 4)
    for (let i = 0; i < num_points * 4; i++) this.PointColors[i] = colors[i]!
    this.NumColors = num_points
  }
  /** Three numbers for each location, one for each width, four for each colour */
  Set_LocsWidthsColors(num_points: number, locs: Float32Array, widths: Float32Array | null, colors: Float32Array | null, personalities: Uint32Array): void {
    this.Personalities = personalities
    this.Set_Locs(num_points, locs)
    if (widths) this.Set_Widths(num_points, widths)
    if (colors) this.Set_Colors(num_points, colors)
  }

  override Set_Texture(texture: TextureClass | null): void {
    super.Set_Texture(texture)
    this.StreakRenderer.Set_Texture(texture)
  }
  override Set_Shader(shader: ShaderClass): void {
    super.Set_Shader(shader)
    this.StreakRenderer.Set_Shader(shader)
  }
  override Set_Width(width: number): void {
    super.Set_Width(width)
    this.StreakRenderer.Set_Width(Math.max(width, 0))
  }
  override Set_Color(color: Vector3): void {
    super.Set_Color(color)
    this.StreakRenderer.Set_Color(color)
  }
  override Set_Opacity(opacity: number): void {
    super.Set_Opacity(opacity)
    this.StreakRenderer.Set_Opacity(opacity)
  }

  protected override Render_Line(rinfo: RenderInfoClass): void {
    if (!this.NumColors || !this.NumWidths) this.Render_Seg_Line(rinfo)
    else this.Render_Streak_Line(rinfo)
  }
  Render_Streak_Line(rinfo: RenderInfoClass): void {
    const { NumPoints } = this
    // Line must have at least two points to be valid
    if (NumPoints < 2 || this.NumColors !== NumPoints || this.NumWidths !== NumPoints || !this.Personalities) return
    this.Get_Obj_Space_Bounding_Sphere(bounding_sphere)
    this.StreakRenderer.RenderStreak(rinfo, this.Transform, NumPoints, this.PointLocations, this.PointColors, this.PointWidths, bounding_sphere, this.Personalities)
  }
}
