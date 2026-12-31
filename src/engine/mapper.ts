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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/mapper.h. Take this line away when the file is translated.

import { LinearOffsetTextureMapperClass, Matrix4x4, type Offset, type Ref, RefCountClass, RenderObjClass, Vector2, Vector3, blank, untranslated } from './all.ts'

export class TextureMapperClass extends RefCountClass {
  Stage: number = 0
  /** The C++ has others: (const TextureMapperClass &) */
  constructor(stage?: number) { super(...([] as unknown as ConstructorParameters<typeof RefCountClass>)); untranslated('TextureMapperClass::TextureMapperClass') }
  override destroy(): void { return untranslated('TextureMapperClass::~TextureMapperClass') }
  Mapper_ID(): number { return untranslated('TextureMapperClass::Mapper_ID') }
  Clone(): TextureMapperClass | null { return untranslated('TextureMapperClass::Clone = 0') }
  Is_Time_Variant(): boolean { return untranslated('TextureMapperClass::Is_Time_Variant') }
  Apply(uv_array_index: number): void { return untranslated('TextureMapperClass::Apply = 0') }
  Reset(): void { return untranslated('TextureMapperClass::Reset') }
  Needs_Normals(): boolean { return untranslated('TextureMapperClass::Needs_Normals') }
  Set_Stage(stage: number): void { return untranslated('TextureMapperClass::Set_Stage') }
  Get_Stage(): number { return untranslated('TextureMapperClass::Get_Stage') }
  Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { return untranslated('TextureMapperClass::Calculate_Texture_Matrix = 0') }
}

export class ScaleTextureMapperClass extends TextureMapperClass {
  Scale: Vector2 = blank(() => new Vector2())
  /** The C++ has others: (const INIClass &, const char *, unsigned int) and (const ScaleTextureMapperClass &) */
  constructor(scale: Vector2, stage: number) { super(...([] as unknown as ConstructorParameters<typeof TextureMapperClass>)); untranslated('ScaleTextureMapperClass::ScaleTextureMapperClass') }
  glueEnforcer(): number { return untranslated('ScaleTextureMapperClass::glueEnforcer') }
  override Mapper_ID(): number { return untranslated('ScaleTextureMapperClass::Mapper_ID') }
  override Clone(): TextureMapperClass | null { return untranslated('ScaleTextureMapperClass::Clone') }
  override Apply(uv_array_index: number): void { return untranslated('ScaleTextureMapperClass::Apply') }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { return untranslated('ScaleTextureMapperClass::Calculate_Texture_Matrix') }
}

export class GridTextureMapperClass extends TextureMapperClass {
  Sign: number = 0
  MSPerFrame: number = 0
  OOGridWidth: number = 0
  GridWidthLog2: number = 0
  LastFrame: number = 0
  Offset: number = 0
  Remainder: number = 0
  CurrentFrame: number = 0
  LastUsedSyncTime: number = 0
  /** The C++ has others: (const INIClass &, const char *, unsigned int) and (const GridTextureMapperClass &) */
  constructor(fps: number, gridwidth_log2: number, last_frame: number, offset: number, stage: number) { super(...([] as unknown as ConstructorParameters<typeof TextureMapperClass>)); untranslated('GridTextureMapperClass::GridTextureMapperClass') }
  glueEnforcer(): number { return untranslated('GridTextureMapperClass::glueEnforcer') }
  override Mapper_ID(): number { return untranslated('GridTextureMapperClass::Mapper_ID') }
  override Clone(): TextureMapperClass | null { return untranslated('GridTextureMapperClass::Clone') }
  override Is_Time_Variant(): boolean { return untranslated('GridTextureMapperClass::Is_Time_Variant') }
  override Apply(uv_array_index: number): void { return untranslated('GridTextureMapperClass::Apply') }
  override Reset(): void { return untranslated('GridTextureMapperClass::Reset') }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { return untranslated('GridTextureMapperClass::Calculate_Texture_Matrix') }
  Set_Frame(frame: number): void { return untranslated('GridTextureMapperClass::Set_Frame') }
  Set_Frame_Per_Second(fps: number): void { return untranslated('GridTextureMapperClass::Set_Frame_Per_Second') }
  initialize(fps: number, gridwidth_log2: number): void { return untranslated('GridTextureMapperClass::initialize') }
  update_temporal_state(): void { return untranslated('GridTextureMapperClass::update_temporal_state') }
  calculate_uv_offset(u_offset: Ref<number> | null, v_offset: Ref<number> | null): void { return untranslated('GridTextureMapperClass::calculate_uv_offset') }
}

