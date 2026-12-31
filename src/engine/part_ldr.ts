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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/part_ldr.h. Take this line away when the file is translated.

import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { PrototypeClass, PrototypeLoaderClass, type Ref, RenderObjClass, ShaderClass, Vector2, Vector3, blank, untranslated } from './all.ts'

export class ParticleEmitterDefClass {
  m_pName: string | null = null
  m_pUserString: string | null = null
  m_iUserType: number = 0
  m_Version: number = 0
  m_Shader: ShaderClass = blank(() => new ShaderClass())
  m_Info: unknown = null
  m_InfoV2: unknown = null
  m_ExtraInfo: unknown = null
  m_LineProperties: unknown = null
  m_ColorKeyframes: unknown = null
  m_OpacityKeyframes: unknown = null
  m_SizeKeyframes: unknown = null
  m_RotationKeyframes: unknown = null
  m_InitialOrientationRandom: number = 0
  m_FrameKeyframes: unknown = null
  m_BlurTimeKeyframes: unknown = null
  m_pCreationVolume: unknown = null
  m_pVelocityRandomizer: unknown = null
  /** The C++ has others: (const ParticleEmitterDefClass &) */
  constructor() {  }
  destroy(): void { return untranslated('ParticleEmitterDefClass::~ParticleEmitterDefClass') }
  set(src: ParticleEmitterDefClass): ParticleEmitterDefClass { return untranslated('ParticleEmitterDefClass::operator=') }
  Load_W3D(chunk_load: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Load_W3D') }
  Save_W3D(chunk_save: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Save_W3D') }
  Get_Name(): string | null { return untranslated('ParticleEmitterDefClass::Get_Name') }
  Set_Name(pname: string | null): void { return untranslated('ParticleEmitterDefClass::Set_Name') }
  Get_Version(): number { return untranslated('ParticleEmitterDefClass::Get_Version') }
  Get_Render_Mode(): number { return untranslated('ParticleEmitterDefClass::Get_Render_Mode') }
  Get_Frame_Mode(): number { return untranslated('ParticleEmitterDefClass::Get_Frame_Mode') }
  Get_Texture_Filename(): string | null { return untranslated('ParticleEmitterDefClass::Get_Texture_Filename') }
  Get_Lifetime(): number { return untranslated('ParticleEmitterDefClass::Get_Lifetime') }
  Get_Emission_Rate(): number { return untranslated('ParticleEmitterDefClass::Get_Emission_Rate') }
  Get_Max_Emissions(): number { return untranslated('ParticleEmitterDefClass::Get_Max_Emissions') }
  Get_Fade_Time(): number { return untranslated('ParticleEmitterDefClass::Get_Fade_Time') }
  Get_Gravity(): number { return untranslated('ParticleEmitterDefClass::Get_Gravity') }
  Get_Elasticity(): number { return untranslated('ParticleEmitterDefClass::Get_Elasticity') }
  Get_Velocity(): Vector3 { return untranslated('ParticleEmitterDefClass::Get_Velocity') }
  Get_Acceleration(): Vector3 { return untranslated('ParticleEmitterDefClass::Get_Acceleration') }
  Get_Burst_Size(): number { return untranslated('ParticleEmitterDefClass::Get_Burst_Size') }
  Get_Outward_Vel(): number { return untranslated('ParticleEmitterDefClass::Get_Outward_Vel') }
  Get_Vel_Inherit(): number { return untranslated('ParticleEmitterDefClass::Get_Vel_Inherit') }
  Get_Future_Start_Time(): number { return untranslated('ParticleEmitterDefClass::Get_Future_Start_Time') }
  Set_Render_Mode(mode: number): void { return untranslated('ParticleEmitterDefClass::Set_Render_Mode') }
  Set_Frame_Mode(mode: number): void { return untranslated('ParticleEmitterDefClass::Set_Frame_Mode') }
  Set_Texture_Filename(pname: string | null): void { return untranslated('ParticleEmitterDefClass::Set_Texture_Filename') }
  Set_Lifetime(value: number): void { return untranslated('ParticleEmitterDefClass::Set_Lifetime') }
  Set_Emission_Rate(value: number): void { return untranslated('ParticleEmitterDefClass::Set_Emission_Rate') }
  Set_Max_Emissions(value: number): void { return untranslated('ParticleEmitterDefClass::Set_Max_Emissions') }
  Set_Fade_Time(value: number): void { return untranslated('ParticleEmitterDefClass::Set_Fade_Time') }
  Set_Gravity(value: number): void { return untranslated('ParticleEmitterDefClass::Set_Gravity') }
  Set_Elasticity(value: number): void { return untranslated('ParticleEmitterDefClass::Set_Elasticity') }
  Set_Velocity(value: Vector3): void { return untranslated('ParticleEmitterDefClass::Set_Velocity') }
  Set_Acceleration(value: Vector3): void { return untranslated('ParticleEmitterDefClass::Set_Acceleration') }
  Set_Burst_Size(count: number): void { return untranslated('ParticleEmitterDefClass::Set_Burst_Size') }
  Set_Outward_Vel(value: number): void { return untranslated('ParticleEmitterDefClass::Set_Outward_Vel') }
  Set_Vel_Inherit(value: number): void { return untranslated('ParticleEmitterDefClass::Set_Vel_Inherit') }
  Set_Future_Start_Time(value: number): void { return untranslated('ParticleEmitterDefClass::Set_Future_Start_Time') }
  Get_Shader(shader: ShaderClass): void { return untranslated('ParticleEmitterDefClass::Get_Shader') }
  Set_Shader(shader: ShaderClass): void { return untranslated('ParticleEmitterDefClass::Set_Shader') }
  Get_Creation_Volume(): unknown { return untranslated('ParticleEmitterDefClass::Get_Creation_Volume') }
  Get_Velocity_Random(): unknown { return untranslated('ParticleEmitterDefClass::Get_Velocity_Random') }
  Set_Creation_Volume(randomizer: unknown): void { return untranslated('ParticleEmitterDefClass::Set_Creation_Volume') }
  Set_Velocity_Random(randomizer: unknown): void { return untranslated('ParticleEmitterDefClass::Set_Velocity_Random') }
  Get_Color_Keyframes(keyframes: Ref<unknown>): void { return untranslated('ParticleEmitterDefClass::Get_Color_Keyframes') }
  Get_Opacity_Keyframes(keyframes: Ref<unknown>): void { return untranslated('ParticleEmitterDefClass::Get_Opacity_Keyframes') }
  Get_Size_Keyframes(keyframes: Ref<unknown>): void { return untranslated('ParticleEmitterDefClass::Get_Size_Keyframes') }
  Get_Rotation_Keyframes(rotationframes: Ref<unknown>): void { return untranslated('ParticleEmitterDefClass::Get_Rotation_Keyframes') }
  Get_Frame_Keyframes(frameframes: Ref<unknown>): void { return untranslated('ParticleEmitterDefClass::Get_Frame_Keyframes') }
  Get_Blur_Time_Keyframes(blurtimeframes: Ref<unknown>): void { return untranslated('ParticleEmitterDefClass::Get_Blur_Time_Keyframes') }
  Get_Initial_Orientation_Random(): number { return untranslated('ParticleEmitterDefClass::Get_Initial_Orientation_Random') }
  Set_Color_Keyframes(keyframes: Ref<unknown>): void { return untranslated('ParticleEmitterDefClass::Set_Color_Keyframes') }
  Set_Opacity_Keyframes(keyframes: Ref<unknown>): void { return untranslated('ParticleEmitterDefClass::Set_Opacity_Keyframes') }
  Set_Size_Keyframes(keyframes: Ref<unknown>): void { return untranslated('ParticleEmitterDefClass::Set_Size_Keyframes') }
  Set_Rotation_Keyframes(keyframes: Ref<unknown>, orient_rnd: number): void { return untranslated('ParticleEmitterDefClass::Set_Rotation_Keyframes') }
  Set_Frame_Keyframes(keyframes: Ref<unknown>): void { return untranslated('ParticleEmitterDefClass::Set_Frame_Keyframes') }
  Set_Blur_Time_Keyframes(keyframes: Ref<unknown>): void { return untranslated('ParticleEmitterDefClass::Set_Blur_Time_Keyframes') }
  Get_User_String(): string | null { return untranslated('ParticleEmitterDefClass::Get_User_String') }
  Get_User_Type(): number { return untranslated('ParticleEmitterDefClass::Get_User_Type') }
  Set_User_String(pstring: string | null): void { return untranslated('ParticleEmitterDefClass::Set_User_String') }
  Set_User_Type(type: number): void { return untranslated('ParticleEmitterDefClass::Set_User_Type') }
  Get_Line_Properties(): unknown { return untranslated('ParticleEmitterDefClass::Get_Line_Properties') }
  Get_Line_Texture_Mapping_Mode(): number { return untranslated('ParticleEmitterDefClass::Get_Line_Texture_Mapping_Mode') }
  Is_Merge_Intersections(): number { return untranslated('ParticleEmitterDefClass::Is_Merge_Intersections') }
  Is_Freeze_Random(): number { return untranslated('ParticleEmitterDefClass::Is_Freeze_Random') }
  Is_Sorting_Disabled(): number { return untranslated('ParticleEmitterDefClass::Is_Sorting_Disabled') }
  Are_End_Caps_Enabled(): number { return untranslated('ParticleEmitterDefClass::Are_End_Caps_Enabled') }
  Get_Subdivision_Level(): number { return untranslated('ParticleEmitterDefClass::Get_Subdivision_Level') }
  Get_Noise_Amplitude(): number { return untranslated('ParticleEmitterDefClass::Get_Noise_Amplitude') }
  Get_Merge_Abort_Factor(): number { return untranslated('ParticleEmitterDefClass::Get_Merge_Abort_Factor') }
  Get_Texture_Tile_Factor(): number { return untranslated('ParticleEmitterDefClass::Get_Texture_Tile_Factor') }
  Get_UV_Offset_Rate(): Vector2 { return untranslated('ParticleEmitterDefClass::Get_UV_Offset_Rate') }
  Set_Line_Texture_Mapping_Mode(mode: number): void { return untranslated('ParticleEmitterDefClass::Set_Line_Texture_Mapping_Mode') }
  Set_Merge_Intersections(onoff: number): void { return untranslated('ParticleEmitterDefClass::Set_Merge_Intersections') }
  Set_Freeze_Random(onoff: number): void { return untranslated('ParticleEmitterDefClass::Set_Freeze_Random') }
  Set_Disable_Sorting(onoff: number): void { return untranslated('ParticleEmitterDefClass::Set_Disable_Sorting') }
  Set_End_Caps(onoff: number): void { return untranslated('ParticleEmitterDefClass::Set_End_Caps') }
  Set_Subdivision_Level(lvl: number): void { return untranslated('ParticleEmitterDefClass::Set_Subdivision_Level') }
  Set_Noise_Amplitude(k: number): void { return untranslated('ParticleEmitterDefClass::Set_Noise_Amplitude') }
  Set_Merge_Abort_Factor(k: number): void { return untranslated('ParticleEmitterDefClass::Set_Merge_Abort_Factor') }
  Set_Texture_Tile_Factor(k: number): void { return untranslated('ParticleEmitterDefClass::Set_Texture_Tile_Factor') }
  Set_UV_Offset_Rate(rate: Vector2): void { return untranslated('ParticleEmitterDefClass::Set_UV_Offset_Rate') }
  Read_Header(chunk_load: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Read_Header') }
  Read_User_Data(chunk_load: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Read_User_Data') }
  Read_Info(chunk_load: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Read_Info') }
  Read_InfoV2(chunk_load: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Read_InfoV2') }
  Read_Props(chunk_load: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Read_Props') }
  Read_Line_Properties(chunk_load: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Read_Line_Properties') }
  Read_Rotation_Keyframes(chunk_load: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Read_Rotation_Keyframes') }
  Read_Frame_Keyframes(chunk_load: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Read_Frame_Keyframes') }
  Read_Blur_Time_Keyframes(chunk_load: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Read_Blur_Time_Keyframes') }
  Read_Extra_Info(chunk_load: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Read_Extra_Info') }
  Read_Color_Keyframe(chunk_load: Ref<unknown>, key_time: Ref<number> | null, value: Vector3 | null): boolean { return untranslated('ParticleEmitterDefClass::Read_Color_Keyframe') }
  Read_Opacity_Keyframe(chunk_load: Ref<unknown>, key_time: Ref<number> | null, value: Ref<number> | null): boolean { return untranslated('ParticleEmitterDefClass::Read_Opacity_Keyframe') }
  Read_Size_Keyframe(chunk_load: Ref<unknown>, key_time: Ref<number> | null, value: Ref<number> | null): boolean { return untranslated('ParticleEmitterDefClass::Read_Size_Keyframe') }
  Save_Header(chunk_save: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Save_Header') }
  Save_User_Data(chunk_save: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Save_User_Data') }
  Save_Info(chunk_save: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Save_Info') }
  Save_InfoV2(chunk_save: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Save_InfoV2') }
  Save_Props(chunk_save: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Save_Props') }
  Save_Line_Properties(chunk_save: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Save_Line_Properties') }
  Save_Frame_Keyframes(chunk_save: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Save_Frame_Keyframes') }
  Save_Rotation_Keyframes(chunk_save: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Save_Rotation_Keyframes') }
  Save_Blur_Time_Keyframes(chunk_save: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Save_Blur_Time_Keyframes') }
  Save_Extra_Info(chunk_save: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Save_Extra_Info') }
  Save_Color_Keyframes(chunk_save: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Save_Color_Keyframes') }
  Save_Opacity_Keyframes(chunk_save: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Save_Opacity_Keyframes') }
  Save_Size_Keyframes(chunk_save: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Save_Size_Keyframes') }
  Create_Randomizer(info: Ref<unknown>): unknown { return untranslated('ParticleEmitterDefClass::Create_Randomizer') }
  Initialize_Randomizer_Struct(randomizer: unknown, info: Ref<unknown>): void { return untranslated('ParticleEmitterDefClass::Initialize_Randomizer_Struct') }
  Initialize_To_Ver2(): void { return untranslated('ParticleEmitterDefClass::Initialize_To_Ver2') }
  Convert_To_Ver2(): void { return untranslated('ParticleEmitterDefClass::Convert_To_Ver2') }
  Normalize_Filename(): void { return untranslated('ParticleEmitterDefClass::Normalize_Filename') }
  Free_Props(): void { return untranslated('ParticleEmitterDefClass::Free_Props') }
}

export class ParticleEmitterPrototypeClass extends PrototypeClass {
  Get_Name(): string { return untranslated('ParticleEmitterPrototypeClass::Get_Name') }
  m_pDefinition: ParticleEmitterDefClass | null = null
  constructor(pdef: ParticleEmitterDefClass | null) { super(...([] as unknown as ConstructorParameters<typeof PrototypeClass>)); untranslated('ParticleEmitterPrototypeClass::ParticleEmitterPrototypeClass') }
  glueEnforcer(): number { return untranslated('ParticleEmitterPrototypeClass::glueEnforcer') }
  override Get_Class_ID(): number { return untranslated('ParticleEmitterPrototypeClass::Get_Class_ID') }
  override Create(): RenderObjClass | null { return untranslated('ParticleEmitterPrototypeClass::Create') }
  override DeleteSelf(): void { return untranslated('ParticleEmitterPrototypeClass::DeleteSelf') }
  Get_Definition(): ParticleEmitterDefClass | null { return untranslated('ParticleEmitterPrototypeClass::Get_Definition') }
  override destroy(): void { return untranslated('ParticleEmitterPrototypeClass::~ParticleEmitterPrototypeClass') }
}

export class ParticleEmitterLoaderClass extends PrototypeLoaderClass {
  Load_W3D(cload: ChunkLoadClass): PrototypeClass | null { return untranslated('ParticleEmitterLoaderClass::Load_W3D') }
  override Chunk_Type(): number { return untranslated('ParticleEmitterLoaderClass::Chunk_Type') }
}
