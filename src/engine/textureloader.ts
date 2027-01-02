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

// Translated to TypeScript and changed: textureloader.cpp and textureloader.h.
//
// Everything is loaded at once, as in the original without thumbnails: its thread and the queues for it would have nothing to do. Left out with them: thumbnails, and textures of cubes and
// volumes, and Load_Surface_Immediate, which only Font3D asks for. A file is read once and not twice.

import { RTS } from './basetype.ts'
import { D3D8, D3DLOCKED_RECT, D3DPOOL_MANAGED, type IDirect3DTexture8 } from './d3d8.ts'
import {
  BitmapHandlerClass, DX8Wrapper, DX8_ErrorCode, FileFactoryFile, G, Get_Bytes_Per_Pixel, Get_Valid_Texture_Format, Get_WW3D_Format, MissingTexture, WW3D, type TextureClass,
} from './all.ts'
import { type Ref, ref } from './ref.ts'
import { MIP_LEVELS_1, MIP_LEVELS_ALL } from './texturefilter.ts'
import { DDSFileClass, WW3DFormat } from '../formats/dds.ts'
import { TGAF_IMAGE, TGAIDF_YORIGIN, Targa } from '../formats/tga.ts'

const {
  WW3D_FORMAT_A1R5G5B5, WW3D_FORMAT_A4R4G4B4, WW3D_FORMAT_A8R8G8B8, WW3D_FORMAT_L8, WW3D_FORMAT_P8, WW3D_FORMAT_R5G6B5, WW3D_FORMAT_UNKNOWN,
} = WW3DFormat

/** null if there is no such file */
function Read_File(filename: string): Uint8Array | null {
  const file = FileFactoryFile._TheFileFactory!.Get_File(filename)
  if (!file) return null
  let bytes: Uint8Array | null = null
  if (file.Is_Available() && file.Open()) bytes = file.Read_All()
  FileFactoryFile._TheFileFactory!.Return_File(file)
  return bytes
}

/** The name could be given in .tga or .dds format, so ensure we're opening .dds... */
const Dds_Name = (filename: string): string => `${filename.slice(0, -3)}dds`

/** The picture of a .tga file, upside down compared to the file, as DX8 uses it. Formats that have no smaller pictures, and other sizes, are converted to 32 bits. */
class Targa_Image {
  declare surface: Uint8Array
  declare format: WW3DFormat
  declare width: number
  declare height: number
  declare bpp: number

  private constructor(targa: Targa, format: WW3DFormat, bpp: number) {
    this.surface = targa.GetImage()!
    this.format = format
    this.width = targa.Header.Width
    this.height = targa.Header.Height
    this.bpp = bpp
  }
  /** Of this size, whatever that of the file is. null if the file cannot be read. */
  static Load(file: Uint8Array | null, width: number, height: number): Targa_Image | null {
    const targa = new Targa()
    if (targa.Open(file)) return null
    // DX8 uses image upside down compared to TGA
    targa.Header.ImageDescriptor ^= TGAIDF_YORIGIN
    const format = ref<WW3DFormat>(WW3D_FORMAT_UNKNOWN)
    const bpp = ref(0)
    Get_WW3D_Format(ref<WW3DFormat>(WW3D_FORMAT_UNKNOWN), format, bpp, targa.Header)
    if (format.value === WW3D_FORMAT_UNKNOWN) return null
    const palette = new Uint8Array(256 * 4)
    targa.SetPalette(palette)
    if (targa.Load(file, TGAF_IMAGE, false)) return null

    const image = new Targa_Image(targa, format.value, bpp.value)
    switch (image.format) {
      case WW3D_FORMAT_A1R5G5B5:
      case WW3D_FORMAT_R5G6B5:
      case WW3D_FORMAT_A4R4G4B4:
      case WW3D_FORMAT_P8:
      case WW3D_FORMAT_L8:
        break
      default:
        if (image.width === width && image.height === height) return image
    }
    const converted_surface = new Uint8Array(width * height * 4)
    BitmapHandlerClass.Copy_Image(
      converted_surface, 0, width, height, width * 4, WW3D_FORMAT_A8R8G8B8, image.surface, image.width, image.height, image.width * image.bpp, image.format, palette,
      targa.Header.CMapDepth >> 3, false,
    )
    image.surface = converted_surface
    image.format = WW3D_FORMAT_A8R8G8B8
    image.width = width
    image.height = height
    image.bpp = Get_Bytes_Per_Pixel(image.format)
    return image
  }
}

