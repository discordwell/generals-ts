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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/ringobj.h. Take this line away when the file is translated.

import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { AABoxClass, CameraClass, Matrix3D, PrototypeClass, PrototypeLoaderClass, type Ref, RenderInfoClass, RenderObjClass, ShaderClass, SpecialRenderInfoClass, SphereClass, TextureClass, Vector2, Vector3, Version, VertexMaterialClass, blank, untranslated } from './all.ts'

export class W3dRingStruct {
  Version: number = 0
  Attributes: number = 0
  Name: string = ''
  Center: unknown = null
  Extent: unknown = null
  AnimDuration: number = 0
  DefaultColor: unknown = null
  DefaultAlpha: number = 0
  DefaultInnerScale: Vector2 = blank(() => new Vector2())
  DefaultOuterScale: Vector2 = blank(() => new Vector2())
  InnerExtent: Vector2 = blank(() => new Vector2())
  OuterExtent: Vector2 = blank(() => new Vector2())
  TextureName: string = ''
  Shader: unknown = null
  TextureTileCount: number = 0
}

export class RingRenderObjClass extends RenderObjClass {
  anim_time: number = 0
  AnimDuration: number = 0
  IsAnimating: boolean = false
  LODBias: number = 0
  CurrentLOD: number = 0
  Value: (number)[] = Array.from({ length: 22 }, () => 0)
  ColorChannel: unknown = null
  AlphaChannel: unknown = null
  InnerScaleChannel: unknown = null
  OuterScaleChannel: unknown = null
  Name: string = ''
  ObjSpaceCenter: Vector3 = blank(() => new Vector3())
  ObjSpaceExtent: Vector3 = blank(() => new Vector3())
  InnerExtent: Vector2 = blank(() => new Vector2())
  OuterExtent: Vector2 = blank(() => new Vector2())
  TextureTileCount: number = 0
  Color: Vector3 = blank(() => new Vector3())
  Alpha: number = 0
  InnerScale: Vector2 = blank(() => new Vector2())
  OuterScale: Vector2 = blank(() => new Vector2())
  Flags: number = 0
  RingMaterial: VertexMaterialClass | null = null
  RingShader: ShaderClass = blank(() => new ShaderClass())
  RingTexture: TextureClass | null = null
  CachedBox: AABoxClass = blank(() => new AABoxClass())
  /** The C++ has others: (const W3dRingStruct &) and (const RingRenderObjClass &) */
  constructor() { super(...([] as unknown as ConstructorParameters<typeof RenderObjClass>));  }
  set_RingRenderObjClass(arg0: RingRenderObjClass): RingRenderObjClass { return untranslated('RingRenderObjClass::operator=(const RingRenderObjClass &)') }
  override destroy(): void { return untranslated('RingRenderObjClass::~RingRenderObjClass') }
  override Class_ID(): number { return untranslated('RingRenderObjClass::Class_ID') }
  override Set_Transform(m: Matrix3D): void { return untranslated('RingRenderObjClass::Set_Transform') }
  override Set_Position(v: Vector3): void { return untranslated('RingRenderObjClass::Set_Position') }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { return untranslated('RingRenderObjClass::Get_Obj_Space_Bounding_Sphere') }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { return untranslated('RingRenderObjClass::Get_Obj_Space_Bounding_Box') }
  override Increment_LOD(): void { return untranslated('RingRenderObjClass::Increment_LOD') }
  override Decrement_LOD(): void { return untranslated('RingRenderObjClass::Decrement_LOD') }
  override Get_Cost(): number { return untranslated('RingRenderObjClass::Get_Cost') }
  override Get_Value(): number { return untranslated('RingRenderObjClass::Get_Value') }
  override Get_Post_Increment_Value(): number { return untranslated('RingRenderObjClass::Get_Post_Increment_Value') }
  override Set_LOD_Level(lod: number): void { return untranslated('RingRenderObjClass::Set_LOD_Level') }
  override Get_LOD_Level(): number { return untranslated('RingRenderObjClass::Get_LOD_Level') }
  override Get_LOD_Count(): number { return untranslated('RingRenderObjClass::Get_LOD_Count') }
  override Set_LOD_Bias(bias: number): void { return untranslated('RingRenderObjClass::Set_LOD_Bias') }
  override Scale(scale: number): void { return untranslated('RingRenderObjClass::Scale') }
  override Scale_float_float_float(scalex: number, scaley: number, scalez: number): void { return untranslated('RingRenderObjClass::Scale(float, float, float)') }
  Get_Box(): AABoxClass { return untranslated('RingRenderObjClass::Get_Box') }
  override Get_Num_Polys(): number { return untranslated('RingRenderObjClass::Get_Num_Polys') }
  override Set_Name(name: string | null): void { return untranslated('RingRenderObjClass::Set_Name') }
  Get_Flags(): number { return untranslated('RingRenderObjClass::Get_Flags') }
  Set_Flags(flags: number): void { return untranslated('RingRenderObjClass::Set_Flags') }
  Set_Flag(flag: number, onoff: boolean): void { return untranslated('RingRenderObjClass::Set_Flag') }
  Is_Animating(): boolean { return untranslated('RingRenderObjClass::Is_Animating') }
  Start_Animating(): void { return untranslated('RingRenderObjClass::Start_Animating') }
  Stop_Animating(): void { return untranslated('RingRenderObjClass::Stop_Animating') }
  Get_Texture_Tiling(): number { return untranslated('RingRenderObjClass::Get_Texture_Tiling') }
  Set_Texture_Tiling(count: number): void { return untranslated('RingRenderObjClass::Set_Texture_Tiling') }
  Set_Color(color: Vector3): void { return untranslated('RingRenderObjClass::Set_Color') }
  Set_Alpha_float(alpha: number): void { return untranslated('RingRenderObjClass::Set_Alpha(float)') }
  Set_Inner_Scale(scale: Vector2): void { return untranslated('RingRenderObjClass::Set_Inner_Scale') }
  Set_Outer_Scale(scale: Vector2): void { return untranslated('RingRenderObjClass::Set_Outer_Scale') }
  Get_Color(): Vector3 { return untranslated('RingRenderObjClass::Get_Color') }
  Get_Alpha(): number { return untranslated('RingRenderObjClass::Get_Alpha') }
  Get_Inner_Scale(): Vector2 { return untranslated('RingRenderObjClass::Get_Inner_Scale') }
  Get_Outer_Scale(): Vector2 { return untranslated('RingRenderObjClass::Get_Outer_Scale') }
  Get_Default_Color(): Vector3 { return untranslated('RingRenderObjClass::Get_Default_Color') }
  Get_Default_Alpha(): number { return untranslated('RingRenderObjClass::Get_Default_Alpha') }
  Get_Default_Inner_Scale(): Vector2 { return untranslated('RingRenderObjClass::Get_Default_Inner_Scale') }
  Get_Default_Outer_Scale(): Vector2 { return untranslated('RingRenderObjClass::Get_Default_Outer_Scale') }
  Get_Inner_Extent(): Vector2 { return untranslated('RingRenderObjClass::Get_Inner_Extent') }
  Get_Outer_Extent(): Vector2 { return untranslated('RingRenderObjClass::Get_Outer_Extent') }
  Set_Inner_Extent(extent: Vector2): void { return untranslated('RingRenderObjClass::Set_Inner_Extent') }
  Set_Outer_Extent(extent: Vector2): void { return untranslated('RingRenderObjClass::Set_Outer_Extent') }
  Set_Local_Center_Extent(center: Vector3, extent: Vector3): void { return untranslated('RingRenderObjClass::Set_Local_Center_Extent') }
  Set_Local_Min_Max(min: Vector3, max: Vector3): void { return untranslated('RingRenderObjClass::Set_Local_Min_Max') }
  Set_Texture(tf: TextureClass | null): void { return untranslated('RingRenderObjClass::Set_Texture') }
  Peek_Texture(): TextureClass | null { return untranslated('RingRenderObjClass::Peek_Texture') }
  Get_Shader(): ShaderClass { return untranslated('RingRenderObjClass::Get_Shader') }
  Set_Shader(shader: ShaderClass): void { return untranslated('RingRenderObjClass::Set_Shader') }
  Get_Animation_Duration(): number { return untranslated('RingRenderObjClass::Get_Animation_Duration') }
  Set_Animation_Duration(time: number): void { return untranslated('RingRenderObjClass::Set_Animation_Duration') }
  Restart_Animation(): void { return untranslated('RingRenderObjClass::Restart_Animation') }
  Get_Color_Channel(): unknown { return untranslated('RingRenderObjClass::Get_Color_Channel') }
  Peek_Color_Channel(): unknown { return untranslated('RingRenderObjClass::Peek_Color_Channel') }
  Get_Alpha_Channel(): unknown { return untranslated('RingRenderObjClass::Get_Alpha_Channel') }
  Peek_Alpha_Channel(): unknown { return untranslated('RingRenderObjClass::Peek_Alpha_Channel') }
  Get_Inner_Scale_Channel(): unknown { return untranslated('RingRenderObjClass::Get_Inner_Scale_Channel') }
  Peek_Inner_Scale_Channel(): unknown { return untranslated('RingRenderObjClass::Peek_Inner_Scale_Channel') }
  Get_Outer_Scale_Channel(): unknown { return untranslated('RingRenderObjClass::Get_Outer_Scale_Channel') }
  Peek_Outer_Scale_Channel(): unknown { return untranslated('RingRenderObjClass::Peek_Outer_Scale_Channel') }
  Set_Color_Channel(data: unknown): void { return untranslated('RingRenderObjClass::Set_Color_Channel') }
  Set_Alpha_Channel(data: unknown): void { return untranslated('RingRenderObjClass::Set_Alpha_Channel') }
  Set_Inner_Scale_Channel(data: unknown): void { return untranslated('RingRenderObjClass::Set_Inner_Scale_Channel') }
  Set_Outer_Scale_Channel(data: unknown): void { return untranslated('RingRenderObjClass::Set_Outer_Scale_Channel') }
  update_cached_box(): void { return untranslated('RingRenderObjClass::update_cached_box') }
  Update_On_Visibilty(): void { return untranslated('RingRenderObjClass::Update_On_Visibilty') }
  Init_Material(): void { return untranslated('RingRenderObjClass::Init_Material') }
  static Generate_Shared_Mesh_Arrays(): void { return untranslated('RingRenderObjClass::Generate_Shared_Mesh_Arrays') }
  animate(): void { return untranslated('RingRenderObjClass::animate') }
  calculate_value_array(screen_area: number, values: Ref<number> | null): void { return untranslated('RingRenderObjClass::calculate_value_array') }
  update_mesh_data(center: Vector3, extent: Vector3): void { return untranslated('RingRenderObjClass::update_mesh_data') }
  render_ring(rinfo: RenderInfoClass, center: Vector3, extent: Vector3): void { return untranslated('RingRenderObjClass::render_ring') }
  vis_render_ring(rinfo: SpecialRenderInfoClass, center: Vector3, extent: Vector3): void { return untranslated('RingRenderObjClass::vis_render_ring') }
  override Clone(): RenderObjClass { return untranslated('RingRenderObjClass::Clone') }
  override Render(_rinfo: RenderInfoClass): void { return untranslated('RingRenderObjClass::Render') }
}

