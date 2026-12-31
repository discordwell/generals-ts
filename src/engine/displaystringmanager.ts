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

// Translated to TypeScript and changed: DisplayStringManager.h and DisplayStringManager.cpp, with DisplayStringManagerDummy of the reference.

import { type DisplayString, DisplayStringDummy, G, SubsystemInterface } from './all.ts'

export abstract class DisplayStringManager extends SubsystemInterface {
  m_stringList: DisplayString | null = null
  m_currentCheckpoint: DisplayString | null = null
  override destroy(): void {
    // we only keep track of the strings, we do NOT de-allocate them, our
    // list better be cleaned out before we destroy ourselves
    super.destroy()
  }
  override init(): void {}
  override reset(): void {}
  override update(): void {}
  abstract newDisplayString(): DisplayString | null
  abstract getGroupNumeralString(numeral: number): DisplayString | null
  abstract getFormationLetterString(): DisplayString | null
  link(string: DisplayString): void {
    string.m_next = this.m_stringList
    if (this.m_stringList) this.m_stringList.m_prev = string

    this.m_stringList = string
  }
  unLink(string: DisplayString): void {
    if (string.m_next) string.m_next.m_prev = string.m_prev
    if (string.m_prev) string.m_prev.m_next = string.m_next
    else {
      this.m_stringList = string.m_next
    }
  }

  /** Remove a display string from the master list and delete the data. The reference has moved this function here from W3DDisplayStringManager. */
  freeDisplayString(string: DisplayString | null): void {
    // sanity
    if (string === null) return

    // unlink
    this.unLink(string)

    // if the string happens to fall where our current checkpoint was, set the checkpoint to null
    if (this.m_currentCheckpoint === string) this.m_currentCheckpoint = null

    // free data
    string.destroy()
  }

  /** Assign the default font to a new display string. The reference has made this function of what both heirs do. */
  setDefaultFont(string: DisplayString): void {
    if (G.TheGlobalLanguageData && G.TheGlobalLanguageData.m_defaultDisplayStringFont.name !== '') {
      const font = G.TheGlobalLanguageData.m_defaultDisplayStringFont
      string.setFont(G.TheFontLibrary!.getFont(font.name, font.size, font.bold))
    } else string.setFont(G.TheFontLibrary!.getFont('Times New Roman', 12, false))
  }
}

/** Of the reference: a DisplayStringManager that makes strings of the class DisplayStringDummy, for a run without a screen. */
export class DisplayStringManagerDummy extends DisplayStringManager {
  /** shared by all group numerals and the formation letter */
  m_markerString: DisplayString | null = null

  override destroy(): void {
    this.freeDisplayString(this.m_markerString)
    this.m_markerString = null
    super.destroy()
  }

  override postProcessLoad(): void {
    this.m_markerString = this.newDisplayString()
  }

  /** The default font of W3DDisplayStringManager, because callers read the font height */
  override newDisplayString(): DisplayString {
    const newString = new DisplayStringDummy()
    this.setDefaultFont(newString)
    this.link(newString)
    return newString
  }

  override getGroupNumeralString(numeral: number): DisplayString | null { return this.m_markerString }
  override getFormationLetterString(): DisplayString | null { return this.m_markerString }
}