/** Which size a packed picture gets, and how many of its largest levels are left out for it. */
export function Fit_Compressed(orig_w: number, orig_h: number, orig_mip_count: number): { width: number; height: number; skipped: number } {
  // Destination size will be the next power of two square from the larger width and height...
  Validated_Texture_Size(orig_w, orig_h)
  // If the size doesn't match, try and see if texture reduction would help... (mainly for cases where loaded texture is larger than hardware limit)
  if (width.value !== orig_w || height.value !== orig_h) {
    // The first game takes the next smaller level, whatever its shape. In Zero Hour what is longer than eight times its width has nothing in it, so there the stream of a hacker has a wider picture.
    if (RTS.GENERALS && orig_mip_count > 1) return { width: orig_w, height: orig_h, skipped: 1 }
    for (let i = 1; i < orig_mip_count; ++i) {
      const w = Math.max(orig_w >> i, 4)
      const h = Math.max(orig_h >> i, 4)
      Validated_Texture_Size(w, h)
      if (width.value === w && height.value === h) break
      Validated_Texture_Size(orig_w, orig_h)
    }
  }
  return { width: width.value, height: height.value, skipped: 0 }
}

/** Figure out correct reduction: as often as asked for, while both sides are longer than the shortest that is allowed, and leave the lowest level. */
function Get_Reduction(width: number, height: number, mip_count: number): number {
  const reqReduction = Math.min(WW3D.Get_Texture_Reduction(), mip_count - 1)
  const minDim = WW3D.Get_Texture_Min_Dimension()
  let curReduction = 0
  while (curReduction < reqReduction && width > minDim && height > minDim) {
    width >>= 1
    height >>= 1
    curReduction++
  }
  return curReduction
}

/** Loads one texture from its file: a .dds file, or if there is none, a .tga file. */
class TextureLoadTaskClass {
  private declare readonly Texture: TextureClass
  private D3DTexture: IDirect3DTexture8 | null = null
  private declare Format: WW3DFormat
  private Width = 0
  private Height = 0
  private declare MipLevelCount: number
  private Reduction = 0
  private readonly LockedSurface: D3DLOCKED_RECT[] = []
  /** What Begin_Load has read of it, for Load */
  private File: Uint8Array | null = null
  private Compressed = false

  constructor(tc: TextureClass) {
    this.Texture = tc
    this.Format = tc.Get_Texture_Format()
    this.MipLevelCount = tc.MipLevelCount
  }

  Finish_Load(): void {
    if (this.Begin_Load()) {
      this.Load()
      this.End_Load()
    } else this.Apply_Missing_Texture()
  }

  private Begin_Load(): boolean {
    // if allowed, begin a compressed load
    this.Compressed = this.Texture.Is_Compression_Allowed() && this.Begin_Compressed_Load()
    // otherwise, begin an uncompressed load
    if (!this.Compressed && !this.Begin_Uncompressed_Load()) return false
    if (!this.D3DTexture) return false
    // lock surfaces in preparation for copy
    this.Lock_Surfaces()
    return true
  }
  private Load(): void {
    if (!this.Compressed || !this.Load_Compressed_Mipmap()) this.Load_Uncompressed_Mipmap()
  }
  private End_Load(): void {
    this.Unlock_Surfaces()
    D3D8.Shows?.(this.D3DTexture!, this.File!, 0, G.TheMappedImageCollection?.placesIn(this.Texture.Get_Texture_Name()))
    TextureLoader.loaded += this.File!.length
    // The pixels are let go. Textures that take the colour of a player are read once more.
    if (this.Texture.Is_Reducible()) this.D3DTexture!.PreLoad()
    this.Apply()
  }
  private Apply_Missing_Texture(): void {
    this.D3DTexture = MissingTexture._Get_Missing_Texture()
    this.Apply()
  }
  private Apply(): void {
    this.Texture.Apply_New_Surface(this.D3DTexture!, true)
    this.D3DTexture!.Release()
  }