export class RotateTextureMapperClass extends ScaleTextureMapperClass {
  CurrentAngle: number = 0
  RadiansPerMilliSec: number = 0
  Center: Vector2 = blank(() => new Vector2())
  LastUsedSyncTime: number = 0
  /** The C++ has others: (const INIClass &, const char *, unsigned int) and (const RotateTextureMapperClass &) */
  constructor(rad_per_sec: number, center: Vector2, scale: Vector2, stage: number) { super(...([] as unknown as ConstructorParameters<typeof ScaleTextureMapperClass>)); untranslated('RotateTextureMapperClass::RotateTextureMapperClass') }
  override glueEnforcer(): number { return untranslated('RotateTextureMapperClass::glueEnforcer') }
  override Mapper_ID(): number { return untranslated('RotateTextureMapperClass::Mapper_ID') }
  override Clone(): TextureMapperClass | null { return untranslated('RotateTextureMapperClass::Clone') }
  override Is_Time_Variant(): boolean { return untranslated('RotateTextureMapperClass::Is_Time_Variant') }
  override Reset(): void { return untranslated('RotateTextureMapperClass::Reset') }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { return untranslated('RotateTextureMapperClass::Calculate_Texture_Matrix') }
}

export class SineLinearOffsetTextureMapperClass extends ScaleTextureMapperClass {
  UAFP: Vector3 = blank(() => new Vector3())
  VAFP: Vector3 = blank(() => new Vector3())
  CurrentAngle: number = 0
  LastUsedSyncTime: number = 0
  /** The C++ has others: (const INIClass &, const char *, unsigned int) and (const SineLinearOffsetTextureMapperClass &) */
  constructor(uafp: Vector3, vafp: Vector3, scale: Vector2, stage: number) { super(...([] as unknown as ConstructorParameters<typeof ScaleTextureMapperClass>)); untranslated('SineLinearOffsetTextureMapperClass::SineLinearOffsetTextureMapperClass') }
  override glueEnforcer(): number { return untranslated('SineLinearOffsetTextureMapperClass::glueEnforcer') }
  override Mapper_ID(): number { return untranslated('SineLinearOffsetTextureMapperClass::Mapper_ID') }
  override Clone(): TextureMapperClass | null { return untranslated('SineLinearOffsetTextureMapperClass::Clone') }
  override Is_Time_Variant(): boolean { return untranslated('SineLinearOffsetTextureMapperClass::Is_Time_Variant') }
  override Reset(): void { return untranslated('SineLinearOffsetTextureMapperClass::Reset') }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { return untranslated('SineLinearOffsetTextureMapperClass::Calculate_Texture_Matrix') }
}

export class StepLinearOffsetTextureMapperClass extends ScaleTextureMapperClass {
  Step: Vector2 = blank(() => new Vector2())
  StepsPerMilliSec: number = 0
  CurrentStep: Vector2 = blank(() => new Vector2())
  Remainder: number = 0
  LastUsedSyncTime: number = 0
  ClampFix: boolean = false
  /** The C++ has others: (const INIClass &, const char *, unsigned int) and (const StepLinearOffsetTextureMapperClass &) */
  constructor(step: Vector2, steps_per_sec: number, clamp_fix: boolean, scale: Vector2, stage: number) { super(...([] as unknown as ConstructorParameters<typeof ScaleTextureMapperClass>)); untranslated('StepLinearOffsetTextureMapperClass::StepLinearOffsetTextureMapperClass') }
  override glueEnforcer(): number { return untranslated('StepLinearOffsetTextureMapperClass::glueEnforcer') }
  override Mapper_ID(): number { return untranslated('StepLinearOffsetTextureMapperClass::Mapper_ID') }
  override Clone(): TextureMapperClass | null { return untranslated('StepLinearOffsetTextureMapperClass::Clone') }
  override Is_Time_Variant(): boolean { return untranslated('StepLinearOffsetTextureMapperClass::Is_Time_Variant') }
  override Reset(): void { return untranslated('StepLinearOffsetTextureMapperClass::Reset') }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { return untranslated('StepLinearOffsetTextureMapperClass::Calculate_Texture_Matrix') }
}

