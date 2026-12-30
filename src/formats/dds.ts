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

// Translated to TypeScript and changed: ddsfile.h, ddsfile.cpp and the enum of ww3dformat.h. Sizes of levels are computed as in the reference.
// In place of a name, the constructor takes the bytes of the file, or null where there is no such file. The C++ changes the last three letters
// of the name to "dds" before it looks for it.
// Left out: the hue shift, which nothing in the game sets; the copy from DXT1 to DXT2 for old cards; the copy to a surface of Direct3D; Get_Pixel
// and Get_Date_Time, which nothing needs; the copy of volume textures, which does nothing in the C++ either; Copy_CubeMap_Level_To_Surface, since
// the reference draws no cube maps.

import { Untranslated } from '../engine/ref.ts'

export const WW3DFormat = {
  WW3D_FORMAT_UNKNOWN: 0,
  WW3D_FORMAT_R8G8B8: 1,
  WW3D_FORMAT_A8R8G8B8: 2,
  WW3D_FORMAT_X8R8G8B8: 3,
  WW3D_FORMAT_R5G6B5: 4,
  WW3D_FORMAT_X1R5G5B5: 5,
  WW3D_FORMAT_A1R5G5B5: 6,
  WW3D_FORMAT_A4R4G4B4: 7,
  WW3D_FORMAT_R3G3B2: 8,
  WW3D_FORMAT_A8: 9,
  WW3D_FORMAT_A8R3G3B2: 10,
  WW3D_FORMAT_X4R4G4B4: 11,
  WW3D_FORMAT_A8P8: 12,
  WW3D_FORMAT_P8: 13,
  WW3D_FORMAT_L8: 14,
  WW3D_FORMAT_A8L8: 15,
  WW3D_FORMAT_A4L4: 16,
  WW3D_FORMAT_U8V8: 17,
  WW3D_FORMAT_L6V5U5: 18,
  WW3D_FORMAT_X8L8V8U8: 19,
  WW3D_FORMAT_DXT1: 20,
  WW3D_FORMAT_DXT2: 21,
  WW3D_FORMAT_DXT3: 22,
  WW3D_FORMAT_DXT4: 23,
  WW3D_FORMAT_DXT5: 24,
  WW3D_FORMAT_COUNT: 25,
} as const
export type WW3DFormat = (typeof WW3DFormat)[keyof typeof WW3DFormat]

export const DDSType = {
  DDS_TEXTURE: 0,
  DDS_CUBEMAP: 1,
  DDS_VOLUME: 2,
} as const
export type DDSType = (typeof DDSType)[keyof typeof DDSType]

const { WW3D_FORMAT_UNKNOWN, WW3D_FORMAT_A8R8G8B8, WW3D_FORMAT_X8R8G8B8, WW3D_FORMAT_DXT1, WW3D_FORMAT_DXT2, WW3D_FORMAT_DXT3, WW3D_FORMAT_DXT4, WW3D_FORMAT_DXT5 } = WW3DFormat

const DDSCAPS2_CUBEMAP = 0x00000200
const DDSCAPS2_VOLUME = 0x00200000

/** What is needed of LegacyDDSURFACEDESC2, which stands in the file after the four letters `DDS `. */
const SIZEOF_LegacyDDSURFACEDESC2 = 124

/** The compressed formats. For other files the C++ draws nothing. Bare numbers of D3DFORMAT, which it would know here, stand in no file. */
function D3DFormat_To_WW3DFormat(FourCC: string): WW3DFormat {
  switch (FourCC) {
    case 'DXT1': return WW3D_FORMAT_DXT1
    case 'DXT2': return WW3D_FORMAT_DXT2
    case 'DXT3': return WW3D_FORMAT_DXT3
    case 'DXT4': return WW3D_FORMAT_DXT4
    case 'DXT5': return WW3D_FORMAT_DXT5
    default: return WW3D_FORMAT_UNKNOWN
  }
}

