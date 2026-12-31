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

// Translated to TypeScript and changed: rinfo.h and rinfo.cpp. SpecialRenderInfoClass, for a renderer of visibility in the makers' own tools, has only its fields.

import { type CameraClass, type LightEnvironmentClass, type MaterialPassClass, type TexProjectClass } from './all.ts'

const MAX_ADDITIONAL_MATERIAL_PASSES = 32
const MAX_OVERRIDE_FLAG_LEVEL = 32

export const RenderInfoClass_RINFO_OVERRIDE_FLAGS = {
  /** No overrides */
  RINFO_OVERRIDE_DEFAULT: 0,
  /** Override mesh settings to force no backface culling */
  RINFO_OVERRIDE_FORCE_TWO_SIDED: 1,
  /** Override mesh settings to force sorting */
  RINFO_OVERRIDE_FORCE_SORTING: 2,
  /** Do not render base passes (only additional passes) */
  RINFO_OVERRIDE_ADDITIONAL_PASSES_ONLY: 4,
  /** Hint: we are rendering a shadow */
  RINFO_OVERRIDE_SHADOW_RENDERING: 8,
} as const
/** Any number of them. */
export type RenderInfoClass_RINFO_OVERRIDE_FLAGS = number

/** What an object needs to know when it is drawn: the camera, the lights, and what is changed for it alone. */
export class RenderInfoClass {
  readonly Camera: CameraClass
  fog_scale = 0
  fog_start = 0
  fog_end = 0
  /** added for 'Generals' to allow variable alpha -MW */
  alphaOverride = 1
  /** added for 'Generals' to allow variable alpha on additional render passes. -MW */
  materialPassAlphaOverride = 1
  /** added for 'Generals' to allow variable emissive on additional render passes. -MW */
  materialPassEmissiveOverride = 1
  light_environment: LightEnvironmentClass | null = null
  Texture_Projector: TexProjectClass | null = null
  protected readonly AdditionalMaterialPassArray: (MaterialPassClass | null)[] = []
  protected AdditionalMaterialPassCount = 0
  protected RejectedMaterialPasses = 0
  protected readonly OverrideFlag = new Uint32Array(MAX_OVERRIDE_FLAG_LEVEL)
  protected OverrideFlagLevel = 0

  constructor(cam: CameraClass) { this.Camera = cam }
  destroy(): void {}

  Push_Material_Pass(matpass: MaterialPassClass | null): void {
    if (this.AdditionalMaterialPassCount < MAX_ADDITIONAL_MATERIAL_PASSES - 1) {
      matpass?.Add_Ref()
      this.AdditionalMaterialPassArray[this.AdditionalMaterialPassCount++] = matpass
    } else this.RejectedMaterialPasses++
  }
  Pop_Material_Pass(): void {
    if (this.RejectedMaterialPasses === 0) this.AdditionalMaterialPassArray[--this.AdditionalMaterialPassCount]?.Release_Ref()
    else this.RejectedMaterialPasses--
  }
  Additional_Pass_Count(): number { return this.AdditionalMaterialPassCount }
  Peek_Additional_Pass(i: number): MaterialPassClass | null { return this.AdditionalMaterialPassArray[i]! }

  /** Saves current override flags on stack and installs a new one */
  Push_Override_Flags(flg: RenderInfoClass_RINFO_OVERRIDE_FLAGS): void { this.OverrideFlag[++this.OverrideFlagLevel] = flg }
  Pop_Override_Flags(): void { this.OverrideFlagLevel-- }
  Current_Override_Flags(): RenderInfoClass_RINFO_OVERRIDE_FLAGS { return this.OverrideFlag[this.OverrideFlagLevel]! }
}

export class SpecialRenderInfoClass extends RenderInfoClass {
  RenderType: number

  constructor(cam: CameraClass, render_type: number) {
    super(cam)
    this.RenderType = render_type
  }
}
