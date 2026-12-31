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

// Translated to TypeScript and changed: W3DGameFont.cpp and W3DGameFont.h. Fonts are not counted, so releaseFontData has nothing to release: the asset manager keeps them.

import { FontLibrary, G, type GameFont, WW3DAssetManager } from './all.ts'

export class W3DFontLibrary extends FontLibrary {
  /** Load a font */
  override loadFontData(font: GameFont | null): boolean {
    // sanity
    if (font === null) return false

    // sanity check the size - anything over 100 is probably wrong. -MW
    if (font.pointSize >>> 0 > 100) return false

    // get the font data from the asset manager
    const TheAssetManager = WW3DAssetManager.Get_Instance()!
    const fontChar = TheAssetManager.Get_FontChars(font.nameString, font.pointSize, font.bold)

    // assign font data
    font.fontData = fontChar
    font.height = fontChar.Get_Char_Height()

    // load unicode of same point size
    const { TheGlobalLanguageData } = G
    fontChar.AlternateUnicodeFont = TheAssetManager.Get_FontChars(TheGlobalLanguageData ? TheGlobalLanguageData.m_unicodeFontName : 'Arial Unicode MS', font.pointSize, font.bold)

    // all done and loaded
    return true
  }

  /** Release font data */
  override releaseFontData(font: GameFont | null): void { if (font) font.fontData = null }
}