export class ZigZagLinearOffsetTextureMapperClass extends ScaleTextureMapperClass {
  Speed: Vector2 = blank(() => new Vector2())
  Period: number = 0
  Half_Period: number = 0
  Remainder: number = 0
  LastUsedSyncTime: number = 0
  /** The C++ has others: (const INIClass &, const char *, unsigned int) and (const ZigZagLinearOffsetTextureMapperClass &) */
  constructor(speed: Vector2, period: number, scale: Vector2, stage: number) { super(...([] as unknown as ConstructorParameters<typeof ScaleTextureMapperClass>)); untranslated('ZigZagLinearOffsetTextureMapperClass::ZigZagLinearOffsetTextureMapperClass') }
  override glueEnforcer(): number { return untranslated('ZigZagLinearOffsetTextureMapperClass::glueEnforcer') }
  override Mapper_ID(): number { return untranslated('ZigZagLinearOffsetTextureMapperClass::Mapper_ID') }
  override Clone(): TextureMapperClass | null { return untranslated('ZigZagLinearOffsetTextureMapperClass::Clone') }
  override Is_Time_Variant(): boolean { return untranslated('ZigZagLinearOffsetTextureMapperClass::Is_Time_Variant') }
  override Reset(): void { return untranslated('ZigZagLinearOffsetTextureMapperClass::Reset') }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { return untranslated('ZigZagLinearOffsetTextureMapperClass::Calculate_Texture_Matrix') }
}

export class ClassicEnvironmentMapperClass extends TextureMapperClass {
  /** The C++ has others: (const ClassicEnvironmentMapperClass &) */
  constructor(stage: number) { super(...([] as unknown as ConstructorParameters<typeof TextureMapperClass>)); untranslated('ClassicEnvironmentMapperClass::ClassicEnvironmentMapperClass') }
  glueEnforcer(): number { return untranslated('ClassicEnvironmentMapperClass::glueEnforcer') }
  override Mapper_ID(): number { return untranslated('ClassicEnvironmentMapperClass::Mapper_ID') }
  override Clone(): TextureMapperClass | null { return untranslated('ClassicEnvironmentMapperClass::Clone') }
  override Apply(uv_array_index: number): void { return untranslated('ClassicEnvironmentMapperClass::Apply') }
  override Needs_Normals(): boolean { return untranslated('ClassicEnvironmentMapperClass::Needs_Normals') }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { return untranslated('ClassicEnvironmentMapperClass::Calculate_Texture_Matrix') }
}

export class EnvironmentMapperClass extends TextureMapperClass {
  /** The C++ has others: (const EnvironmentMapperClass &) */
  constructor(stage: number) { super(...([] as unknown as ConstructorParameters<typeof TextureMapperClass>)); untranslated('EnvironmentMapperClass::EnvironmentMapperClass') }
  glueEnforcer(): number { return untranslated('EnvironmentMapperClass::glueEnforcer') }
  override Mapper_ID(): number { return untranslated('EnvironmentMapperClass::Mapper_ID') }
  override Clone(): TextureMapperClass | null { return untranslated('EnvironmentMapperClass::Clone') }
  override Apply(uv_array_index: number): void { return untranslated('EnvironmentMapperClass::Apply') }
  override Needs_Normals(): boolean { return untranslated('EnvironmentMapperClass::Needs_Normals') }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { return untranslated('EnvironmentMapperClass::Calculate_Texture_Matrix') }
}

