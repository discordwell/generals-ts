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

// Translated to TypeScript and changed: texturefilter.cpp and texturefilter.h.

import {
  D3DPTFILTERCAPS_MAGFANISOTROPIC, D3DPTFILTERCAPS_MAGFLINEAR, D3DPTFILTERCAPS_MINFANISOTROPIC, D3DPTFILTERCAPS_MINFLINEAR, D3DPTFILTERCAPS_MIPFLINEAR, D3DTADDRESS_CLAMP,
  D3DTADDRESS_WRAP, D3DTEXF_ANISOTROPIC, D3DTEXF_LINEAR, D3DTEXF_NONE, D3DTEXF_POINT, D3DTSS_ADDRESSU, D3DTSS_ADDRESSV, D3DTSS_MAGFILTER, D3DTSS_MAXANISOTROPY, D3DTSS_MINFILTER,
  D3DTSS_MIPFILTER,
} from './d3d8.ts'
import { DX8Wrapper, MAX_TEXTURE_STAGES } from './all.ts'

/** How many smaller pictures, with the whole one. 0 stands for all. */
export const MipCountType = {
  MIP_LEVELS_ALL: 0, MIP_LEVELS_1: 1, MIP_LEVELS_2: 2, MIP_LEVELS_3: 3, MIP_LEVELS_4: 4, MIP_LEVELS_5: 5, MIP_LEVELS_6: 6, MIP_LEVELS_7: 7, MIP_LEVELS_8: 8, MIP_LEVELS_10: 9,
  MIP_LEVELS_11: 10, MIP_LEVELS_12: 11, MIP_LEVELS_MAX: 12,
} as const
export type MipCountType = (typeof MipCountType)[keyof typeof MipCountType]
export const { MIP_LEVELS_ALL, MIP_LEVELS_1, MIP_LEVELS_2, MIP_LEVELS_3, MIP_LEVELS_4 } = MipCountType

export const TextureFilterClass_FilterType = { FILTER_TYPE_NONE: 0, FILTER_TYPE_FAST: 1, FILTER_TYPE_BEST: 2, FILTER_TYPE_DEFAULT: 3, FILTER_TYPE_COUNT: 4 } as const
export type TextureFilterClass_FilterType = (typeof TextureFilterClass_FilterType)[keyof typeof TextureFilterClass_FilterType]
export const TextureFilterClass_TextureFilterMode = { TEXTURE_FILTER_BILINEAR: 0, TEXTURE_FILTER_TRILINEAR: 1, TEXTURE_FILTER_ANISOTROPIC: 2 } as const
export type TextureFilterClass_TextureFilterMode = (typeof TextureFilterClass_TextureFilterMode)[keyof typeof TextureFilterClass_TextureFilterMode]
export const TextureFilterClass_TxtAddrMode = { TEXTURE_ADDRESS_REPEAT: 0, TEXTURE_ADDRESS_CLAMP: 1 } as const
export type TextureFilterClass_TxtAddrMode = (typeof TextureFilterClass_TxtAddrMode)[keyof typeof TextureFilterClass_TxtAddrMode]
export const {
  FILTER_TYPE_NONE: TextureFilterClass_FILTER_TYPE_NONE, FILTER_TYPE_FAST: TextureFilterClass_FILTER_TYPE_FAST, FILTER_TYPE_BEST: TextureFilterClass_FILTER_TYPE_BEST,
  FILTER_TYPE_DEFAULT: TextureFilterClass_FILTER_TYPE_DEFAULT,
} = TextureFilterClass_FilterType
export const { TEXTURE_ADDRESS_REPEAT: TextureFilterClass_TEXTURE_ADDRESS_REPEAT, TEXTURE_ADDRESS_CLAMP: TextureFilterClass_TEXTURE_ADDRESS_CLAMP } = TextureFilterClass_TxtAddrMode

const { FILTER_TYPE_NONE, FILTER_TYPE_FAST, FILTER_TYPE_BEST, FILTER_TYPE_DEFAULT } = TextureFilterClass_FilterType
const { TEXTURE_FILTER_TRILINEAR, TEXTURE_FILTER_ANISOTROPIC } = TextureFilterClass_TextureFilterMode
const { TEXTURE_ADDRESS_REPEAT } = TextureFilterClass_TxtAddrMode

/** What Direct3D is told, by the stage and the FilterType. _Init_Filters fills them. */
const _MinTextureFilters: number[][] = []
const _MagTextureFilters: number[][] = []
const _MipMapFilters: number[][] = []

export class TextureFilterClass {
  // State not contained in the Direct3D texture object:
  private TextureMinFilter: number = FILTER_TYPE_DEFAULT
  private TextureMagFilter: number = FILTER_TYPE_DEFAULT
  private MipMapFilter: number
  private UAddressMode: number = TEXTURE_ADDRESS_REPEAT
  private VAddressMode: number = TEXTURE_ADDRESS_REPEAT