/** The constructor reads the header, Load the blocks. They stay compressed, and nothing is copied out of the file. */
export class DDSFileClass {
  private Width = 0
  private Height = 0
  private Depth = 0
  private FullWidth = 0
  private FullHeight = 0
  private FullDepth = 0
  private MipLevels = 0
  private ReductionFactor: number
  private DDSMemory: Uint8Array | null = null
  private Format: WW3DFormat = WW3D_FORMAT_UNKNOWN
  private Type: DDSType = DDSType.DDS_TEXTURE
  private LevelSizes: number[] | null = null
  private LevelOffsets: number[] | null = null
  private CubeFaceSize = 0
  private SurfaceDesc = { Size: 0, Height: 0, Width: 0, Depth: 0, MipMapCount: 0 }
  private file: Uint8Array | null

  constructor(file: Uint8Array | null, reduction_factor: number) {
    this.ReductionFactor = reduction_factor
    this.file = file
    if (file === null || file.length < 4 + SIZEOF_LegacyDDSURFACEDESC2) return

    // Now, we read DDSURFACEDESC2 defining the compressed data
    const desc = new DataView(file.buffer, file.byteOffset + 4, SIZEOF_LegacyDDSURFACEDESC2)
    this.SurfaceDesc = {
      Size: desc.getUint32(0, true),
      Height: desc.getUint32(8, true),
      Width: desc.getUint32(12, true),
      Depth: desc.getUint32(20, true),
      MipMapCount: desc.getUint32(24, true),
    }
    const FourCC = String.fromCharCode(...file.subarray(4 + 80, 4 + 84))
    const Caps2 = desc.getUint32(108, true)
    // Verify the structure size matches the read size
    if (this.SurfaceDesc.Size !== SIZEOF_LegacyDDSURFACEDESC2) return

    this.Format = D3DFormat_To_WW3DFormat(FourCC)

    this.MipLevels = this.SurfaceDesc.MipMapCount
    if (this.MipLevels === 0) this.MipLevels = 1

    if (this.ReductionFactor >= this.MipLevels) this.ReductionFactor = this.MipLevels - 1
    this.MipLevels -= this.ReductionFactor

    // Drop the two lowest miplevels!
    if (this.MipLevels > 2) this.MipLevels -= 2
    else this.MipLevels = 1

    // check texture type, normal, cube or volume
    if (Caps2 & DDSCAPS2_CUBEMAP) this.Type = DDSType.DDS_CUBEMAP
    else if (Caps2 & DDSCAPS2_VOLUME) this.Type = DDSType.DDS_VOLUME

    this.FullWidth = this.SurfaceDesc.Width
    this.FullHeight = this.SurfaceDesc.Height
    this.FullDepth = this.SurfaceDesc.Depth
    this.Width = this.SurfaceDesc.Width >>> this.ReductionFactor
    this.Height = this.SurfaceDesc.Height >>> this.ReductionFactor
    this.Depth = this.SurfaceDesc.Depth

    let level_offset = 0
    this.LevelSizes = []
    this.LevelOffsets = []
    for (let level = 0; level < this.MipLevels; ++level) {
      const level_size = this.Calculate_Level_Size(this.ReductionFactor + level)
      this.LevelSizes[level] = level_size
      this.LevelOffsets[level] = level_offset
      level_offset += level_size
    }

    if (this.Type === DDSType.DDS_CUBEMAP) {
      for (let level = 0; level < this.MipLevels; ++level) this.CubeFaceSize += this.LevelSizes[level]!

      // this accounts for dropping 2 lowest mip levels
      // Right for DXT1 without reduction and with three or more levels left. Otherwise the C++ looks for the second face at a wrong place, too.
      if (this.MipLevels > 2) this.CubeFaceSize += 16
    }
  }

  Get_Width(level: number): number {
    const width = this.Width >>> level
    return width < 4 ? 4 : width
  }

  Get_Height(level: number): number {
    const height = this.Height >>> level
    return height < 4 ? 4 : height
  }

  Get_Depth(level: number): number {
    const depth = this.Depth >>> level
    return depth < 4 ? 4 : depth
  }

  /** Of level 0 of the texture that is not reduced. */
  Get_Full_Width(): number {
    return this.FullWidth
  }

  Get_Full_Height(): number {
    return this.FullHeight
  }

  Get_Full_Depth(): number {
    return this.FullDepth
  }

  /** The two smallest levels of the file are never counted. */
  Get_Mip_Level_Count(): number {
    return this.MipLevels
  }

