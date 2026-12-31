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
}