  constructor(mip_level_count: number = MIP_LEVELS_1) { this.MipMapFilter = mip_level_count !== MIP_LEVELS_1 ? FILTER_TYPE_DEFAULT : FILTER_TYPE_NONE }

  Apply(stage: number): void {
    DX8Wrapper.Set_DX8_Texture_Stage_State(stage, D3DTSS_MINFILTER, _MinTextureFilters[stage]![this.TextureMinFilter]!)
    DX8Wrapper.Set_DX8_Texture_Stage_State(stage, D3DTSS_MAGFILTER, _MagTextureFilters[stage]![this.TextureMagFilter]!)
    DX8Wrapper.Set_DX8_Texture_Stage_State(stage, D3DTSS_MIPFILTER, _MipMapFilters[stage]![this.MipMapFilter]!)
    DX8Wrapper.Set_DX8_Texture_Stage_State(stage, D3DTSS_ADDRESSU, this.UAddressMode === TEXTURE_ADDRESS_REPEAT ? D3DTADDRESS_WRAP : D3DTADDRESS_CLAMP)
    DX8Wrapper.Set_DX8_Texture_Stage_State(stage, D3DTSS_ADDRESSV, this.VAddressMode === TEXTURE_ADDRESS_REPEAT ? D3DTADDRESS_WRAP : D3DTADDRESS_CLAMP)
  }

  Get_Min_Filter(): number { return this.TextureMinFilter }
  Get_Mag_Filter(): number { return this.TextureMagFilter }
  Get_Mip_Mapping(): number { return this.MipMapFilter }
  Set_Min_Filter(filter: number): void { this.TextureMinFilter = filter }
  Set_Mag_Filter(filter: number): void { this.TextureMagFilter = filter }
  Set_Mip_Mapping(mipmap: number): void { this.MipMapFilter = mipmap }
  Get_U_Addr_Mode(): number { return this.UAddressMode }
  Get_V_Addr_Mode(): number { return this.VAddressMode }
  Set_U_Addr_Mode(mode: number): void { this.UAddressMode = mode }
  Set_V_Addr_Mode(mode: number): void { this.VAddressMode = mode }

  /** This needs to be called after device has been created */
  static _Init_Filters(filter_type: number): void {
    const { TextureFilterCaps } = DX8Wrapper.Get_Current_Caps().Get_DX8_Caps()
    // Set anisotropic filtering only if requested and available
    const anisotropic = filter_type === TEXTURE_FILTER_ANISOTROPIC
    const min = anisotropic && TextureFilterCaps & D3DPTFILTERCAPS_MINFANISOTROPIC ? D3DTEXF_ANISOTROPIC : TextureFilterCaps & D3DPTFILTERCAPS_MINFLINEAR ? D3DTEXF_LINEAR : D3DTEXF_POINT
    const mag = anisotropic && TextureFilterCaps & D3DPTFILTERCAPS_MAGFANISOTROPIC ? D3DTEXF_ANISOTROPIC : TextureFilterCaps & D3DPTFILTERCAPS_MAGFLINEAR ? D3DTEXF_LINEAR : D3DTEXF_POINT
    // Set linear mip filter only if requested trilinear or anisotropic, and linear available
    const mip = (anisotropic || filter_type === TEXTURE_FILTER_TRILINEAR) && TextureFilterCaps & D3DPTFILTERCAPS_MIPFLINEAR ? D3DTEXF_LINEAR : D3DTEXF_POINT

    for (let i = 0; i < MAX_TEXTURE_STAGES; ++i) {
      // For stages above zero, set best filter to the same as the stage zero, except if anisotropic
      const best_min = i > 0 && min === D3DTEXF_ANISOTROPIC ? D3DTEXF_LINEAR : min
      const best_mag = i > 0 && mag === D3DTEXF_ANISOTROPIC ? D3DTEXF_LINEAR : mag
      // In the order of FilterType. Set default to best. The level of best filter mode is controlled by the input parameter.
      _MinTextureFilters[i] = [D3DTEXF_POINT, D3DTEXF_LINEAR, best_min, best_min]
      _MagTextureFilters[i] = [D3DTEXF_POINT, D3DTEXF_LINEAR, best_mag, best_mag]
      _MipMapFilters[i] = [D3DTEXF_NONE, D3DTEXF_POINT, mip, mip]
      DX8Wrapper.Set_DX8_Texture_Stage_State(i, D3DTSS_MAXANISOTROPY, 2)
    }
  }
  static _Set_Default_Min_Filter(filter: number): void { for (const stage of _MinTextureFilters) stage[FILTER_TYPE_DEFAULT] = stage[filter]! }
  static _Set_Default_Mag_Filter(filter: number): void { for (const stage of _MagTextureFilters) stage[FILTER_TYPE_DEFAULT] = stage[filter]! }
  static _Set_Default_Mip_Filter(filter: number): void { for (const stage of _MipMapFilters) stage[FILTER_TYPE_DEFAULT] = stage[filter]! }
}
