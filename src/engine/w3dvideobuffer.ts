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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DVideobuffer.h. Take this line away when the file is translated.

import { type D3DPOINTER, SurfaceClass, TextureClass, VideoBuffer, VideoBuffer_Type, format, untranslated } from './all.ts'

export class W3DVideoBuffer extends VideoBuffer {
  m_texture: TextureClass | null = null
  m_surface: SurfaceClass | null = null
  constructor(format: VideoBuffer_Type) { super(...([] as unknown as ConstructorParameters<typeof VideoBuffer>)); untranslated('W3DVideoBuffer::W3DVideoBuffer') }
  override destroy(): void { return untranslated('W3DVideoBuffer::~W3DVideoBuffer') }
  override allocate(width: number, height: number): boolean { return untranslated('W3DVideoBuffer::allocate') }
  override free(): void { return untranslated('W3DVideoBuffer::free') }
  override lock(): D3DPOINTER | null { return untranslated('W3DVideoBuffer::lock') }
  override unlock(): void { return untranslated('W3DVideoBuffer::unlock') }
  override valid(): boolean { return untranslated('W3DVideoBuffer::valid') }
  texture(): TextureClass | null { return untranslated('W3DVideoBuffer::texture') }
  static TypeToW3DFormat(format: VideoBuffer_Type): unknown { return untranslated('W3DVideoBuffer::TypeToW3DFormat') }
  static W3DFormatToType(w3dFormat: unknown): VideoBuffer_Type { return untranslated('W3DVideoBuffer::W3DFormatToType') }
}
