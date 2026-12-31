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

// Translated to TypeScript and changed: texture.cpp and texture.h.
//
// A texture is a name, how it is to be drawn, and its pictures, which Direct3D holds. It is loaded when it is made, or when it is first drawn if there was no screen then.
//
// Left out: thumbnails, which the game turns off, with the time after which a texture that nobody has drawn makes room and is loaded again; hue shifts, priorities, the sums for the log,
// Save_Texture, and textures of cubes and volumes, which nothing in the game asks for.

import {
  D3DPOOL_DEFAULT, D3DPOOL_MANAGED, D3DPOOL_SYSTEMMEM, type D3DPOOL, D3DSURFACE_DESC, type IDirect3DBaseTexture8, type IDirect3DSurface8, type IDirect3DTexture8,
} from './d3d8.ts'
import {
  D3DFormat_To_WW3DFormat, D3DFormat_To_WW3DZFormat, DX8TextureManagerClass, DX8TextureTrackerClass, DX8Wrapper, DX8ZTextureTrackerClass, DX8_ErrorCode, TextureLoader, WW3D, type WW3DZFormat,
} from './all.ts'
import { ref } from './ref.ts'
import { RefCountClass } from './refcount.ts'
import { SurfaceClass, SurfaceClass_SurfaceDescription } from './surfaceclass.ts'
import {
  MIP_LEVELS_1, MIP_LEVELS_2, MIP_LEVELS_3, MIP_LEVELS_4, MIP_LEVELS_ALL, TextureFilterClass, TextureFilterClass_FILTER_TYPE_FAST, TextureFilterClass_FILTER_TYPE_NONE,
  TextureFilterClass_TEXTURE_ADDRESS_CLAMP, TextureFilterClass_TEXTURE_ADDRESS_REPEAT,
} from './texturefilter.ts'
import { WW3DFormat, WW3DFormat as Format } from '../formats/dds.ts'
import type { W3dTexture } from '../formats/w3d.ts'
import * as F from '../formats/w3d_file.ts'

export const TextureBaseClass_PoolType = { POOL_DEFAULT: 0, POOL_MANAGED: 1, POOL_SYSTEMMEM: 2 } as const
export type TextureBaseClass_PoolType = (typeof TextureBaseClass_PoolType)[keyof typeof TextureBaseClass_PoolType]
export const TextureBaseClass_TexAssetType = { TEX_REGULAR: 0, TEX_CUBEMAP: 1, TEX_VOLUME: 2 } as const
export type TextureBaseClass_TexAssetType = (typeof TextureBaseClass_TexAssetType)[keyof typeof TextureBaseClass_TexAssetType]
export const { TEX_REGULAR } = TextureBaseClass_TexAssetType

const { POOL_DEFAULT, POOL_MANAGED } = TextureBaseClass_PoolType
/** By PoolType */
const d3dpools: D3DPOOL[] = [D3DPOOL_DEFAULT, D3DPOOL_MANAGED, D3DPOOL_SYSTEMMEM]

const d3d_desc = new D3DSURFACE_DESC()
const sd = new SurfaceClass_SurfaceDescription()

const Is_DXT = (format: WW3DFormat): boolean => format >= Format.WW3D_FORMAT_DXT1 && format <= Format.WW3D_FORMAT_DXT5

export abstract class TextureBaseClass extends RefCountClass {
  MipLevelCount: number
  protected Initialized = false
  protected IsLightmap = false
  protected IsCompressionAllowed = false
  protected IsProcedural = false
  protected IsReducible: boolean
  protected Width: number
  protected Height: number
  /** Direct3D texture object */
  private D3DTexture: IDirect3DBaseTexture8 | null = null
  private Name = ''
  private FullPath = ''
  // Support for self-managed textures
  private readonly Pool: number
  private Dirty = false

