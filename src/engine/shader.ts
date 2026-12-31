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

// Translated to TypeScript and changed: shader.cpp and shader.h.
//
// How the pixels of a triangle get their colour and how they meet what is there already, packed into the bits of one number.
//
// Left out: the stages that a Voodoo 3 needs in another order, and Report_Unable_To_Fog and Get_Description, which only write into the log.
// Triangles that the card rounds (N-patches) do not exist here: the bit for them does nothing.

import {
  D3DBLEND_DESTCOLOR, D3DBLEND_INVSRCALPHA, D3DBLEND_INVSRCCOLOR, D3DBLEND_ONE, D3DBLEND_SRCALPHA, D3DBLEND_SRCCOLOR, D3DBLEND_ZERO, D3DCMP_GREATEREQUAL, D3DCMP_LESSEQUAL,
  D3DCULL_CCW, D3DCULL_CW, D3DCULL_NONE, D3DRS_ALPHABLENDENABLE, D3DRS_ALPHAFUNC, D3DRS_ALPHAREF, D3DRS_ALPHATESTENABLE, D3DRS_CULLMODE, D3DRS_DESTBLEND, D3DRS_FOGCOLOR,
  D3DRS_FOGENABLE, D3DRS_SPECULARENABLE, D3DRS_SRCBLEND, D3DRS_ZFUNC, D3DRS_ZWRITEENABLE, D3DTA_CURRENT, D3DTA_DIFFUSE, D3DTA_TEXTURE, D3DTEXOPCAPS_ADD,
  D3DTEXOPCAPS_ADDSIGNED, D3DTEXOPCAPS_ADDSIGNED2X, D3DTEXOPCAPS_ADDSMOOTH, D3DTEXOPCAPS_BLENDCURRENTALPHA, D3DTEXOPCAPS_BLENDTEXTUREALPHA, D3DTEXOPCAPS_BUMPENVMAP,
  D3DTEXOPCAPS_BUMPENVMAPLUMINANCE, D3DTEXOPCAPS_MODULATE, D3DTEXOPCAPS_MODULATE2X, D3DTEXOPCAPS_SELECTARG1, D3DTEXOPCAPS_SUBTRACT, D3DTOP_ADD, D3DTOP_ADDSIGNED,
  D3DTOP_ADDSIGNED2X, D3DTOP_ADDSMOOTH, D3DTOP_BLENDCURRENTALPHA, D3DTOP_BLENDTEXTUREALPHA, D3DTOP_BUMPENVMAP, D3DTOP_BUMPENVMAPLUMINANCE, D3DTOP_DISABLE, D3DTOP_MODULATE,
  D3DTOP_MODULATE2X, D3DTOP_MODULATEALPHA_ADDCOLOR, D3DTOP_SELECTARG1, D3DTOP_SELECTARG2, D3DTOP_SUBTRACT, D3DTSS_ALPHAARG1, D3DTSS_ALPHAARG2, D3DTSS_ALPHAOP, D3DTSS_COLORARG1,
  D3DTSS_COLORARG2, D3DTSS_COLOROP,
} from './d3d8.ts'
import { DX8Wrapper } from './all.ts'
import { SORT_LEVEL_BIN1, SORT_LEVEL_BIN2, SORT_LEVEL_BIN3, SORT_LEVEL_NONE, W3DMATERIAL_USE_ALPHA, type W3dMaterial3Struct } from '../formats/w3d_file.ts'

