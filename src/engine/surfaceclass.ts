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

// Translated to TypeScript and changed: surfaceclass.cpp and surfaceclass.h.
//
// Left out, since only Font3D or nothing calls them: Copy from bytes, Stretch_Copy, FindBB, Is_Transparent_Column, CreateCopy, Get_Pixel, Hue_Shift, Is_Monochrome
// and the constructor that takes the name of a file.

import { D3DLOCKED_RECT, D3DSURFACE_DESC, type IDirect3DSurface8, POINT, RECT } from './d3d8.ts'
import { D3DXLoadSurfaceFromSurface, D3DX_FILTER_NONE } from './d3dx8.ts'
import { D3DFormat_To_WW3DFormat, DX8Wrapper, DX8_ErrorCode } from './all.ts'
import type { Ref } from './ref.ts'
import { RefCountClass } from './refcount.ts'
import { WW3DFormat } from '../formats/dds.ts'
import type { Vector3 } from './vector3.ts'

const fround = Math.fround

export class SurfaceClass_SurfaceDescription {
  Format: WW3DFormat = WW3DFormat.WW3D_FORMAT_UNKNOWN
  Width = 0
  Height = 0
}

/** Bytes of one pixel. 0 for compressed formats, as in the C++, which hands over a SurfaceDescription. */
export function PixelSize(Format: WW3DFormat): number {
  switch (Format) {
    case WW3DFormat.WW3D_FORMAT_A8R8G8B8:
    case WW3DFormat.WW3D_FORMAT_X8R8G8B8:
      return 4
    case WW3DFormat.WW3D_FORMAT_R8G8B8:
      return 3
    case WW3DFormat.WW3D_FORMAT_R5G6B5:
    case WW3DFormat.WW3D_FORMAT_X1R5G5B5:
    case WW3DFormat.WW3D_FORMAT_A1R5G5B5:
    case WW3DFormat.WW3D_FORMAT_A4R4G4B4:
    case WW3DFormat.WW3D_FORMAT_A8R3G3B2:
    case WW3DFormat.WW3D_FORMAT_X4R4G4B4:
    case WW3DFormat.WW3D_FORMAT_A8P8:
    case WW3DFormat.WW3D_FORMAT_A8L8:
      return 2
    case WW3DFormat.WW3D_FORMAT_R3G3B2:
    case WW3DFormat.WW3D_FORMAT_A8:
    case WW3DFormat.WW3D_FORMAT_P8:
    case WW3DFormat.WW3D_FORMAT_L8:
    case WW3DFormat.WW3D_FORMAT_A4L4:
      return 1
  }
  return 0
}

/** The pixel with this colour. Its alpha stays, except in WW3D_FORMAT_R5G6B5, which has none. The C++ writes it into memory. */
export function Convert_Pixel(pixel: number, Format: WW3DFormat, rgb: Vector3): number {
  const r = fround(rgb.X * 255) & 0xff
  const g = fround(rgb.Y * 255) & 0xff
  const b = fround(rgb.Z * 255) & 0xff
  switch (Format) {
    case WW3DFormat.WW3D_FORMAT_A8R8G8B8:
    case WW3DFormat.WW3D_FORMAT_X8R8G8B8:
    case WW3DFormat.WW3D_FORMAT_R8G8B8:
      return ((pixel & 0xff000000) | (r << 16) | (g << 8) | b) >>> 0
    case WW3DFormat.WW3D_FORMAT_A4R4G4B4:
      return (pixel & 0xf000) | ((r & 0xf0) << 4) | (g & 0xf0) | ((b & 0xf0) >> 4)
    case WW3DFormat.WW3D_FORMAT_A1R5G5B5:
      return (pixel & 0x8000) | ((r & 0xf8) << 7) | ((g & 0xf8) << 2) | ((b & 0xf8) >> 3)
    case WW3DFormat.WW3D_FORMAT_R5G6B5:
      return ((r & 0xf8) << 8) | ((g & 0xfc) << 3) | ((b & 0xf8) >> 3)
  }
  return pixel
}

const d3d_desc = new D3DSURFACE_DESC()
const sd = new SurfaceClass_SurfaceDescription()
const osd = new SurfaceClass_SurfaceDescription()
const rect = new RECT()
const dest = new RECT()
const point = new POINT()

/** A picture that Direct3D holds. */
export class SurfaceClass extends RefCountClass {
  private D3DSurface: IDirect3DSurface8 | null = null
  private declare SurfaceFormat: WW3DFormat
  private readonly lock_rect = new D3DLOCKED_RECT()