export class EdgeMapperClass extends TextureMapperClass {
  LastUsedSyncTime: number = 0
  VSpeed: number = 0
  VOffset: number = 0
  UseReflect: boolean = false
  /** The C++ has others: (const INIClass &, const char *, unsigned int) and (const EdgeMapperClass &) */
  constructor(stage: number) { super(...([] as unknown as ConstructorParameters<typeof TextureMapperClass>)); untranslated('EdgeMapperClass::EdgeMapperClass') }
  glueEnforcer(): number { return untranslated('EdgeMapperClass::glueEnforcer') }
  override Mapper_ID(): number { return untranslated('EdgeMapperClass::Mapper_ID') }
  override Clone(): TextureMapperClass | null { return untranslated('EdgeMapperClass::Clone') }
  override Apply(uv_array_index: number): void { return untranslated('EdgeMapperClass::Apply') }
  override Reset(): void { return untranslated('EdgeMapperClass::Reset') }
  override Is_Time_Variant(): boolean { return untranslated('EdgeMapperClass::Is_Time_Variant') }
  override Needs_Normals(): boolean { return untranslated('EdgeMapperClass::Needs_Normals') }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { return untranslated('EdgeMapperClass::Calculate_Texture_Matrix') }
}

export class WSEnvMapperClass extends TextureMapperClass {
  Axis: unknown = null
  /** The C++ has others: (const WSEnvMapperClass &) and (const INIClass &, const char *, unsigned int) */
  constructor(axis: unknown, stage: number) { super(...([] as unknown as ConstructorParameters<typeof TextureMapperClass>)); untranslated('WSEnvMapperClass::WSEnvMapperClass') }
  override Needs_Normals(): boolean { return untranslated('WSEnvMapperClass::Needs_Normals') }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { return untranslated('WSEnvMapperClass::Calculate_Texture_Matrix') }
}

export class WSClassicEnvironmentMapperClass extends WSEnvMapperClass {
  /** The C++ has others: (const WSClassicEnvironmentMapperClass &) and (const INIClass &, const char *, unsigned int) */
  constructor(axis: unknown, stage: number) { super(...([] as unknown as ConstructorParameters<typeof WSEnvMapperClass>)); untranslated('WSClassicEnvironmentMapperClass::WSClassicEnvironmentMapperClass') }
  glueEnforcer(): number { return untranslated('WSClassicEnvironmentMapperClass::glueEnforcer') }
  override Mapper_ID(): number { return untranslated('WSClassicEnvironmentMapperClass::Mapper_ID') }
  override Clone(): TextureMapperClass | null { return untranslated('WSClassicEnvironmentMapperClass::Clone') }
  override Apply(uv_array_index: number): void { return untranslated('WSClassicEnvironmentMapperClass::Apply') }
}

export class WSEnvironmentMapperClass extends WSEnvMapperClass {
  /** The C++ has others: (const WSClassicEnvironmentMapperClass &) and (const INIClass &, const char *, unsigned int) */
  constructor(axis: unknown, stage: number) { super(...([] as unknown as ConstructorParameters<typeof WSEnvMapperClass>)); untranslated('WSEnvironmentMapperClass::WSEnvironmentMapperClass') }
  glueEnforcer(): number { return untranslated('WSEnvironmentMapperClass::glueEnforcer') }
  override Mapper_ID(): number { return untranslated('WSEnvironmentMapperClass::Mapper_ID') }
  override Clone(): TextureMapperClass | null { return untranslated('WSEnvironmentMapperClass::Clone') }
  override Apply(uv_array_index: number): void { return untranslated('WSEnvironmentMapperClass::Apply') }
}