export const ShaderShiftConstants = {
  SHIFT_DEPTHCOMPARE: 0, SHIFT_DEPTHMASK: 3, SHIFT_COLORMASK: 4, SHIFT_DSTBLEND: 5, SHIFT_FOG: 8, SHIFT_PRIGRADIENT: 10, SHIFT_SECGRADIENT: 13, SHIFT_SRCBLEND: 14,
  SHIFT_TEXTURING: 16, SHIFT_NPATCHENABLE: 17, SHIFT_ALPHATEST: 18, SHIFT_CULLMODE: 19, SHIFT_POSTDETAILCOLORFUNC: 20, SHIFT_POSTDETAILALPHAFUNC: 24,
} as const
export type ShaderShiftConstants = (typeof ShaderShiftConstants)[keyof typeof ShaderShiftConstants]
export const ShaderClass_AlphaTestType = { ALPHATEST_DISABLE: 0, ALPHATEST_ENABLE: 1, ALPHATEST_MAX: 2 } as const
export type ShaderClass_AlphaTestType = (typeof ShaderClass_AlphaTestType)[keyof typeof ShaderClass_AlphaTestType]
export const ShaderClass_DepthCompareType = {
  PASS_NEVER: 0, PASS_LESS: 1, PASS_EQUAL: 2, PASS_LEQUAL: 3, PASS_GREATER: 4, PASS_NOTEQUAL: 5, PASS_GEQUAL: 6, PASS_ALWAYS: 7, PASS_MAX: 8,
} as const
export type ShaderClass_DepthCompareType = (typeof ShaderClass_DepthCompareType)[keyof typeof ShaderClass_DepthCompareType]
export const ShaderClass_DepthMaskType = { DEPTH_WRITE_DISABLE: 0, DEPTH_WRITE_ENABLE: 1, DEPTH_WRITE_MAX: 2 } as const
export type ShaderClass_DepthMaskType = (typeof ShaderClass_DepthMaskType)[keyof typeof ShaderClass_DepthMaskType]
export const ShaderClass_ColorMaskType = { COLOR_WRITE_DISABLE: 0, COLOR_WRITE_ENABLE: 1, COLOR_WRITE_MAX: 2 } as const
export type ShaderClass_ColorMaskType = (typeof ShaderClass_ColorMaskType)[keyof typeof ShaderClass_ColorMaskType]
export const ShaderClass_DetailAlphaFuncType = { DETAILALPHA_DISABLE: 0, DETAILALPHA_DETAIL: 1, DETAILALPHA_SCALE: 2, DETAILALPHA_INVSCALE: 3, DETAILALPHA_MAX: 4 } as const
export type ShaderClass_DetailAlphaFuncType = (typeof ShaderClass_DetailAlphaFuncType)[keyof typeof ShaderClass_DetailAlphaFuncType]
export const ShaderClass_DetailColorFuncType = {
  DETAILCOLOR_DISABLE: 0, DETAILCOLOR_DETAIL: 1, DETAILCOLOR_SCALE: 2, DETAILCOLOR_INVSCALE: 3, DETAILCOLOR_ADD: 4, DETAILCOLOR_SUB: 5, DETAILCOLOR_SUBR: 6, DETAILCOLOR_BLEND: 7,
  DETAILCOLOR_DETAILBLEND: 8, DETAILCOLOR_ADDSIGNED: 9, DETAILCOLOR_ADDSIGNED2X: 10, DETAILCOLOR_SCALE2X: 11, DETAILCOLOR_MODALPHAADDCOLOR: 12, DETAILCOLOR_MAX: 13,
} as const
export type ShaderClass_DetailColorFuncType = (typeof ShaderClass_DetailColorFuncType)[keyof typeof ShaderClass_DetailColorFuncType]
export const ShaderClass_CullModeType = { CULL_MODE_DISABLE: 0, CULL_MODE_ENABLE: 1, CULL_MODE_MAX: 2 } as const
export type ShaderClass_CullModeType = (typeof ShaderClass_CullModeType)[keyof typeof ShaderClass_CullModeType]
export const ShaderClass_NPatchEnableType = { NPATCH_DISABLE: 0, NPATCH_ENABLE: 1, NPATCH_TYPE_MAX: 2 } as const
export type ShaderClass_NPatchEnableType = (typeof ShaderClass_NPatchEnableType)[keyof typeof ShaderClass_NPatchEnableType]
export const ShaderClass_DstBlendFuncType = {
  DSTBLEND_ZERO: 0, DSTBLEND_ONE: 1, DSTBLEND_SRC_COLOR: 2, DSTBLEND_ONE_MINUS_SRC_COLOR: 3, DSTBLEND_SRC_ALPHA: 4, DSTBLEND_ONE_MINUS_SRC_ALPHA: 5, DSTBLEND_MAX: 6,
} as const
export type ShaderClass_DstBlendFuncType = (typeof ShaderClass_DstBlendFuncType)[keyof typeof ShaderClass_DstBlendFuncType]
export const ShaderClass_FogFuncType = { FOG_DISABLE: 0, FOG_ENABLE: 1, FOG_SCALE_FRAGMENT: 2, FOG_WHITE: 3, FOG_MAX: 4 } as const
export type ShaderClass_FogFuncType = (typeof ShaderClass_FogFuncType)[keyof typeof ShaderClass_FogFuncType]
export const ShaderClass_PriGradientType = {
  GRADIENT_DISABLE: 0, GRADIENT_MODULATE: 1, GRADIENT_ADD: 2, GRADIENT_BUMPENVMAP: 3, GRADIENT_BUMPENVMAPLUMINANCE: 4, GRADIENT_MODULATE2X: 5, GRADIENT_MAX: 6,
} as const
export type ShaderClass_PriGradientType = (typeof ShaderClass_PriGradientType)[keyof typeof ShaderClass_PriGradientType]
export const ShaderClass_SecGradientType = { SECONDARY_GRADIENT_DISABLE: 0, SECONDARY_GRADIENT_ENABLE: 1, SECONDARY_GRADIENT_MAX: 2 } as const
export type ShaderClass_SecGradientType = (typeof ShaderClass_SecGradientType)[keyof typeof ShaderClass_SecGradientType]
export const ShaderClass_SrcBlendFuncType = { SRCBLEND_ZERO: 0, SRCBLEND_ONE: 1, SRCBLEND_SRC_ALPHA: 2, SRCBLEND_ONE_MINUS_SRC_ALPHA: 3, SRCBLEND_MAX: 4 } as const
export type ShaderClass_SrcBlendFuncType = (typeof ShaderClass_SrcBlendFuncType)[keyof typeof ShaderClass_SrcBlendFuncType]
export const ShaderClass_TexturingType = { TEXTURING_DISABLE: 0, TEXTURING_ENABLE: 1, TEXTURING_MAX: 2 } as const
export type ShaderClass_TexturingType = (typeof ShaderClass_TexturingType)[keyof typeof ShaderClass_TexturingType]
export const ShaderClass_StaticSortCategoryType = { SSCAT_OPAQUE: 0, SSCAT_ALPHA_TEST: 1, SSCAT_ADDITIVE: 2, SSCAT_SCREEN: 3, SSCAT_OTHER: 4 } as const
export type ShaderClass_StaticSortCategoryType = (typeof ShaderClass_StaticSortCategoryType)[keyof typeof ShaderClass_StaticSortCategoryType]