  constructor(width: number, height: number, mip_level_count: number = MIP_LEVELS_ALL, pool: number = POOL_MANAGED, _rendertarget = false, reducible = true) {
    super()
    this.Width = width
    this.Height = height
    this.MipLevelCount = mip_level_count
    this.Pool = pool
    this.IsReducible = reducible
  }
  /** Whoever still draws a texture that has a file gets it loaded again. */
  override destroy(): void {
    this.D3DTexture?.Release()
    this.D3DTexture = null
    if (!this.IsProcedural) this.Initialized = false
    if (this.Pool === POOL_DEFAULT) DX8TextureManagerClass.Remove(this)
  }

  abstract Get_Asset_Type(): TextureBaseClass_TexAssetType
  abstract Init(): void
  /** The texture loader calls this when the texture has been loaded. */
  abstract Apply_New_Surface(tex: IDirect3DBaseTexture8, initialized: boolean, disable_auto_invalidation?: boolean): void
  /** Apply this texture's settings into D3D */
  abstract Apply(stage: number): void

  Set_Texture_Name(name: string): void { this.Name = name }
  Set_Full_Path(path: string | null): void { this.FullPath = path ?? '' }
  Get_Texture_Name(): string { return this.Name }
  Get_Full_Path(): string { return this.FullPath === '' ? this.Name : this.FullPath }

  /** The number of Mip levels in the texture */
  Get_Mip_Level_Count(): number { return this.MipLevelCount }
  Get_Width(): number { return this.Width }
  Get_Height(): number { return this.Height }
  Is_Initialized(): boolean { return this.Initialized }
  Is_Lightmap(): boolean { return this.IsLightmap }
  Is_Procedural(): boolean { return this.IsProcedural }
  /** can texture be reduced in resolution for LOD purposes? */
  Is_Reducible(): boolean { return this.IsReducible }
  Is_Compression_Allowed(): boolean { return this.IsCompressionAllowed }

  Get_Pool(): number { return this.Pool }
  Is_Dirty(): boolean { return this.Dirty }
  Set_Dirty(): void { this.Dirty = true }
  Clean(): void { this.Dirty = false }

  /** Lets the pictures go. The next Apply loads them again. */
  Invalidate(): void {
    // Don't invalidate procedural textures
    if (this.IsProcedural) return
    this.D3DTexture?.Release()
    this.D3DTexture = null
    this.Initialized = false
  }
  /** The C++ does this only with thumbnails. */
  static Invalidate_Old_Unused_Textures(_inactive_time_override: number): void {}

  Peek_D3D_Base_Texture(): IDirect3DBaseTexture8 | null { return this.D3DTexture }
  /** Loads the pictures if Invalidate has let them go: some hand this to Direct3D themselves, without Apply. */
  Peek_D3D_Texture(): IDirect3DTexture8 | null {
    if (!this.Initialized) this.Init()
    return this.D3DTexture as IDirect3DTexture8 | null
  }
  /** Handles ref counts properly. */
  Set_D3D_Base_Texture(tex: IDirect3DBaseTexture8 | null): void {
    this.D3DTexture?.Release()
    this.D3DTexture = tex
    this.D3DTexture?.AddRef()
  }
  /** Without a reference of its own */
  Poke_Texture(tex: IDirect3DBaseTexture8 | null): void { this.D3DTexture = tex }

  /** Whoever calls this releases the surface. */
  Get_D3D_Surface_Level(level: number = 0): IDirect3DSurface8 | null {
    const texture = this.Peek_D3D_Texture()
    if (!texture) return null
    const d3d_surface = ref<IDirect3DSurface8 | null>(null)
    DX8_ErrorCode(texture.GetSurfaceLevel(level, d3d_surface))
    return d3d_surface.value
  }
  Get_Texture_Memory_Usage(): number {
    const texture = this.D3DTexture as IDirect3DTexture8 | null
    if (!texture) return 0
    let size = 0
    for (let i = 0; i < texture.GetLevelCount(); ++i) {
      DX8_ErrorCode(texture.GetLevelDesc(i, d3d_desc))
      size += d3d_desc.Size
    }
    return size
  }

  /** Sets the render states for a "NULL" texture */
  static Apply_Null(stage: number): void { DX8Wrapper.Set_DX8_Texture(stage, null) }

  As_TextureClass(): TextureClass | null { return null }
}

