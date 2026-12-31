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

// Translated to TypeScript and changed: GameFont.h and GameFont.cpp, with FontLibraryDummy of the reference and its limits for the size of a font.

import { type FontCharsClass, SubsystemInterface } from './all.ts'

const FONT_POINT_SIZE_MAX = 512

export class GameFont {
  next: GameFont | null = null
  nameString: string = ''
  pointSize: number = 0
  height: number = 0
  fontData: FontCharsClass | null = null
  bold: boolean = false
  destroy(): void {}
}

export abstract class FontLibrary extends SubsystemInterface {
  m_fontList: GameFont | null = null
  m_count: number = 0
  override destroy(): void {
    // delete all font data
    this.deleteAllFonts()
    super.destroy()
  }
  override init(): void {}
  override reset(): void {
    // delete all font data
    this.deleteAllFonts()
  }
  override update(): void {}
  getFont(name: string, pointSize: number, bold: boolean): GameFont | null {
    if (pointSize < 1) return null
    if (pointSize > FONT_POINT_SIZE_MAX) pointSize = FONT_POINT_SIZE_MAX

    // search for font in list
    for (let font = this.m_fontList; font; font = font.next) {
      if (font.pointSize === pointSize && font.bold === bold && font.nameString === name) return font // found
    }

    // font not found, allocate a new font element
    const font = new GameFont()

    // copy font data over to new element
    font.nameString = name
    font.pointSize = pointSize
    font.bold = bold
    font.fontData = null

    // load the device specific data pointer
    if (!this.loadFontData(font)) {
      font.destroy()
      return null
    }

    // tie font into list
    this.linkFont(font)

    // all is done and loaded
    return font
  }
  firstFont(): GameFont | null { return this.m_fontList }
  nextFont(font: GameFont | null): GameFont | null {
    if (font) return font.next
    return null
  }
  getCount(): number { return this.m_count }
  deleteAllFonts(): void {
    // release all the fonts
    while (this.m_fontList) {
      // get temp pointer to this font
      const font = this.m_fontList

      // remove font fron the list, this will change m_fontList
      this.unlinkFont(font)

      // release font data
      this.releaseFontData(font)

      // delete the font list element
      font.destroy()
    }
  }
  linkFont(font: GameFont | null): void {
    // sanity
    if (font === null) return

    // link it
    font.next = this.m_fontList
    this.m_fontList = font

    // increment linked count
    this.m_count++
  }
  unlinkFont(font: GameFont | null): void {
    // sanity
    if (font === null) return

    // sanity check and make sure this font is actually in this library
    let other: GameFont | null
    for (other = this.m_fontList; other; other = other.next) if (other === font) break
    if (other === null) return

    // scan for the font pointing to the one we're going to unlink
    for (other = this.m_fontList; other; other = other.next) if (other.next === font) break

    //
    // if nothing was fount this was at the head of the list, otherwise
    // remove from chain
    //
    if (other === null) this.m_fontList = font.next
    else other.next = font.next

    // clean up this font we just unlinked just to be cool!
    font.next = null

    // we now have one less font on the list
    this.m_count--
  }
  abstract loadFontData(font: GameFont | null): boolean
  releaseFontData(font: GameFont | null): void {}
}

/** Of the reference: a FontLibrary that makes no device fonts, for a run without a screen. */
export class FontLibraryDummy extends FontLibrary {
  override loadFontData(font: GameFont): boolean {
    font.height = font.pointSize
    return true
  }
}