export class GridClassicEnvironmentMapperClass extends GridTextureMapperClass {
  /** The C++ has others: (const INIClass &, const char *, unsigned int) and (const GridTextureMapperClass &) */
  constructor(fps: number, gridwidth_log2: number, last_frame: number, offset: number, stage: number) { super(...([] as unknown as ConstructorParameters<typeof GridTextureMapperClass>)); untranslated('GridClassicEnvironmentMapperClass::GridClassicEnvironmentMapperClass') }
  override glueEnforcer(): number { return untranslated('GridClassicEnvironmentMapperClass::glueEnforcer') }
  override Mapper_ID(): number { return untranslated('GridClassicEnvironmentMapperClass::Mapper_ID') }
  override Clone(): TextureMapperClass | null { return untranslated('GridClassicEnvironmentMapperClass::Clone') }
  override Apply(uv_array_index: number): void { return untranslated('GridClassicEnvironmentMapperClass::Apply') }
  override Needs_Normals(): boolean { return untranslated('GridClassicEnvironmentMapperClass::Needs_Normals') }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { return untranslated('GridClassicEnvironmentMapperClass::Calculate_Texture_Matrix') }
}

export class GridEnvironmentMapperClass extends GridTextureMapperClass {
  /** The C++ has others: (const INIClass &, const char *, unsigned int) and (const GridTextureMapperClass &) */
  constructor(fps: number, gridwidth_log2: number, last_frame: number, offset: number, stage: number) { super(...([] as unknown as ConstructorParameters<typeof GridTextureMapperClass>)); untranslated('GridEnvironmentMapperClass::GridEnvironmentMapperClass') }
  override glueEnforcer(): number { return untranslated('GridEnvironmentMapperClass::glueEnforcer') }
  override Mapper_ID(): number { return untranslated('GridEnvironmentMapperClass::Mapper_ID') }
  override Clone(): TextureMapperClass | null { return untranslated('GridEnvironmentMapperClass::Clone') }
  override Apply(uv_array_index: number): void { return untranslated('GridEnvironmentMapperClass::Apply') }
  override Needs_Normals(): boolean { return untranslated('GridEnvironmentMapperClass::Needs_Normals') }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { return untranslated('GridEnvironmentMapperClass::Calculate_Texture_Matrix') }
}

export class ScreenMapperClass extends LinearOffsetTextureMapperClass {
  /** The C++ has others: (const INIClass &, const char *, unsigned int) and (const ScreenMapperClass &) */
  constructor(offset_per_sec: Vector2, start_offset: Vector2, clamp_fix: boolean, scale: Vector2, stage: number) { super(...([] as unknown as ConstructorParameters<typeof LinearOffsetTextureMapperClass>)); untranslated('ScreenMapperClass::ScreenMapperClass') }
  override glueEnforcer(): number { return untranslated('ScreenMapperClass::glueEnforcer') }
  override Mapper_ID(): number { return untranslated('ScreenMapperClass::Mapper_ID') }
  override Clone(): TextureMapperClass | null { return untranslated('ScreenMapperClass::Clone') }
  Apply(uv_array_index: number): void { return untranslated('ScreenMapperClass::Apply') }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { return untranslated('ScreenMapperClass::Calculate_Texture_Matrix') }
}

export class RandomTextureMapperClass extends ScaleTextureMapperClass {
  FPMS: number = 0
  Remainder: number = 0
  CurrentAngle: number = 0
  Center: Vector2 = blank(() => new Vector2())
  Speed: Vector2 = blank(() => new Vector2())
  LastUsedSyncTime: number = 0
  /** The C++ has others: (const INIClass &, const char *, unsigned int) and (const RandomTextureMapperClass &) */
  constructor(fps: number, scale: Vector2, stage: number) { super(...([] as unknown as ConstructorParameters<typeof ScaleTextureMapperClass>)); untranslated('RandomTextureMapperClass::RandomTextureMapperClass') }
  override glueEnforcer(): number { return untranslated('RandomTextureMapperClass::glueEnforcer') }
  override Mapper_ID(): number { return untranslated('RandomTextureMapperClass::Mapper_ID') }
  override Clone(): TextureMapperClass | null { return untranslated('RandomTextureMapperClass::Clone') }
  override Is_Time_Variant(): boolean { return untranslated('RandomTextureMapperClass::Is_Time_Variant') }
  override Reset(): void { return untranslated('RandomTextureMapperClass::Reset') }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { return untranslated('RandomTextureMapperClass::Calculate_Texture_Matrix') }
  randomize(): void { return untranslated('RandomTextureMapperClass::randomize') }
}

