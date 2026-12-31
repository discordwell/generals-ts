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

// Translated to TypeScript and changed: bitmaphandler.cpp and bitmaphandler.h.
//
// Colours are the four bytes b, g, r, a of a number. Left out: hue shifts, which nothing asks for, and the smaller pictures of thumbnails.
// Pictures that are one pixel wide or high get their smaller ones as in the reference; the original leaves those undefined.

import { WW3DFormat } from '../formats/dds.ts'
import { Get_Bytes_Per_Pixel } from './all.ts'

const {
  WW3D_FORMAT_A1R5G5B5, WW3D_FORMAT_A4R4G4B4, WW3D_FORMAT_A8, WW3D_FORMAT_A8R8G8B8, WW3D_FORMAT_L6V5U5, WW3D_FORMAT_L8, WW3D_FORMAT_P8, WW3D_FORMAT_R3G3B2, WW3D_FORMAT_R5G6B5,
  WW3D_FORMAT_R8G8B8, WW3D_FORMAT_U8V8, WW3D_FORMAT_X8L8V8U8, WW3D_FORMAT_X8R8G8B8,
} = WW3DFormat

function Read_B8G8R8A8(src: Uint8Array, at: number, src_format: WW3DFormat, palette: Uint8Array | null, palette_bpp: number): number {
  switch (src_format) {
    case WW3D_FORMAT_A8R8G8B8:
    case WW3D_FORMAT_X8R8G8B8: return src[at]! | (src[at + 1]! << 8) | (src[at + 2]! << 16) | (src[at + 3]! << 24)
    case WW3D_FORMAT_R8G8B8: return src[at]! | (src[at + 1]! << 8) | (src[at + 2]! << 16) | 0xff000000
    case WW3D_FORMAT_A4R4G4B4: {
      const tmp = src[at]! | (src[at + 1]! << 8)
      return ((tmp & 0x000f) << 4) | ((tmp & 0x00f0) << 8) | ((tmp & 0x0f00) << 12) | ((tmp & 0xf000) << 16)
    }
    case WW3D_FORMAT_A1R5G5B5: {
      const tmp = src[at]! | (src[at + 1]! << 8)
      return (tmp & 0x8000 ? 0xff000000 : 0) | ((tmp & 0x7c00) << 9) | ((tmp & 0x03e0) << 6) | ((tmp & 0x001f) << 3)
    }
    case WW3D_FORMAT_R5G6B5: {
      const tmp = src[at]! | (src[at + 1]! << 8)
      return 0xff000000 | ((tmp & 0xf800) << 8) | ((tmp & 0x07e0) << 5) | ((tmp & 0x001f) << 3)
    }
    case WW3D_FORMAT_R3G3B2: {
      const tmp = src[at]!
      return 0xff000000 | ((tmp & 0xe0) << 16) | ((tmp & 0x1c) << 11) | ((tmp & 0x03) << 6)
    }
    case WW3D_FORMAT_L8: return 0xff000000 | (src[at]! * 0x010101)
    case WW3D_FORMAT_A8: return src[at]! << 24
    case WW3D_FORMAT_P8: {
      // The palette's bytes stand the other way round, as in the C++.
      const entry = palette_bpp * src[at]!
      if (palette_bpp === 4) return palette![entry + 3]! | (palette![entry + 2]! << 8) | (palette![entry + 1]! << 16) | (palette![entry]! << 24)
      if (palette_bpp === 3) return palette![entry + 2]! | (palette![entry + 1]! << 8) | (palette![entry]! << 16) | 0xff000000
      return 0
    }
  }
  return 0
}

/** CIE Req. 709: Y709 = 0.2125R + 0.7154G + 0.0721B. White stays white. */
const Luminance = (argb: number): number => ((argb & 0xff) * 0x1275 + ((argb >> 8) & 0xff) * 0xb725 + ((argb >> 16) & 0xff) * 0x3666) >>> 16

