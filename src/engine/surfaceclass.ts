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

// Translated to TypeScript and changed: surfaceclass.cpp and surfaceclass.h, as far as W3DAssetManager.cpp needs them. The pixels lie in memory and not in Direct3D.

import { type IDirect3DSurface8, type Ref, SurfaceClass_SurfaceDescription, untranslated } from './all.ts'
import { WW3DFormat } from '../formats/dds.ts'
import type { Vector3 } from './vector3.ts'

const fround = Math.fround

/** Bytes of one pixel. 0 for compressed formats, as in the C++. */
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

/** The pixel with this colour. Its alpha stays, except in WW3D_FORMAT_R5G6B5, which has none. */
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

/** A picture. Its lines follow each other without a gap. */
export class SurfaceClass {
  readonly Width: number
  readonly Height: number
  readonly Format: WW3DFormat
  readonly bits: Uint8Array<ArrayBuffer>

  constructor(width: number, height: number, format: WW3DFormat, bits = new Uint8Array(width * height * PixelSize(format))) {
    this.Width = width
    this.Height = height
    this.Format = format
    this.bits = bits
  }
  clone(): SurfaceClass { return new SurfaceClass(this.Width, this.Height, this.Format, this.bits.slice()) }

  // Not translated yet.
  D3DSurface: unknown = null
  SurfaceFormat: unknown = null
  glueEnforcer(): number { return untranslated('SurfaceClass::glueEnforcer') }
  destroy(): void { return untranslated('SurfaceClass::~SurfaceClass') }
  Get_Description(surface_desc: SurfaceClass_SurfaceDescription): void { return untranslated('SurfaceClass::Get_Description') }
  Lock(pitch: Ref<number> | null): void | null { return untranslated('SurfaceClass::Lock') }
  Unlock(): void { return untranslated('SurfaceClass::Unlock') }
  Clear(): void { return untranslated('SurfaceClass::Clear') }
  Copy(dstx: number, dsty: number, srcx: number, srcy: number, width: number, height: number, other: SurfaceClass | null): void { return untranslated('SurfaceClass::Copy') }
  Copy_unsignedchar(other: number | null): void { return untranslated('SurfaceClass::Copy(const unsigned char *)') }
  Copy_Vector2i_Vector2i_unsignedchar(min: Ref<unknown>, max: Ref<unknown>, other: number | null): void { return untranslated('SurfaceClass::Copy(Vector2i &, Vector2i &, const unsigned char *)') }
  Stretch_Copy(dstx: number, dsty: number, dstwidth: number, dstheight: number, srcx: number, srcy: number, srcwidth: number, srcheight: number, source: SurfaceClass | null): void { return untranslated('SurfaceClass::Stretch_Copy') }
  FindBB(min: unknown, max: unknown): void { return untranslated('SurfaceClass::FindBB') }
  Is_Transparent_Column(column: number): boolean { return untranslated('SurfaceClass::Is_Transparent_Column') }
  CreateCopy(width: Ref<number> | null, height: Ref<number> | null, size: Ref<number> | null, flip?: boolean): number | null { return untranslated('SurfaceClass::CreateCopy') }
  Peek_D3D_Surface(): IDirect3DSurface8 | null { return untranslated('SurfaceClass::Peek_D3D_Surface') }
  Attach(surface: unknown): void { return untranslated('SurfaceClass::Attach') }
  Detach(): void { return untranslated('SurfaceClass::Detach') }
  DrawHLine(y: number, x1: number, x2: number, color: number): void { return untranslated('SurfaceClass::DrawHLine') }
  DrawPixel(x: number, y: number, color: number): void { return untranslated('SurfaceClass::DrawPixel') }
  Get_Pixel(rgb: Vector3, x: number, y: number): void { return untranslated('SurfaceClass::Get_Pixel') }
  Hue_Shift(hsv_shift: Vector3): void { return untranslated('SurfaceClass::Hue_Shift') }
  Is_Monochrome(): boolean { return untranslated('SurfaceClass::Is_Monochrome') }
  Get_Surface_Format(): unknown { return untranslated('SurfaceClass::Get_Surface_Format') }
}
