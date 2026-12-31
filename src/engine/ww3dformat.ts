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

// Translated to TypeScript and changed: ww3dformat.cpp and ww3dformat.h. The enum WW3DFormat is in src/formats/dds.ts. Left out: Get_WW3D_Format_Name and Get_WW3D_ZFormat_Name, which only a debug
// build asks for, and Vector4_to_Color and Color_to_Vector4, which nobody calls.

import { WW3DFormat } from '../formats/dds.ts'
import { DX8Wrapper, type Ref } from './all.ts'

export { WW3DFormat } from '../formats/dds.ts'

const {
  WW3D_FORMAT_UNKNOWN, WW3D_FORMAT_R8G8B8, WW3D_FORMAT_A8R8G8B8, WW3D_FORMAT_X8R8G8B8, WW3D_FORMAT_R5G6B5, WW3D_FORMAT_X1R5G5B5, WW3D_FORMAT_A1R5G5B5, WW3D_FORMAT_A4R4G4B4, WW3D_FORMAT_R3G3B2,
  WW3D_FORMAT_A8, WW3D_FORMAT_A8R3G3B2, WW3D_FORMAT_X4R4G4B4, WW3D_FORMAT_A8P8, WW3D_FORMAT_P8, WW3D_FORMAT_L8, WW3D_FORMAT_A8L8, WW3D_FORMAT_A4L4, WW3D_FORMAT_U8V8, WW3D_FORMAT_L6V5U5,
  WW3D_FORMAT_X8L8V8U8, WW3D_FORMAT_DXT1, WW3D_FORMAT_DXT2, WW3D_FORMAT_DXT3, WW3D_FORMAT_DXT4, WW3D_FORMAT_DXT5,
} = WW3DFormat

/** depth stencil buffer formats: D is depth, S stencil */
export const WW3DZFormat = {
  WW3D_ZFORMAT_UNKNOWN: 0, WW3D_ZFORMAT_D16_LOCKABLE: 1, WW3D_ZFORMAT_D32: 2, WW3D_ZFORMAT_D15S1: 3, WW3D_ZFORMAT_D24S8: 4, WW3D_ZFORMAT_D16: 5, WW3D_ZFORMAT_D24X8: 6, WW3D_ZFORMAT_D24X4S4: 7,
  WW3D_ZFORMAT_COUNT: 8,
} as const
export type WW3DZFormat = (typeof WW3DZFormat)[keyof typeof WW3DZFormat]

export function Has_Alpha(format: WW3DFormat): boolean {
  switch (format) {
    case WW3D_FORMAT_A8R8G8B8:
    case WW3D_FORMAT_A1R5G5B5:
    case WW3D_FORMAT_A4R4G4B4:
    case WW3D_FORMAT_A8:
    case WW3D_FORMAT_A8R3G3B2:
    case WW3D_FORMAT_A8P8:
    case WW3D_FORMAT_A8L8:
    case WW3D_FORMAT_A4L4:
    case WW3D_FORMAT_DXT2:
    case WW3D_FORMAT_DXT3:
    case WW3D_FORMAT_DXT4:
    case WW3D_FORMAT_DXT5: return true
    default: return false
  }
}

export function Alpha_Bits(format: WW3DFormat): number {
  switch (format) {
    case WW3D_FORMAT_A8R8G8B8:
    case WW3D_FORMAT_A8:
    case WW3D_FORMAT_A8R3G3B2:
    case WW3D_FORMAT_A8P8:
    case WW3D_FORMAT_A8L8: return 8
    case WW3D_FORMAT_A4R4G4B4:
    case WW3D_FORMAT_A4L4:
    case WW3D_FORMAT_DXT3:
    case WW3D_FORMAT_DXT4:
    case WW3D_FORMAT_DXT5: return 4
    case WW3D_FORMAT_A1R5G5B5:
    case WW3D_FORMAT_DXT2: return 1
    default: return 0
  }
}

/** What Get_WW3D_Format looks at in the head of a .tga file. */
export interface TargaHeader {
  readonly PixelDepth: number
  readonly ColorMapType: number
  readonly ImageType: number
}
const TGA_MONO = 3

/**
 * Define matching WW3D format based from Targa header.
 * dest_format: can be used as a destination (D3D surface) on current hardware, src_format: in the file, src_bpp: bytes per pixel in the source surface
 */
export function Get_WW3D_Format(dest_format: Ref<WW3DFormat>, src_format: Ref<WW3DFormat>, src_bpp: Ref<number>, targa: TargaHeader): void {
  Get_WW3D_Format_WW3DFormat_unsignedint_Targa(src_format, src_bpp, targa)
  const format = src_format.value === WW3D_FORMAT_P8 || src_format.value === WW3D_FORMAT_L8 ? WW3D_FORMAT_X8R8G8B8 : src_format.value
  dest_format.value = Get_Valid_Texture_Format(format, false) // No compressed destination format if reading from targa...
}