export class TextureClass extends TextureBaseClass {
  protected TextureFormat: WW3DFormat
  /** legacy */
  protected readonly Filter: TextureFilterClass

  /** Create texture with desired height, width and format. */
  constructor(width: number, height: number, format: WW3DFormat, mip_level_count?: number, pool?: number, rendertarget?: boolean, allow_reduction?: boolean)
  /**
   * Create texture from a file. If format is specified the texture is converted to that format. Note that the format must be supported by the current device and that a texture can't exist
   * in the system with the same name in multiple formats.
   */
  constructor(name: string, full_path?: string | null, mip_level_count?: number, texture_format?: WW3DFormat, allow_compression?: boolean, allow_reduction?: boolean)
  /** Create texture from a surface. */
  constructor(surface: SurfaceClass, mip_level_count?: number)
  constructor(d3d_texture: IDirect3DBaseTexture8)
  constructor(
    from: number | string | SurfaceClass | IDirect3DBaseTexture8, second?: number | string | null, third?: number, fourth?: number, fifth?: number | boolean, sixth?: boolean, _seventh?: boolean,
  ) {
    if (typeof from === 'number') {
      const height = second as number
      const format = third as WW3DFormat
      const mip_level_count = fourth ?? MIP_LEVELS_ALL
      const pool = (fifth as number | undefined) ?? POOL_MANAGED
      const rendertarget = sixth ?? false
      super(from, height, mip_level_count, pool, rendertarget, false)
      this.Filter = new TextureFilterClass(mip_level_count)
      this.TextureFormat = format
      this.Initialized = true
      this.IsProcedural = true
      this.IsCompressionAllowed = Is_DXT(format)
      this.Poke_Texture(DX8Wrapper._Create_DX8_Texture(from, height, format, mip_level_count, d3dpools[pool]!, rendertarget))
      if (pool === POOL_DEFAULT) {
        this.Set_Dirty()
        DX8TextureManagerClass.Add(new DX8TextureTrackerClass(from, height, format, mip_level_count, this, rendertarget))
      }
    } else if (typeof from === 'string') {
      const mip_level_count = third ?? MIP_LEVELS_ALL
      super(0, 0, mip_level_count, POOL_MANAGED, false, sixth ?? true)
      this.Filter = new TextureFilterClass(mip_level_count)
      this.TextureFormat = (fourth ?? Format.WW3D_FORMAT_UNKNOWN) as WW3DFormat
      this.IsCompressionAllowed = ((fifth as boolean | undefined) ?? true) || Is_DXT(this.TextureFormat)

      if (this.TextureFormat >= Format.WW3D_FORMAT_U8V8 && this.TextureFormat <= Format.WW3D_FORMAT_X8L8V8U8) {
        // If requesting bumpmap format that isn't available we'll just return the surface in whatever color format the texture file is in.
        if (!DX8Wrapper.Is_Initted() || !DX8Wrapper.Get_Current_Caps().Support_Texture_Format(this.TextureFormat)) this.TextureFormat = Format.WW3D_FORMAT_UNKNOWN
        // If bump format is valid, make sure compression is not allowed so that we don't even attempt to load from a compressed file (quality isn't good enough for bump map). Also disable mipmapping.
        else {
          this.IsCompressionAllowed = false
          this.MipLevelCount = MIP_LEVELS_1
          this.Filter.Set_Mip_Mapping(TextureFilterClass_FILTER_TYPE_NONE)
        }
      }

      if (from.includes('+')) {
        this.IsLightmap = true
        // Set bilinear filtering for lightmaps (they are very stretched and low detail so we don't care for anisotropic or trilinear filtering...)
        this.Filter.Set_Min_Filter(TextureFilterClass_FILTER_TYPE_FAST)
        this.Filter.Set_Mag_Filter(TextureFilterClass_FILTER_TYPE_FAST)
        if (mip_level_count !== MIP_LEVELS_1) this.Filter.Set_Mip_Mapping(TextureFilterClass_FILTER_TYPE_FAST)
      }
      this.Set_Texture_Name(from)
      this.Set_Full_Path((second as string | null | undefined) ?? null)
      if (!WW3D.Is_Texturing_Enabled()) this.Initialized = true

      // Without thumbnails, init the texture at this point to avoid stalling when the mesh is rendered.
      if (!WW3D.Get_Thumbnail_Enabled()) TextureClass.prototype.Init.call(this)
    } else if (from instanceof SurfaceClass) {
      const mip_level_count = (second as number | undefined) ?? MIP_LEVELS_ALL
      from.Get_Description(sd)
      super(sd.Width, sd.Height, mip_level_count, POOL_MANAGED, false, false)
      this.Filter = new TextureFilterClass(mip_level_count)
      this.TextureFormat = from.Get_Surface_Format()
      this.IsProcedural = true
      this.Initialized = true
      this.IsCompressionAllowed = Is_DXT(sd.Format)
      this.Poke_Texture(DX8Wrapper._Create_DX8_Texture_IDirect3DSurface8_MipCountType(from.Peek_D3D_Surface()!, mip_level_count))
    } else {
      const mip_level_count = from.GetLevelCount()
      super(0, 0, mip_level_count, POOL_MANAGED, false, false)
      this.Filter = new TextureFilterClass(mip_level_count)
      this.Initialized = true
      this.IsProcedural = true
      this.Set_D3D_Base_Texture(from)
      DX8_ErrorCode(this.Peek_D3D_Texture()!.GetLevelDesc(0, d3d_desc))
      this.Width = d3d_desc.Width
      this.Height = d3d_desc.Height
      this.TextureFormat = D3DFormat_To_WW3DFormat(d3d_desc.Format)
      this.IsCompressionAllowed = Is_DXT(this.TextureFormat)
    }
  }