function Write_B8G8R8A8(dest: Uint8Array, at: number, dest_format: WW3DFormat, argb: number): void {
  let tmp: number
  switch (dest_format) {
    case WW3D_FORMAT_A8R8G8B8:
    case WW3D_FORMAT_X8R8G8B8:
      dest[at + 3] = argb >> 24
    case WW3D_FORMAT_R8G8B8:
      dest[at] = argb
      dest[at + 1] = argb >> 8
      dest[at + 2] = argb >> 16
      return
    case WW3D_FORMAT_A4R4G4B4:
      tmp = ((argb >> 16) & 0xf000) | ((argb >> 12) & 0x0f00) | ((argb >> 8) & 0x00f0) | ((argb >> 4) & 0x000f)
      break
    case WW3D_FORMAT_A1R5G5B5:
      tmp = (argb >>> 24 ? 0x8000 : 0) | ((argb >> 9) & 0x7c00) | ((argb >> 6) & 0x03e0) | ((argb >> 3) & 0x001f)
      break
    case WW3D_FORMAT_R5G6B5:
      tmp = ((argb >> 8) & 0xf800) | ((argb >> 5) & 0x07e0) | ((argb >> 3) & 0x001f)
      break
    case WW3D_FORMAT_R3G3B2:
      dest[at] = ((argb >> 16) & 0xe0) | ((argb >> 11) & 0x1c) | ((argb >> 6) & 0x03)
      return
    case WW3D_FORMAT_L8:
      dest[at] = Luminance(argb)
      return
    case WW3D_FORMAT_A8: // It is the blue one in the C++, too.
      dest[at] = argb
      return
    default: return
  }
  dest[at] = tmp
  dest[at + 1] = tmp >> 8
}

/** The mean of four colours, each cut off to six bits. */
const Combine_A8R8G8B8 = (bgra1: number, bgra2: number, bgra3: number, bgra4: number): number =>
  ((bgra1 >>> 2) & 0x3f3f3f3f) + ((bgra2 >>> 2) & 0x3f3f3f3f) + ((bgra3 >>> 2) & 0x3f3f3f3f) + ((bgra4 >>> 2) & 0x3f3f3f3f)

/** How much each pixel is lower than its neighbours */
function Copy_Bumpmap(
  dest: Uint8Array, dest_surface: number, width: number, height: number, dest_pitch: number, dest_format: WW3DFormat, src: Uint8Array, src_height: number, src_pitch: number,
  src_format: WW3DFormat,
): void {
  const src_bpp = Get_Bytes_Per_Pixel(src_format)
  const dest_bpp = Get_Bytes_Per_Pixel(dest_format)
  const luminance = (at: number): number => Luminance(Read_B8G8R8A8(src, at, src_format, null, 0))
  for (let y = 0; y < height; y++) {
    const next_line = y === src_height - 1 ? 0 : src_pitch // Don't go past the last line
    const prev_line = y === 0 ? 0 : src_pitch // Don't go before first line
    for (let x = 0; x < width; x++) {
      const at = y * src_pitch + x * src_bpp
      const v00 = luminance(at)
      const v01 = luminance(at + src_bpp)
      const vM1 = luminance(at - src_bpp)
      let iDu = vM1 - v01 // The delta-u bump value
      const iDv = luminance(at + next_line) - luminance(at - prev_line) // The delta-v bump value
      // If we are at valley, choose greater of 1st order diffs
      if (v00 < vM1 && v00 < v01) iDu = Math.max(vM1 - v00, v00 - v01)
      // The luminance bump value (land masses are less shiny)
      const uL = v00 > 1 ? 63 : 127

      const to = dest_surface + y * dest_pitch + x * dest_bpp
      if (dest_format === WW3D_FORMAT_L6V5U5) {
        const tmp = ((iDu >> 3) & 0x1f) | (((iDv >> 3) & 0x1f) << 5) | (((uL >> 2) & 0x3f) << 10)
        dest[to] = tmp
        dest[to + 1] = tmp >> 8
      } else {
        dest[to] = iDu
        dest[to + 1] = iDv
        if (dest_format === WW3D_FORMAT_X8L8V8U8) {
          dest[to + 2] = uL
          dest[to + 3] = 0
        }
      }
    }
  }
}

