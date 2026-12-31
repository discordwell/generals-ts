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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/Part_Emt.h. Take this line away when the file is translated.

import { AABoxClass, NewParticleStruct, ParticleBufferClass, ParticleEmitterDefClass, Quaternion, type Ref, RenderInfoClass, RenderObjClass, SceneClass, ShaderClass, SphereClass, TextureClass, Vector2, Vector3, blank, rand, untranslated } from './all.ts'

export class ParticleEmitterClass extends RenderObjClass {
  EmitRate: number = 0
  BurstSize: number = 0
  OneTimeBurstSize: number = 0
  OneTimeBurst: boolean = false
  PosRand: unknown = null
  BaseVel: Vector3 = blank(() => new Vector3())
  VelRand: unknown = null
  OutwardVel: number = 0
  VelInheritFactor: number = 0
  EmitRemain: number = 0
  PrevQ: Quaternion = blank(() => new Quaternion())
  PrevOrig: Vector3 = blank(() => new Vector3())
  Active: boolean = false
  FirstTime: boolean = false
  BufferSceneNeeded: boolean = false
  ParticlesLeft: number = 0
  MaxParticles: number = 0
  IsComplete: boolean = false
  NameString: string | null = null
  UserString: string | null = null
  RemoveOnComplete: boolean = false
  IsInScene: boolean = false
  GroupID: number = 0
  Buffer: ParticleBufferClass | null = null
  IsInvisible: boolean = false
  static DefaultRemoveOnComplete: boolean = false
  static DebugDisable: boolean = false
  /** The C++ has others: (const ParticleEmitterClass &) */
  constructor(emit_rate: number, burst_size: number, pos_rnd: unknown, base_vel: Vector3, vel_rnd: unknown, out_vel: number, vel_inherit_factor: number, color: Ref<unknown>, opacity: Ref<unknown>, size: Ref<unknown>, rotation: Ref<unknown>, orient_rnd: number, frames: Ref<unknown>, blur_times: Ref<unknown>, accel: Vector3, max_age: number, future_start: number, tex: TextureClass | null, shader?: ShaderClass, max_particles?: number, max_buffer_size?: number, pingpong?: boolean, render_mode?: number, frame_mode?: number, line_props?: unknown) { super(...([] as unknown as ConstructorParameters<typeof RenderObjClass>)); untranslated('ParticleEmitterClass::ParticleEmitterClass') }
  set_ParticleEmitterClass(arg0: ParticleEmitterClass): ParticleEmitterClass { return untranslated('ParticleEmitterClass::operator=(const ParticleEmitterClass &)') }
  override destroy(): void { return untranslated('ParticleEmitterClass::~ParticleEmitterClass') }
  static Create_From_Definition(definition: ParticleEmitterDefClass): ParticleEmitterClass | null { return untranslated('ParticleEmitterClass::Create_From_Definition') }
  Build_Definition(): ParticleEmitterDefClass | null { return untranslated('ParticleEmitterClass::Build_Definition') }
  override Class_ID(): number { return untranslated('ParticleEmitterClass::Class_ID') }
  override Set_Name(pname: string | null): void { return untranslated('ParticleEmitterClass::Set_Name') }
  override Notify_Added(scene: SceneClass | null): void { return untranslated('ParticleEmitterClass::Notify_Added') }
  override Notify_Removed(scene: SceneClass | null): void { return untranslated('ParticleEmitterClass::Notify_Removed') }
  override Restart(): void { return untranslated('ParticleEmitterClass::Restart') }
  override Scale(scale: number): void { return untranslated('ParticleEmitterClass::Scale') }
  override On_Frame_Update(): void { return untranslated('ParticleEmitterClass::On_Frame_Update') }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { return untranslated('ParticleEmitterClass::Get_Obj_Space_Bounding_Sphere') }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { return untranslated('ParticleEmitterClass::Get_Obj_Space_Bounding_Box') }
  override Set_LOD_Bias(bias: number): void { return untranslated('ParticleEmitterClass::Set_LOD_Bias') }
  Reset(): void { return untranslated('ParticleEmitterClass::Reset') }
  Start(): void { return untranslated('ParticleEmitterClass::Start') }
  Stop(): void { return untranslated('ParticleEmitterClass::Stop') }
  Is_Stopped(): boolean { return untranslated('ParticleEmitterClass::Is_Stopped') }
  Set_Invisible(onoff: boolean): void { return untranslated('ParticleEmitterClass::Set_Invisible') }
  Is_Invisible(): boolean { return untranslated('ParticleEmitterClass::Is_Invisible') }
  Set_Position_Randomizer(rand: unknown): void { return untranslated('ParticleEmitterClass::Set_Position_Randomizer') }
  Set_Velocity_Randomizer(rand: unknown): void { return untranslated('ParticleEmitterClass::Set_Velocity_Randomizer') }
  Set_Base_Velocity(base_vel: Vector3): void { return untranslated('ParticleEmitterClass::Set_Base_Velocity') }
  Set_Outwards_Velocity(out_vel: number): void { return untranslated('ParticleEmitterClass::Set_Outwards_Velocity') }
  Set_Velocity_Inheritance_Factor(inh_factor: number): void { return untranslated('ParticleEmitterClass::Set_Velocity_Inheritance_Factor') }
  Set_Acceleration(acceleration: Vector3): void { return untranslated('ParticleEmitterClass::Set_Acceleration') }
  Reset_Colors(new_props: Ref<unknown>): void { return untranslated('ParticleEmitterClass::Reset_Colors') }
  Reset_Opacity(new_props: Ref<unknown>): void { return untranslated('ParticleEmitterClass::Reset_Opacity') }
  Reset_Size(new_props: Ref<unknown>): void { return untranslated('ParticleEmitterClass::Reset_Size') }
  Reset_Rotations(new_props: Ref<unknown>, orient_rnd: number): void { return untranslated('ParticleEmitterClass::Reset_Rotations') }
  Reset_Frames(new_props: Ref<unknown>): void { return untranslated('ParticleEmitterClass::Reset_Frames') }
  Reset_Blur_Times(new_props: Ref<unknown>): void { return untranslated('ParticleEmitterClass::Reset_Blur_Times') }
  Set_Emission_Rate(rate: number): void { return untranslated('ParticleEmitterClass::Set_Emission_Rate') }
  Set_Burst_Size(size: number): void { return untranslated('ParticleEmitterClass::Set_Burst_Size') }
  Set_One_Time_Burst(size: number): void { return untranslated('ParticleEmitterClass::Set_One_Time_Burst') }
  Emit(): void { return untranslated('ParticleEmitterClass::Emit') }
  Peek_Buffer(): ParticleBufferClass | null { return untranslated('ParticleEmitterClass::Peek_Buffer') }
  Buffer_Scene_Not_Needed(): void { return untranslated('ParticleEmitterClass::Buffer_Scene_Not_Needed') }
  Remove_Buffer_From_Scene(): void { return untranslated('ParticleEmitterClass::Remove_Buffer_From_Scene') }
  override Is_Complete(): boolean { return untranslated('ParticleEmitterClass::Is_Complete') }
  Is_Remove_On_Complete_Enabled(): boolean { return untranslated('ParticleEmitterClass::Is_Remove_On_Complete_Enabled') }
  Enable_Remove_On_Complete(onoff: boolean): void { return untranslated('ParticleEmitterClass::Enable_Remove_On_Complete') }
  static Default_Remove_On_Complete(): boolean { return untranslated('ParticleEmitterClass::Default_Remove_On_Complete') }
  static Set_Default_Remove_On_Complete(onoff: boolean): void { return untranslated('ParticleEmitterClass::Set_Default_Remove_On_Complete') }
  Get_User_Type(): number { return untranslated('ParticleEmitterClass::Get_User_Type') }
  Get_User_String(): string | null { return untranslated('ParticleEmitterClass::Get_User_String') }
  Get_Render_Mode(): number { return untranslated('ParticleEmitterClass::Get_Render_Mode') }
  Get_Frame_Mode(): number { return untranslated('ParticleEmitterClass::Get_Frame_Mode') }
  Get_Particle_Size(): number { return untranslated('ParticleEmitterClass::Get_Particle_Size') }
  Get_Acceleration(): Vector3 { return untranslated('ParticleEmitterClass::Get_Acceleration') }
  Get_Lifetime(): number { return untranslated('ParticleEmitterClass::Get_Lifetime') }
  Get_Future_Start_Time(): number { return untranslated('ParticleEmitterClass::Get_Future_Start_Time') }
  Get_End_Color(): Vector3 { return untranslated('ParticleEmitterClass::Get_End_Color') }
  Get_End_Opacity(): number { return untranslated('ParticleEmitterClass::Get_End_Opacity') }
  Get_Texture(): TextureClass | null { return untranslated('ParticleEmitterClass::Get_Texture') }
  Set_Texture(tex: TextureClass | null): void { return untranslated('ParticleEmitterClass::Set_Texture') }
  Get_Fade_Time(): number { return untranslated('ParticleEmitterClass::Get_Fade_Time') }
  Get_Start_Color(): Vector3 { return untranslated('ParticleEmitterClass::Get_Start_Color') }
  Get_Start_Opacity(): number { return untranslated('ParticleEmitterClass::Get_Start_Opacity') }
  Get_Position_Random(): number { return untranslated('ParticleEmitterClass::Get_Position_Random') }
  Get_Emission_Rate(): number { return untranslated('ParticleEmitterClass::Get_Emission_Rate') }
  Get_Burst_Size(): number { return untranslated('ParticleEmitterClass::Get_Burst_Size') }
  Get_Max_Particles(): number { return untranslated('ParticleEmitterClass::Get_Max_Particles') }
  Get_Start_Velocity(): Vector3 { return untranslated('ParticleEmitterClass::Get_Start_Velocity') }
  Get_Creation_Volume(): unknown { return untranslated('ParticleEmitterClass::Get_Creation_Volume') }
  Get_Velocity_Random(): unknown { return untranslated('ParticleEmitterClass::Get_Velocity_Random') }
  Get_Outwards_Vel(): number { return untranslated('ParticleEmitterClass::Get_Outwards_Vel') }
  Get_Velocity_Inherit(): number { return untranslated('ParticleEmitterClass::Get_Velocity_Inherit') }
  Get_Shader(): ShaderClass { return untranslated('ParticleEmitterClass::Get_Shader') }
  Get_Color_Key_Frames(colors: Ref<unknown>): void { return untranslated('ParticleEmitterClass::Get_Color_Key_Frames') }
  Get_Opacity_Key_Frames(opacities: Ref<unknown>): void { return untranslated('ParticleEmitterClass::Get_Opacity_Key_Frames') }
  Get_Size_Key_Frames(sizes: Ref<unknown>): void { return untranslated('ParticleEmitterClass::Get_Size_Key_Frames') }
  Get_Rotation_Key_Frames(rotations: Ref<unknown>): void { return untranslated('ParticleEmitterClass::Get_Rotation_Key_Frames') }
  Get_Frame_Key_Frames(frames: Ref<unknown>): void { return untranslated('ParticleEmitterClass::Get_Frame_Key_Frames') }
  Get_Blur_Time_Key_Frames(blurtimes: Ref<unknown>): void { return untranslated('ParticleEmitterClass::Get_Blur_Time_Key_Frames') }
  Get_Initial_Orientation_Random(): number { return untranslated('ParticleEmitterClass::Get_Initial_Orientation_Random') }
  Get_Line_Texture_Mapping_Mode(): number { return untranslated('ParticleEmitterClass::Get_Line_Texture_Mapping_Mode') }
  Is_Merge_Intersections(): number { return untranslated('ParticleEmitterClass::Is_Merge_Intersections') }
  Is_Freeze_Random(): number { return untranslated('ParticleEmitterClass::Is_Freeze_Random') }
  Is_Sorting_Disabled(): number { return untranslated('ParticleEmitterClass::Is_Sorting_Disabled') }
  Are_End_Caps_Enabled(): number { return untranslated('ParticleEmitterClass::Are_End_Caps_Enabled') }
  Get_Subdivision_Level(): number { return untranslated('ParticleEmitterClass::Get_Subdivision_Level') }
  Get_Noise_Amplitude(): number { return untranslated('ParticleEmitterClass::Get_Noise_Amplitude') }
  Get_Merge_Abort_Factor(): number { return untranslated('ParticleEmitterClass::Get_Merge_Abort_Factor') }
  Get_Texture_Tile_Factor(): number { return untranslated('ParticleEmitterClass::Get_Texture_Tile_Factor') }
  Get_UV_Offset_Rate(): Vector2 { return untranslated('ParticleEmitterClass::Get_UV_Offset_Rate') }
  override Add_Dependencies_To_List(file_list: Ref<unknown>, textures_only?: boolean): void { return untranslated('ParticleEmitterClass::Add_Dependencies_To_List') }
  Update_On_Visibilty(): void { return untranslated('ParticleEmitterClass::Update_On_Visibilty') }
  override Update_Cached_Bounding_Volumes(): void { return untranslated('ParticleEmitterClass::Update_Cached_Bounding_Volumes') }
  Create_New_Particles(curr_quat: Quaternion, curr_orig: Vector3): void { return untranslated('ParticleEmitterClass::Create_New_Particles') }
  Initialize_Particle(newpart: NewParticleStruct | null, age: number, quat: Quaternion, orig: Vector3): void { return untranslated('ParticleEmitterClass::Initialize_Particle') }
  override Clone(): RenderObjClass { return untranslated('ParticleEmitterClass::Clone') }
  override Render(_rinfo: RenderInfoClass): void { return untranslated('ParticleEmitterClass::Render') }
}
