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

// Translated to TypeScript and changed: formconv.cpp and formconv.h, conversions between D3DFORMAT and WW3DFormat.

import {
  D3DFMT_A1R5G5B5, D3DFMT_A4L4, D3DFMT_A4R4G4B4, D3DFMT_A8, D3DFMT_A8L8, D3DFMT_A8P8, D3DFMT_A8R3G3B2, D3DFMT_A8R8G8B8, D3DFMT_D15S1, D3DFMT_D16, D3DFMT_D16_LOCKABLE,
  D3DFMT_D24S8, D3DFMT_D24X4S4, D3DFMT_D24X8, D3DFMT_D32, D3DFMT_DXT1, D3DFMT_DXT2, D3DFMT_DXT3, D3DFMT_DXT4, D3DFMT_DXT5, D3DFMT_L6V5U5, D3DFMT_L8, D3DFMT_P8, D3DFMT_R3G3B2,
  D3DFMT_R5G6B5, D3DFMT_R8G8B8, D3DFMT_UNKNOWN, D3DFMT_V8U8, D3DFMT_X1R5G5B5, D3DFMT_X4R4G4B4, D3DFMT_X8L8V8U8, D3DFMT_X8R8G8B8, type D3DFORMAT,
} from './d3d8.ts'
import type { WW3DFormat } from '../formats/dds.ts'

/** In the order of WW3DFormat */
const WW3DFormatToD3DFormatConversionArray = [
  D3DFMT_UNKNOWN, D3DFMT_R8G8B8, D3DFMT_A8R8G8B8, D3DFMT_X8R8G8B8, D3DFMT_R5G6B5, D3DFMT_X1R5G5B5, D3DFMT_A1R5G5B5, D3DFMT_A4R4G4B4, D3DFMT_R3G3B2, D3DFMT_A8, D3DFMT_A8R3G3B2,
  D3DFMT_X4R4G4B4, D3DFMT_A8P8, D3DFMT_P8, D3DFMT_L8, D3DFMT_A8L8, D3DFMT_A4L4, D3DFMT_V8U8, D3DFMT_L6V5U5, D3DFMT_X8L8V8U8, D3DFMT_DXT1, D3DFMT_DXT2, D3DFMT_DXT3, D3DFMT_DXT4,
  D3DFMT_DXT5,
]
/** In the order of WW3DZFormat */
const WW3DZFormatToD3DFormatConversionArray = [
  D3DFMT_UNKNOWN, D3DFMT_D16_LOCKABLE, D3DFMT_D32, D3DFMT_D15S1, D3DFMT_D24S8, D3DFMT_D16, D3DFMT_D24X8, D3DFMT_D24X4S4,
]

export const WW3DFormat_To_D3DFormat = (ww3d_format: WW3DFormat): D3DFORMAT => WW3DFormatToD3DFormatConversionArray[ww3d_format] ?? D3DFMT_UNKNOWN
/** WW3D_FORMAT_UNKNOWN if there is none */
export const D3DFormat_To_WW3DFormat = (d3d_format: D3DFORMAT): WW3DFormat => Math.max(WW3DFormatToD3DFormatConversionArray.indexOf(d3d_format), 0) as WW3DFormat
export const WW3DZFormat_To_D3DFormat = (ww3d_zformat: number): D3DFORMAT => WW3DZFormatToD3DFormatConversionArray[ww3d_zformat] ?? D3DFMT_UNKNOWN
/** WW3D_ZFORMAT_UNKNOWN if there is none */
export const D3DFormat_To_WW3DZFormat = (d3d_format: D3DFORMAT): number => Math.max(WW3DZFormatToD3DFormatConversionArray.indexOf(d3d_format), 0)
/** The arrays are there from the start. */
export function Init_D3D_To_WW3_Conversion(): void {}