  /** Create surface with desired height, width and format. */
  constructor(width: number, height: number, format: WW3DFormat)
  /** Create the surface from a D3D pointer */
  constructor(d3d_surface: IDirect3DSurface8)
  constructor(from: number | IDirect3DSurface8, height?: number, format?: WW3DFormat) {
    super()
    if (typeof from === 'number') {
      this.D3DSurface = DX8Wrapper._Create_DX8_Surface(from, height!, format!)
      this.SurfaceFormat = format!
    } else {
      this.Attach(from)
      this.Get_Description(sd)
      this.SurfaceFormat = sd.Format
    }
  }
  override destroy(): void { this.Detach() }

  Get_Description(surface_desc: SurfaceClass_SurfaceDescription): void {
    DX8_ErrorCode(this.D3DSurface!.GetDesc(d3d_desc))
    surface_desc.Format = D3DFormat_To_WW3DFormat(d3d_desc.Format)
    surface_desc.Height = d3d_desc.Height
    surface_desc.Width = d3d_desc.Width
  }

  /** The memory with its pitch, until Unlock. It is the same object at each call. */
  Lock(pitch: Ref<number> | null = null): D3DLOCKED_RECT {
    DX8_ErrorCode(this.D3DSurface!.LockRect(this.lock_rect, null, 0))
    if (pitch) pitch.value = this.lock_rect.Pitch
    return this.lock_rect
  }
  Unlock(): void { DX8_ErrorCode(this.D3DSurface!.UnlockRect()) }

  /** zaps the surface memory to zero */
  Clear(): void {
    this.Get_Description(sd)
    const bytes = PixelSize(sd.Format) * sd.Width
    const { u8, offset, Pitch } = this.Lock()
    for (let i = 0; i < sd.Height; i++) u8.fill(0, offset + i * Pitch, offset + i * Pitch + bytes)
    this.Unlock()
  }

  /** copies the contents of one surface to another */
  Copy(dstx: number, dsty: number, srcx: number, srcy: number, width: number, height: number, other: SurfaceClass): void {
    this.Get_Description(sd)
    other.Get_Description(osd)
    rect.left = srcx
    rect.right = Math.min(srcx + width, osd.Width)
    rect.top = srcy
    rect.bottom = Math.min(srcy + height, osd.Height)
    if (sd.Format === osd.Format && sd.Width === osd.Width && sd.Height === osd.Height) {
      point.x = dstx
      point.y = dsty
      DX8Wrapper._Copy_DX8_Rects(other.D3DSurface!, [rect], 1, this.D3DSurface!, [point])
    } else {
      dest.left = dstx
      dest.right = Math.min(dstx + width, sd.Width)
      dest.top = dsty
      dest.bottom = Math.min(dsty + height, sd.Height)
      DX8_ErrorCode(D3DXLoadSurfaceFromSurface(this.D3DSurface!, null, dest, other.D3DSurface!, null, rect, D3DX_FILTER_NONE, 0))
    }
  }

  /** For use by TextureClass */
  Peek_D3D_Surface(): IDirect3DSurface8 | null { return this.D3DSurface }
  Attach(surface: IDirect3DSurface8 | null): void {
    this.Detach()
    this.D3DSurface = surface
    this.D3DSurface?.AddRef()
  }
  Detach(): void {
    this.D3DSurface?.Release()
    this.D3DSurface = null
  }

  /** draws a horizontal line */
  DrawHLine(y: number, x1: number, x2: number, color: number): void {
    rect.bottom = y + 1
    rect.top = y
    rect.left = x1
    rect.right = x2 + 1
    const { lock_rect } = this
    DX8_ErrorCode(this.D3DSurface!.LockRect(lock_rect, rect, 0))
    const { offset } = lock_rect
    const count = x2 + 1 - x1
    switch (PixelSize(this.SurfaceFormat)) {
      case 1:
        lock_rect.u8.fill(color, offset, offset + count)
        break
      case 2:
        lock_rect.u16.fill(color, offset >> 1, (offset >> 1) + count)
        break
      case 4:
        lock_rect.u32.fill(color, offset >> 2, (offset >> 2) + count)
        break
    }
    this.Unlock()
  }
  DrawPixel(x: number, y: number, color: number): void { this.DrawHLine(y, x, x, color) }

  Get_Surface_Format(): WW3DFormat { return this.SurfaceFormat }
}
