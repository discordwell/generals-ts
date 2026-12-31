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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/segline.h. Take this line away when the file is translated.

import { AABoxClass, CameraClass, RayCollisionTestClass, RenderInfoClass, RenderObjClass, SegLineRendererClass, ShaderClass, SphereClass, TextureClass, Vector2, Vector3, blank, untranslated } from './all.ts'

export class SegmentedLineClass extends RenderObjClass {
  MaxSubdivisionLevels: number = 0
  NormalizedScreenArea: number = 0
  PointLocations: unknown = null
  LineRenderer: SegLineRendererClass = blank(() => new SegLineRendererClass())
  /** The C++ has others: (const SegmentedLineClass &) */
  constructor() { super(...([] as unknown as ConstructorParameters<typeof RenderObjClass>));  }
  set_SegmentedLineClass(that: SegmentedLineClass): SegmentedLineClass { return untranslated('SegmentedLineClass::operator=(const SegmentedLineClass &)') }
  override destroy(): void { return untranslated('SegmentedLineClass::~SegmentedLineClass') }
  Reset_Line(): void { return untranslated('SegmentedLineClass::Reset_Line') }
  Set_Points(num_points: number, locs: readonly Vector3[]): void { return untranslated('SegmentedLineClass::Set_Points') }
  Get_Num_Points(): number { return untranslated('SegmentedLineClass::Get_Num_Points') }
  Set_Point_Location(point_idx: number, location: Vector3): void { return untranslated('SegmentedLineClass::Set_Point_Location') }
  Get_Point_Location(point_idx: number, loc: Vector3): void { return untranslated('SegmentedLineClass::Get_Point_Location') }
  Add_Point(location: Vector3): void { return untranslated('SegmentedLineClass::Add_Point') }
  Delete_Point(point_idx: number): void { return untranslated('SegmentedLineClass::Delete_Point') }
  Get_Texture(): TextureClass | null { return untranslated('SegmentedLineClass::Get_Texture') }
  Get_Shader(): ShaderClass { return untranslated('SegmentedLineClass::Get_Shader') }
  Get_Width(): number { return untranslated('SegmentedLineClass::Get_Width') }
  Get_Color(color: Vector3): void { return untranslated('SegmentedLineClass::Get_Color') }
  Get_Opacity(): number { return untranslated('SegmentedLineClass::Get_Opacity') }
  Get_Noise_Amplitude(): number { return untranslated('SegmentedLineClass::Get_Noise_Amplitude') }
  Get_Merge_Abort_Factor(): number { return untranslated('SegmentedLineClass::Get_Merge_Abort_Factor') }
  Get_Subdivision_Levels(): number { return untranslated('SegmentedLineClass::Get_Subdivision_Levels') }
  Get_Texture_Mapping_Mode(): unknown { return untranslated('SegmentedLineClass::Get_Texture_Mapping_Mode') }
  Get_Texture_Tile_Factor(): number { return untranslated('SegmentedLineClass::Get_Texture_Tile_Factor') }
  Get_UV_Offset_Rate(): Vector2 { return untranslated('SegmentedLineClass::Get_UV_Offset_Rate') }
  Is_Merge_Intersections(): number { return untranslated('SegmentedLineClass::Is_Merge_Intersections') }
  Is_Freeze_Random(): number { return untranslated('SegmentedLineClass::Is_Freeze_Random') }
  Is_Sorting_Disabled(): number { return untranslated('SegmentedLineClass::Is_Sorting_Disabled') }
  Are_End_Caps_Enabled(): number { return untranslated('SegmentedLineClass::Are_End_Caps_Enabled') }
  Set_Texture(texture: TextureClass | null): void { return untranslated('SegmentedLineClass::Set_Texture') }
  Set_Shader(shader: ShaderClass): void { return untranslated('SegmentedLineClass::Set_Shader') }
  Set_Width(width: number): void { return untranslated('SegmentedLineClass::Set_Width') }
  Set_Color(color: Vector3): void { return untranslated('SegmentedLineClass::Set_Color') }
  Set_Opacity(opacity: number): void { return untranslated('SegmentedLineClass::Set_Opacity') }
  Set_Noise_Amplitude(amplitude: number): void { return untranslated('SegmentedLineClass::Set_Noise_Amplitude') }
  Set_Merge_Abort_Factor(factor: number): void { return untranslated('SegmentedLineClass::Set_Merge_Abort_Factor') }
  Set_Subdivision_Levels(levels: number): void { return untranslated('SegmentedLineClass::Set_Subdivision_Levels') }
  Set_Texture_Mapping_Mode(mode: unknown): void { return untranslated('SegmentedLineClass::Set_Texture_Mapping_Mode') }
  Set_Texture_Tile_Factor(factor: number): void { return untranslated('SegmentedLineClass::Set_Texture_Tile_Factor') }
  Set_UV_Offset_Rate(rate: Vector2): void { return untranslated('SegmentedLineClass::Set_UV_Offset_Rate') }
  Set_Merge_Intersections(onoff: number): void { return untranslated('SegmentedLineClass::Set_Merge_Intersections') }
  Set_Freeze_Random(onoff: number): void { return untranslated('SegmentedLineClass::Set_Freeze_Random') }
  Set_Disable_Sorting(onoff: number): void { return untranslated('SegmentedLineClass::Set_Disable_Sorting') }
  Set_End_Caps(onoff: number): void { return untranslated('SegmentedLineClass::Set_End_Caps') }
  override Class_ID(): number { return untranslated('SegmentedLineClass::Class_ID') }
  override Get_Num_Polys(): number { return untranslated('SegmentedLineClass::Get_Num_Polys') }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { return untranslated('SegmentedLineClass::Get_Obj_Space_Bounding_Sphere') }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { return untranslated('SegmentedLineClass::Get_Obj_Space_Bounding_Box') }
  override Increment_LOD(): void { return untranslated('SegmentedLineClass::Increment_LOD') }
  override Decrement_LOD(): void { return untranslated('SegmentedLineClass::Decrement_LOD') }
  override Get_Cost(): number { return untranslated('SegmentedLineClass::Get_Cost') }
  override Get_Value(): number { return untranslated('SegmentedLineClass::Get_Value') }
  override Get_Post_Increment_Value(): number { return untranslated('SegmentedLineClass::Get_Post_Increment_Value') }
  override Set_LOD_Level(lod: number): void { return untranslated('SegmentedLineClass::Set_LOD_Level') }
  override Get_LOD_Level(): number { return untranslated('SegmentedLineClass::Get_LOD_Level') }
  override Get_LOD_Count(): number { return untranslated('SegmentedLineClass::Get_LOD_Count') }
  override Cast_Ray(raytest: RayCollisionTestClass): boolean { return untranslated('SegmentedLineClass::Cast_Ray') }
  Render_Seg_Line(rinfo: RenderInfoClass): void { return untranslated('SegmentedLineClass::Render_Seg_Line') }
  override Clone(): RenderObjClass { return untranslated('SegmentedLineClass::Clone') }
  override Render(_rinfo: RenderInfoClass): void { return untranslated('SegmentedLineClass::Render') }
}
