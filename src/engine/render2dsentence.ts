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

// Translated to TypeScript and changed: the name of a font in render2dsentence.cpp and render2dsentence.h. Its characters are drawn by whoever draws.

import { FontCharsClassCharDataStruct, untranslated } from './all.ts'
import { compareNoCase, format } from './asciistring.ts'

export class FontCharsClass {
  private Name = ''
  private GDIFontName = ''
  private PointSize = 0
  private IsBold = false

  Initialize_GDI_Font(font_name: string, point_size: number, is_bold: boolean): void {
    this.Name = format('%s%d', font_name, point_size)
    this.GDIFontName = font_name
    this.PointSize = point_size
    this.IsBold = is_bold
  }
  Is_Font(font_name: string, point_size: number, is_bold: boolean): boolean {
    return compareNoCase(this.GDIFontName, font_name) === 0 && point_size === this.PointSize && is_bold === this.IsBold
  }
  Get_Name(): string { return this.Name }

  // Not translated yet.
  AlternateUnicodeFont: FontCharsClass | null = null
  BufferList: unknown = null
  CurrPixelOffset: number = 0
  CharHeight: number = 0
  CharAscent: number = 0
  CharOverhang: number = 0
  PixelOverlap: number = 0
  OldGDIFont: unknown = null
  OldGDIBitmap: unknown = null
  GDIBitmap: unknown = null
  GDIFont: unknown = null
  GDIBitmapBits: number | null = null
  MemDC: unknown = null
  ASCIICharArray: (FontCharsClassCharDataStruct | null)[] = Array.from({ length: 256 }, () => null)
  UnicodeCharArray: FontCharsClassCharDataStruct | null = null
  FirstUnicodeChar: number = 0
  LastUnicodeChar: number = 0
  glueEnforcer(): number { return untranslated('FontCharsClass::glueEnforcer') }
  destroy(): void { return untranslated('FontCharsClass::~FontCharsClass') }
  Get_Char_Height(): number { return untranslated('FontCharsClass::Get_Char_Height') }
  Get_Char_Width(ch: unknown): number { return untranslated('FontCharsClass::Get_Char_Width') }
  Get_Char_Spacing(ch: unknown): number { return untranslated('FontCharsClass::Get_Char_Spacing') }
  Get_Extra_Overlap(): number { return untranslated('FontCharsClass::Get_Extra_Overlap') }
  Blit_Char(ch: unknown, dest_ptr: number | null, dest_stride: number, x: number, y: number): void { return untranslated('FontCharsClass::Blit_Char') }
  Create_GDI_Font(font_name: string | null): void { return untranslated('FontCharsClass::Create_GDI_Font') }
  Free_GDI_Font(): void { return untranslated('FontCharsClass::Free_GDI_Font') }
  Store_GDI_Char(ch: unknown): FontCharsClassCharDataStruct | null { return untranslated('FontCharsClass::Store_GDI_Char') }
  Update_Current_Buffer(char_width: number): void { return untranslated('FontCharsClass::Update_Current_Buffer') }
  Get_Char_Data(ch: unknown): FontCharsClassCharDataStruct | null { return untranslated('FontCharsClass::Get_Char_Data') }
  Grow_Unicode_Array(ch: unknown): void { return untranslated('FontCharsClass::Grow_Unicode_Array') }
  Free_Character_Arrays(): void { return untranslated('FontCharsClass::Free_Character_Arrays') }
}
