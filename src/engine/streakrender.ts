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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/streakrender.h. Take this line away when the file is translated.

import { Matrix3D, type Ref, RenderInfoClass, ShaderClass, SphereClass, TextureClass, Vector3, Vector4, VertexFormatXYZUV1, blank, untranslated } from './all.ts'

export class StreakRendererClass {
  Texture: TextureClass | null = null
  Shader: ShaderClass = blank(() => new ShaderClass())
  Width: number = 0
  Color: Vector3 = blank(() => new Vector3())
  Opacity: number = 0
  SubdivisionLevel: number = 0
  NoiseAmplitude: number = 0
  MergeAbortFactor: number = 0
  Bits: number = 0
  m_vertexBufferSize: number = 0
  m_vertexBuffer: VertexFormatXYZUV1 | null = null
  /** The C++ has others: (const StreakRendererClass &) */
  constructor() {  }
  set(that: StreakRendererClass): StreakRendererClass { return untranslated('StreakRendererClass::operator=') }
  destroy(): void { return untranslated('StreakRendererClass::~StreakRendererClass') }
  Init(props: unknown): void { return untranslated('StreakRendererClass::Init') }
  Get_Texture(): TextureClass | null { return untranslated('StreakRendererClass::Get_Texture') }
  Peek_Texture(): TextureClass | null { return untranslated('StreakRendererClass::Peek_Texture') }
  Get_Shader(): ShaderClass { return untranslated('StreakRendererClass::Get_Shader') }
  Get_Width(): number { return untranslated('StreakRendererClass::Get_Width') }
  Get_Color(): Vector3 { return untranslated('StreakRendererClass::Get_Color') }
  Get_Opacity(): number { return untranslated('StreakRendererClass::Get_Opacity') }
  Get_Noise_Amplitude(): number { return untranslated('StreakRendererClass::Get_Noise_Amplitude') }
  Get_Merge_Abort_Factor(): number { return untranslated('StreakRendererClass::Get_Merge_Abort_Factor') }
  Get_Current_Subdivision_Level(): number { return untranslated('StreakRendererClass::Get_Current_Subdivision_Level') }
  Get_Texture_Mapping_Mode(): unknown { return untranslated('StreakRendererClass::Get_Texture_Mapping_Mode') }
  Is_Merge_Intersections(): number { return untranslated('StreakRendererClass::Is_Merge_Intersections') }
  Is_Freeze_Random(): number { return untranslated('StreakRendererClass::Is_Freeze_Random') }
  Is_Sorting_Disabled(): number { return untranslated('StreakRendererClass::Is_Sorting_Disabled') }
  Are_End_Caps_Enabled(): number { return untranslated('StreakRendererClass::Are_End_Caps_Enabled') }
  Set_Texture(texture: TextureClass | null): void { return untranslated('StreakRendererClass::Set_Texture') }
  Set_Shader(shader: ShaderClass): void { return untranslated('StreakRendererClass::Set_Shader') }
  Set_Width(width: number): void { return untranslated('StreakRendererClass::Set_Width') }
  Set_Color(color: Vector3): void { return untranslated('StreakRendererClass::Set_Color') }
  Set_Opacity(opacity: number): void { return untranslated('StreakRendererClass::Set_Opacity') }
  Set_Noise_Amplitude(amplitude: number): void { return untranslated('StreakRendererClass::Set_Noise_Amplitude') }
  Set_Merge_Abort_Factor(factor: number): void { return untranslated('StreakRendererClass::Set_Merge_Abort_Factor') }
  Set_Current_Subdivision_Level(lv: number): void { return untranslated('StreakRendererClass::Set_Current_Subdivision_Level') }
  Set_Texture_Mapping_Mode(mode: unknown): void { return untranslated('StreakRendererClass::Set_Texture_Mapping_Mode') }
  Set_Merge_Intersections(onoff: number): void { return untranslated('StreakRendererClass::Set_Merge_Intersections') }
  Set_Freeze_Random(onoff: number): void { return untranslated('StreakRendererClass::Set_Freeze_Random') }
  Set_Disable_Sorting(onoff: number): void { return untranslated('StreakRendererClass::Set_Disable_Sorting') }
  Set_End_Caps(onoff: number): void { return untranslated('StreakRendererClass::Set_End_Caps') }
  Reset_Line(): void { return untranslated('StreakRendererClass::Reset_Line') }
  Render(rinfo: RenderInfoClass, transform: Matrix3D, point_count: number, points: Vector3 | null, obj_sphere: SphereClass): void { return untranslated('StreakRendererClass::Render') }
  RenderStreak(rinfo: RenderInfoClass, transform: Matrix3D, point_count: number, points: Vector3 | null, colors: Vector4 | null, widths: Ref<number> | null, obj_sphere: SphereClass, personalities: number | null): void { return untranslated('StreakRendererClass::RenderStreak') }
  subdivision_util(point_cnt: number, xformed_pts: Vector3 | null, base_tex_v: number | null, p_sub_point_cnt: number | null, xformed_subdiv_pts: Vector3 | null, subdiv_tex_v: Ref<number> | null): void { return untranslated('StreakRendererClass::subdivision_util') }
  getVertexBuffer(number: number): VertexFormatXYZUV1 | null { return untranslated('StreakRendererClass::getVertexBuffer') }
}
