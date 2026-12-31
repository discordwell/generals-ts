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

// Translated to TypeScript and changed: dx8texman.cpp and dx8texman.h.

import { D3DPOOL_DEFAULT, DX8Wrapper, type TextureBaseClass, type WW3DFormat, type WW3DZFormat } from './all.ts'

/** What it takes to make a texture again that was lost. */
export abstract class TextureTrackerClass {
  protected declare readonly Width: number
  protected declare readonly Height: number
  protected declare readonly Mip_level_count: number
  protected declare readonly Texture: TextureBaseClass

  constructor(w: number, h: number, count: number, tex: TextureBaseClass) {
    this.Width = w
    this.Height = h
    this.Mip_level_count = count
    this.Texture = tex
  }

  abstract Recreate(): void
  Release(): void { this.Texture.Set_D3D_Base_Texture(null) }
  Get_Texture(): TextureBaseClass { return this.Texture }
}

export class DX8TextureTrackerClass extends TextureTrackerClass {
  private declare readonly Format: WW3DFormat
  private declare readonly RenderTarget: boolean

  constructor(w: number, h: number, format: WW3DFormat, count: number, tex: TextureBaseClass, rt: boolean) {
    super(w, h, count, tex)
    this.Format = format
    this.RenderTarget = rt
  }
  Recreate(): void {
    this.Texture.Poke_Texture(DX8Wrapper._Create_DX8_Texture(this.Width, this.Height, this.Format, this.Mip_level_count, D3DPOOL_DEFAULT, this.RenderTarget))
  }
}

export class DX8ZTextureTrackerClass extends TextureTrackerClass {
  private declare readonly ZFormat: WW3DZFormat

  constructor(w: number, h: number, zformat: WW3DZFormat, count: number, tex: TextureBaseClass) {
    super(w, h, count, tex)
    this.ZFormat = zformat
  }
  Recreate(): void {
    this.Texture.Poke_Texture(DX8Wrapper._Create_DX8_ZTexture(this.Width, this.Height, this.ZFormat, this.Mip_level_count, D3DPOOL_DEFAULT))
  }
}

/**
 * This class manages textures that are in the default pool ensuring that they are released on device loss and created on device reset.
 * Note: It does NOT addref to textures because it is called in the texture destructor.
 */
export class DX8TextureManagerClass {
  private static readonly Managed_Textures = new Map<TextureBaseClass, TextureTrackerClass>()

  static Shutdown(): void { DX8TextureManagerClass.Managed_Textures.clear() }

  /** this function should only be called by the texture constructor */
  static Add(track: TextureTrackerClass): void { DX8TextureManagerClass.Managed_Textures.set(track.Get_Texture(), track) }
  /** this function should only be called by the texture destructor */
  static Remove(tex: TextureBaseClass): void { DX8TextureManagerClass.Managed_Textures.delete(tex) }

  static Release_Textures(): void { for (const track of DX8TextureManagerClass.Managed_Textures.values()) track.Release() }
  static Recreate_Textures(): void {
    for (const track of DX8TextureManagerClass.Managed_Textures.values()) {
      track.Recreate()
      track.Get_Texture().Set_Dirty()
    }
  }
}