  Get_Format(): WW3DFormat {
    return this.Format
  }

  Get_Type(): DDSType {
    return this.Type
  }

  Is_Available(): boolean {
    return this.LevelSizes !== null
  }

  /** The blocks of one level, for compressedTexImage2D or decodeDXT. */
  Get_Memory_Pointer(level: number): Uint8Array {
    return this.Get_CubeMap_Memory_Pointer(0, level)
  }

  Get_CubeMap_Memory_Pointer(face: number, level: number): Uint8Array {
    const at = this.CubeFaceSize * face + this.LevelOffsets![level]!
    return this.DDSMemory!.subarray(at, at + this.LevelSizes![level]!)
  }

  Get_Level_Size(level: number): number {
    return this.LevelSizes![level]!
  }

  // For some reason DX-Tex tool doesn't fill the surface size field, so we need to calculate it...
  private static Calculate_DXTC_Surface_Size(width: number, height: number, format: WW3DFormat): number {
    const level_size = Math.max((width + 3) >>> 2, 1) * Math.max((height + 3) >>> 2, 1)
    switch (format) {
      case WW3D_FORMAT_DXT1: return level_size * 8
      case WW3D_FORMAT_DXT2:
      case WW3D_FORMAT_DXT3:
      case WW3D_FORMAT_DXT4:
      case WW3D_FORMAT_DXT5: return level_size * 16
    }
    return level_size
  }

  /** Of a level of the file, counted without the reduction. The C++ has these lines twice, in the constructor and in Load. */
  private Calculate_Level_Size(level: number): number {
    const { Width, Height, Depth } = this.SurfaceDesc
    const half = (size: number): number => size && Math.max(size >>> level, 1)
    const level_size = DDSFileClass.Calculate_DXTC_Surface_Size(half(Width), half(Height), this.Format)
    return this.Type === DDSType.DDS_VOLUME ? level_size * half(Depth) : level_size
  }

  Load(): boolean {
    if (this.DDSMemory) return false
    if (!this.LevelSizes || !this.LevelOffsets) return false

    // Data size is file size minus the header and info block
    const file = this.file!
    const header_size = this.SurfaceDesc.Size + 4
    if (file.length === header_size) return false

    // Skip mip levels if reduction factor is not zero
    let skipped_offset = 0
    for (let i = 0; i < this.ReductionFactor; ++i) skipped_offset += this.Calculate_Level_Size(i)

    // A file that ends before the first level gives no memory, and yet true, as in the C++. Copy_Level_To_Surface then does nothing.
    if (file.length > header_size + skipped_offset) this.DDSMemory = file.subarray(header_size + skipped_offset)
    return true
  }

  /**
   * Copies one level to a surface of the same size: its blocks for the same format, else pixels of 32 bits, blue first.
   * A surface of another size is left as it is.
   */
  Copy_Level_To_Surface(level: number, dest_format: WW3DFormat, dest_width: number, dest_height: number, dest_surface: Uint8Array, dest_pitch: number): void {
    if (!this.DDSMemory) return
    if (dest_width !== this.Get_Width(level) || dest_height !== this.Get_Height(level)) return

    // If the format is a match just copy the contents
    if (dest_format === this.Format) dest_surface.set(this.Get_Memory_Pointer(level))
    else {
      // Copy 4x4 block at a time
      for (let y = 0; y < dest_height; y += 4) {
        for (let x = 0; x < dest_width; x += 4) this.Get_4x4_Block(dest_surface, y * dest_pitch + x * 4, dest_pitch, dest_format, level, x, y)
      }
    }
  }

