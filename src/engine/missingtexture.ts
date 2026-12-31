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

// Translated to TypeScript and changed: missingtexture.cpp and missingtexture.h. The picture that stands in the C++ is not drawn there either: all of it is one colour.
// Left out: _Create_Missing_Surface, which only Font3D asks for.

import { D3DLOCKED_RECT, D3DSURFACE_DESC, type IDirect3DTexture8 } from './d3d8.ts'
import { DX8Wrapper, DX8_ErrorCode } from './all.ts'
import { MIP_LEVELS_ALL } from './texturefilter.ts'
import { WW3DFormat } from '../formats/dds.ts'

const missing_image_width = 128
const missing_image_height = 128

const MissingTextureFile = { _MissingTexture: null as IDirect3DTexture8 | null }

/** What stands for a texture whose file is not there. */
export class MissingTexture {
  /** With a reference for whoever calls this */
  static _Get_Missing_Texture(): IDirect3DTexture8 {
    if (!MissingTextureFile._MissingTexture) MissingTexture._Init()
    MissingTextureFile._MissingTexture!.AddRef()
    return MissingTextureFile._MissingTexture!
  }
  static _Init(): void {
    const tex = DX8Wrapper._Create_DX8_Texture(missing_image_width, missing_image_height, WW3DFormat.WW3D_FORMAT_A8R8G8B8, MIP_LEVELS_ALL)!
    const desc = new D3DSURFACE_DESC()
    const locked_rect = new D3DLOCKED_RECT()
    for (let level = 0; level < tex.GetLevelCount(); ++level) {
      DX8_ErrorCode(tex.GetLevelDesc(level, desc))
      DX8_ErrorCode(tex.LockRect(level, locked_rect, null, 0))
      const { u32, offset, Pitch } = locked_rect
      for (let y = 0; y < desc.Height; y++) u32.fill(0x7fff00ff, (offset + y * Pitch) >> 2, ((offset + y * Pitch) >> 2) + desc.Width)
      DX8_ErrorCode(tex.UnlockRect(level))
    }
    MissingTextureFile._MissingTexture = tex
  }
  static _Deinit(): void {
    MissingTextureFile._MissingTexture?.Release()
    MissingTextureFile._MissingTexture = null
  }
}
