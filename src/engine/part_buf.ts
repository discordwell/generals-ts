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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/part_buf.h. Take this line away when the file is translated.

import { AABoxClass, CameraClass, LineGroupClass, ParticleEmitterClass, PointGroupClass, type Ref, RenderInfoClass, RenderObjClass, SceneClass, SegLineRendererClass, ShaderClass, SphereClass, TextureClass, Vector2, Vector3, Vector4, blank, untranslated } from './all.ts'

export class NewParticleStruct {
  Position: Vector3 = blank(() => new Vector3())
  Velocity: Vector3 = blank(() => new Vector3())
  TimeStamp: number = 0
  GroupID: number = 0
  notEquals(p: NewParticleStruct): boolean { return untranslated('NewParticleStruct::operator!=') }
  equals(p: NewParticleStruct): boolean { return untranslated('NewParticleStruct::operator==') }
}

export class ParticleBufferClass extends RenderObjClass {
  NewParticleQueue: NewParticleStruct | null = null
  NewParticleQueueStart: number = 0
  NewParticleQueueEnd: number = 0
  NewParticleQueueCount: number = 0
  RenderMode: number = 0
  FrameMode: number = 0
  Accel: Vector3 = blank(() => new Vector3())
  HasAccel: boolean = false
  MaxAge: number = 0
  FutureStartTime: number = 0
  LastUpdateTime: number = 0
  IsEmitterDead: boolean = false
  MaxSize: number = 0
  MaxNum: number = 0
  Start: number = 0
  End: number = 0
  NewEnd: number = 0
  NonNewNum: number = 0
  NewNum: number = 0
  BoundingBox: AABoxClass = blank(() => new AABoxClass())
  BoundingBoxDirty: boolean = false
  NumColorKeyFrames: number = 0
  ColorKeyFrameTimes: number | null = null
  ColorKeyFrameValues: Vector3 | null = null
  ColorKeyFrameDeltas: Vector3 | null = null
  NumAlphaKeyFrames: number = 0
  AlphaKeyFrameTimes: number | null = null
  AlphaKeyFrameValues: number | null = null
  AlphaKeyFrameDeltas: number | null = null
  NumSizeKeyFrames: number = 0
  SizeKeyFrameTimes: number | null = null
  SizeKeyFrameValues: number | null = null
  SizeKeyFrameDeltas: number | null = null
  NumRotationKeyFrames: number = 0
  RotationKeyFrameTimes: number | null = null
  RotationKeyFrameValues: number | null = null
  HalfRotationKeyFrameDeltas: number | null = null
  OrientationKeyFrameValues: number | null = null
  NumFrameKeyFrames: number = 0
  FrameKeyFrameTimes: number | null = null
  FrameKeyFrameValues: number | null = null
  FrameKeyFrameDeltas: number | null = null
  NumBlurTimeKeyFrames: number = 0
  BlurTimeKeyFrameTimes: number | null = null
  BlurTimeKeyFrameValues: number | null = null
  BlurTimeKeyFrameDeltas: number | null = null
  DefaultTailDiffuse: Vector4 = blank(() => new Vector4())
  NumRandomColorEntriesMinus1: number = 0
  RandomColorEntries: Vector3 | null = null
  NumRandomAlphaEntriesMinus1: number = 0
  RandomAlphaEntries: number | null = null
  NumRandomSizeEntriesMinus1: number = 0
  RandomSizeEntries: number | null = null
  NumRandomRotationEntriesMinus1: number = 0
  RandomRotationEntries: number | null = null
  NumRandomOrientationEntriesMinus1: number = 0
  RandomOrientationEntries: number | null = null
  NumRandomFrameEntriesMinus1: number = 0
  RandomFrameEntries: number | null = null
  NumRandomBlurTimeEntriesMinus1: number = 0
  RandomBlurTimeEntries: number | null = null
  ColorRandom: Vector3 = blank(() => new Vector3())
  OpacityRandom: number = 0
  SizeRandom: number = 0
  RotationRandom: number = 0
  FrameRandom: number = 0
  BlurTimeRandom: number = 0
  InitialOrientationRandom: number = 0
  PointGroup: PointGroupClass | null = null
  LineRenderer: SegLineRendererClass | null = null
  LineGroup: LineGroupClass | null = null
  Position: (unknown)[] = Array.from({ length: 2 }, () => null)
  Diffuse: unknown = null
  Color: unknown = null
  Alpha: unknown = null
  Size: unknown = null
  Frame: unknown = null
  UCoord: unknown = null
  TailPosition: unknown = null
  TailDiffuse: unknown = null
  Orientation: unknown = null
  APT: unknown = null
  GroupID: unknown = null
  PingPongPosition: boolean = false
  Velocity: Vector3 | null = null
  TimeStamp: number | null = null
  Emitter: ParticleEmitterClass | null = null
  DecimationThreshold: number = 0
  static PermutationArray: (number)[] = Array.from({ length: 16 }, () => 0)
  LodCount: number = 0
  Cost: (number)[] = Array.from({ length: 17 }, () => 0)
  Value: (number)[] = Array.from({ length: 18 }, () => 0)
  LodBias: number = 0
  ProjectedArea: number = 0
  static TotalActiveCount: number = 0
  static LODMaxScreenSizes: (number)[] = Array.from({ length: 17 }, () => 0)
  CurrentGroupID: number = 0
  /** The C++ has others: (const ParticleBufferClass &) */
  constructor(emitter: ParticleEmitterClass | null, buffer_size: number, color: Ref<unknown>, opacity: Ref<unknown>, size: Ref<unknown>, rotation: Ref<unknown>, orient_rnd: number, frame: Ref<unknown>, blurtime: Ref<unknown>, accel: Vector3, max_age: number, future_start: number, tex: TextureClass | null, shader: ShaderClass, pingpong: boolean, render_mode: number, frame_mode: number, line_props: unknown) { super(...([] as unknown as ConstructorParameters<typeof RenderObjClass>)); untranslated('ParticleBufferClass::ParticleBufferClass') }
  set_ParticleBufferClass(arg0: ParticleBufferClass): ParticleBufferClass { return untranslated('ParticleBufferClass::operator=(const ParticleBufferClass &)') }
  override destroy(): void { return untranslated('ParticleBufferClass::~ParticleBufferClass') }
  override Class_ID(): number { return untranslated('ParticleBufferClass::Class_ID') }
  override Get_Num_Polys(): number { return untranslated('ParticleBufferClass::Get_Num_Polys') }
  Get_Particle_Count(): number { return untranslated('ParticleBufferClass::Get_Particle_Count') }
  override Scale(scale: number): void { return untranslated('ParticleBufferClass::Scale') }
  override On_Frame_Update(): void { return untranslated('ParticleBufferClass::On_Frame_Update') }
  override Notify_Added(scene: SceneClass | null): void { return untranslated('ParticleBufferClass::Notify_Added') }
  override Notify_Removed(scene: SceneClass | null): void { return untranslated('ParticleBufferClass::Notify_Removed') }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { return untranslated('ParticleBufferClass::Get_Obj_Space_Bounding_Sphere') }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { return untranslated('ParticleBufferClass::Get_Obj_Space_Bounding_Box') }
  override Increment_LOD(): void { return untranslated('ParticleBufferClass::Increment_LOD') }
  override Decrement_LOD(): void { return untranslated('ParticleBufferClass::Decrement_LOD') }
  override Get_Cost(): number { return untranslated('ParticleBufferClass::Get_Cost') }
  override Get_Value(): number { return untranslated('ParticleBufferClass::Get_Value') }
  override Get_Post_Increment_Value(): number { return untranslated('ParticleBufferClass::Get_Post_Increment_Value') }
  override Set_LOD_Level(lod: number): void { return untranslated('ParticleBufferClass::Set_LOD_Level') }
  override Get_LOD_Level(): number { return untranslated('ParticleBufferClass::Get_LOD_Level') }
  override Get_LOD_Count(): number { return untranslated('ParticleBufferClass::Get_LOD_Count') }
  override Set_LOD_Bias(bias: number): void { return untranslated('ParticleBufferClass::Set_LOD_Bias') }
  Reset_Colors(new_props: Ref<unknown>): void { return untranslated('ParticleBufferClass::Reset_Colors') }
  Reset_Opacity(new_props: Ref<unknown>): void { return untranslated('ParticleBufferClass::Reset_Opacity') }
  Reset_Size(new_props: Ref<unknown>): void { return untranslated('ParticleBufferClass::Reset_Size') }
  Reset_Rotations(new_rotations: Ref<unknown>, orient_rnd: number): void { return untranslated('ParticleBufferClass::Reset_Rotations') }
  Reset_Frames(new_frames: Ref<unknown>): void { return untranslated('ParticleBufferClass::Reset_Frames') }
  Reset_Blur_Times(new_blur_times: Ref<unknown>): void { return untranslated('ParticleBufferClass::Reset_Blur_Times') }
  Emitter_Is_Dead(): void { return untranslated('ParticleBufferClass::Emitter_Is_Dead') }
  Set_Emitter(emitter: ParticleEmitterClass | null): void { return untranslated('ParticleBufferClass::Set_Emitter') }
  override Is_Complete(): boolean { return untranslated('ParticleBufferClass::Is_Complete') }
  Add_Uninitialized_New_Particle(): NewParticleStruct | null { return untranslated('ParticleBufferClass::Add_Uninitialized_New_Particle') }
  Set_Acceleration(acceleration: Vector3): void { return untranslated('ParticleBufferClass::Set_Acceleration') }
  Get_Render_Mode(): number { return untranslated('ParticleBufferClass::Get_Render_Mode') }
  Get_Frame_Mode(): number { return untranslated('ParticleBufferClass::Get_Frame_Mode') }
  Get_Particle_Size(): number { return untranslated('ParticleBufferClass::Get_Particle_Size') }
  Get_Acceleration(): Vector3 { return untranslated('ParticleBufferClass::Get_Acceleration') }
  Get_Lifetime(): number { return untranslated('ParticleBufferClass::Get_Lifetime') }
  Get_Future_Start_Time(): number { return untranslated('ParticleBufferClass::Get_Future_Start_Time') }
  Get_Start_Color(): Vector3 { return untranslated('ParticleBufferClass::Get_Start_Color') }
  Get_Start_Opacity(): number { return untranslated('ParticleBufferClass::Get_Start_Opacity') }
  Get_End_Color(): Vector3 { return untranslated('ParticleBufferClass::Get_End_Color') }
  Get_End_Opacity(): number { return untranslated('ParticleBufferClass::Get_End_Opacity') }
  Get_Texture(): TextureClass | null { return untranslated('ParticleBufferClass::Get_Texture') }
  Set_Texture(tex: TextureClass | null): void { return untranslated('ParticleBufferClass::Set_Texture') }
  Get_Fade_Time(): number { return untranslated('ParticleBufferClass::Get_Fade_Time') }
  Get_Shader(): ShaderClass { return untranslated('ParticleBufferClass::Get_Shader') }
  Get_Line_Texture_Mapping_Mode(): number { return untranslated('ParticleBufferClass::Get_Line_Texture_Mapping_Mode') }
  Is_Merge_Intersections(): number { return untranslated('ParticleBufferClass::Is_Merge_Intersections') }
  Is_Freeze_Random(): number { return untranslated('ParticleBufferClass::Is_Freeze_Random') }
  Is_Sorting_Disabled(): number { return untranslated('ParticleBufferClass::Is_Sorting_Disabled') }
  Are_End_Caps_Enabled(): number { return untranslated('ParticleBufferClass::Are_End_Caps_Enabled') }
  Get_Subdivision_Level(): number { return untranslated('ParticleBufferClass::Get_Subdivision_Level') }
  Get_Noise_Amplitude(): number { return untranslated('ParticleBufferClass::Get_Noise_Amplitude') }
  Get_Merge_Abort_Factor(): number { return untranslated('ParticleBufferClass::Get_Merge_Abort_Factor') }
  Get_Texture_Tile_Factor(): number { return untranslated('ParticleBufferClass::Get_Texture_Tile_Factor') }
  Get_UV_Offset_Rate(): Vector2 { return untranslated('ParticleBufferClass::Get_UV_Offset_Rate') }
  Get_Buffer_Size(): number { return untranslated('ParticleBufferClass::Get_Buffer_Size') }
  Get_Color_Key_Frames(colors: Ref<unknown>): void { return untranslated('ParticleBufferClass::Get_Color_Key_Frames') }
  Get_Opacity_Key_Frames(opacities: Ref<unknown>): void { return untranslated('ParticleBufferClass::Get_Opacity_Key_Frames') }
  Get_Size_Key_Frames(sizes: Ref<unknown>): void { return untranslated('ParticleBufferClass::Get_Size_Key_Frames') }
  Get_Rotation_Key_Frames(rotations: Ref<unknown>): void { return untranslated('ParticleBufferClass::Get_Rotation_Key_Frames') }
  Get_Frame_Key_Frames(frames: Ref<unknown>): void { return untranslated('ParticleBufferClass::Get_Frame_Key_Frames') }
  Get_Blur_Time_Key_Frames(blurtimes: Ref<unknown>): void { return untranslated('ParticleBufferClass::Get_Blur_Time_Key_Frames') }
  Get_Initial_Orientation_Random(): number { return untranslated('ParticleBufferClass::Get_Initial_Orientation_Random') }
  Set_Current_GroupID(grp: number): void { return untranslated('ParticleBufferClass::Set_Current_GroupID') }
  static Get_Total_Active_Count(): number { return untranslated('ParticleBufferClass::Get_Total_Active_Count') }
  static Set_LOD_Max_Screen_Size(lod_level: number, max_screen_size: number): void { return untranslated('ParticleBufferClass::Set_LOD_Max_Screen_Size') }
  static Get_LOD_Max_Screen_Size(lod_level: number): number { return untranslated('ParticleBufferClass::Get_LOD_Max_Screen_Size') }
  override Update_Cached_Bounding_Volumes(): void { return untranslated('ParticleBufferClass::Update_Cached_Bounding_Volumes') }
  Render_Particles(rinfo: RenderInfoClass): void { return untranslated('ParticleBufferClass::Render_Particles') }
  Render_Line(rinfo: RenderInfoClass): void { return untranslated('ParticleBufferClass::Render_Line') }
  Render_Line_Group(rinfo: RenderInfoClass): void { return untranslated('ParticleBufferClass::Render_Line_Group') }
  Update_Kinematic_Particle_State(): void { return untranslated('ParticleBufferClass::Update_Kinematic_Particle_State') }
  Update_Visual_Particle_State(): void { return untranslated('ParticleBufferClass::Update_Visual_Particle_State') }
  Update_Bounding_Box(): void { return untranslated('ParticleBufferClass::Update_Bounding_Box') }
  Generate_APT(apt: unknown, active_point_count: Ref<number>): void { return untranslated('ParticleBufferClass::Generate_APT') }
  Combine_Color_And_Alpha(): void { return untranslated('ParticleBufferClass::Combine_Color_And_Alpha') }
  Get_New_Particles(): void { return untranslated('ParticleBufferClass::Get_New_Particles') }
  Kill_Old_Particles(): void { return untranslated('ParticleBufferClass::Kill_Old_Particles') }
  Update_Non_New_Particles(elapsed: number): void { return untranslated('ParticleBufferClass::Update_Non_New_Particles') }
  Determine_Tail_Diffuse(): unknown { return untranslated('ParticleBufferClass::Determine_Tail_Diffuse') }
  override Clone(): RenderObjClass { return untranslated('ParticleBufferClass::Clone') }
  override Render(_rinfo: RenderInfoClass): void { return untranslated('ParticleBufferClass::Render') }
}