export class RingLoaderClass extends PrototypeLoaderClass {
  Load_W3D(cload: ChunkLoadClass): PrototypeClass | null { return untranslated('RingLoaderClass::Load_W3D') }
  override Chunk_Type(): number { return untranslated('RingLoaderClass::Chunk_Type') }
}

export class RingPrototypeClass extends PrototypeClass {
  Get_Name(): string { return untranslated('RingPrototypeClass::Get_Name') }
  Definition: W3dRingStruct = blank(() => new W3dRingStruct())
  ColorChannel: unknown = null
  AlphaChannel: unknown = null
  InnerScaleChannel: unknown = null
  OuterScaleChannel: unknown = null
  /** The C++ has others: (RingRenderObjClass *) */
  constructor() { super(...([] as unknown as ConstructorParameters<typeof PrototypeClass>));  }
  glueEnforcer(): number { return untranslated('RingPrototypeClass::glueEnforcer') }
  override Get_Class_ID(): number { return untranslated('RingPrototypeClass::Get_Class_ID') }
  override Create(): RenderObjClass | null { return untranslated('RingPrototypeClass::Create') }
  override DeleteSelf(): void { return untranslated('RingPrototypeClass::DeleteSelf') }
  Load(cload: Ref<unknown>): boolean { return untranslated('RingPrototypeClass::Load') }
  Save(csave: Ref<unknown>): boolean { return untranslated('RingPrototypeClass::Save') }
  override destroy(): void { return untranslated('RingPrototypeClass::~RingPrototypeClass') }
}
