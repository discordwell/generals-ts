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

// Translated to TypeScript and changed: texture.cpp, texture.h, texturefilter.cpp and texturefilter.h, as far as the asset manager needs them.
//
// A texture is a name, how it is to be drawn, and its pictures once somebody has loaded them. Nothing here loads or draws.

import { type IDirect3DSurface8, SurfaceClass_SurfaceDescription, untranslated } from './all.ts'
import type { WW3DFormat } from '../formats/dds.ts'
import { WW3DFormat as Format } from '../formats/dds.ts'
import type { W3dTexture } from '../formats/w3d.ts'
import * as F from '../formats/w3d_file.ts'
import type { SurfaceClass } from './surfaceclass.ts'

// MipCountType: how many smaller pictures, with the whole one. 0 stands for all.
export const MIP_LEVELS_ALL = 0
export const MIP_LEVELS_1 = 1
export const MIP_LEVELS_2 = 2
export const MIP_LEVELS_3 = 3
export const MIP_LEVELS_4 = 4

// TextureBaseClass::TexAssetType
export const TEX_REGULAR = 0
export const TEX_CUBEMAP = 1
export const TEX_VOLUME = 2

export const TextureFilterClass_TextureFilterMode = { TEXTURE_FILTER_BILINEAR: 0, TEXTURE_FILTER_TRILINEAR: 1, TEXTURE_FILTER_ANISOTROPIC: 2 } as const
export const TextureFilterClass_FILTER_TYPE_NONE = 0
export const TextureFilterClass_FILTER_TYPE_FAST = 1
export const TextureFilterClass_FILTER_TYPE_BEST = 2
export const TextureFilterClass_FILTER_TYPE_DEFAULT = 3
export const TextureFilterClass_TEXTURE_ADDRESS_REPEAT = 0
export const TextureFilterClass_TEXTURE_ADDRESS_CLAMP = 1

export class TextureFilterClass {
  private TextureMinFilter = TextureFilterClass_FILTER_TYPE_DEFAULT
  private TextureMagFilter = TextureFilterClass_FILTER_TYPE_DEFAULT
  private MipMapFilter: number
  private UAddressMode = TextureFilterClass_TEXTURE_ADDRESS_REPEAT
  private VAddressMode = TextureFilterClass_TEXTURE_ADDRESS_REPEAT

  constructor(mip_level_count: number = MIP_LEVELS_1) {
    this.MipMapFilter = mip_level_count !== MIP_LEVELS_1 ? TextureFilterClass_FILTER_TYPE_DEFAULT : TextureFilterClass_FILTER_TYPE_NONE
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

  // Not translated yet.
  Apply(stage: number): void { return untranslated('TextureFilterClass::Apply') }
  static _Init_Filters(texture_filter: unknown): void { return untranslated('TextureFilterClass::_Init_Filters') }
  static _Set_Default_Min_Filter(filter: unknown): void { return untranslated('TextureFilterClass::_Set_Default_Min_Filter') }
  static _Set_Default_Mag_Filter(filter: unknown): void { return untranslated('TextureFilterClass::_Set_Default_Mag_Filter') }
  static _Set_Default_Mip_Filter(filter: unknown): void { return untranslated('TextureFilterClass::_Set_Default_Mip_Filter') }
}

export class TextureClass {
  protected Name = ''
  protected FullPath = ''
  protected MipLevelCount: number
  protected TextureFormat: WW3DFormat
  protected Filter: TextureFilterClass
  protected Initialized = false
  protected IsLightmap = false
  protected IsProcedural = false
  protected IsReducible: boolean
  protected IsCompressionAllowed: boolean
  protected Width = 0
  protected Height = 0
  /** The pictures, the largest first. In the C++ Direct3D has them. */
  protected Surfaces: SurfaceClass[] = []

  constructor(
    name: string, full_path: string | null = null, mip_level_count: number = MIP_LEVELS_ALL, texture_format: WW3DFormat = Format.WW3D_FORMAT_UNKNOWN, allow_compression = true,
    allow_reduction = true,
  ) {
    this.MipLevelCount = mip_level_count
    this.Filter = new TextureFilterClass(mip_level_count)
    this.TextureFormat = texture_format
    this.IsCompressionAllowed = allow_compression
    this.IsReducible = allow_reduction
    if (texture_format >= Format.WW3D_FORMAT_DXT1 && texture_format <= Format.WW3D_FORMAT_DXT5) this.IsCompressionAllowed = true
    // Bump maps: what the C++ does if the graphics card cannot draw them.
    if (texture_format >= Format.WW3D_FORMAT_U8V8 && texture_format <= Format.WW3D_FORMAT_X8L8V8U8) this.TextureFormat = Format.WW3D_FORMAT_UNKNOWN

    if (name.includes('+')) {
      this.IsLightmap = true
      // Set bilinear filtering for lightmaps (they are very stretched and low detail so we don't care for anisotropic or trilinear filtering...)
      this.Filter.Set_Min_Filter(TextureFilterClass_FILTER_TYPE_FAST)
      this.Filter.Set_Mag_Filter(TextureFilterClass_FILTER_TYPE_FAST)
      if (mip_level_count !== MIP_LEVELS_1) this.Filter.Set_Mip_Mapping(TextureFilterClass_FILTER_TYPE_FAST)
    }
    this.Name = name
    this.FullPath = full_path ?? ''
  }
  /** Create texture from a surface. */
  static of_SurfaceClass(surface: SurfaceClass, mip_level_count: number = MIP_LEVELS_ALL): TextureClass {
    const texture = new TextureClass('', null, mip_level_count, surface.Format, false, false)
    texture.IsProcedural = true
    texture.Apply_New_Surface([surface], true)
    return texture
  }

