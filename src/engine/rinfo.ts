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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/RInfo.h. Take this line away when the file is translated.

import { CameraClass, LightEnvironmentClass, MaterialPassClass, TexProjectClass, blank, untranslated } from './all.ts'

export class RenderInfoClass {
  Camera: CameraClass = blank(() => new CameraClass())
  fog_scale: number = 0
  fog_start: number = 0
  fog_end: number = 0
  alphaOverride: number = 0
  materialPassAlphaOverride: number = 0
  materialPassEmissiveOverride: number = 0
  light_environment: LightEnvironmentClass | null = null
  Texture_Projector: TexProjectClass | null = null
  AdditionalMaterialPassArray: (MaterialPassClass | null)[] = Array.from({ length: 32 }, () => null)
  AdditionalMaterialPassCount: number = 0
  RejectedMaterialPasses: number = 0
  OverrideFlag: (unknown)[] = Array.from({ length: 32 }, () => null)
  OverrideFlagLevel: number = 0
  constructor(cam: CameraClass) { untranslated('RenderInfoClass::RenderInfoClass') }
  destroy(): void { return untranslated('RenderInfoClass::~RenderInfoClass') }
  Push_Material_Pass(matpass: MaterialPassClass | null): void { return untranslated('RenderInfoClass::Push_Material_Pass') }
  Pop_Material_Pass(): void { return untranslated('RenderInfoClass::Pop_Material_Pass') }
  Additional_Pass_Count(): number { return untranslated('RenderInfoClass::Additional_Pass_Count') }
  Peek_Additional_Pass(i: number): MaterialPassClass | null { return untranslated('RenderInfoClass::Peek_Additional_Pass') }
  Push_Override_Flags(flg: unknown): void { return untranslated('RenderInfoClass::Push_Override_Flags') }
  Pop_Override_Flags(): void { return untranslated('RenderInfoClass::Pop_Override_Flags') }
  Current_Override_Flags(): unknown { return untranslated('RenderInfoClass::Current_Override_Flags') }
}

export class SpecialRenderInfoClass extends RenderInfoClass {
  RenderType: number = 0
  VisRasterizer: unknown = null
  BWRenderer: unknown = null
  /** The C++ has others: (const RenderInfoClass &) */
  constructor(cam: CameraClass, render_type: number) { super(...([] as unknown as ConstructorParameters<typeof RenderInfoClass>)); untranslated('SpecialRenderInfoClass::SpecialRenderInfoClass') }
  override destroy(): void { return untranslated('SpecialRenderInfoClass::~SpecialRenderInfoClass') }
  set(arg0: RenderInfoClass): SpecialRenderInfoClass { return untranslated('SpecialRenderInfoClass::operator=') }
}
