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

// Translated to TypeScript and changed: W3DVideoBuffer.cpp and W3DVideobuffer.h.

import { type D3DPOINTER, MIP_LEVELS_1, type SurfaceClass, TextureClass, TextureLoader, VideoBuffer, VideoBuffer_Type, ref } from './all.ts'
import { WW3DFormat } from '../formats/dds.ts'

const m_pitch = ref(0)

/** A video buffer class for W3D */
export class W3DVideoBuffer extends VideoBuffer {
  m_texture: TextureClass | null = null
  m_surface: SurfaceClass | null = null

  override allocate(width: number, height: number): boolean {
    this.free()

    this.m_width = width
    this.m_height = height
    const textureWidth = ref(width)
    const textureHeight = ref(height)
    TextureLoader.Validate_Texture_Size(textureWidth, textureHeight, ref(1))
    this.m_textureWidth = textureWidth.value
    this.m_textureHeight = textureHeight.value

    const w3dFormat = W3DVideoBuffer.TypeToW3DFormat(this.m_format)

    if (w3dFormat === WW3DFormat.WW3D_FORMAT_UNKNOWN) return false

    this.m_texture = new TextureClass(this.m_textureWidth, this.m_textureHeight, w3dFormat, MIP_LEVELS_1)

    if (this.lock() === null) {
      this.free()
      return false
    }

    this.unlock()

    return true
  }

  override destroy(): void {
    W3DVideoBuffer.prototype.free.call(this)
    super.destroy()
  }

  override lock(): D3DPOINTER | null {
    let mem: D3DPOINTER | null = null

    if (this.m_surface !== null) this.unlock()

    this.m_surface = this.m_texture!.Get_Surface_Level()

    if (this.m_surface) {
      mem = this.m_surface.Lock(m_pitch)
      this.m_pitch = m_pitch.value
    }

    return mem
  }

  override unlock(): void {
    if (this.m_surface !== null) {
      this.m_surface.Unlock()
      this.m_surface.Release_Ref()
      this.m_surface = null
    }
  }

  override valid(): boolean { return this.m_texture !== null }

  override free(): void {
    this.unlock()

    if (this.m_texture) {
      this.m_texture.Release_Ref()
      this.m_texture = null
    }

    super.free()
  }

  /** Returns texture object */
  texture(): TextureClass | null { return this.m_texture }

  static TypeToW3DFormat(format: VideoBuffer_Type): WW3DFormat {
    switch (format) {
      case VideoBuffer_Type.TYPE_X8R8G8B8:
        return WW3DFormat.WW3D_FORMAT_X8R8G8B8
      case VideoBuffer_Type.TYPE_R8G8B8:
        return WW3DFormat.WW3D_FORMAT_R8G8B8
      case VideoBuffer_Type.TYPE_R5G6B5:
        return WW3DFormat.WW3D_FORMAT_R5G6B5
      case VideoBuffer_Type.TYPE_X1R5G5B5:
        return WW3DFormat.WW3D_FORMAT_X1R5G5B5
    }
    return WW3DFormat.WW3D_FORMAT_UNKNOWN
  }

  static W3DFormatToType(w3dFormat: WW3DFormat): VideoBuffer_Type {
    switch (w3dFormat) {
      case WW3DFormat.WW3D_FORMAT_X8R8G8B8:
        return VideoBuffer_Type.TYPE_X8R8G8B8
      case WW3DFormat.WW3D_FORMAT_R8G8B8:
        return VideoBuffer_Type.TYPE_R8G8B8
      case WW3DFormat.WW3D_FORMAT_R5G6B5:
        return VideoBuffer_Type.TYPE_R5G6B5
      case WW3DFormat.WW3D_FORMAT_X1R5G5B5:
        return VideoBuffer_Type.TYPE_X1R5G5B5
    }
    return VideoBuffer_Type.TYPE_UNKNOWN
  }
}
