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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/pointgr.h. Take this line away when the file is translated.

import { type Ref, RenderInfoClass, ShaderClass, TextureClass, Vector2, Vector3, Vector4, VertexMaterialClass, blank, untranslated } from './all.ts'

export class PointGroupClass {
  PointLoc: unknown = null
  PointDiffuse: unknown = null
  APT: unknown = null
  PointSize: unknown = null
  PointOrientation: unknown = null
  PointFrame: unknown = null
  PointCount: number = 0
  FrameRowColumnCountLog2: number = 0
  Texture: TextureClass | null = null
  Shader: ShaderClass = blank(() => new ShaderClass())
  PointMode: unknown = null
  Flags: number = 0
  DefaultPointSize: number = 0
  DefaultPointColor: Vector3 = blank(() => new Vector3())
  DefaultPointAlpha: number = 0
  DefaultPointOrientation: number = 0
  DefaultPointFrame: number = 0
  VPXMin: number = 0
  VPYMin: number = 0
  VPXMax: number = 0
  VPYMax: number = 0
  Billboard: boolean = false
  static _TriVertexLocationOrientationTable: ((Vector3)[])[] = Array.from({ length: 256 }, () => Array.from({ length: 3 }, () => blank(() => new Vector3())))
  static _QuadVertexLocationOrientationTable: ((Vector3)[])[] = Array.from({ length: 256 }, () => Array.from({ length: 4 }, () => blank(() => new Vector3())))
  static _ScreenspaceVertexLocationSizeTable: ((Vector3)[])[] = Array.from({ length: 2 }, () => Array.from({ length: 3 }, () => blank(() => new Vector3())))
  static _TriVertexUVFrameTable: (Vector2 | null)[] = Array.from({ length: 5 }, () => null)
  static _QuadVertexUVFrameTable: (Vector2 | null)[] = Array.from({ length: 5 }, () => null)
  static PointMaterial: VertexMaterialClass | null = null
  static compressed_loc: unknown = null
  static compressed_diffuse: unknown = null
  static compressed_size: unknown = null
  static compressed_orient: unknown = null
  static compressed_frame: unknown = null
  static transformed_loc: unknown = null
  constructor() {  }
  destroy(): void { return untranslated('PointGroupClass::~PointGroupClass') }
  set(that: PointGroupClass): PointGroupClass { return untranslated('PointGroupClass::operator=') }
  Set_Arrays(locs: unknown, diffuse?: unknown, apt?: unknown, sizes?: unknown, orientations?: unknown, frames?: unknown, active_point_count?: number, vpxmin?: number, vpymin?: number, vpxmax?: number, vpymax?: number): void { return untranslated('PointGroupClass::Set_Arrays') }
  Set_Point_Size(size: number): void { return untranslated('PointGroupClass::Set_Point_Size') }
  Get_Point_Size(): number { return untranslated('PointGroupClass::Get_Point_Size') }
  Set_Point_Color(color: Vector3): void { return untranslated('PointGroupClass::Set_Point_Color') }
  Get_Point_Color(): Vector3 { return untranslated('PointGroupClass::Get_Point_Color') }
  Set_Point_Alpha(alpha: number): void { return untranslated('PointGroupClass::Set_Point_Alpha') }
  Get_Point_Alpha(): number { return untranslated('PointGroupClass::Get_Point_Alpha') }
  Set_Point_Orientation(orientation: number): void { return untranslated('PointGroupClass::Set_Point_Orientation') }
  Get_Point_Orientation(): number { return untranslated('PointGroupClass::Get_Point_Orientation') }
  Set_Point_Frame(frame: number): void { return untranslated('PointGroupClass::Set_Point_Frame') }
  Get_Point_Frame(): number { return untranslated('PointGroupClass::Get_Point_Frame') }
  Set_Point_Mode(mode: unknown): void { return untranslated('PointGroupClass::Set_Point_Mode') }
  Get_Point_Mode(): unknown { return untranslated('PointGroupClass::Get_Point_Mode') }
  Set_Flag(flag: unknown, onoff: boolean): void { return untranslated('PointGroupClass::Set_Flag') }
  Get_Flag(flag: unknown): number { return untranslated('PointGroupClass::Get_Flag') }
  Set_Texture(texture: TextureClass | null): void { return untranslated('PointGroupClass::Set_Texture') }
  Get_Texture(): TextureClass | null { return untranslated('PointGroupClass::Get_Texture') }
  Peek_Texture(): TextureClass | null { return untranslated('PointGroupClass::Peek_Texture') }
  Set_Shader(shader: ShaderClass): void { return untranslated('PointGroupClass::Set_Shader') }
  Get_Shader(): ShaderClass { return untranslated('PointGroupClass::Get_Shader') }
  Set_Billboard(shouldBillboard: boolean): void { return untranslated('PointGroupClass::Set_Billboard') }
  Get_Billboard(): boolean { return untranslated('PointGroupClass::Get_Billboard') }
  Get_Frame_Row_Column_Count_Log2(): number { return untranslated('PointGroupClass::Get_Frame_Row_Column_Count_Log2') }
  Set_Frame_Row_Column_Count_Log2(frccl2: number): void { return untranslated('PointGroupClass::Set_Frame_Row_Column_Count_Log2') }
  Get_Polygon_Count(): number { return untranslated('PointGroupClass::Get_Polygon_Count') }
  Render(rinfo: RenderInfoClass): void { return untranslated('PointGroupClass::Render') }
  RenderVolumeParticle(rinfo: RenderInfoClass, depth: number): void { return untranslated('PointGroupClass::RenderVolumeParticle') }
  Update_Arrays(point_loc: Vector3 | null, point_diffuse: Vector4 | null, point_size: Ref<number> | null, point_orientation: number | null, point_frame: number | null, active_points: number, total_points: number, vnum: Ref<number>, pnum: Ref<number>): void { return untranslated('PointGroupClass::Update_Arrays') }
  static _Init(): void { return untranslated('PointGroupClass::_Init') }
  static _Shutdown(): void { return untranslated('PointGroupClass::_Shutdown') }
}

export class SegmentGroupClass extends PointGroupClass {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof PointGroupClass>));  }
  override destroy(): void { return untranslated('SegmentGroupClass::~SegmentGroupClass') }
}