  /**
   * Uncompresses one block as the game does it for a card without compressed textures. Its colours are darker than those of a card, which
   * decodeDXT gives, and for DXT2, DXT3 and DXT4 it writes nothing. True if the block contained alpha.
   */
  Get_4x4_Block(dest: Uint8Array, dest_ptr: number, dest_pitch: number, dest_format: WW3DFormat, level: number, source_x: number, source_y: number): boolean {
    if (dest_format !== WW3D_FORMAT_A8R8G8B8 && dest_format !== WW3D_FORMAT_X8R8G8B8) throw new Untranslated('BitmapHandlerClass::Write_B8G8R8A8')
    if (this.Format !== WW3D_FORMAT_DXT1 && this.Format !== WW3D_FORMAT_DXT5) return false

    const blocks_per_row = Math.max((this.Get_Width(level) + 3) >>> 2, 1)
    const block = (source_x >>> 2) + (source_y >>> 2) * blocks_per_row
    const memory = this.Get_Memory_Pointer(level)
    const dxt1 = this.Format === WW3D_FORMAT_DXT1
    const alpha_block = block * 16
    const color_block = dxt1 ? block * 8 : alpha_block + 8

    const col0 = RGB565_To_ARGB8888(memory[color_block]! | (memory[color_block + 1]! << 8))
    const col1 = RGB565_To_ARGB8888(memory[color_block + 2]! | (memory[color_block + 3]! << 8))
    const cols = [col0, col1]
    if (!dxt1 || col0 > col1) cols.push(Combine_Colors(col1, col0, 85), Combine_Colors(col0, col1, 85))
    else cols.push(Combine_Colors(col1, col0, 128), 0)

    let alphas: number[] = []
    if (!dxt1) {
      const a0 = memory[alpha_block]!
      const a1 = memory[alpha_block + 1]!
      // 8-alpha or 6-alpha block?
      alphas = a0 > a1 ? [a0, a1] : [a0, a1, 0, 0, 0, 0, 0, 255]
      if (a0 > a1) for (let i = 1; i < 7; ++i) alphas[i + 1] = Math.trunc(((7 - i) * a0 + i * a1 + 3) / 7)
      else for (let i = 1; i < 5; ++i) alphas[i + 1] = Math.trunc(((5 - i) * a0 + i * a1 + 2) / 5)
    }

    let contains_alpha = 0xff
    for (let y = 0; y < 4; ++y) {
      let line = memory[color_block + 4 + y]!
      // Three bits for each pixel, and three bytes for two lines.
      const three = alpha_block + 2 + (y >> 1) * 3
      let indices = dxt1 ? 0 : (memory[three]! | (memory[three + 1]! << 8) | (memory[three + 2]! << 16)) >> ((y & 1) * 12)
      for (let x = 0; x < 4; ++x) {
        const alpha_value = dxt1 ? (line & 3) === 3 && col0 <= col1 ? 0 : 255 : alphas[indices & 7]!
        contains_alpha &= alpha_value
        const color = cols[line & 3]!
        const at = dest_ptr + y * dest_pitch + x * 4
        dest[at] = color
        dest[at + 1] = color >> 8
        dest[at + 2] = color >> 16
        dest[at + 3] = alpha_value
        line >>= 2
        indices >>= 3
      }
    }
    return contains_alpha !== 0xff
  }
}

function RGB565_To_ARGB8888(rgb: number): number {
  return ((rgb & 0x001f) << 3) | ((rgb & 0x07e0) << 5) | ((rgb & 0xf800) << 8)
}

function Combine_Colors(col1: number, col2: number, rel: number): number {
  const R_B_MASK = 0x00ff00ff
  const G_MASK = 0x0000ff00
  const rel2 = 255 - rel
  const r_b = (((col1 & R_B_MASK) * rel + (col2 & R_B_MASK) * rel2) >>> 8) & R_B_MASK
  const g = (((col1 & G_MASK) * rel + (col2 & G_MASK) * rel2) >>> 8) & G_MASK
  return r_b | g
}

/**
 * The constant of WEBGL_compressed_texture_s3tc with which WebGL takes these blocks as they are, or 0. Then, without that extension, and for a
 * picture whose sides are no multiples of 4, decodeDXT unpacks them. DXT2 and DXT4 are 0: their colours are multiplied with alpha.
 */
export function toCompressedGfxFormat(format: WW3DFormat): number {
  switch (format) {
    case WW3D_FORMAT_DXT1: return 0x83f1 // COMPRESSED_RGBA_S3TC_DXT1_EXT
    case WW3D_FORMAT_DXT3: return 0x83f2 // COMPRESSED_RGBA_S3TC_DXT3_EXT
    case WW3D_FORMAT_DXT5: return 0x83f3 // COMPRESSED_RGBA_S3TC_DXT5_EXT
    default: return 0
  }
}

