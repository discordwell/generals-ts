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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/sphereobj.h. Take this line away when the file is translated.

import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { AABoxClass, CameraClass, Matrix3D, PrototypeClass, PrototypeLoaderClass, Quaternion, type Ref, RenderInfoClass, RenderObjClass, ShaderClass, SpecialRenderInfoClass, SphereClass, TextureClass, Vector2, Vector3, Vector4, Version, VertexMaterialClass, blank, untranslated } from './all.ts'

export class AlphaVectorStruct {
  angle: Quaternion = blank(() => new Quaternion())
  intensity: number = 0
  /** The C++ has others: (const AlphaVectorStruct &) */
  constructor() {  }
  equals(src: AlphaVectorStruct): boolean { return untranslated('AlphaVectorStruct::operator==') }
  notEquals(src: AlphaVectorStruct): boolean { return untranslated('AlphaVectorStruct::operator!=') }
  set(src: AlphaVectorStruct): AlphaVectorStruct { return untranslated('AlphaVectorStruct::operator=') }
}

export class AlphaVectorChannel {
  Evaluate(time: number): AlphaVectorStruct { return untranslated('AlphaVectorChannel::Evaluate') }
}

export class W3dSphereStruct {
  Version: number = 0
  Attributes: number = 0
  Name: string = ''
  Center: unknown = null
  Extent: unknown = null
  AnimDuration: number = 0
  DefaultColor: unknown = null
  DefaultAlpha: number = 0
  DefaultScale: unknown = null
  DefaultVector: AlphaVectorStruct = blank(() => new AlphaVectorStruct())
  TextureName: string = ''
  Shader: unknown = null
}

export class SphereMeshClass {
  Radius: number = 0
  Slices: number = 0
  Stacks: number = 0
  face_ct: number = 0
  Vertex_ct: number = 0
  vtx: Vector3 | null = null
  vtx_normal: Vector3 | null = null
  vtx_uv: Vector2 | null = null
  dcg: Vector4 | null = null
  alpha_vector: AlphaVectorStruct = blank(() => new AlphaVectorStruct())
  inverse_alpha: boolean = false
  IsAdditive: boolean = false
  strip_ct: number = 0
  strip_size: number = 0
  strips: number | null = null
  fan_ct: number = 0
  fan_size: number = 0
  fans: number | null = null
  tri_poly: unknown = null
  /** The C++ has others: (float, int, int) */
  constructor() {  }
  destroy(): void { return untranslated('SphereMeshClass::~SphereMeshClass') }
  Generate(radius: number, slices: number, stacks: number): void { return untranslated('SphereMeshClass::Generate') }
  Get_Num_Polys(): number { return untranslated('SphereMeshClass::Get_Num_Polys') }
  Set_Alpha_Vector(v: AlphaVectorStruct, inverse: boolean, is_additive: boolean, force?: boolean): void { return untranslated('SphereMeshClass::Set_Alpha_Vector') }
  Set_DCG(is_additive: boolean, index: number, value: number): void { return untranslated('SphereMeshClass::Set_DCG') }
  Free(): void { return untranslated('SphereMeshClass::Free') }
}