const { ALPHATEST_DISABLE, ALPHATEST_ENABLE } = ShaderClass_AlphaTestType
const { PASS_ALWAYS, PASS_LEQUAL } = ShaderClass_DepthCompareType
const { DEPTH_WRITE_DISABLE, DEPTH_WRITE_ENABLE } = ShaderClass_DepthMaskType
const { COLOR_WRITE_ENABLE } = ShaderClass_ColorMaskType
const { DETAILALPHA_DETAIL, DETAILALPHA_DISABLE, DETAILALPHA_INVSCALE, DETAILALPHA_SCALE } = ShaderClass_DetailAlphaFuncType
const {
  DETAILCOLOR_ADD, DETAILCOLOR_ADDSIGNED, DETAILCOLOR_ADDSIGNED2X, DETAILCOLOR_BLEND, DETAILCOLOR_DETAIL, DETAILCOLOR_DETAILBLEND, DETAILCOLOR_DISABLE, DETAILCOLOR_INVSCALE,
  DETAILCOLOR_MODALPHAADDCOLOR, DETAILCOLOR_SCALE, DETAILCOLOR_SCALE2X, DETAILCOLOR_SUB, DETAILCOLOR_SUBR,
} = ShaderClass_DetailColorFuncType
const { CULL_MODE_ENABLE } = ShaderClass_CullModeType
const { DSTBLEND_ONE, DSTBLEND_ONE_MINUS_SRC_ALPHA, DSTBLEND_ONE_MINUS_SRC_COLOR, DSTBLEND_SRC_ALPHA, DSTBLEND_SRC_COLOR, DSTBLEND_ZERO } = ShaderClass_DstBlendFuncType
const { FOG_DISABLE, FOG_ENABLE, FOG_SCALE_FRAGMENT, FOG_WHITE } = ShaderClass_FogFuncType
const { GRADIENT_ADD, GRADIENT_BUMPENVMAP, GRADIENT_BUMPENVMAPLUMINANCE, GRADIENT_DISABLE, GRADIENT_MODULATE, GRADIENT_MODULATE2X } = ShaderClass_PriGradientType
const { SECONDARY_GRADIENT_DISABLE } = ShaderClass_SecGradientType
const { SRCBLEND_ONE, SRCBLEND_ONE_MINUS_SRC_ALPHA, SRCBLEND_SRC_ALPHA, SRCBLEND_ZERO } = ShaderClass_SrcBlendFuncType
const { TEXTURING_DISABLE, TEXTURING_ENABLE } = ShaderClass_TexturingType
const { SSCAT_ADDITIVE, SSCAT_ALPHA_TEST, SSCAT_OPAQUE, SSCAT_OTHER, SSCAT_SCREEN } = ShaderClass_StaticSortCategoryType

export const SHADE_CNST = (
  depth_compare: number, depth_mask: number, color_mask: number, src_blend: number, dst_blend: number, fog: number, pri_grad: number, sec_grad: number, texture: number, alpha_test: number,
  cullmode: number, post_det_color: number, post_det_alpha: number,
): number =>
  depth_compare | (depth_mask << 3) | (color_mask << 4) | (dst_blend << 5) | (fog << 8) | (pri_grad << 10) | (sec_grad << 13) | (src_blend << 14) | (texture << 16) | (alpha_test << 18) |
  (cullmode << 19) | (post_det_color << 20) | (post_det_alpha << 24)

const MASK_DEPTHCOMPARE = 7 << 0
const MASK_DEPTHMASK = 1 << 3
const MASK_COLORMASK = 1 << 4
const MASK_DSTBLEND = 7 << 5
const MASK_FOG = 3 << 8
const MASK_PRIGRADIENT = 7 << 10
const MASK_SECGRADIENT = 1 << 13
const MASK_SRCBLEND = 3 << 14
const MASK_TEXTURING = 1 << 16
const MASK_NPATCHENABLE = 1 << 17
const MASK_ALPHATEST = 1 << 18
const MASK_CULLMODE = 1 << 19
const MASK_POSTDETAILCOLORFUNC = 15 << 20
const MASK_POSTDETAILALPHAFUNC = 7 << 24

/** By ShaderClass_SrcBlendFuncType. The last one is what the C++ has, not what its name says. */
const srcBlendLUT = [D3DBLEND_ZERO, D3DBLEND_ONE, D3DBLEND_SRCALPHA, D3DBLEND_DESTCOLOR]
/** By ShaderClass_DstBlendFuncType */
const dstBlendLUT = [D3DBLEND_ZERO, D3DBLEND_ONE, D3DBLEND_SRCCOLOR, D3DBLEND_INVSRCCOLOR, D3DBLEND_SRCALPHA, D3DBLEND_INVSRCALPHA]

const ShaderFile = { _PolygonCullMode: D3DCULL_CW as number }

/** None of the shaders for common cases has fog, a secondary gradient or a detail alpha. */
const preset = (
  depth_compare: number, depth_mask: number, src_blend: number, dst_blend: number, pri_grad: number, texture: number = TEXTURING_ENABLE, alpha_test: number = ALPHATEST_DISABLE,
  post_det_color: number = DETAILCOLOR_DISABLE,
): number => SHADE_CNST(
  depth_compare, depth_mask, COLOR_WRITE_ENABLE, src_blend, dst_blend, FOG_DISABLE, pri_grad, SECONDARY_GRADIENT_DISABLE, texture, alpha_test, CULL_MODE_ENABLE, post_det_color,
  DETAILALPHA_DISABLE,
)