/** From the reference's D3D8FormatUtils.cpp, where it stands in for a card without compressed textures. Gives bytes in the order red, green, blue, alpha. */
export function decodeDXT(source: Uint8Array, width: number, height: number, format: WW3DFormat): Uint8Array {
  const dxt1 = format === WW3D_FORMAT_DXT1
  const four_bits = format === WW3D_FORMAT_DXT2 || format === WW3D_FORMAT_DXT3
  const premultiplied = format === WW3D_FORMAT_DXT2 || format === WW3D_FORMAT_DXT4
  if (!dxt1 && !four_bits && !premultiplied && format !== WW3D_FORMAT_DXT5) return new Uint8Array(0)

  const rgba = new Uint8Array(width * height * 4)
  const blockBytes = dxt1 ? 8 : 16
  const blocksWide = Math.max(1, (width + 3) >>> 2)
  const blocksHigh = Math.max(1, (height + 3) >>> 2)
  // Uint8Array cuts off what stands behind the point, as the division in the C++ does.
  const colors = new Uint8Array(4 * 4)
  const values = new Uint8Array(8)
  for (let blockY = 0; blockY < blocksHigh; ++blockY) {
    for (let blockX = 0; blockX < blocksWide; ++blockX) {
      const block = (blockY * blocksWide + blockX) * blockBytes
      const colorBlock = dxt1 ? block : block + 8
      const first = source[colorBlock]! | (source[colorBlock + 1]! << 8)
      const second = source[colorBlock + 2]! | (source[colorBlock + 3]! << 8)
      decode565(first, colors, 0)
      decode565(second, colors, 4)
      const opaque = first > second || !dxt1
      for (let channel = 0; channel < 3; ++channel) {
        const a = colors[channel]!
        const b = colors[4 + channel]!
        colors[8 + channel] = opaque ? (2 * a + b) / 3 : (a + b) / 2
        colors[12 + channel] = opaque ? (a + 2 * b) / 3 : 0
      }
      colors[11] = 255
      colors[15] = opaque ? 255 : 0

      if (!dxt1 && !four_bits) {
        const a = (values[0] = source[block]!)
        const b = (values[1] = source[block + 1]!)
        if (a > b) for (let i = 1; i <= 6; ++i) values[i + 1] = ((7 - i) * a + i * b) / 7
        else {
          for (let i = 1; i <= 4; ++i) values[i + 1] = ((5 - i) * a + i * b) / 5
          values[6] = 0
          values[7] = 255
        }
      }

      for (let y = 0; y < 4; ++y) {
        if (blockY * 4 + y >= height) break
        let line = source[colorBlock + 4 + y]!
        // The alphas of this line: four bits for each pixel, or three, where three bytes hold two lines.
        const three = block + 2 + (y >> 1) * 3
        let alphas = 0
        if (four_bits) alphas = source[block + y * 2]! | (source[block + y * 2 + 1]! << 8)
        else if (!dxt1) alphas = (source[three]! | (source[three + 1]! << 8) | (source[three + 2]! << 16)) >> ((y & 1) * 12)
        for (let x = 0; x < 4; ++x, line >>= 2, alphas >>= four_bits ? 4 : 3) {
          if (blockX * 4 + x >= width) break
          const color = (line & 3) * 4
          const alpha = dxt1 ? colors[color + 3]! : four_bits ? (alphas & 15) * 17 : values[alphas & 7]!
          const at = ((blockY * 4 + y) * width + blockX * 4 + x) * 4
          for (let c = 0; c < 3; ++c) {
            const value = colors[color + c]!
            rgba[at + c] = premultiplied && alpha > 0 && alpha < 255 ? Math.min((value * 255 + (alpha >> 1)) / alpha, 255) : value
          }
          rgba[at + 3] = alpha
        }
      }
    }
  }
  return rgba
}

function decode565(value: number, rgba: Uint8Array, at: number): void {
  rgba[at] = (((value >> 11) & 31) * 255) / 31
  rgba[at + 1] = (((value >> 5) & 63) * 255) / 63
  rgba[at + 2] = ((value & 31) * 255) / 31
  rgba[at + 3] = 255
}