  private Set_Reduction(reduction: number, orig_mip_count: number): void {
    const { MipLevelCount } = this.Texture
    this.Reduction = reduction
    if (!this.Texture.Is_Reducible() || MipLevelCount === MIP_LEVELS_1) this.Reduction = 0 // app doesn't want this texture to ever be reduced.
    // Make sure we don't reduce below the level requested by the app
    else if (MipLevelCount !== MIP_LEVELS_ALL && MipLevelCount - this.Reduction < 1) this.Reduction = MipLevelCount - 1
    // Another sanity check
    if (this.Reduction >= orig_mip_count) this.Reduction = 0 // should not be possible to get here, but check just in case.
  }

  private Begin_Compressed_Load(): boolean {
    this.File = Read_File(Dds_Name(this.Texture.Get_Full_Path()))
    const dds_file = new DDSFileClass(this.File, 0)
    if (!dds_file.Is_Available()) return false
    const orig_w = dds_file.Get_Width(0)
    const orig_h = dds_file.Get_Height(0)
    const orig_mip_count = dds_file.Get_Mip_Level_Count()

    const fit = Fit_Compressed(orig_w, orig_h, orig_mip_count)
    this.Width = fit.width
    this.Height = fit.height
    this.Format = Get_Valid_Texture_Format(dds_file.Get_Format(), this.Texture.Is_Compression_Allowed())
    this.Set_Reduction(Get_Reduction(orig_w, orig_h, orig_mip_count), orig_mip_count)
    this.Reduction += fit.skipped

    // If texture wants all mip levels, take as many as the file contains (not necessarily all)
    // Otherwise take as many mip levels as the texture wants, not to exceed the count in file...
    let mip_level_count = Math.max((this.MipLevelCount === MIP_LEVELS_ALL ? orig_mip_count : Math.min(this.MipLevelCount, orig_mip_count)) - this.Reduction, 1)

    // Once more, verify that the mip level count is correct (in case it was changed here it might not match the size...well actually it doesn't have to match but it can't be bigger than the size)
    // The reference's repair: the original counts from the size before the reduction, and has a last level then that nobody fills.
    const reducedWidth = this.Width >> this.Reduction
    const reducedHeight = this.Height >> this.Reduction
    let max_mip_level_count = 1
    for (let w = 4, h = 4; w < reducedWidth && h < reducedHeight; w += w, h += h) max_mip_level_count++
    mip_level_count = Math.min(mip_level_count, max_mip_level_count)

    this.D3DTexture = DX8Wrapper._Create_DX8_Texture(reducedWidth, reducedHeight, this.Format, mip_level_count, D3DPOOL_MANAGED)
    return true
  }

  private Begin_Uncompressed_Load(): boolean {
    this.File = Read_File(this.Texture.Get_Full_Path())
    const targa = new Targa()
    if (targa.Open(this.File)) return false
    const { Width, Height } = targa.Header
    const dest_format = ref<WW3DFormat>(WW3D_FORMAT_UNKNOWN)
    Get_WW3D_Format(dest_format, ref<WW3DFormat>(WW3D_FORMAT_UNKNOWN), ref(0), targa.Header)

    // Figure out how many mip levels this texture will occupy
    let orig_mip_count = 0
    for (let i = Width, j = Height; i > 0 && j > 0; i >>= 1, j >>= 1) orig_mip_count++

    // Destination size will be the next power of two square from the larger width and height...
    Validated_Texture_Size(Width, Height)
    this.Width = width.value
    this.Height = height.value
    this.Set_Reduction(Get_Reduction(Width, Height, orig_mip_count), orig_mip_count)

    this.Format = this.Format === WW3D_FORMAT_UNKNOWN ? dest_format.value : Get_Valid_Texture_Format(this.Format, false)

    let reducedMipCount = this.MipLevelCount
    if (reducedMipCount !== MIP_LEVELS_ALL) reducedMipCount -= this.Reduction
    this.D3DTexture = DX8Wrapper._Create_DX8_Texture(this.Width >> this.Reduction, this.Height >> this.Reduction, this.Format, reducedMipCount, D3DPOOL_MANAGED)
    return true
  }

