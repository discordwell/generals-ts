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

// Translated to TypeScript and changed: Credits.h and Credits.cpp.

import {
  CREDIT_SPACE_OFFSET, CREDIT_STYLE_BLANK, CREDIT_STYLE_COLUMN, CREDIT_STYLE_NORMAL, CREDIT_STYLE_POSITION, CREDIT_STYLE_TITLE, CreditStyleNames, type DisplayString, type FieldParse,
  type FontDesc, G, GameGetColorComponents, GameMakeColor, ICoord2D, INI, INILoadType, SubsystemInterface, partScale, ref, theTypeTable, translate_AsciiString,
} from './all.ts'
import { SUPPORTERS } from '../supporters.ts'

const fround = Math.fround

const width = ref(0)
const height = ref(0)
const r = ref(0)
const g = ref(0)
const b = ref(0)
const a = ref(0)

const getFont = (desc: FontDesc) => G.TheFontLibrary!.getFont(desc.name, G.TheGlobalLanguageData!.adjustFontSize(desc.size), desc.bold)

export class CreditsLine {
  // parsing variables
  m_style: number = CREDIT_STYLE_BLANK
  m_text: string = ''
  m_secondText: string = ''
  m_done: boolean = false
  /** one of ours, set as a whole */
  m_isOurs: boolean = false

  // drawing variables
  m_displayString: DisplayString | null = null
  m_secondDisplayString: DisplayString | null = null
  readonly m_pos: ICoord2D = new ICoord2D()
  m_height: number = 0
  m_color: number = 0

  destroy(): void {
    if (this.m_displayString) G.TheDisplayStringManager!.freeDisplayString(this.m_displayString)
    if (this.m_secondDisplayString) G.TheDisplayStringManager!.freeDisplayString(this.m_secondDisplayString)

    this.m_displayString = null
    this.m_secondDisplayString = null
  }
}

export class CreditsManager extends SubsystemInterface {
  /** the parse table */
  static readonly m_creditsFieldParseTable: readonly FieldParse<CreditsManager>[] = [
    ['ScrollRate', INI.parseInt, null, 'm_scrollRate'],
    ['ScrollRateEveryFrames', INI.parseInt, null, 'm_scrollRatePerFrames'],
    ['ScrollDown', INI.parseBool, null, 'm_scrollDown'],
    ['TitleColor', INI.parseColorInt, null, 'm_titleColor'],
    ['MinorTitleColor', INI.parseColorInt, null, 'm_positionColor'],
    ['NormalColor', INI.parseColorInt, null, 'm_normalColor'],
    ['Style', INI.parseLookupList, CreditStyleNames, 'm_currentStyle'],
    ['Blank', CreditsManager.parseBlank, null, 0],
    ['Text', CreditsManager.parseText, null, 0],

    [null, null, null, 0], // keep this last
  ]

  m_creditLineList: CreditsLine[] = []
  /** The iterator is the index of the line that comes next. */
  m_creditLineListIt: number = 0

  m_displayedCreditLineList: CreditsLine[] = []

  /** in pixels */
  m_scrollRate: number = 1
  m_scrollRatePerFrames: number = 1
  /** if TRUE text will come from the top to the bottom if False, it will go from the bottom up */
  m_scrollDown: boolean = true

  m_titleColor: number = GameMakeColor(255, 255, 255, 255)
  m_positionColor: number = GameMakeColor(255, 255, 255, 255)
  m_normalColor: number = GameMakeColor(255, 255, 255, 255)

  m_currentStyle: number = CREDIT_STYLE_NORMAL

  m_isFinished: boolean = false

  m_framesSinceStarted: number = 0
  m_normalFontHeight: number = 10

  override destroy(): void {
    this.m_displayedCreditLineList.length = 0
    for (const cLine of this.m_creditLineList.splice(0)) cLine.destroy()
  }

  override init(): void {
    this.m_isFinished = false
    this.m_creditLineListIt = 0
    this.m_framesSinceStarted = 0
  }

  load(): void {
    const ini = new INI()
    // Read from INI all the ControlBarSchemes
    ini.load('Data\\INI\\Credits.ini', INILoadType.INI_LOAD_OVERWRITE, null)
    this.addSupporters(SUPPORTERS)

    if (this.m_scrollRatePerFrames <= 0) this.m_scrollRatePerFrames = 1
    if (this.m_scrollRate <= 0) this.m_scrollRate = 1

    const font = getFont(G.TheGlobalLanguageData!.m_creditsNormalFont)

    // The check is the reference's.
    this.m_normalFontHeight = font ? font.height : 0
  }

  override reset(): void {
    this.m_displayedCreditLineList.length = 0
    this.m_isFinished = false
    this.m_creditLineListIt = 0
    this.m_framesSinceStarted = 0
  }