export class ShaderClass {
  /** Texturing, zbuffer, primary gradient, no blending */
  static readonly _PresetOpaqueShader = new ShaderClass(preset(PASS_LEQUAL, DEPTH_WRITE_ENABLE, SRCBLEND_ONE, DSTBLEND_ZERO, GRADIENT_MODULATE))
  /** Texturing, zbuffer, primary gradient, additive blending */
  static readonly _PresetAdditiveShader = new ShaderClass(preset(PASS_LEQUAL, DEPTH_WRITE_DISABLE, SRCBLEND_ONE, DSTBLEND_ONE, GRADIENT_MODULATE))
  /** Texturing, zbuffer, primary gradient, additive blending, bumpenvmap */
  static readonly _PresetBumpenvmapShader = new ShaderClass(preset(PASS_LEQUAL, DEPTH_WRITE_DISABLE, SRCBLEND_ONE, DSTBLEND_ONE, GRADIENT_BUMPENVMAP, TEXTURING_ENABLE, ALPHATEST_DISABLE, DETAILCOLOR_ADD))
  /** Texturing, zbuffer, primary gradient, alpha blending */
  static readonly _PresetAlphaShader = new ShaderClass(preset(PASS_LEQUAL, DEPTH_WRITE_DISABLE, SRCBLEND_SRC_ALPHA, DSTBLEND_ONE_MINUS_SRC_ALPHA, GRADIENT_MODULATE))
  /** Texturing, zbuffer, primary gradient, multiplicative blending */
  static readonly _PresetMultiplicativeShader = new ShaderClass(preset(PASS_LEQUAL, DEPTH_WRITE_DISABLE, SRCBLEND_ZERO, DSTBLEND_SRC_COLOR, GRADIENT_MODULATE))
  /** Texturing, no zbuffer reading/writing, no gradients, no blending, no fogging - mostly for opaque 2D objects. */
  static readonly _PresetOpaque2DShader = new ShaderClass(preset(PASS_ALWAYS, DEPTH_WRITE_DISABLE, SRCBLEND_ONE, DSTBLEND_ZERO, GRADIENT_DISABLE))
  /** Texturing, default zbuffer reading, no zbuffer writing, no gradients, no blending, no fogging - mostly for opaque sprites */
  static readonly _PresetOpaqueSpriteShader = new ShaderClass(preset(PASS_LEQUAL, DEPTH_WRITE_DISABLE, SRCBLEND_ONE, DSTBLEND_ZERO, GRADIENT_DISABLE))
  /** Texturing, no zbuffer reading/writing, no gradients, additive blending, no fogging - mostly for additive 2D objects. */
  static readonly _PresetAdditive2DShader = new ShaderClass(preset(PASS_ALWAYS, DEPTH_WRITE_DISABLE, SRCBLEND_ONE, DSTBLEND_ONE, GRADIENT_DISABLE))
  /** Texturing, no zbuffer reading/writing, no gradients, alpha blending, no fogging - mostly for alpha-blended 2D objects. */
  static readonly _PresetAlpha2DShader = new ShaderClass(preset(PASS_ALWAYS, DEPTH_WRITE_DISABLE, SRCBLEND_SRC_ALPHA, DSTBLEND_ONE_MINUS_SRC_ALPHA, GRADIENT_DISABLE))
  /** Texturing, default zbuffer reading, no zbuffer writing, no gradients, additive blending, no fogging - mostly for use in additive sprite objects. */
  static readonly _PresetAdditiveSpriteShader = new ShaderClass(preset(PASS_LEQUAL, DEPTH_WRITE_DISABLE, SRCBLEND_ONE, DSTBLEND_ONE, GRADIENT_DISABLE))
  /** Texturing, default zbuffer reading, no zbuffer writing, no gradients, alpha blending, no fogging - mostly for use in alpha-blended sprite objects. */
  static readonly _PresetAlphaSpriteShader = new ShaderClass(preset(PASS_LEQUAL, DEPTH_WRITE_DISABLE, SRCBLEND_SRC_ALPHA, DSTBLEND_ONE_MINUS_SRC_ALPHA, GRADIENT_DISABLE))
  /** No texturing, default zbuffer reading/writing, primary gradient, no blending, no fogging - mostly for use in solid-colored opaque objects. */
  static readonly _PresetOpaqueSolidShader = new ShaderClass(preset(PASS_LEQUAL, DEPTH_WRITE_ENABLE, SRCBLEND_ONE, DSTBLEND_ZERO, GRADIENT_MODULATE, TEXTURING_DISABLE))
  /** No texturing, default zbuffer reading, no zbuffer writing, primary gradient, additive blending, no fogging - mostly for use in solid-colored additive objects. */
  static readonly _PresetAdditiveSolidShader = new ShaderClass(preset(PASS_LEQUAL, DEPTH_WRITE_DISABLE, SRCBLEND_ONE, DSTBLEND_ONE, GRADIENT_MODULATE, TEXTURING_DISABLE))
  /** No texturing, default zbuffer reading, no zbuffer writing, primary gradient, alpha blending, no fogging - mostly for use in solid-colored alpha-blended objects. */
  static readonly _PresetAlphaSolidShader = new ShaderClass(preset(PASS_LEQUAL, DEPTH_WRITE_DISABLE, SRCBLEND_SRC_ALPHA, DSTBLEND_ONE_MINUS_SRC_ALPHA, GRADIENT_MODULATE, TEXTURING_DISABLE))
  /** Texturing, no zbuffer reading/writing, no gradients, no blending, alpha testing, no fogging - mostly for "pure" alpha-tested 2D objects. */
  static readonly _PresetATest2DShader = new ShaderClass(preset(PASS_ALWAYS, DEPTH_WRITE_DISABLE, SRCBLEND_ONE, DSTBLEND_ZERO, GRADIENT_DISABLE, TEXTURING_ENABLE, ALPHATEST_ENABLE))
  /** Texturing, default zbuffer reading and writing, no gradients, no blending, alpha testing, no fogging - mostly for "pure" alpha-tested sprite objects. */
  static readonly _PresetATestSpriteShader = new ShaderClass(preset(PASS_LEQUAL, DEPTH_WRITE_ENABLE, SRCBLEND_ONE, DSTBLEND_ZERO, GRADIENT_DISABLE, TEXTURING_ENABLE, ALPHATEST_ENABLE))
  /** Texturing, no zbuffer reading/writing, no gradients, alpha blending AND alpha testing, no fogging - mostly for alpha-tested and blended 2D objects. */
  static readonly _PresetATestBlend2DShader = new ShaderClass(preset(PASS_ALWAYS, DEPTH_WRITE_DISABLE, SRCBLEND_SRC_ALPHA, DSTBLEND_ONE_MINUS_SRC_ALPHA, GRADIENT_DISABLE, TEXTURING_ENABLE, ALPHATEST_ENABLE))
  /** Texturing, default zbuffer reading and writing, no gradients, alpha blending AND alpha testing, no fogging - mostly for use in alpha-tested and blended sprite objects. */
  static readonly _PresetATestBlendSpriteShader = new ShaderClass(preset(PASS_LEQUAL, DEPTH_WRITE_ENABLE, SRCBLEND_SRC_ALPHA, DSTBLEND_ONE_MINUS_SRC_ALPHA, GRADIENT_DISABLE, TEXTURING_ENABLE, ALPHATEST_ENABLE))
  /** Texturing, no zbuffer reading/writing, no gradients, screen blending, no fogging - mostly for screen-blended 2D objects. */
  static readonly _PresetScreen2DShader = new ShaderClass(preset(PASS_ALWAYS, DEPTH_WRITE_DISABLE, SRCBLEND_ONE, DSTBLEND_ONE_MINUS_SRC_COLOR, GRADIENT_DISABLE))
  /** Texturing, default zbuffer reading, no zbuffer writing, no gradients, screen blending, no fogging - mostly for use in screen-blended sprite objects. */
  static readonly _PresetScreenSpriteShader = new ShaderClass(preset(PASS_LEQUAL, DEPTH_WRITE_DISABLE, SRCBLEND_ONE, DSTBLEND_ONE_MINUS_SRC_COLOR, GRADIENT_DISABLE))
  /** Texturing, no zbuffer reading/writing, no gradients, multiplicative blending, no fogging - mostly for multiplicatively blended 2D objects. */
  static readonly _PresetMultiplicative2DShader = new ShaderClass(preset(PASS_ALWAYS, DEPTH_WRITE_DISABLE, SRCBLEND_ZERO, DSTBLEND_SRC_COLOR, GRADIENT_DISABLE))
  /** Texturing, default zbuffer reading, no zbuffer writing, no gradients, multiplicative blending, no fogging - mostly for use in multiplicatively blended sprite objects. */
  static readonly _PresetMultiplicativeSpriteShader = new ShaderClass(preset(PASS_LEQUAL, DEPTH_WRITE_DISABLE, SRCBLEND_ZERO, DSTBLEND_SRC_COLOR, GRADIENT_DISABLE))