export class BumpEnvTextureMapperClass extends LinearOffsetTextureMapperClass {
  LastUsedSyncTime_BumpEnvTextureMapperClass: number = 0
  CurrentAngle: number = 0
  RadiansPerSecond: number = 0
  ScaleFactor: number = 0
  /** The C++ has others: (INIClass &, char *, unsigned int) and (const BumpEnvTextureMapperClass &) */
  constructor(rad_per_sec: number, scale_factor: number, offset_per_sec: Vector2, start_offset: Vector2, clamp_fix: boolean, scale: Vector2, stage: number) { super(...([] as unknown as ConstructorParameters<typeof LinearOffsetTextureMapperClass>)); untranslated('BumpEnvTextureMapperClass::BumpEnvTextureMapperClass') }
  override glueEnforcer(): number { return untranslated('BumpEnvTextureMapperClass::glueEnforcer') }
  override Mapper_ID(): number { return untranslated('BumpEnvTextureMapperClass::Mapper_ID') }
  override Clone(): TextureMapperClass | null { return untranslated('BumpEnvTextureMapperClass::Clone') }
  Apply(uv_array_index: number): void { return untranslated('BumpEnvTextureMapperClass::Apply') }
}

export class GridWSEnvMapperClass extends GridTextureMapperClass {
  Axis: unknown = null
  /** The C++ has others: (const GridWSEnvMapperClass &) and (const INIClass &, const char *, unsigned int) */
  constructor(fps: number, gridwidth_log2: number, last_frame: number, offset: number, axis: unknown, stage: number) { super(...([] as unknown as ConstructorParameters<typeof GridTextureMapperClass>)); untranslated('GridWSEnvMapperClass::GridWSEnvMapperClass') }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { return untranslated('GridWSEnvMapperClass::Calculate_Texture_Matrix') }
  override Needs_Normals(): boolean { return untranslated('GridWSEnvMapperClass::Needs_Normals') }
}

export class GridWSClassicEnvironmentMapperClass extends GridWSEnvMapperClass {
  /** The C++ has others: (const INIClass &, const char *, unsigned int) and (const GridWSEnvMapperClass &) */
  constructor(fps: number, gridwidth_log2: number, last_frame: number, offset: number, axis: unknown, stage: number) { super(...([] as unknown as ConstructorParameters<typeof GridWSEnvMapperClass>)); untranslated('GridWSClassicEnvironmentMapperClass::GridWSClassicEnvironmentMapperClass') }
  override Mapper_ID(): number { return untranslated('GridWSClassicEnvironmentMapperClass::Mapper_ID') }
  override Clone(): TextureMapperClass | null { return untranslated('GridWSClassicEnvironmentMapperClass::Clone') }
  override Apply(uv_array_index: number): void { return untranslated('GridWSClassicEnvironmentMapperClass::Apply') }
}

export class GridWSEnvironmentMapperClass extends GridWSEnvMapperClass {
  /** The C++ has others: (const INIClass &, const char *, unsigned int) and (const GridWSEnvMapperClass &) */
  constructor(fps: number, gridwidth_log2: number, last_frame: number, offset: number, axis: unknown, stage: number) { super(...([] as unknown as ConstructorParameters<typeof GridWSEnvMapperClass>)); untranslated('GridWSEnvironmentMapperClass::GridWSEnvironmentMapperClass') }
  override Mapper_ID(): number { return untranslated('GridWSEnvironmentMapperClass::Mapper_ID') }
  override Clone(): TextureMapperClass | null { return untranslated('GridWSEnvironmentMapperClass::Clone') }
  override Apply(uv_array_index: number): void { return untranslated('GridWSEnvironmentMapperClass::Apply') }
}

export function Reset_All_Texture_Mappers(robj: RenderObjClass | null, make_unique: boolean): void { return untranslated('Reset_All_Texture_Mappers') }