  private Lock_Surfaces(): void {
    this.MipLevelCount = this.D3DTexture!.GetLevelCount()
    for (let i = 0; i < this.MipLevelCount; ++i) DX8_ErrorCode(this.D3DTexture!.LockRect(i, (this.LockedSurface[i] = new D3DLOCKED_RECT()), null, 0))
  }
  private Unlock_Surfaces(): void {
    for (let i = 0; i < this.MipLevelCount; ++i) DX8_ErrorCode(this.D3DTexture!.UnlockRect(i))
  }

  private Load_Compressed_Mipmap(): boolean {
    const dds_file = new DDSFileClass(this.File, this.Reduction)
    // if we can't load from file, indicate error.
    if (!dds_file.Is_Available() || !dds_file.Load()) return false
    for (let level = 0; level < this.MipLevelCount; ++level) {
      const { u8, offset, Pitch } = this.LockedSurface[level]!
      dds_file.Copy_Level_To_Surface(level, this.Format, this.Width >> (this.Reduction + level), this.Height >> (this.Reduction + level), offset ? u8.subarray(offset) : u8, Pitch)
    }
    return true
  }

  private Load_Uncompressed_Mipmap(): boolean {
    const image = Targa_Image.Load(this.Compressed ? Read_File(this.Texture.Get_Full_Path()) : this.File, this.Width, this.Height)
    if (!image) return false
    const src_pitch = image.width * image.bpp
    let { width, height } = image
    const next = (): void => {
      width = Math.max(width >> 1, 1)
      height = Math.max(height >> 1, 1)
    }
    // Each copy leaves the next smaller picture in image.surface. Those that will be dropped in the final texture go into memory that nobody looks at.
    if (this.Reduction) {
      const destination_surface = new Uint8Array(width * height * 4)
      for (let level = 0; level < this.Reduction; ++level) {
        BitmapHandlerClass.Copy_Image(destination_surface, 0, width, height, width * 4, this.Format, image.surface, width, height, src_pitch, image.format, null, 0, true)
        next()
      }
    }
    for (let level = 0; level < this.MipLevelCount; ++level) {
      const { u8, offset, Pitch } = this.LockedSurface[level]!
      BitmapHandlerClass.Copy_Image(u8, offset, width, height, Pitch, this.Format, image.surface, width, height, src_pitch, image.format, null, 0, true)
      next()
    }
    return true
  }
}

const width = ref(0)
const height = ref(0)
const depth = ref(1)
/** Validate_Texture_Size into width and height */
function Validated_Texture_Size(w: number, h: number): void {
  width.value = w
  height.value = h
  depth.value = 1
  TextureLoader.Validate_Texture_Size(width, height, depth)
}

const Power_Of_Two = (size: number, max: number): number => {
  let poweroftwo = 1
  while (poweroftwo < size) poweroftwo *= 2
  return Math.min(poweroftwo, max)
}

export class TextureLoader {
  /** Not in the C++: bytes of the files of all textures since W3DDisplay has set it back. */
  static loaded = 0

  /** Modify given texture size to nearest valid size on current hardware. */
  static Validate_Texture_Size(width: Ref<number>, height: Ref<number>, depth: Ref<number>): void {
    const { MaxTextureWidth, MaxTextureHeight, MaxVolumeExtent } = DX8Wrapper.Get_Current_Caps().Get_DX8_Caps()
    width.value = Power_Of_Two(width.value, MaxTextureWidth)
    height.value = Power_Of_Two(height.value, MaxTextureHeight)
    depth.value = Power_Of_Two(depth.value, MaxVolumeExtent)
    while (width.value / height.value > 8) height.value *= 2
    while (height.value / width.value > 8) width.value *= 2
  }

  /** Loads the texture now if it is not there. Without a screen nothing is loaded. */
  static Request_Foreground_Loading(tc: TextureClass): void {
    if (tc.Is_Initialized() || !DX8Wrapper._Get_D3D_Device8()) return
    new TextureLoadTaskClass(tc).Finish_Load()
  }
}