export class SphereRenderObjClass extends RenderObjClass {
  anim_time: number = 0
  AnimDuration: number = 0
  IsAnimating: boolean = false
  LODBias: number = 0
  CurrentLOD: number = 0
  Value: (number)[] = Array.from({ length: 12 }, () => 0)
  ColorChannel: unknown = null
  AlphaChannel: unknown = null
  ScaleChannel: unknown = null
  VectorChannel: AlphaVectorChannel = blank(() => new AlphaVectorChannel())
  Name: string = ''
  ObjSpaceCenter: Vector3 = blank(() => new Vector3())
  ObjSpaceExtent: Vector3 = blank(() => new Vector3())
  CurrentColor: Vector3 = blank(() => new Vector3())
  CurrentAlpha: number = 0
  CurrentScale: Vector3 = blank(() => new Vector3())
  CurrentVector: AlphaVectorStruct = blank(() => new AlphaVectorStruct())
  Orientation: Quaternion = blank(() => new Quaternion())
  Flags: number = 0
  SphereMaterial: VertexMaterialClass | null = null
  SphereShader: ShaderClass = blank(() => new ShaderClass())
  SphereTexture: TextureClass | null = null
  CachedBox: AABoxClass = blank(() => new AABoxClass())
  /** The C++ has others: (const W3dSphereStruct &) and (const SphereRenderObjClass &) */
  constructor() { super(...([] as unknown as ConstructorParameters<typeof RenderObjClass>));  }
  set_SphereRenderObjClass(arg0: SphereRenderObjClass): SphereRenderObjClass { return untranslated('SphereRenderObjClass::operator=(const SphereRenderObjClass &)') }
  override destroy(): void { return untranslated('SphereRenderObjClass::~SphereRenderObjClass') }
  override Class_ID(): number { return untranslated('SphereRenderObjClass::Class_ID') }
  override Set_Transform(m: Matrix3D): void { return untranslated('SphereRenderObjClass::Set_Transform') }
  override Set_Position(v: Vector3): void { return untranslated('SphereRenderObjClass::Set_Position') }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { return untranslated('SphereRenderObjClass::Get_Obj_Space_Bounding_Sphere') }
  override Get_Obj_Space_Bounding_Box(aabox: AABoxClass): void { return untranslated('SphereRenderObjClass::Get_Obj_Space_Bounding_Box') }
  override Increment_LOD(): void { return untranslated('SphereRenderObjClass::Increment_LOD') }
  override Decrement_LOD(): void { return untranslated('SphereRenderObjClass::Decrement_LOD') }
  override Get_Cost(): number { return untranslated('SphereRenderObjClass::Get_Cost') }
  override Get_Value(): number { return untranslated('SphereRenderObjClass::Get_Value') }
  override Get_Post_Increment_Value(): number { return untranslated('SphereRenderObjClass::Get_Post_Increment_Value') }
  override Set_LOD_Level(lod: number): void { return untranslated('SphereRenderObjClass::Set_LOD_Level') }
  override Get_LOD_Level(): number { return untranslated('SphereRenderObjClass::Get_LOD_Level') }
  override Get_LOD_Count(): number { return untranslated('SphereRenderObjClass::Get_LOD_Count') }
  override Set_LOD_Bias(bias: number): void { return untranslated('SphereRenderObjClass::Set_LOD_Bias') }
  override Scale(scale: number): void { return untranslated('SphereRenderObjClass::Scale') }
  override Scale_float_float_float(scalex: number, scaley: number, scalez: number): void { return untranslated('SphereRenderObjClass::Scale(float, float, float)') }
  Get_Box(): AABoxClass { return untranslated('SphereRenderObjClass::Get_Box') }
  override Get_Num_Polys(): number { return untranslated('SphereRenderObjClass::Get_Num_Polys') }
  override Set_Name(name: string | null): void { return untranslated('SphereRenderObjClass::Set_Name') }
  Get_Flags(): number { return untranslated('SphereRenderObjClass::Get_Flags') }
  Set_Flags(flags: number): void { return untranslated('SphereRenderObjClass::Set_Flags') }
  Set_Flag(flag: number, onoff: boolean): void { return untranslated('SphereRenderObjClass::Set_Flag') }
  Is_Animating(): boolean { return untranslated('SphereRenderObjClass::Is_Animating') }
  Start_Animating(): void { return untranslated('SphereRenderObjClass::Start_Animating') }
  Stop_Animating(): void { return untranslated('SphereRenderObjClass::Stop_Animating') }
  Set_Color(color: Vector3): void { return untranslated('SphereRenderObjClass::Set_Color') }
  Set_Alpha_float(alpha: number): void { return untranslated('SphereRenderObjClass::Set_Alpha(float)') }
  Set_Scale(scale: Vector3): void { return untranslated('SphereRenderObjClass::Set_Scale') }
  Set_Vector(v: AlphaVectorStruct): void { return untranslated('SphereRenderObjClass::Set_Vector') }
  Get_Color(): Vector3 { return untranslated('SphereRenderObjClass::Get_Color') }
  Get_Alpha(): number { return untranslated('SphereRenderObjClass::Get_Alpha') }
  Get_Scale(): Vector3 { return untranslated('SphereRenderObjClass::Get_Scale') }
  Get_Vector(): AlphaVectorStruct { return untranslated('SphereRenderObjClass::Get_Vector') }
  Get_Default_Color(): Vector3 { return untranslated('SphereRenderObjClass::Get_Default_Color') }
  Get_Default_Alpha(): number { return untranslated('SphereRenderObjClass::Get_Default_Alpha') }
  Get_Default_Scale(): Vector3 { return untranslated('SphereRenderObjClass::Get_Default_Scale') }
  Get_Default_Vector(): AlphaVectorStruct { return untranslated('SphereRenderObjClass::Get_Default_Vector') }
  Set_Extent(extent: Vector3): void { return untranslated('SphereRenderObjClass::Set_Extent') }
  Set_Local_Center_Extent(center: Vector3, extent: Vector3): void { return untranslated('SphereRenderObjClass::Set_Local_Center_Extent') }
  Set_Local_Min_Max(min: Vector3, max: Vector3): void { return untranslated('SphereRenderObjClass::Set_Local_Min_Max') }
  Set_Texture(tf: TextureClass | null): void { return untranslated('SphereRenderObjClass::Set_Texture') }
  Peek_Texture(): TextureClass | null { return untranslated('SphereRenderObjClass::Peek_Texture') }
  Get_Shader(): ShaderClass { return untranslated('SphereRenderObjClass::Get_Shader') }
  Set_Shader(shader: ShaderClass): void { return untranslated('SphereRenderObjClass::Set_Shader') }
  Get_Animation_Duration(): number { return untranslated('SphereRenderObjClass::Get_Animation_Duration') }
  Set_Animation_Duration(time: number): void { return untranslated('SphereRenderObjClass::Set_Animation_Duration') }
  Restart_Animation(): void { return untranslated('SphereRenderObjClass::Restart_Animation') }
  Get_Color_Channel(): unknown { return untranslated('SphereRenderObjClass::Get_Color_Channel') }
  Peek_Color_Channel(): unknown { return untranslated('SphereRenderObjClass::Peek_Color_Channel') }
  Get_Alpha_Channel(): unknown { return untranslated('SphereRenderObjClass::Get_Alpha_Channel') }
  Peek_Alpha_Channel(): unknown { return untranslated('SphereRenderObjClass::Peek_Alpha_Channel') }
  Get_Scale_Channel(): unknown { return untranslated('SphereRenderObjClass::Get_Scale_Channel') }
  Peek_Scale_Channel(): unknown { return untranslated('SphereRenderObjClass::Peek_Scale_Channel') }
  Get_Vector_Channel(): AlphaVectorChannel { return untranslated('SphereRenderObjClass::Get_Vector_Channel') }
  Peek_Vector_Channel(): AlphaVectorChannel { return untranslated('SphereRenderObjClass::Peek_Vector_Channel') }
  Set_Color_Channel(data: unknown): void { return untranslated('SphereRenderObjClass::Set_Color_Channel') }
  Set_Alpha_Channel(data: unknown): void { return untranslated('SphereRenderObjClass::Set_Alpha_Channel') }
  Set_Scale_Channel(data: unknown): void { return untranslated('SphereRenderObjClass::Set_Scale_Channel') }
  Set_Vector_Channel(data: AlphaVectorChannel): void { return untranslated('SphereRenderObjClass::Set_Vector_Channel') }
  update_cached_box(): void { return untranslated('SphereRenderObjClass::update_cached_box') }
  override Update_Cached_Bounding_Volumes(): void { return untranslated('SphereRenderObjClass::Update_Cached_Bounding_Volumes') }
  Update_On_Visibilty(): void { return untranslated('SphereRenderObjClass::Update_On_Visibilty') }
  Init_Material(): void { return untranslated('SphereRenderObjClass::Init_Material') }
  static Generate_Shared_Mesh_Arrays(alphavector: AlphaVectorStruct): void { return untranslated('SphereRenderObjClass::Generate_Shared_Mesh_Arrays') }
  animate(): void { return untranslated('SphereRenderObjClass::animate') }
  calculate_value_array(screen_area: number, values: Ref<number> | null): void { return untranslated('SphereRenderObjClass::calculate_value_array') }
  update_mesh_data(center: Vector3, extent: Vector3): void { return untranslated('SphereRenderObjClass::update_mesh_data') }
  render_sphere(): void { return untranslated('SphereRenderObjClass::render_sphere') }
  vis_render_sphere(rinfo: SpecialRenderInfoClass, center: Vector3, extent: Vector3): void { return untranslated('SphereRenderObjClass::vis_render_sphere') }
  override Clone(): RenderObjClass { return untranslated('SphereRenderObjClass::Clone') }
  override Render(_rinfo: RenderInfoClass): void { return untranslated('SphereRenderObjClass::Render') }
}