  Get_Asset_Type(): TextureBaseClass_TexAssetType { return TEX_REGULAR }
  Get_Filter(): TextureFilterClass { return this.Filter }
  Get_Texture_Format(): WW3DFormat { return this.TextureFormat }
  override As_TextureClass(): TextureClass | null { return this }

  /** Loads the texture if it is not there. */
  Init(): void { TextureLoader.Request_Foreground_Loading(this) }

  Apply_New_Surface(d3d_texture: IDirect3DBaseTexture8, initialized: boolean, _disable_auto_invalidation = false): void {
    this.Set_D3D_Base_Texture(d3d_texture)
    if (!initialized) return
    this.Initialized = true
    DX8_ErrorCode(this.Peek_D3D_Texture()!.GetLevelDesc(0, d3d_desc))
    this.TextureFormat = D3DFormat_To_WW3DFormat(d3d_desc.Format)
    this.Width = d3d_desc.Width
    this.Height = d3d_desc.Height
  }

  Apply(stage: number): void {
    // Initialization needs to be done when texture is used if it hasn't been done before.
    if (!this.Initialized) this.Init()
    DX8Wrapper.Set_DX8_Texture(stage, WW3D.Is_Texturing_Enabled() ? this.Peek_D3D_Base_Texture() : null)
    this.Filter.Apply(stage)
  }

  /** Get the surface of one of the mipmap levels (defaults to highest-resolution one). Whoever calls this releases it. */
  Get_Surface_Level(level: number = 0): SurfaceClass | null {
    const d3d_surface = this.Get_D3D_Surface_Level(level)
    if (!d3d_surface) return null
    const surface = new SurfaceClass(d3d_surface)
    d3d_surface.Release()
    return surface
  }
  /** Writes nothing if there are no pictures. */
  Get_Level_Description(desc: SurfaceClass_SurfaceDescription, level: number = 0): void {
    const surf = this.Get_Surface_Level(level)
    if (surf !== null) surf.Get_Description(desc)
    surf?.Release_Ref()
  }
}

/** depth stencil texture */
export class ZTextureClass extends TextureBaseClass {
  private DepthStencilTextureFormat: WW3DZFormat

