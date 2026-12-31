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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/streak.h. Take this line away when the file is translated.

import { AABoxClass, CameraClass, RayCollisionTestClass, type Ref, RenderInfoClass, RenderObjClass, SegLineRendererClass, ShaderClass, SphereClass, StreakRendererClass, TextureClass, Vector2, Vector3, Vector4, blank, untranslated } from './all.ts'

export class StreakLineClass extends RenderObjClass {
  MaxSubdivisionLevels: number = 0
  Personalities: number | null = null
  NormalizedScreenArea: number = 0
  PointLocations: unknown = null
  PointColors: unknown = null
  PointWidths: unknown = null
  LineRenderer: SegLineRendererClass = blank(() => new SegLineRendererClass())
  StreakRenderer: StreakRendererClass = blank(() => new StreakRendererClass())
  /** The C++ has others: (const StreakLineClass &) */
  constructor() { super(...([] as unknown as ConstructorParameters<typeof RenderObjClass>));  }
  set_StreakLineClass(that: StreakLineClass): StreakLineClass { return untranslated('StreakLineClass::operator=(const StreakLineClass &)') }
  Reset_Line(): void { return untranslated('StreakLineClass::Reset_Line') }
  Get_Num_Points(): number { return untranslated('StreakLineClass::Get_Num_Points') }
  Set_Point_Location(point_idx: number, location: Vector3): void { return untranslated('StreakLineClass::Set_Point_Location') }
  Get_Point_Location(point_idx: number, loc: Vector3): void { return untranslated('StreakLineClass::Get_Point_Location') }
  Add_Point(location: Vector3): void { return untranslated('StreakLineClass::Add_Point') }
  Delete_Point(point_idx: number): void { return untranslated('StreakLineClass::Delete_Point') }
  Get_Texture(): TextureClass | null { return untranslated('StreakLineClass::Get_Texture') }
  Get_Shader(): ShaderClass { return untranslated('StreakLineClass::Get_Shader') }
  Get_Width(): number { return untranslated('StreakLineClass::Get_Width') }
  Get_Color(color: Vector3): void { return untranslated('StreakLineClass::Get_Color') }
  Get_Opacity(): number { return untranslated('StreakLineClass::Get_Opacity') }
  Get_Noise_Amplitude(): number { return untranslated('StreakLineClass::Get_Noise_Amplitude') }
  Get_Merge_Abort_Factor(): number { return untranslated('StreakLineClass::Get_Merge_Abort_Factor') }
  Get_Subdivision_Levels(): number { return untranslated('StreakLineClass::Get_Subdivision_Levels') }
  Get_Texture_Mapping_Mode(): unknown { return untranslated('StreakLineClass::Get_Texture_Mapping_Mode') }
  Get_Texture_Tile_Factor(): number { return untranslated('StreakLineClass::Get_Texture_Tile_Factor') }
  Get_UV_Offset_Rate(): Vector2 { return untranslated('StreakLineClass::Get_UV_Offset_Rate') }
  Is_Merge_Intersections(): number { return untranslated('StreakLineClass::Is_Merge_Intersections') }
  Is_Freeze_Random(): number { return untranslated('StreakLineClass::Is_Freeze_Random') }
  Is_Sorting_Disabled(): number { return untranslated('StreakLineClass::Is_Sorting_Disabled') }
  Are_End_Caps_Enabled(): number { return untranslated('StreakLineClass::Are_End_Caps_Enabled') }
  Set_Texture(texture: TextureClass | null): void { return untranslated('StreakLineClass::Set_Texture') }
  Set_Shader(shader: ShaderClass): void { return untranslated('StreakLineClass::Set_Shader') }
  Set_Width(width: number): void { return untranslated('StreakLineClass::Set_Width') }
  Set_Color(color: Vector3): void { return untranslated('StreakLineClass::Set_Color') }
  Set_Opacity(opacity: number): void { return untranslated('StreakLineClass::Set_Opacity') }
  Set_Noise_Amplitude(amplitude: number): void { return untranslated('StreakLineClass::Set_Noise_Amplitude') }
  Set_Merge_Abort_Factor(factor: number): void { return untranslated('StreakLineClass::Set_Merge_Abort_Factor') }
  Set_Subdivision_Levels(levels: number): void { return untranslated('StreakLineClass::Set_Subdivision_Levels') }
  Set_Texture_Mapping_Mode(mode: unknown): void { return untranslated('StreakLineClass::Set_Texture_Mapping_Mode') }
  Set_Texture_Tile_Factor(factor: number): void { return untranslated('StreakLineClass::Set_Texture_Tile_Factor') }
  Set_UV_Offset_Rate(rate: Vector2): void { return untranslated('StreakLineClass::Set_UV_Offset_Rate') }
  Set_Merge_Intersections(onoff: number): void { return untranslated('StreakLineClass::Set_Merge_Intersections') }
  Set_Freeze_Random(onoff: number): void { return untranslated('StreakLineClass::Set_Freeze_Random') }
  Set_Disable_Sorting(onoff: number): void { return untranslated('StreakLineClass::Set_Disable_Sorting') }
  Set_End_Caps(onoff: number): void { return untranslated('StreakLineClass::Set_End_Caps') }
  override Class_ID(): number { return untranslated('StreakLineClass::Class_ID') }
  override Get_Num_Polys(): number { return untranslated('StreakLineClass::Get_Num_Polys') }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { return untranslated('StreakLineClass::Get_Obj_Space_Bounding_Sphere') }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { return untranslated('StreakLineClass::Get_Obj_Space_Bounding_Box') }
  override Increment_LOD(): void { return untranslated('StreakLineClass::Increment_LOD') }
  override Decrement_LOD(): void { return untranslated('StreakLineClass::Decrement_LOD') }
  override Get_Cost(): number { return untranslated('StreakLineClass::Get_Cost') }
  override Get_Value(): number { return untranslated('StreakLineClass::Get_Value') }
  override Get_Post_Increment_Value(): number { return untranslated('StreakLineClass::Get_Post_Increment_Value') }
  override Set_LOD_Level(lod: number): void { return untranslated('StreakLineClass::Set_LOD_Level') }
  override Get_LOD_Level(): number { return untranslated('StreakLineClass::Get_LOD_Level') }
  override Get_LOD_Count(): number { return untranslated('StreakLineClass::Get_LOD_Count') }
  override Cast_Ray(raytest: RayCollisionTestClass): boolean { return untranslated('StreakLineClass::Cast_Ray') }
  Set_LocsWidthsColors(num_points: number, locs: Vector3 | null, widths?: Ref<number> | null, colors?: Vector4 | null, personalities?: number | null): void { return untranslated('StreakLineClass::Set_LocsWidthsColors') }
  Set_Locs(num_points: number, locs: Vector3 | null): void { return untranslated('StreakLineClass::Set_Locs') }
  Set_Widths(num_points: number, widths: Ref<number> | null): void { return untranslated('StreakLineClass::Set_Widths') }
  Set_Colors(num_points: number, colors: Vector4 | null): void { return untranslated('StreakLineClass::Set_Colors') }
  Render_Seg_Line(rinfo: RenderInfoClass): void { return untranslated('StreakLineClass::Render_Seg_Line') }
  Render_Streak_Line(rinfo: RenderInfoClass): void { return untranslated('StreakLineClass::Render_Streak_Line') }
  override Clone(): RenderObjClass { return untranslated('StreakLineClass::Clone') }
  override Render(_rinfo: RenderInfoClass): void { return untranslated('StreakLineClass::Render') }
}
