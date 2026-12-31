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

// Translated to TypeScript and changed: w3d_util.cpp and w3d_util.h, as far as the engine needs them: the numbers of a file are read as they are elsewhere.

import type { W3dShaderStruct } from '../formats/w3d_file.ts'
import { type ShaderClass, ShaderClass_ColorMaskType, ShaderClass_FogFuncType } from './all.ts'

/** The numbers of the file are those of the engine. */
type Value<Name extends keyof ShaderClass> = ShaderClass[Name] extends (value: infer T) => void ? T : never

export const W3dUtilityClass = {
  Convert_Shader(shader: W3dShaderStruct, set: ShaderClass): ShaderClass {
    set.Set_Depth_Compare(shader.DepthCompare as Value<'Set_Depth_Compare'>)
    set.Set_Depth_Mask(shader.DepthMask as Value<'Set_Depth_Mask'>)
    set.Set_Color_Mask(ShaderClass_ColorMaskType.COLOR_WRITE_ENABLE)
    set.Set_Dst_Blend_Func(shader.DestBlend as Value<'Set_Dst_Blend_Func'>)
    set.Set_Fog_Func(ShaderClass_FogFuncType.FOG_DISABLE)
    set.Set_Primary_Gradient(shader.PriGradient as Value<'Set_Primary_Gradient'>)
    set.Set_Secondary_Gradient(shader.SecGradient as Value<'Set_Secondary_Gradient'>)
    set.Set_Src_Blend_Func(shader.SrcBlend as Value<'Set_Src_Blend_Func'>)
    set.Set_Texturing(shader.Texturing as Value<'Set_Texturing'>)
    set.Set_Alpha_Test(shader.AlphaTest as Value<'Set_Alpha_Test'>)
    set.Set_Post_Detail_Color_Func(shader.DetailColorFunc as Value<'Set_Post_Detail_Color_Func'>)
    set.Set_Post_Detail_Alpha_Func(shader.DetailAlphaFunc as Value<'Set_Post_Detail_Alpha_Func'>)
    return set
  },
}
