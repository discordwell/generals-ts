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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/dx8texman.h. Take this line away when the file is translated.

import { TextureBaseClass, format, untranslated } from './all.ts'

export class TextureTrackerClass {
  Width: number = 0
  Height: number = 0
  Mip_level_count: unknown = null
  Texture: TextureBaseClass | null = null
  constructor(w: number, h: number, count: unknown, tex: TextureBaseClass | null) { untranslated('TextureTrackerClass::TextureTrackerClass') }
  Recreate(): void { return untranslated('TextureTrackerClass::Recreate = 0') }
  Release(): void { return untranslated('TextureTrackerClass::Release') }
  Get_Texture(): TextureBaseClass | null { return untranslated('TextureTrackerClass::Get_Texture') }
}

export class DX8TextureTrackerClass extends TextureTrackerClass {
  Format: unknown = null
  RenderTarget: boolean = false
  constructor(w: number, h: number, format: unknown, count: unknown, tex: TextureBaseClass | null, rt: boolean) { super(...([] as unknown as ConstructorParameters<typeof TextureTrackerClass>)); untranslated('DX8TextureTrackerClass::DX8TextureTrackerClass') }
  override Recreate(): void { return untranslated('DX8TextureTrackerClass::Recreate') }
}

export class DX8ZTextureTrackerClass extends TextureTrackerClass {
  ZFormat: unknown = null
  constructor(w: number, h: number, zformat: unknown, count: unknown, tex: TextureBaseClass | null) { super(...([] as unknown as ConstructorParameters<typeof TextureTrackerClass>)); untranslated('DX8ZTextureTrackerClass::DX8ZTextureTrackerClass') }
  override Recreate(): void { return untranslated('DX8ZTextureTrackerClass::Recreate') }
}

export class DX8TextureManagerClass {
  static Managed_Textures: unknown = null
  static Shutdown(): void { return untranslated('DX8TextureManagerClass::Shutdown') }
  static Add(track: TextureTrackerClass | null): void { return untranslated('DX8TextureManagerClass::Add') }
  static Remove(tex: TextureBaseClass | null): void { return untranslated('DX8TextureManagerClass::Remove') }
  static Release_Textures(): void { return untranslated('DX8TextureManagerClass::Release_Textures') }
  static Recreate_Textures(): void { return untranslated('DX8TextureManagerClass::Recreate_Textures') }
}