  constructor(width: number, height: number, zformat: WW3DZFormat, mip_level_count: number = MIP_LEVELS_ALL, pool: number = POOL_MANAGED) {
    super(width, height, mip_level_count, pool, false, false)
    this.DepthStencilTextureFormat = zformat
    this.Poke_Texture(DX8Wrapper._Create_DX8_ZTexture(width, height, zformat, mip_level_count, d3dpools[pool]!))
    if (pool === POOL_DEFAULT) {
      this.Set_Dirty()
      DX8TextureManagerClass.Add(new DX8ZTextureTrackerClass(width, height, zformat, mip_level_count, this))
    }
    this.Initialized = true
    this.IsProcedural = true
  }
  Get_Texture_Format(): WW3DZFormat { return this.DepthStencilTextureFormat }
  Get_Asset_Type(): TextureBaseClass_TexAssetType { return TEX_REGULAR }
  Init(): void {}
  Apply_New_Surface(d3d_texture: IDirect3DBaseTexture8, initialized: boolean, _disable_auto_invalidation = false): void {
    this.Set_D3D_Base_Texture(d3d_texture)
    if (!initialized) return
    this.Initialized = true
    DX8_ErrorCode(this.Peek_D3D_Texture()!.GetLevelDesc(0, d3d_desc))
    this.DepthStencilTextureFormat = D3DFormat_To_WW3DZFormat(d3d_desc.Format) as WW3DZFormat
    this.Width = d3d_desc.Width
    this.Height = d3d_desc.Height
  }
  Apply(stage: number): void { DX8Wrapper.Set_DX8_Texture(stage, this.Peek_D3D_Base_Texture()) }
}

/** Load_Texture, for a texture that src/formats/w3d.ts has read from its chunk. */
export function Load_Texture({ Name, Info }: W3dTexture, Get_Texture: (name: string, mip_level_count?: number, texture_format?: WW3DFormat) => TextureClass | null): TextureClass | null {
  if (!Info) return Get_Texture(Name)
  const { Attributes } = Info
  const no_lod = (Attributes & F.W3DTEXTURE_NO_LOD) !== 0
  const mips: Record<number, number> = { [F.W3DTEXTURE_MIP_LEVELS_2]: MIP_LEVELS_2, [F.W3DTEXTURE_MIP_LEVELS_3]: MIP_LEVELS_3, [F.W3DTEXTURE_MIP_LEVELS_4]: MIP_LEVELS_4 }
  let mipcount: number = no_lod ? MIP_LEVELS_1 : mips[Attributes & F.W3DTEXTURE_MIP_LEVELS_MASK] ?? MIP_LEVELS_ALL
  let format: WW3DFormat = Format.WW3D_FORMAT_UNKNOWN
  if ((Attributes & F.W3DTEXTURE_TYPE_MASK) === F.W3DTEXTURE_TYPE_BUMPMAP && DX8Wrapper.Is_Initted()) {
    const caps = DX8Wrapper.Get_Current_Caps()
    if (caps.Support_Bump_Envmap()) {
      mipcount = MIP_LEVELS_1 // No mipmaps to bumpmap for now
      if (caps.Support_Texture_Format(Format.WW3D_FORMAT_U8V8)) format = Format.WW3D_FORMAT_U8V8
      else if (caps.Support_Texture_Format(Format.WW3D_FORMAT_X8L8V8U8)) format = Format.WW3D_FORMAT_X8L8V8U8
      else if (caps.Support_Texture_Format(Format.WW3D_FORMAT_L6V5U5)) format = Format.WW3D_FORMAT_L6V5U5
    }
  }
  const newtex = Get_Texture(Name, mipcount, format)
  if (!newtex) return null
  const filter = newtex.Get_Filter()
  if (no_lod) filter.Set_Mip_Mapping(TextureFilterClass_FILTER_TYPE_NONE)
  filter.Set_U_Addr_Mode(Attributes & F.W3DTEXTURE_CLAMP_U ? TextureFilterClass_TEXTURE_ADDRESS_CLAMP : TextureFilterClass_TEXTURE_ADDRESS_REPEAT)
  filter.Set_V_Addr_Mode(Attributes & F.W3DTEXTURE_CLAMP_V ? TextureFilterClass_TEXTURE_ADDRESS_CLAMP : TextureFilterClass_TEXTURE_ADDRESS_REPEAT)
  return newtex
}