  static ShaderDirty = true
  static CurrentShader = 0

  ShaderBits: number

  constructor(s?: ShaderClass | number) {
    this.ShaderBits = 0
    if (s === undefined) this.Reset()
    else this.ShaderBits = typeof s === 'number' ? s : s.ShaderBits
  }
  set(s: ShaderClass): this {
    this.ShaderBits = s.ShaderBits
    return this
  }
  clone(): ShaderClass { return new ShaderClass(this.ShaderBits) }
  equals(s: ShaderClass): boolean { return this.ShaderBits === s.ShaderBits }
  notEquals(s: ShaderClass): boolean { return this.ShaderBits !== s.ShaderBits }
  Get_Bits(): number { return this.ShaderBits }

  Reset(): void {
    this.ShaderBits = SHADE_CNST(
      PASS_LEQUAL, DEPTH_WRITE_ENABLE, COLOR_WRITE_ENABLE, SRCBLEND_ONE, DSTBLEND_ZERO, FOG_DISABLE, GRADIENT_MODULATE, SECONDARY_GRADIENT_DISABLE, TEXTURING_DISABLE, ALPHATEST_DISABLE,
      CULL_MODE_ENABLE, DETAILCOLOR_DISABLE, DETAILALPHA_DISABLE,
    )
  }

  Uses_Alpha(): boolean {
    // check if alpha test is enabled
    if (this.Get_Alpha_Test() !== ALPHATEST_DISABLE) return true
    const dst = this.Get_Dst_Blend_Func()
    if (dst === DSTBLEND_SRC_ALPHA || dst === DSTBLEND_ONE_MINUS_SRC_ALPHA) return true
    const src = this.Get_Src_Blend_Func()
    return src === SRCBLEND_SRC_ALPHA || src === SRCBLEND_ONE_MINUS_SRC_ALPHA
  }
  Uses_Fog(): boolean { return this.Get_Fog_Func() !== FOG_DISABLE }
  Uses_Primary_Gradient(): boolean { return this.Get_Primary_Gradient() !== GRADIENT_DISABLE }
  Uses_Secondary_Gradient(): boolean { return this.Get_Secondary_Gradient() !== SECONDARY_GRADIENT_DISABLE }
  Uses_Texture(): boolean { return this.Get_Texturing() !== TEXTURING_DISABLE }
  Uses_Post_Detail_Texture(): boolean {
    if (this.Get_Texturing() === TEXTURING_DISABLE) return false
    return this.Get_Post_Detail_Color_Func() !== DETAILCOLOR_DISABLE || this.Get_Post_Detail_Alpha_Func() !== DETAILALPHA_DISABLE
  }

  Get_Depth_Compare(): number { return this.ShaderBits & MASK_DEPTHCOMPARE }
  Get_Depth_Mask(): number { return (this.ShaderBits & MASK_DEPTHMASK) >> 3 }
  Get_Color_Mask(): number { return (this.ShaderBits & MASK_COLORMASK) >> 4 }
  Get_Post_Detail_Alpha_Func(): number { return (this.ShaderBits & MASK_POSTDETAILALPHAFUNC) >> 24 }
  Get_Post_Detail_Color_Func(): number { return (this.ShaderBits & MASK_POSTDETAILCOLORFUNC) >> 20 }
  Get_Alpha_Test(): number { return (this.ShaderBits & MASK_ALPHATEST) >> 18 }
  Get_Cull_Mode(): number { return (this.ShaderBits & MASK_CULLMODE) >> 19 }
  Get_Dst_Blend_Func(): number { return (this.ShaderBits & MASK_DSTBLEND) >> 5 }
  Get_Fog_Func(): number { return (this.ShaderBits & MASK_FOG) >> 8 }
  Get_Primary_Gradient(): number { return (this.ShaderBits & MASK_PRIGRADIENT) >> 10 }
  Get_Secondary_Gradient(): number { return (this.ShaderBits & MASK_SECGRADIENT) >> 13 }
  Get_Src_Blend_Func(): number { return (this.ShaderBits & MASK_SRCBLEND) >> 14 }
  Get_Texturing(): number { return (this.ShaderBits & MASK_TEXTURING) >> 16 }
  Get_NPatch_Enable(): number { return (this.ShaderBits & MASK_NPATCHENABLE) >> 17 }