  Get_Asset_Type(): number { return TEX_REGULAR }
  Set_Texture_Name(name: string): void { this.Name = name }
  Set_Full_Path(path: string | null): void { this.FullPath = path ?? '' }
  Get_Texture_Name(): string { return this.Name }
  Get_Full_Path(): string { return this.FullPath === '' ? this.Name : this.FullPath }
  Get_Mip_Level_Count(): number { return this.MipLevelCount }
  Get_Width(): number { return this.Width }
  Get_Height(): number { return this.Height }
  Get_Texture_Format(): WW3DFormat { return this.TextureFormat }
  Get_Filter(): TextureFilterClass { return this.Filter }
  Is_Initialized(): boolean { return this.Initialized }
  Is_Lightmap(): boolean { return this.IsLightmap }
  Is_Procedural(): boolean { return this.IsProcedural }
  Is_Reducible(): boolean { return this.IsReducible }
  Is_Compression_Allowed(): boolean { return this.IsCompressionAllowed }

  /** Whoever loads the texture calls this. */
  Apply_New_Surface(surfaces: SurfaceClass[], initialized: boolean): void {
    this.Surfaces = surfaces
    if (!initialized) return
    this.Initialized = true
    this.TextureFormat = surfaces[0]!.Format
    this.Width = surfaces[0]!.Width
    this.Height = surfaces[0]!.Height
  }
  Get_Surface_Level(level: number = 0): SurfaceClass | null { return this.Surfaces[level] ?? null }

  // Not translated yet.
  Invalidate(): void { return untranslated('TextureClass::Invalidate') }
  glueEnforcer(): number { return untranslated('TextureClass::glueEnforcer') }
  Init(): void { return untranslated('TextureClass::Init') }
  Get_D3D_Surface_Level(level?: number): unknown { return untranslated('TextureClass::Get_D3D_Surface_Level') }
  Get_Level_Description(desc: SurfaceClass_SurfaceDescription, level?: number): void { return untranslated('TextureClass::Get_Level_Description') }
  Apply(stage: number): void { return untranslated('TextureClass::Apply') }
  Get_Texture_Memory_Usage(): number { return untranslated('TextureClass::Get_Texture_Memory_Usage') }
  As_TextureClass(): TextureClass | null { return untranslated('TextureClass::As_TextureClass') }
}
export class CubeTextureClass extends TextureClass {
  override Get_Asset_Type(): number { return TEX_CUBEMAP }

  // Not translated yet.
  // It also overrides, and here the base class still answers: Apply_New_Surface.
  As_CubeTextureClass(): CubeTextureClass | null { return untranslated('CubeTextureClass::As_CubeTextureClass') }
}
export class VolumeTextureClass extends TextureClass {
  override Get_Asset_Type(): number { return TEX_VOLUME }

  // Not translated yet.
  // It also overrides, and here the base class still answers: Apply_New_Surface.
  Depth: number = 0
  As_VolumeTextureClass(): VolumeTextureClass | null { return untranslated('VolumeTextureClass::As_VolumeTextureClass') }
}

/** Whoever draws puts in what reads the file of a texture. */
export const TextureLoader = {
  Request_Foreground_Loading(_texture: TextureClass): void {},

  // Not translated yet.
  Init(): void { return untranslated('TextureLoader::Init') },
  Deinit(): void { return untranslated('TextureLoader::Deinit') },
  Update(network_callback: (() => void) | null = null): void { return untranslated('TextureLoader::Update') },
  Flush_Pending_Load_Tasks(): void { return untranslated('TextureLoader::Flush_Pending_Load_Tasks') },
  Load_Surface_Immediate(filename: string, surface_format: WW3DFormat, allow_compression: boolean): IDirect3DSurface8 { return untranslated('TextureLoader::Load_Surface_Immediate') },
}

/** Load_Texture, for a texture that src/formats/w3d.ts has read from its chunk. */
export function Load_Texture({ Name, Info }: W3dTexture, Get_Texture: (name: string, mip_level_count?: number) => TextureClass | null): TextureClass | null {
  if (!Info) return Get_Texture(Name)
  const { Attributes } = Info
  const no_lod = (Attributes & F.W3DTEXTURE_NO_LOD) !== 0
  const mips: Record<number, number> = { [F.W3DTEXTURE_MIP_LEVELS_2]: MIP_LEVELS_2, [F.W3DTEXTURE_MIP_LEVELS_3]: MIP_LEVELS_3, [F.W3DTEXTURE_MIP_LEVELS_4]: MIP_LEVELS_4 }
  const newtex = Get_Texture(Name, no_lod ? MIP_LEVELS_1 : mips[Attributes & F.W3DTEXTURE_MIP_LEVELS_MASK] ?? MIP_LEVELS_ALL)
  if (!newtex) return null
  const filter = newtex.Get_Filter()
  if (no_lod) filter.Set_Mip_Mapping(TextureFilterClass_FILTER_TYPE_NONE)
  filter.Set_U_Addr_Mode(Attributes & F.W3DTEXTURE_CLAMP_U ? TextureFilterClass_TEXTURE_ADDRESS_CLAMP : TextureFilterClass_TEXTURE_ADDRESS_REPEAT)
  filter.Set_V_Addr_Mode(Attributes & F.W3DTEXTURE_CLAMP_V ? TextureFilterClass_TEXTURE_ADDRESS_CLAMP : TextureFilterClass_TEXTURE_ADDRESS_REPEAT)
  return newtex
}