/** The same as above, but doesn't validate the device - only checks the source format. */
export function Get_WW3D_Format_WW3DFormat_unsignedint_Targa(src_format: Ref<WW3DFormat>, src_bpp: Ref<number>, targa: TargaHeader): void {
  // Guess the format from the TGA Header bits:
  const set = (format: WW3DFormat, bpp: number): void => {
    src_format.value = format
    src_bpp.value = bpp
  }
  switch (targa.PixelDepth) {
    case 32: return set(WW3D_FORMAT_A8R8G8B8, 4)
    case 24: return set(WW3D_FORMAT_R8G8B8, 3)
    case 16: return set(WW3D_FORMAT_A1R5G5B5, 2)
    case 8: return set(targa.ColorMapType === 1 ? WW3D_FORMAT_P8 : targa.ImageType === TGA_MONO ? WW3D_FORMAT_L8 : WW3D_FORMAT_A8, 1)
    default: return set(WW3D_FORMAT_UNKNOWN, 0)
  }
}

/**
 * Get valid texture format (on current hardware) that is closest to the given format (for instance, 32 bit ARGB8888 would return 16 bit ARGB4444 if the device doesn't support 32 bit textures).
 * Pass false to the second parameter if you don't wish to consider compressed textures on hardware that supports them.
 */
export function Get_Valid_Texture_Format(format: WW3DFormat, is_compression_allowed: boolean): WW3DFormat {
  const caps = DX8Wrapper.Get_Current_Caps()
  const compressed = format >= WW3D_FORMAT_DXT1 && format <= WW3D_FORMAT_DXT5
  if (!caps.Support_DXTC() || !is_compression_allowed) {
    // DXT1 has a bit for alpha, which the C++ loses here. As in the reference.
    if (compressed) format = WW3D_FORMAT_A8R8G8B8
  } else if (format === WW3D_FORMAT_DXT1) {
    // NVidia hack - switch to DXT2 is there is no DXT1 support (which is disabled on NVidia cards)
    if (!caps.Support_Texture_Format(WW3D_FORMAT_DXT1) && caps.Support_Texture_Format(WW3D_FORMAT_DXT2)) format = WW3D_FORMAT_DXT2
  } else if (compressed && !caps.Support_Texture_Format(format)) format = WW3D_FORMAT_A8R8G8B8

  if (format === WW3D_FORMAT_R8G8B8) format = WW3D_FORMAT_X8R8G8B8

  // if the texture bitdepth is 16, don't allow 32 bit textures. The screen has 32 always.
  if (DX8Wrapper.Get_Texture_Bitdepth() === 16) {
    if (format === WW3D_FORMAT_A8R8G8B8) return WW3D_FORMAT_A4R4G4B4
    if (format === WW3D_FORMAT_X8R8G8B8) return WW3D_FORMAT_R5G6B5
  }

  // Fallback if the hardware doesn't support the texture format, if still no luck, try non-alpha formats
  for (const other of [format, WW3D_FORMAT_A8R8G8B8, WW3D_FORMAT_A4R4G4B4, WW3D_FORMAT_X8R8G8B8]) if (caps.Support_Texture_Format(other)) return other
  return WW3D_FORMAT_R5G6B5
}

export function Get_Bytes_Per_Pixel(format: WW3DFormat): number {
  switch (format) {
    case WW3D_FORMAT_X8R8G8B8:
    case WW3D_FORMAT_X8L8V8U8:
    case WW3D_FORMAT_A8R8G8B8: return 4
    case WW3D_FORMAT_R8G8B8: return 3
    case WW3D_FORMAT_A1R5G5B5:
    case WW3D_FORMAT_A4R4G4B4:
    case WW3D_FORMAT_U8V8:
    case WW3D_FORMAT_L6V5U5:
    case WW3D_FORMAT_R5G6B5: return 2
    case WW3D_FORMAT_R3G3B2:
    case WW3D_FORMAT_L8:
    case WW3D_FORMAT_A8:
    case WW3D_FORMAT_P8: return 1
    default: return 0
  }
}

export const Get_Num_Depth_Bits = (zformat: WW3DZFormat): number => [0, 16, 32, 15, 24, 16, 24, 24][zformat]!
export const Get_Num_Stencil_Bits = (zformat: WW3DZFormat): number => [0, 0, 0, 1, 8, 0, 0, 4][zformat]!