  Set_Depth_Compare(x: number): void { this.ShaderBits = (this.ShaderBits & ~MASK_DEPTHCOMPARE) | x }
  Set_Depth_Mask(x: number): void { this.ShaderBits = (this.ShaderBits & ~MASK_DEPTHMASK) | (x << 3) }
  Set_Color_Mask(x: number): void { this.ShaderBits = (this.ShaderBits & ~MASK_COLORMASK) | (x << 4) }
  Set_Post_Detail_Alpha_Func(x: number): void { this.ShaderBits = (this.ShaderBits & ~MASK_POSTDETAILALPHAFUNC) | (x << 24) }
  Set_Post_Detail_Color_Func(x: number): void { this.ShaderBits = (this.ShaderBits & ~MASK_POSTDETAILCOLORFUNC) | (x << 20) }
  Set_Alpha_Test(x: number): void { this.ShaderBits = (this.ShaderBits & ~MASK_ALPHATEST) | (x << 18) }
  Set_Cull_Mode(x: number): void { this.ShaderBits = (this.ShaderBits & ~MASK_CULLMODE) | (x << 19) }
  Set_Dst_Blend_Func(x: number): void { this.ShaderBits = (this.ShaderBits & ~MASK_DSTBLEND) | (x << 5) }
  Set_Fog_Func(x: number): void { this.ShaderBits = (this.ShaderBits & ~MASK_FOG) | (x << 8) }
  Set_Primary_Gradient(x: number): void { this.ShaderBits = (this.ShaderBits & ~MASK_PRIGRADIENT) | (x << 10) }
  Set_Secondary_Gradient(x: number): void { this.ShaderBits = (this.ShaderBits & ~MASK_SECGRADIENT) | (x << 13) }
  Set_Src_Blend_Func(x: number): void { this.ShaderBits = (this.ShaderBits & ~MASK_SRCBLEND) | (x << 14) }
  Set_Texturing(x: number): void { this.ShaderBits = (this.ShaderBits & ~MASK_TEXTURING) | (x << 16) }
  Set_NPatch_Enable(x: number): void { this.ShaderBits = (this.ShaderBits & ~MASK_NPATCHENABLE) | (x << 17) }

  Init_From_Material3(mat3: W3dMaterial3Struct): void {
    if (mat3.Attributes & W3DMATERIAL_USE_ALPHA) {
      this.Set_Depth_Mask(DEPTH_WRITE_DISABLE)
      this.Set_Dst_Blend_Func(DSTBLEND_ONE_MINUS_SRC_ALPHA)
      this.Set_Src_Blend_Func(SRCBLEND_SRC_ALPHA)
    }
  }

  /** Enables the fog mode that fits the source and destination blends of this shader. Others get no fog. */
  Enable_Fog(_source: string | null): void {
    const dst = this.Get_Dst_Blend_Func()
    switch (this.Get_Src_Blend_Func()) {
      case SRCBLEND_ZERO:
        if (dst === DSTBLEND_SRC_COLOR) this.Set_Fog_Func(FOG_WHITE)
        break
      case SRCBLEND_ONE:
        if (dst === DSTBLEND_ZERO) this.Set_Fog_Func(FOG_ENABLE) // Opaque.
        else if (dst === DSTBLEND_ONE || dst === DSTBLEND_ONE_MINUS_SRC_COLOR) this.Set_Fog_Func(FOG_SCALE_FRAGMENT) // Additive, and screen.
        break
      case SRCBLEND_SRC_ALPHA:
        if (dst === DSTBLEND_ONE_MINUS_SRC_ALPHA) this.Set_Fog_Func(FOG_ENABLE)
        break
      case SRCBLEND_ONE_MINUS_SRC_ALPHA:
        if (dst === DSTBLEND_SRC_ALPHA) this.Set_Fog_Func(FOG_ENABLE)
        break
    }
  }

