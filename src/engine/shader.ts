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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/shader.h. Take this line away when the file is translated.

import { type Ref, blank, untranslated } from './all.ts'

export class ShaderClass {
  static _PresetOpaqueShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetAdditiveShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetBumpenvmapShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetAlphaShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetMultiplicativeShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetOpaque2DShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetOpaqueSpriteShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetAdditive2DShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetAlpha2DShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetAdditiveSpriteShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetAlphaSpriteShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetOpaqueSolidShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetAdditiveSolidShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetAlphaSolidShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetATest2DShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetATestSpriteShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetATestBlend2DShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetATestBlendSpriteShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetScreen2DShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetScreenSpriteShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetMultiplicative2DShader: ShaderClass = blank(() => new ShaderClass())
  static _PresetMultiplicativeSpriteShader: ShaderClass = blank(() => new ShaderClass())
  ShaderBits: number = 0
  static ShaderDirty: boolean = false
  static CurrentShader: number = 0
  /** The C++ has others: (const ShaderClass &) and (const unsigned int) */
  constructor() {  }
  Apply(): void { return untranslated('ShaderClass::Apply') }
  equals(s: ShaderClass): boolean { return untranslated('ShaderClass::operator==') }
  notEquals(s: ShaderClass): boolean { return untranslated('ShaderClass::operator!=') }
  Get_Bits(): number { return untranslated('ShaderClass::Get_Bits') }
  Uses_Alpha(): number { return untranslated('ShaderClass::Uses_Alpha') }
  Uses_Fog(): number { return untranslated('ShaderClass::Uses_Fog') }
  Uses_Primary_Gradient(): number { return untranslated('ShaderClass::Uses_Primary_Gradient') }
  Uses_Secondary_Gradient(): number { return untranslated('ShaderClass::Uses_Secondary_Gradient') }
  Uses_Texture(): number { return untranslated('ShaderClass::Uses_Texture') }
  Uses_Post_Detail_Texture(): number { return untranslated('ShaderClass::Uses_Post_Detail_Texture') }
  Reset(): void { return untranslated('ShaderClass::Reset') }
  Get_Depth_Compare(): unknown { return untranslated('ShaderClass::Get_Depth_Compare') }
  Get_Depth_Mask(): unknown { return untranslated('ShaderClass::Get_Depth_Mask') }
  Get_Color_Mask(): unknown { return untranslated('ShaderClass::Get_Color_Mask') }
  Get_Post_Detail_Alpha_Func(): unknown { return untranslated('ShaderClass::Get_Post_Detail_Alpha_Func') }
  Get_Post_Detail_Color_Func(): unknown { return untranslated('ShaderClass::Get_Post_Detail_Color_Func') }
  Get_Alpha_Test(): unknown { return untranslated('ShaderClass::Get_Alpha_Test') }
  Get_Cull_Mode(): unknown { return untranslated('ShaderClass::Get_Cull_Mode') }
  Get_Dst_Blend_Func(): unknown { return untranslated('ShaderClass::Get_Dst_Blend_Func') }
  Get_Fog_Func(): unknown { return untranslated('ShaderClass::Get_Fog_Func') }
  Get_Primary_Gradient(): unknown { return untranslated('ShaderClass::Get_Primary_Gradient') }
  Get_Secondary_Gradient(): unknown { return untranslated('ShaderClass::Get_Secondary_Gradient') }
  Get_Src_Blend_Func(): unknown { return untranslated('ShaderClass::Get_Src_Blend_Func') }
  Get_Texturing(): unknown { return untranslated('ShaderClass::Get_Texturing') }
  Get_NPatch_Enable(): unknown { return untranslated('ShaderClass::Get_NPatch_Enable') }
  Set_Depth_Compare(x: unknown): void { return untranslated('ShaderClass::Set_Depth_Compare') }
  Set_Depth_Mask(x: unknown): void { return untranslated('ShaderClass::Set_Depth_Mask') }
  Set_Color_Mask(x: unknown): void { return untranslated('ShaderClass::Set_Color_Mask') }
  Set_Post_Detail_Alpha_Func(x: unknown): void { return untranslated('ShaderClass::Set_Post_Detail_Alpha_Func') }
  Set_Post_Detail_Color_Func(x: unknown): void { return untranslated('ShaderClass::Set_Post_Detail_Color_Func') }
  Set_Alpha_Test(x: unknown): void { return untranslated('ShaderClass::Set_Alpha_Test') }
  Set_Cull_Mode(x: unknown): void { return untranslated('ShaderClass::Set_Cull_Mode') }
  Set_Dst_Blend_Func(x: unknown): void { return untranslated('ShaderClass::Set_Dst_Blend_Func') }
  Set_Fog_Func(x: unknown): void { return untranslated('ShaderClass::Set_Fog_Func') }
  Set_Primary_Gradient(x: unknown): void { return untranslated('ShaderClass::Set_Primary_Gradient') }
  Set_Secondary_Gradient(x: unknown): void { return untranslated('ShaderClass::Set_Secondary_Gradient') }
  Set_Src_Blend_Func(x: unknown): void { return untranslated('ShaderClass::Set_Src_Blend_Func') }
  Set_Texturing(x: unknown): void { return untranslated('ShaderClass::Set_Texturing') }
  Set_NPatch_Enable(x: unknown): void { return untranslated('ShaderClass::Set_NPatch_Enable') }
  Init_From_Material3(mat3: unknown): void { return untranslated('ShaderClass::Init_From_Material3') }
  Enable_Fog(source: string | null): void { return untranslated('ShaderClass::Enable_Fog') }
  Get_SS_Category(): unknown { return untranslated('ShaderClass::Get_SS_Category') }
  Guess_Sort_Level(): number { return untranslated('ShaderClass::Guess_Sort_Level') }
  static Invalidate(): void { return untranslated('ShaderClass::Invalidate') }
  static Invert_Backface_Culling(onoff: boolean): void { return untranslated('ShaderClass::Invert_Backface_Culling') }
  static Is_Backface_Culling_Inverted(): boolean { return untranslated('ShaderClass::Is_Backface_Culling_Inverted') }
  Get_Description(str: Ref<unknown>): unknown { return untranslated('ShaderClass::Get_Description') }
  Report_Unable_To_Fog(source: string | null): void { return untranslated('ShaderClass::Report_Unable_To_Fog') }
}