export class SphereLoaderClass extends PrototypeLoaderClass {
  Load_W3D(cload: ChunkLoadClass): PrototypeClass | null { return untranslated('SphereLoaderClass::Load_W3D') }
  override Chunk_Type(): number { return untranslated('SphereLoaderClass::Chunk_Type') }
}

export class SpherePrototypeClass extends PrototypeClass {
  Get_Name(): string { return untranslated('SpherePrototypeClass::Get_Name') }
  Definition: W3dSphereStruct = blank(() => new W3dSphereStruct())
  ColorChannel: unknown = null
  AlphaChannel: unknown = null
  ScaleChannel: unknown = null
  VectorChannel: AlphaVectorChannel = blank(() => new AlphaVectorChannel())
  /** The C++ has others: (SphereRenderObjClass *) */
  constructor() { super(...([] as unknown as ConstructorParameters<typeof PrototypeClass>));  }
  glueEnforcer(): number { return untranslated('SpherePrototypeClass::glueEnforcer') }
  override Get_Class_ID(): number { return untranslated('SpherePrototypeClass::Get_Class_ID') }
  override Create(): RenderObjClass | null { return untranslated('SpherePrototypeClass::Create') }
  override DeleteSelf(): void { return untranslated('SpherePrototypeClass::DeleteSelf') }
  Load(cload: Ref<unknown>): boolean { return untranslated('SpherePrototypeClass::Load') }
  Save(csave: Ref<unknown>): boolean { return untranslated('SpherePrototypeClass::Save') }
  override destroy(): void { return untranslated('SpherePrototypeClass::~SpherePrototypeClass') }
}
