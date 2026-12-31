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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/seglinerenderer.h. Take this line away when the file is translated.

import { Matrix3D, type Ref, RenderInfoClass, ShaderClass, SphereClass, TextureClass, Vector2, Vector3, Vector4, VertexFormatXYZDUV1, blank, untranslated } from './all.ts'

export class SegLineRendererClass {
  Texture: TextureClass | null = null
  Shader: ShaderClass = blank(() => new ShaderClass())
  Width: number = 0
  Color: Vector3 = blank(() => new Vector3())
  Opacity: number = 0
  SubdivisionLevel: number = 0
  NoiseAmplitude: number = 0
  MergeAbortFactor: number = 0
  TextureTileFactor: number = 0
  LastUsedSyncTime: number = 0
  CurrentUVOffset: Vector2 = blank(() => new Vector2())
  UVOffsetDeltaPerMS: Vector2 = blank(() => new Vector2())
  Bits: number = 0
  m_vertexBufferSize: number = 0
  m_vertexBuffer: VertexFormatXYZDUV1 | null = null
  /** The C++ has others: (const SegLineRendererClass &) */
  constructor() {  }
  set(that: SegLineRendererClass): SegLineRendererClass { return untranslated('SegLineRendererClass::operator=') }
  destroy(): void { return untranslated('SegLineRendererClass::~SegLineRendererClass') }
  Init(props: unknown): void { return untranslated('SegLineRendererClass::Init') }
  Get_Texture(): TextureClass | null { return untranslated('SegLineRendererClass::Get_Texture') }
  Peek_Texture(): TextureClass | null { return untranslated('SegLineRendererClass::Peek_Texture') }
  Get_Shader(): ShaderClass { return untranslated('SegLineRendererClass::Get_Shader') }
  Get_Width(): number { return untranslated('SegLineRendererClass::Get_Width') }
  Get_Color(): Vector3 { return untranslated('SegLineRendererClass::Get_Color') }
  Get_Opacity(): number { return untranslated('SegLineRendererClass::Get_Opacity') }
  Get_Noise_Amplitude(): number { return untranslated('SegLineRendererClass::Get_Noise_Amplitude') }
  Get_Merge_Abort_Factor(): number { return untranslated('SegLineRendererClass::Get_Merge_Abort_Factor') }
  Get_Current_Subdivision_Level(): number { return untranslated('SegLineRendererClass::Get_Current_Subdivision_Level') }
  Get_Texture_Mapping_Mode(): unknown { return untranslated('SegLineRendererClass::Get_Texture_Mapping_Mode') }
  Get_Texture_Tile_Factor(): number { return untranslated('SegLineRendererClass::Get_Texture_Tile_Factor') }
  Get_UV_Offset_Rate(): Vector2 { return untranslated('SegLineRendererClass::Get_UV_Offset_Rate') }
  Is_Merge_Intersections(): number { return untranslated('SegLineRendererClass::Is_Merge_Intersections') }
  Is_Freeze_Random(): number { return untranslated('SegLineRendererClass::Is_Freeze_Random') }
  Is_Sorting_Disabled(): number { return untranslated('SegLineRendererClass::Is_Sorting_Disabled') }
  Are_End_Caps_Enabled(): number { return untranslated('SegLineRendererClass::Are_End_Caps_Enabled') }
  Set_Texture(texture: TextureClass | null): void { return untranslated('SegLineRendererClass::Set_Texture') }
  Set_Shader(shader: ShaderClass): void { return untranslated('SegLineRendererClass::Set_Shader') }
  Set_Width(width: number): void { return untranslated('SegLineRendererClass::Set_Width') }
  Set_Color(color: Vector3): void { return untranslated('SegLineRendererClass::Set_Color') }
  Set_Opacity(opacity: number): void { return untranslated('SegLineRendererClass::Set_Opacity') }
  Set_Noise_Amplitude(amplitude: number): void { return untranslated('SegLineRendererClass::Set_Noise_Amplitude') }
  Set_Merge_Abort_Factor(factor: number): void { return untranslated('SegLineRendererClass::Set_Merge_Abort_Factor') }
  Set_Current_Subdivision_Level(lv: number): void { return untranslated('SegLineRendererClass::Set_Current_Subdivision_Level') }
  Set_Texture_Mapping_Mode(mode: unknown): void { return untranslated('SegLineRendererClass::Set_Texture_Mapping_Mode') }
  Set_Texture_Tile_Factor(factor: number): void { return untranslated('SegLineRendererClass::Set_Texture_Tile_Factor') }
  Set_Current_UV_Offset(offset: Vector2): void { return untranslated('SegLineRendererClass::Set_Current_UV_Offset') }
  Set_UV_Offset_Rate(rate: Vector2): void { return untranslated('SegLineRendererClass::Set_UV_Offset_Rate') }
  Set_Merge_Intersections(onoff: number): void { return untranslated('SegLineRendererClass::Set_Merge_Intersections') }
  Set_Freeze_Random(onoff: number): void { return untranslated('SegLineRendererClass::Set_Freeze_Random') }
  Set_Disable_Sorting(onoff: number): void { return untranslated('SegLineRendererClass::Set_Disable_Sorting') }
  Set_End_Caps(onoff: number): void { return untranslated('SegLineRendererClass::Set_End_Caps') }
  Render(rinfo: RenderInfoClass, transform: Matrix3D, point_count: number, points: Vector3 | null, obj_sphere: SphereClass, rgbas?: Vector4 | null): void { return untranslated('SegLineRendererClass::Render') }
  Reset_Line(): void { return untranslated('SegLineRendererClass::Reset_Line') }
  Scale(scale: number): void { return untranslated('SegLineRendererClass::Scale') }
  subdivision_util(point_cnt: number, xformed_pts: Vector3 | null, base_tex_v: number | null, p_sub_point_cnt: number | null, xformed_subdiv_pts: Vector3 | null, subdiv_tex_v: Ref<number> | null, base_diffuse: Vector4 | null, subdiv_diffuse: Vector4 | null): void { return untranslated('SegLineRendererClass::subdivision_util') }
  getVertexBuffer(number: number): VertexFormatXYZDUV1 | null { return untranslated('SegLineRendererClass::getVertexBuffer') }
}