  override update(): void {
    if (this.m_isFinished) return
    this.m_framesSinceStarted++

    if (this.m_framesSinceStarted % this.m_scrollRatePerFrames !== 0) return

    let yTest = 0
    const start = this.m_scrollDown ? 0 : G.TheDisplay!.getHeight()
    const end = this.m_scrollDown ? G.TheDisplay!.getHeight() : 0
    const offsetStartMultiplyer = this.m_scrollDown ? -1 : 0 // if we're scrolling from the top, we need to subtract the height
    const offsetEndMultiplyer = this.m_scrollDown ? 0 : 1
    const directionMultiplyer = this.m_scrollDown ? 1 : -1
    // As many lines go by on a large screen as on a small one. In the original it is so many pixels on each, and they creep where the text has grown.
    const turn = this.m_framesSinceStarted / this.m_scrollRatePerFrames, rate = this.m_scrollRate * partScale()
    const step = Math.round(turn * rate) - Math.round((turn - 1) * rate)
    const displayed = this.m_displayedCreditLineList
    for (let drawIt = 0; drawIt < displayed.length;) {
      const cLine = displayed[drawIt]!
      cLine.m_pos.y += step * directionMultiplyer
      yTest = cLine.m_pos.y + (cLine.m_height + CREDIT_SPACE_OFFSET) * offsetEndMultiplyer
      if ((this.m_scrollDown && yTest > end) || (!this.m_scrollDown && yTest < end)) {
        G.TheDisplayStringManager!.freeDisplayString(cLine.m_displayString)
        G.TheDisplayStringManager!.freeDisplayString(cLine.m_secondDisplayString)
        cLine.m_displayString = null
        cLine.m_secondDisplayString = null
        displayed.splice(drawIt, 1)
      } else {
        drawIt++
      }
    }

    // is it time to add a new string?
    if (!((this.m_scrollDown && yTest >= start) || (!this.m_scrollDown && yTest <= start))) return

    if (displayed.length === 0 && this.m_creditLineListIt === this.m_creditLineList.length) this.m_isFinished = true

    if (this.m_creditLineListIt === this.m_creditLineList.length) return

    const cLine = this.m_creditLineList[this.m_creditLineListIt]!
    const makeString = (text: string, desc: FontDesc): DisplayString | null => {
      const ds = G.TheDisplayStringManager!.newDisplayString()
      if (!ds) return null
      const font = getFont(desc)
      ds.setFont(font)
      ds.setText((cLine.m_isOurs && font?.fontData?.Store_Whole(text)) || text)
      ds.getSize(width, height)
      cLine.m_height = height.value
      cLine.m_pos.x = Math.trunc(G.TheDisplay!.getWidth() / 2) - Math.trunc(width.value / 2)
      cLine.m_pos.y = start + cLine.m_height * offsetStartMultiplyer
      return ds
    }
    const language = G.TheGlobalLanguageData
    switch (cLine.m_style) {
      case CREDIT_STYLE_TITLE:
        cLine.m_color = this.m_titleColor

        if (language && cLine.m_text !== '') {
          const ds = makeString(cLine.m_text, language.m_creditsTitleFont)
          if (!ds) return
          cLine.m_displayString = ds
        }
        break
      case CREDIT_STYLE_POSITION:
        cLine.m_color = this.m_positionColor

        if (language && cLine.m_text !== '') {
          const ds = makeString(cLine.m_text, language.m_creditsPositionFont)
          if (!ds) return
          cLine.m_displayString = ds
        }
        break
      case CREDIT_STYLE_NORMAL:
        cLine.m_color = this.m_normalColor

        if (language && cLine.m_text !== '') {
          const ds = makeString(cLine.m_text, language.m_creditsNormalFont)
          if (!ds) return
          cLine.m_displayString = ds
        }
        break
      case CREDIT_STYLE_COLUMN:
        cLine.m_color = this.m_normalColor

        if (language && cLine.m_text !== '') {
          const ds = makeString(cLine.m_text, language.m_creditsNormalFont)
          if (!ds) return
          cLine.m_displayString = ds
        }
        if (language && cLine.m_secondText !== '') {
          const ds = makeString(cLine.m_secondText, language.m_creditsNormalFont)
          if (!ds) return
          cLine.m_secondDisplayString = ds
        }
        break
      case CREDIT_STYLE_BLANK:
        cLine.m_height = this.m_normalFontHeight
        cLine.m_pos.y = start + cLine.m_height * offsetStartMultiplyer
        break
    }

    displayed.push(cLine)

    this.m_creditLineListIt++
  }