export class BitmapHandlerClass {
  /**
   * Copy image from source surface to destination surface with stretch and color space conversion if needed. If 'generate_mip_level' is set, process image in 2x2 blocks and generate
   * mipmap on top of the original source image while copying. dest_surface is the place in dest where the picture begins.
   */
  static Copy_Image(
    dest: Uint8Array, dest_surface: number, dest_width: number, dest_height: number, dest_pitch: number, dest_format: WW3DFormat, src: Uint8Array, src_width: number, src_height: number,
    src_pitch: number, src_format: WW3DFormat, src_palette: Uint8Array | null, src_palette_bpp: number, generate_mip_level: boolean,
  ): void {
    if (dest_format === WW3D_FORMAT_U8V8 || dest_format === WW3D_FORMAT_L6V5U5 || dest_format === WW3D_FORMAT_X8L8V8U8) {
      Copy_Bumpmap(dest, dest_surface, dest_width, dest_height, dest_pitch, dest_format, src, src_height, src_pitch, src_format)
      return
    }
    const dest_bpp = Get_Bytes_Per_Pixel(dest_format)
    const src_bpp = Get_Bytes_Per_Pixel(src_format)

    if (dest_width === src_width && dest_height === src_height && generate_mip_level) {
      // The way to the neighbours. A picture of one line or column has none on that side.
      const src_x = dest_width > 1 ? src_bpp : 0
      const src_y = dest_height > 1 ? src_pitch : 0
      const dest_x = dest_width > 1 ? dest_bpp : 0
      const dest_y = dest_height > 1 ? dest_pitch : 0
      for (let y = 0; y < dest_height; y += 2) {
        let to = dest_surface + y * dest_pitch
        let at = y * src_pitch
        let mip = (y >> 1) * src_pitch
        for (let x = 0; x < dest_width; x += 2, to += dest_bpp * 2, at += src_bpp * 2, mip += src_bpp) {
          const b8g8r8a8_00 = Read_B8G8R8A8(src, at, src_format, src_palette, src_palette_bpp)
          const b8g8r8a8_01 = Read_B8G8R8A8(src, at + src_x, src_format, src_palette, src_palette_bpp)
          const b8g8r8a8_10 = Read_B8G8R8A8(src, at + src_y, src_format, src_palette, src_palette_bpp)
          const b8g8r8a8_11 = Read_B8G8R8A8(src, at + src_x + src_y, src_format, src_palette, src_palette_bpp)
          Write_B8G8R8A8(dest, to, dest_format, b8g8r8a8_00)
          Write_B8G8R8A8(dest, to + dest_x, dest_format, b8g8r8a8_01)
          Write_B8G8R8A8(dest, to + dest_y, dest_format, b8g8r8a8_10)
          Write_B8G8R8A8(dest, to + dest_x + dest_y, dest_format, b8g8r8a8_11)
          Write_B8G8R8A8(src, mip, src_format, Combine_A8R8G8B8(b8g8r8a8_00, b8g8r8a8_01, b8g8r8a8_10, b8g8r8a8_11))
        }
      }
      return
    }

    // For now do only point-sampling
    for (let y = 0; y < dest_height; ++y) {
      const line = Math.trunc((y * src_height) / dest_height) * src_pitch
      let to = dest_surface + y * dest_pitch
      for (let x = 0; x < dest_width; ++x, to += dest_bpp) {
        const at = line + Math.trunc((x * src_width) / dest_width) * src_bpp
        if (dest_format === src_format) for (let i = 0; i < dest_bpp; ++i) dest[to + i] = src[at + i]!
        else Write_B8G8R8A8(dest, to, dest_format, Read_B8G8R8A8(src, at, src_format, src_palette, src_palette_bpp))
      }
    }
  }
}
