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

// Translated to TypeScript and changed: W3DDisplayStringManager.cpp and W3DDisplayStringManager.h.

import { type DisplayString, DisplayStringManager, G, W3DDisplayString } from './all.ts'

const MAX_GROUPS = 10
/** any string not rendered after this many frames will have its render resources freed */
const w3dCleanupTime = 60

export class W3DDisplayStringManager extends DisplayStringManager {
  private readonly m_groupNumeralStrings: (DisplayString | null)[] = Array.from({ length: MAX_GROUPS }, () => null)
  private m_formationLetterDisplayString: DisplayString | null = null

  override destroy(): void {
    for (let i = 0; i < MAX_GROUPS; ++i) {
      this.freeDisplayString(this.m_groupNumeralStrings[i]!)
      this.m_groupNumeralStrings[i] = null
    }

    this.freeDisplayString(this.m_formationLetterDisplayString)
    this.m_formationLetterDisplayString = null
    super.destroy()
  }

  override postProcessLoad(): void {
    // Get the font.
    const { m_fontName, m_fontSize, m_fontIsBold } = G.TheDrawGroupInfo!
    const font = G.TheFontLibrary!.getFont(m_fontName, m_fontSize, m_fontIsBold)
    const make = (label: string): DisplayString => {
      const string = this.newDisplayString()
      string.setFont(font)
      string.setText(G.TheGameText!.fetch(label))
      return string
    }

    for (let i = 0; i < MAX_GROUPS; ++i) this.m_groupNumeralStrings[i] = make(`NUMBER:${i}`)
    this.m_formationLetterDisplayString = make('LABEL:FORMATION')
  }

  /** Allocate a new display string and tie it to the master list so we can keep track of it */
  override newDisplayString(): DisplayString {
    const newString = new W3DDisplayString()

    // assign a default font
    this.setDefaultFont(newString)

    // link string to list
    this.link(newString)
    return newString
  }

  /**
   * Update method for our display string Manager ... if it's been too long since the last time a string has been rendered, we will free the rendering resources of the string, if it needs to render
   * again the DisplayString will have to rebuild the rendering data before the draw will work
   */
  override update(): void {
    // call base in case we add something later
    super.update()

    // if the m_currentCheckpoint is valid, use it for the starting point for the search
    let string = (this.m_currentCheckpoint ?? this.m_stringList) as W3DDisplayString | null
    const currFrame = G.TheGameClient!.getFrame()

    // looping through all the strings eats up a lot of ambient time. Instead, loop through 10 (arbitrarily chosen) or till the end is hit.
    for (let numStrings = 10; numStrings && string; numStrings--) {
      // has this string "expired" in terms of using resources, a string with a resource frame of zero isn't using any resources at all
      if (string.m_lastResourceFrame !== 0 && (currFrame - string.m_lastResourceFrame) >>> 0 > w3dCleanupTime) {
        // free the resources
        string.m_textRenderer.Reset()
        string.m_textRendererHotKey.Reset()
        // mark data in the string as changed so that if it needs to be drawn again it will know to reconstruct the render data
        string.m_textChanged = true

        // set the last resource frame to zero, this allows us to ignore it in future cleanup passes of this update routine
        string.m_lastResourceFrame = 0
      }

      // move to next string
      string = string.next() as W3DDisplayString | null
    }

    // reset the starting point for our next search
    this.m_currentCheckpoint = string
  }

  override getGroupNumeralString(numeral: number): DisplayString | null { return this.m_groupNumeralStrings[numeral] ?? this.m_groupNumeralStrings[0]! }
  override getFormationLetterString(): DisplayString | null { return this.m_formationLetterDisplayString }
}