  /** Apply the renderstates for this shader. Only DX8Wrapper calls this. */
  Apply(): void {
    const Caps = DX8Wrapper.Get_Current_Caps()
    const TextureOpCaps = Caps.Get_DX8_Caps().TextureOpCaps

    let diff = ShaderClass.ShaderDirty ? 0xffffffff | 0 : ShaderClass.CurrentShader ^ this.ShaderBits
    if (!diff) return

    ShaderClass.CurrentShader = this.ShaderBits
    ShaderClass.ShaderDirty = false

    // COLOR MASK
    if (diff & (MASK_COLORMASK | MASK_SRCBLEND | MASK_DSTBLEND | MASK_ALPHATEST)) {
      let sf: number = D3DBLEND_ZERO
      let df: number = D3DBLEND_ONE
      if (this.Get_Color_Mask() === COLOR_WRITE_ENABLE) {
        sf = srcBlendLUT[this.Get_Src_Blend_Func()]!
        df = dstBlendLUT[this.Get_Dst_Blend_Func()]!
      }

      const blendOn = sf !== D3DBLEND_ONE || df !== D3DBLEND_ZERO
      if (blendOn) {
        DX8Wrapper.Set_DX8_Render_State(D3DRS_SRCBLEND, sf)
        DX8Wrapper.Set_DX8_Render_State(D3DRS_DESTBLEND, df)
      }
      DX8Wrapper.Set_DX8_Render_State(D3DRS_ALPHABLENDENABLE, blendOn ? 1 : 0)

      const alphaTest = this.Get_Alpha_Test() === ALPHATEST_ENABLE
      if (alphaTest) {
        const alphareference = 0x60 // Alpha reference value that produces best results with mip-mapped textures.
        if (sf === D3DBLEND_INVSRCALPHA) {
          DX8Wrapper.Set_DX8_Render_State(D3DRS_ALPHAREF, 0xff - alphareference)
          DX8Wrapper.Set_DX8_Render_State(D3DRS_ALPHAFUNC, D3DCMP_LESSEQUAL)
        } else {
          DX8Wrapper.Set_DX8_Render_State(D3DRS_ALPHAREF, alphareference)
          DX8Wrapper.Set_DX8_Render_State(D3DRS_ALPHAFUNC, D3DCMP_GREATEREQUAL)
        }
      }
      DX8Wrapper.Set_DX8_Render_State(D3DRS_ALPHATESTENABLE, alphaTest ? 1 : 0)

      diff &= ~(MASK_COLORMASK | MASK_SRCBLEND | MASK_DSTBLEND | MASK_ALPHATEST)
      if (!diff) return
    }

    if (diff & MASK_FOG) {
      // Whenever fog is enabled or disabled, the entire shader is invalidated. This is why we can defer the "fog enabled" check inside the "fog settings changed" check.
      if (Caps.Is_Fog_Allowed() && DX8Wrapper.Get_Fog_Enable()) {
        const func = this.Get_Fog_Func()
        DX8Wrapper.Set_DX8_Render_State(D3DRS_FOGENABLE, func !== FOG_DISABLE ? 1 : 0)
        if (func !== FOG_DISABLE) {
          DX8Wrapper.Set_DX8_Render_State(D3DRS_FOGCOLOR, func === FOG_SCALE_FRAGMENT ? 0 : func === FOG_WHITE ? 0xffffff : DX8Wrapper.Get_Fog_Color())
        }
      } else DX8Wrapper.Set_DX8_Render_State(D3DRS_FOGENABLE, 0)

      diff &= ~MASK_FOG
      if (!diff) return
    }

    // Defaults
    let PricOp: number = D3DTOP_SELECTARG1
    let PricArg1: number = D3DTA_DIFFUSE
    let PricArg2: number = D3DTA_DIFFUSE

    let PriaOp: number = D3DTOP_SELECTARG1
    let PriaArg1: number = D3DTA_DIFFUSE
    let PriaArg2: number = D3DTA_DIFFUSE

    let SeccOp: number = D3DTOP_DISABLE
    let SeccArg1: number = D3DTA_TEXTURE
    let SeccArg2: number = D3DTA_CURRENT

    let SecaOp: number = D3DTOP_DISABLE
    const SecaArg1 = D3DTA_TEXTURE
    const SecaArg2 = D3DTA_CURRENT

    const pri_mask = MASK_PRIGRADIENT | MASK_TEXTURING
    const sec_mask = MASK_POSTDETAILALPHAFUNC | MASK_POSTDETAILCOLORFUNC | MASK_TEXTURING

    if (diff & pri_mask) {
      if (this.Get_Texturing() === TEXTURING_ENABLE) {
        // The texture and the light of the vertices
        PricArg1 = PriaArg1 = D3DTA_TEXTURE
        PriaOp = D3DTOP_MODULATE
        switch (this.Get_Primary_Gradient()) {
          case GRADIENT_DISABLE: // Decal
            PricOp = PriaOp = D3DTOP_SELECTARG1
            PricArg2 = PriaArg2 = D3DTA_CURRENT
            break
          default:
          case GRADIENT_MODULATE:
            PricOp = D3DTOP_MODULATE
            break
          case GRADIENT_ADD: // Modulate Alpha
            PricOp = TextureOpCaps & D3DTEXOPCAPS_ADD ? D3DTOP_ADD : D3DTOP_MODULATE
            break
          // Bump map is a hack currently as we only have two stages in use!
          case GRADIENT_BUMPENVMAP:
          case GRADIENT_BUMPENVMAPLUMINANCE: {
            const luminance = this.Get_Primary_Gradient() === GRADIENT_BUMPENVMAPLUMINANCE
            if (TextureOpCaps & (luminance ? D3DTEXOPCAPS_BUMPENVMAPLUMINANCE : D3DTEXOPCAPS_BUMPENVMAP)) {
              PricOp = luminance ? D3DTOP_BUMPENVMAPLUMINANCE : D3DTOP_BUMPENVMAP
              PriaOp = D3DTOP_DISABLE
              PriaArg2 = D3DTA_CURRENT
            } else {
              PricOp = PriaOp = D3DTOP_SELECTARG1
              PricArg1 = PriaArg1 = D3DTA_DIFFUSE
            }
            break
          }
          case GRADIENT_MODULATE2X: // Modulate Alpha
            PricOp = TextureOpCaps & D3DTOP_MODULATE2X ? D3DTOP_MODULATE2X : D3DTOP_MODULATE
            break
        }
      } else {
        PricArg1 = PriaArg1 = D3DTA_TEXTURE
        if (this.Get_Primary_Gradient() === GRADIENT_DISABLE) {
          PricOp = PriaOp = D3DTOP_DISABLE
          PricArg2 = PriaArg2 = D3DTA_CURRENT
        } else PricOp = PriaOp = D3DTOP_SELECTARG2
      }
    }

    if (diff & sec_mask && this.Get_Texturing() === TEXTURING_ENABLE) {
      // What the card cannot do is left disabled.
      switch (this.Get_Post_Detail_Color_Func()) {
        case DETAILCOLOR_DETAIL:
          if (TextureOpCaps & D3DTEXOPCAPS_SELECTARG1) SeccOp = D3DTOP_SELECTARG1
          break
        case DETAILCOLOR_SCALE:
          if (TextureOpCaps & D3DTEXOPCAPS_MODULATE) SeccOp = D3DTOP_MODULATE
          break
        case DETAILCOLOR_INVSCALE:
          if (TextureOpCaps & D3DTEXOPCAPS_ADDSMOOTH) SeccOp = D3DTOP_ADDSMOOTH
          else if (TextureOpCaps & D3DTEXOPCAPS_ADD) SeccOp = D3DTOP_ADD
          break
        case DETAILCOLOR_ADD:
          if (TextureOpCaps & D3DTEXOPCAPS_ADD) SeccOp = D3DTOP_ADD
          break
        case DETAILCOLOR_SUB:
          if (TextureOpCaps & D3DTEXOPCAPS_SUBTRACT) SeccOp = D3DTOP_SUBTRACT
          break
        case DETAILCOLOR_SUBR:
          if (TextureOpCaps & D3DTEXOPCAPS_SUBTRACT) {
            SeccOp = D3DTOP_SUBTRACT
            SeccArg1 = D3DTA_CURRENT
            SeccArg2 = D3DTA_TEXTURE
          }
          break
        case DETAILCOLOR_BLEND:
          if (TextureOpCaps & D3DTEXOPCAPS_BLENDTEXTUREALPHA) SeccOp = D3DTOP_BLENDTEXTUREALPHA
          break
        case DETAILCOLOR_DETAILBLEND:
          if (TextureOpCaps & D3DTEXOPCAPS_BLENDCURRENTALPHA) SeccOp = D3DTOP_BLENDCURRENTALPHA
          break
        case DETAILCOLOR_ADDSIGNED:
          if (TextureOpCaps & D3DTEXOPCAPS_ADDSIGNED) SeccOp = D3DTOP_ADDSIGNED
          else if (TextureOpCaps & D3DTEXOPCAPS_ADD) SeccOp = D3DTOP_ADD
          break
        case DETAILCOLOR_ADDSIGNED2X:
          if (TextureOpCaps & D3DTEXOPCAPS_ADDSIGNED2X) SeccOp = D3DTOP_ADDSIGNED2X
          else if (TextureOpCaps & D3DTEXOPCAPS_ADDSIGNED) SeccOp = D3DTOP_ADDSIGNED
          else if (TextureOpCaps & D3DTEXOPCAPS_ADD) SeccOp = D3DTOP_ADD
          break
        case DETAILCOLOR_SCALE2X:
          if (TextureOpCaps & D3DTEXOPCAPS_MODULATE2X) SeccOp = D3DTOP_MODULATE2X
          else if (TextureOpCaps & D3DTEXOPCAPS_MODULATE) SeccOp = D3DTOP_MODULATE
          break
        case DETAILCOLOR_MODALPHAADDCOLOR:
          if (Caps.Support_ModAlphaAddClr()) {
            SeccOp = D3DTOP_MODULATEALPHA_ADDCOLOR
            SeccArg1 = D3DTA_CURRENT
            SeccArg2 = D3DTA_TEXTURE
          } else if (TextureOpCaps & D3DTEXOPCAPS_ADD) SeccOp = D3DTOP_ADD
          break
      }

      switch (this.Get_Post_Detail_Alpha_Func()) {
        case DETAILALPHA_DETAIL:
          if (TextureOpCaps & D3DTEXOPCAPS_SELECTARG1) SecaOp = D3DTOP_SELECTARG1
          break
        case DETAILALPHA_SCALE:
          if (TextureOpCaps & D3DTEXOPCAPS_MODULATE) SecaOp = D3DTOP_MODULATE
          break
        case DETAILALPHA_INVSCALE:
          if (TextureOpCaps & D3DTEXOPCAPS_ADDSMOOTH) SecaOp = D3DTOP_ADDSMOOTH
          break
      }

      // if color is enabled and alpha is disabled set to pass alpha through
      if (SeccOp !== D3DTOP_DISABLE && SecaOp === D3DTOP_DISABLE) SecaOp = D3DTOP_SELECTARG2
      else if (SeccOp === D3DTOP_DISABLE && SecaOp !== D3DTOP_DISABLE) SeccOp = D3DTOP_SELECTARG2
    }

    // Apply the stage settings
    if (diff & pri_mask) {
      DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_COLOROP, PricOp)
      DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_COLORARG1, PricArg1)
      DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_COLORARG2, PricArg2)
      DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_ALPHAOP, PriaOp)
      DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_ALPHAARG1, PriaArg1)
      DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_ALPHAARG2, PriaArg2)
      diff &= ~MASK_PRIGRADIENT
    }
    if (diff & sec_mask) {
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_COLOROP, SeccOp)
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_COLORARG1, SeccArg1)
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_COLORARG2, SeccArg2)
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_ALPHAOP, SecaOp)
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_ALPHAARG1, SecaArg1)
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_ALPHAARG2, SecaArg2)
      diff &= ~(MASK_POSTDETAILCOLORFUNC | MASK_POSTDETAILALPHAFUNC | MASK_TEXTURING)
    }
    if (!diff) return

    DX8Wrapper.Set_DX8_Render_State(D3DRS_SPECULARENABLE, this.Get_Secondary_Gradient())
    // DEPTH COMPARE FUNCTION: D3DCMPFUNC counts from 1
    DX8Wrapper.Set_DX8_Render_State(D3DRS_ZFUNC, this.Get_Depth_Compare() + 1)
    // DEPTH MASK
    DX8Wrapper.Set_DX8_Render_State(D3DRS_ZWRITEENABLE, this.Get_Depth_Mask())
    // CULLMODE
    DX8Wrapper.Set_DX8_Render_State(D3DRS_CULLMODE, this.Get_Cull_Mode() ? ShaderFile._PolygonCullMode : D3DCULL_NONE)
    // Enable/disable alpha test
    DX8Wrapper.Set_DX8_Render_State(D3DRS_ALPHATESTENABLE, this.Get_Alpha_Test())
  }

  static Invalidate(): void { ShaderClass.ShaderDirty = true }

  /** Turns what counts as the back of all triangles. */
  static Invert_Backface_Culling(onoff: boolean): void {
    ShaderFile._PolygonCullMode = onoff ? D3DCULL_CCW : D3DCULL_CW
    ShaderClass.Invalidate()
  }
  static Is_Backface_Culling_Inverted(): boolean { return ShaderFile._PolygonCullMode === D3DCULL_CCW }

  /** Helper function for static sort system */
  Get_SS_Category(): ShaderClass_StaticSortCategoryType {
    const src = this.Get_Src_Blend_Func()
    const dst = this.Get_Dst_Blend_Func()
    if (this.Get_Alpha_Test() === ALPHATEST_DISABLE && dst === DSTBLEND_ZERO) return SSCAT_OPAQUE
    if (this.Get_Alpha_Test() === ALPHATEST_ENABLE) {
      if (dst === DSTBLEND_ZERO) return SSCAT_ALPHA_TEST
      if (src === SRCBLEND_SRC_ALPHA && dst === DSTBLEND_ONE_MINUS_SRC_ALPHA) return SSCAT_ALPHA_TEST
    }
    if (src === SRCBLEND_ONE && dst === DSTBLEND_ONE) return SSCAT_ADDITIVE
    if (src === SRCBLEND_ONE && dst === DSTBLEND_ONE_MINUS_SRC_COLOR) return SSCAT_SCREEN
    return SSCAT_OTHER
  }
  Guess_Sort_Level(): number {
    switch (this.Get_SS_Category()) {
      case SSCAT_OPAQUE:
      case SSCAT_ALPHA_TEST: return SORT_LEVEL_NONE
      case SSCAT_SCREEN: return SORT_LEVEL_BIN2
      case SSCAT_ADDITIVE: return SORT_LEVEL_BIN3
      default: return SORT_LEVEL_BIN1
    }
  }
}