  override draw(): void {
    const TheDisplay = G.TheDisplay!
    for (const cLine of this.m_displayedCreditLineList) {
      const y = cLine.m_pos.y
      const heightChunk = Math.trunc(TheDisplay.getHeight() / 3)
      let perc: number
      if (y < heightChunk || y > heightChunk * 2) {
        // adjust the color
        if (y < 0 || y > TheDisplay.getHeight()) perc = 0
        else if (y < heightChunk) perc = fround(y / heightChunk)
        else perc = fround(1 - fround((y - 2 * heightChunk) / heightChunk))
      } else {
        perc = 1
      }
      GameGetColorComponents(cLine.m_color, r, g, b, a)
      const alpha = Math.trunc(fround(a.value * perc))
      const color = GameMakeColor(r.value, g.value, b.value, alpha)
      const bColor = GameMakeColor(0, 0, 0, alpha)

      switch (cLine.m_style) {
        case CREDIT_STYLE_TITLE:
        case CREDIT_STYLE_POSITION:
        case CREDIT_STYLE_NORMAL:
          if (cLine.m_displayString) cLine.m_displayString.draw_Int_Int_Color_Color_Int_Int(cLine.m_pos.x, y, color, bColor, 1, 1)
          break
        case CREDIT_STYLE_COLUMN: {
          const chunk = Math.trunc(TheDisplay.getWidth() / 3)
          if (cLine.m_displayString) {
            cLine.m_displayString.getSize(width, height)
            cLine.m_displayString.draw_Int_Int_Color_Color_Int_Int(chunk - Math.trunc(width.value / 2), y, color, bColor, 1, 1)
          }
          if (cLine.m_secondDisplayString) {
            cLine.m_secondDisplayString.getSize(width, height)
            cLine.m_secondDisplayString.draw_Int_Int_Color_Color_Int_Int(2 * chunk - Math.trunc(width.value / 2), y, color, bColor, 1, 1)
          }
          break
        }
      }
    }
  }

  getFieldParse(): readonly FieldParse<CreditsManager>[] { return CreditsManager.m_creditsFieldParseTable }

  static parseBlank(ini: INI, instance: CreditsManager, store: unknown, userData: unknown): void {
    instance.addBlank()
  }

  static parseText(ini: INI, instance: CreditsManager, store: unknown, userData: unknown): void {
    const asciiString = ini.getNextQuotedAsciiString()
    instance.addText(asciiString)
  }

  isFinished(): boolean { return this.m_isFinished }

  addBlank(): void {
    const cLine = new CreditsLine()
    cLine.m_style = CREDIT_STYLE_BLANK
    this.m_creditLineList.push(cLine)
  }

  addText(text: string): void {
    const cLine = new CreditsLine()

    switch (this.m_currentStyle) {
      case CREDIT_STYLE_TITLE:
      case CREDIT_STYLE_POSITION:
      case CREDIT_STYLE_NORMAL:
        cLine.m_text = this.getUnicodeString(text)
        cLine.m_style = this.m_currentStyle
        this.m_creditLineList.push(cLine)
        break
      case CREDIT_STYLE_COLUMN: {
        const rcLine = this.m_creditLineList.at(-1)
        if (!rcLine || rcLine.m_style !== CREDIT_STYLE_COLUMN || rcLine.m_done) {
          cLine.m_text = this.getUnicodeString(text)
          cLine.m_style = CREDIT_STYLE_COLUMN
          this.m_creditLineList.push(cLine)
        } else {
          rcLine.m_secondText = this.getUnicodeString(text)
          rcLine.m_done = true
          cLine.destroy()
        }
        break
      }
      default:
        cLine.destroy()
    }
  }

  /** Ours, behind the last of the game's and before the blank lines at their end. Nothing where there is no name. */
  addSupporters(groups: typeof SUPPORTERS): void {
    const lines = this.m_creditLineList
    const blanks = lines.splice(lines.findLastIndex(({ m_style }) => m_style !== CREDIT_STYLE_BLANK) + 1)
    const add = (style: number, text = ''): void => void lines.push(Object.assign(new CreditsLine(), { m_style: style, m_text: text, m_isOurs: true }))
    for (const { title, names } of groups) {
      if (names.length === 0) continue
      for (let i = 0; i < 3; i++) add(CREDIT_STYLE_BLANK) // as between the parts of the game's
      add(CREDIT_STYLE_TITLE, title)
      for (const name of names) add(CREDIT_STYLE_NORMAL, name)
    }
    lines.push(...blanks)
  }

  getUnicodeString(str: string): string {
    if (str === '<BLANK>') return ''

    if (str.includes(':')) return G.TheGameText!.fetch(str)
    return translate_AsciiString(str)
  }
}

/** INI::parseCredits */
export function parseCredits(ini: INI): void {
  // find existing item if present
  if (!G.TheCredits) return

  // parse the ini definition
  ini.initFromINI(G.TheCredits, G.TheCredits.getFieldParse())
}
theTypeTable.Credits = parseCredits
