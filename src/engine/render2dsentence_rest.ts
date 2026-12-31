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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/Render2DSentence.h. Take this line away when the file is translated.

import { FontCharsClass, type Ref, Render2DClass, ShaderClass, SurfaceClass, TextureClass, Vector2, blank, untranslated } from './all.ts'

export class FontCharsClassCharDataStruct {
  Value: unknown = null
  Width: number = 0
  Buffer: number | null = null
  glueEnforcer(): number { return untranslated('FontCharsClassCharDataStruct::glueEnforcer') }
}

export class FontCharsBuffer {
  Buffer: (number)[] = Array.from({ length: 32768 }, () => 0)
  glueEnforcer(): number { return untranslated('FontCharsBuffer::glueEnforcer') }
}

export class Render2DSentenceClass {
  SentenceData: unknown = null
  PendingSurfaces: unknown = null
  Renderers: unknown = null
  Font: FontCharsClass | null = null
  BaseLocation: Vector2 = blank(() => new Vector2())
  Location: Vector2 = blank(() => new Vector2())
  Cursor: Vector2 = blank(() => new Vector2())
  TextureOffset: unknown = null
  TextureStartX: number = 0
  CurrTextureSize: number = 0
  TextureSizeHint: number = 0
  CurSurface: SurfaceClass | null = null
  MonoSpaced: boolean = false
  WrapWidth: number = 0
  Centered: boolean = false
  ClipRect: unknown = null
  DrawExtents: unknown = null
  IsClippedEnabled: boolean = false
  ParseHotKey: boolean = false
  useHardWordWrap: boolean = false
  LockedPtr: number | null = null
  LockedStride: number = 0
  CurTexture: TextureClass | null = null
  Shader: ShaderClass = blank(() => new ShaderClass())
  constructor() {  }
  destroy(): void { return untranslated('Render2DSentenceClass::~Render2DSentenceClass') }
  Render(): void { return untranslated('Render2DSentenceClass::Render') }
  Reset(): void { return untranslated('Render2DSentenceClass::Reset') }
  Reset_Polys(): void { return untranslated('Render2DSentenceClass::Reset_Polys') }
  Peek_Font(): FontCharsClass | null { return untranslated('Render2DSentenceClass::Peek_Font') }
  Set_Font(font: FontCharsClass | null): void { return untranslated('Render2DSentenceClass::Set_Font') }
  Set_Location(loc: Vector2): void { return untranslated('Render2DSentenceClass::Set_Location') }
  Set_Base_Location(loc: Vector2): void { return untranslated('Render2DSentenceClass::Set_Base_Location') }
  Set_Wrapping_Width(width: number): boolean { return untranslated('Render2DSentenceClass::Set_Wrapping_Width') }
  Set_Word_Wrap_Centered(isCentered: boolean): boolean { return untranslated('Render2DSentenceClass::Set_Word_Wrap_Centered') }
  Set_Hot_Key_Parse(parseHotKey: boolean): void { return untranslated('Render2DSentenceClass::Set_Hot_Key_Parse') }
  Set_Use_Hard_Word_Wrap(useHardWrap: boolean): void { return untranslated('Render2DSentenceClass::Set_Use_Hard_Word_Wrap') }
  Set_Clipping_Rect(rect: unknown): void { return untranslated('Render2DSentenceClass::Set_Clipping_Rect') }
  Is_Clipping_Enabled(): boolean { return untranslated('Render2DSentenceClass::Is_Clipping_Enabled') }
  Enable_Clipping(onoff: boolean): void { return untranslated('Render2DSentenceClass::Enable_Clipping') }
  Make_Additive(): void { return untranslated('Render2DSentenceClass::Make_Additive') }
  Get_Shader(): ShaderClass { return untranslated('Render2DSentenceClass::Get_Shader') }
  Set_Shader(shader: ShaderClass): void { return untranslated('Render2DSentenceClass::Set_Shader') }
  Get_Draw_Extents(): unknown { return untranslated('Render2DSentenceClass::Get_Draw_Extents') }
  Get_Text_Extents(text: unknown): Vector2 { return untranslated('Render2DSentenceClass::Get_Text_Extents') }
  Get_Formatted_Text_Extents(text: unknown): Vector2 { return untranslated('Render2DSentenceClass::Get_Formatted_Text_Extents') }
  Build_Sentence(text: unknown, hkX: Ref<number> | null, hkY: Ref<number> | null): void { return untranslated('Render2DSentenceClass::Build_Sentence') }
  Draw_Sentence(color?: number): void { return untranslated('Render2DSentenceClass::Draw_Sentence') }
  Set_Texture_Size_Hint(hint: number): void { return untranslated('Render2DSentenceClass::Set_Texture_Size_Hint') }
  Get_Texture_Size_Hint(): number { return untranslated('Render2DSentenceClass::Get_Texture_Size_Hint') }
  Set_Mono_Spaced(onoff: boolean): void { return untranslated('Render2DSentenceClass::Set_Mono_Spaced') }
  Reset_Sentence_Data(): void { return untranslated('Render2DSentenceClass::Reset_Sentence_Data') }
  Build_Textures(): void { return untranslated('Render2DSentenceClass::Build_Textures') }
  Record_Sentence_Chunk(): void { return untranslated('Render2DSentenceClass::Record_Sentence_Chunk') }
  Allocate_New_Surface(text: unknown, justCalcExtents?: boolean): void { return untranslated('Render2DSentenceClass::Allocate_New_Surface') }
  Release_Pending_Surfaces(): void { return untranslated('Render2DSentenceClass::Release_Pending_Surfaces') }
  Build_Sentence_Centered(text: unknown, hkX: Ref<number> | null, hkY: Ref<number> | null): void { return untranslated('Render2DSentenceClass::Build_Sentence_Centered') }
  Build_Sentence_Not_Centered(text: unknown, hkX: Ref<number> | null, hkY: Ref<number> | null, justCalcExtents?: boolean): Vector2 { return untranslated('Render2DSentenceClass::Build_Sentence_Not_Centered') }
}

export class Render2DSentenceClass_SentenceDataStruct {
  Surface: SurfaceClass | null = null
  ScreenRect: unknown = null
  UVRect: unknown = null
  equals(src: Render2DSentenceClass_SentenceDataStruct): boolean { return untranslated('Render2DSentenceClass::SentenceDataStruct::operator==') }
  notEquals(src: Render2DSentenceClass_SentenceDataStruct): boolean { return untranslated('Render2DSentenceClass::SentenceDataStruct::operator!=') }
}

export class Render2DSentenceClass_PendingSurfaceStruct {
  Surface: SurfaceClass | null = null
  Renderers: unknown = null
  equals(src: Render2DSentenceClass_PendingSurfaceStruct): boolean { return untranslated('Render2DSentenceClass::PendingSurfaceStruct::operator==') }
  notEquals(src: Render2DSentenceClass_PendingSurfaceStruct): boolean { return untranslated('Render2DSentenceClass::PendingSurfaceStruct::operator!=') }
}

export class Render2DSentenceClass_RendererDataStruct {
  Renderer: Render2DClass | null = null
  Surface: SurfaceClass | null = null
  equals(src: Render2DSentenceClass_RendererDataStruct): boolean { return untranslated('Render2DSentenceClass::RendererDataStruct::operator==') }
  notEquals(src: Render2DSentenceClass_RendererDataStruct): boolean { return untranslated('Render2DSentenceClass::RendererDataStruct::operator!=') }
}
