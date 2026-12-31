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

// Translated to TypeScript and changed: streakRender.h and streakRender.cpp. The algorithm is that of the segmented line and stands in seglinerenderer.ts.
//
// Left out: Render, which is empty in the C++, and the subdivision, whose level is always 0. With it go the noise and Init, which nobody calls.

import { DX8Wrapper, type Matrix3D, type RenderInfoClass, ShaderClass, type SphereClass, type TextureClass, Vector3, Vector4 } from './all.ts'
import { Begin_Line, End_Line, SegLine, Transform_Points } from './seglinerenderer.ts'

const STREAK_CHUNK_SIZE = 128

const color = new Vector4()

/** Draws a line with a width and a colour for each point. */
export class StreakRendererClass {
  Texture: TextureClass | null = null
  readonly Shader: ShaderClass = ShaderClass._PresetAdditiveSpriteShader.clone()
  Width = 0
  readonly Color = new Vector3(1, 1, 1)
  Opacity = 1

  constructor(that: StreakRendererClass | null = null) {
    if (that) this.set(that)
  }
  set(that: StreakRendererClass): this {
    if (this !== that) {
      this.Set_Texture(that.Texture)
      this.Shader.set(that.Shader)
      this.Width = that.Width
      this.Color.set(that.Color)
      this.Opacity = that.Opacity
    }
    return this
  }
  destroy(): void { this.Set_Texture(null) }

  Get_Texture(): TextureClass | null {
    this.Texture?.Add_Ref()
    return this.Texture
  }
  Peek_Texture(): TextureClass | null { return this.Texture }
  Get_Shader(): ShaderClass { return this.Shader }
  Get_Width(): number { return this.Width }
  Get_Color(): Vector3 { return this.Color }
  Get_Opacity(): number { return this.Opacity }

  Set_Texture(texture: TextureClass | null): void {
    texture?.Add_Ref()
    this.Texture?.Release_Ref()
    this.Texture = texture
  }
  Set_Shader(shader: ShaderClass): void { this.Shader.set(shader) }
  Set_Width(width: number): void { this.Width = width }
  Set_Color(color: Vector3): void { this.Color.set(color) }
  Set_Opacity(opacity: number): void { this.Opacity = opacity }

  /**
   * Three numbers for each point, four for each colour, one for each width. An odd personality turns the texture of its point over.
   * A streak of more than STREAK_CHUNK_SIZE points takes the colours, widths and personalities of its first ones again, as in the C++.
   */
  RenderStreak(_rinfo: RenderInfoClass, transform: Matrix3D, num_points: number, points: Float32Array, colors: Float32Array, widths: Float32Array, obj_sphere: SphereClass, personalities: Uint32Array): void {
    const modelview = Begin_Line(transform)
    const chunk_size = Math.min(STREAK_CHUNK_SIZE + 1, num_points)

    // Chunk through the points (the last point of this chunk must be reused as the first point of the next chunk).
    for (let chunkIndex = 0; chunkIndex < num_points - 1; chunkIndex += chunk_size - 1) {
      const point_cnt = Math.min(num_points - chunkIndex, chunk_size)
      Transform_Points(points, chunkIndex, point_cnt, modelview)
      const { xformed_pts, base_tex_v } = SegLine
      base_tex_v[0] = 0
      base_tex_v[point_cnt - 1] = 0
      for (let pointIndex = 1; pointIndex < point_cnt - 1; pointIndex++) base_tex_v[pointIndex] = personalities[pointIndex + 1]! & 1

      const radius = SegLine.Find_Edge_Planes(xformed_pts, point_cnt, Math.fround(this.Width * 0.5), widths)
      SegLine.Find_Intersections(xformed_pts, point_cnt, base_tex_v, null)
      SegLine.Merge_Intersections(radius, 1.5)
      SegLine.Make_Triangles(xformed_pts, 0, 1, 0)

      for (let i = 0; i < SegLine.vnum; i++) {
        const c = Math.min(i >> 1, point_cnt) * 4
        color.Set(colors[c]!, colors[c + 1]!, colors[c + 2]!, colors[c + 3]!)
        SegLine.colors[i * 6 + 3] = DX8Wrapper.Convert_Color_Clamp(color)
      }
      SegLine.Draw(this.Shader, this.Texture, false, obj_sphere)
    }
    End_Line()
  }
}
