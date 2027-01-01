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

// Translated to TypeScript and changed: MultiplayerSettings.cpp, MultiplayerSettings.h.
//
// The reference adds 100000, 150000 and 200000 to the choices of starting money. The port has the game's own.

import { type FieldParse, INI, Money, PLAYERTEMPLATE_OBSERVER, PLAYERTEMPLATE_RANDOM, RGBColor, SubsystemInterface } from './all.ts'
import { MORE_COLOURS } from './manycolours.ts'

export class MultiplayerColorDefinition {
  /** The parse table for INI definition. */
  static readonly m_colorFieldParseTable: readonly FieldParse<MultiplayerColorDefinition>[] = [
    ['TooltipName', INI.parseAsciiString, null, 'm_tooltipName'],
    ['RGBColor', INI.parseRGBColor, null, 'm_rgbValue'],
    ['RGBNightColor', INI.parseRGBColor, null, 'm_rgbValueNight'],
  ]

  /** Tooltip name for color combo box (AsciiString to pass to TheGameText->fetch()). */
  m_tooltipName: string = ''
  readonly m_rgbValue = new RGBColor()
  declare m_color: number
  readonly m_rgbValueNight = new RGBColor()
  declare m_colorNight: number

  constructor() {
    this.m_rgbValue.setFromInt(0xffffffff | 0)
    this.m_rgbValueNight.set(this.m_rgbValue)
    this.m_color = 0xffffffff | 0
    this.m_colorNight = this.m_color
  }

  getFieldParse(): readonly FieldParse<MultiplayerColorDefinition>[] { return MultiplayerColorDefinition.m_colorFieldParseTable }
  getTooltipName(): string { return this.m_tooltipName }
  getRGBValue(): RGBColor { return this.m_rgbValue.clone() }
  getRGBNightValue(): RGBColor { return this.m_rgbValueNight.clone() }
  getColor(): number { return this.m_color }
  getNightColor(): number { return this.m_colorNight }

  set(other: MultiplayerColorDefinition): this {
    this.m_tooltipName = other.getTooltipName()
    this.m_rgbValue.set(other.getRGBValue())
    this.m_color = other.getColor()
    this.m_rgbValueNight.set(other.getRGBNightValue())
    this.m_colorNight = other.getNightColor()
    return this
  }

  setColor(rgb: RGBColor): void { this.m_color = rgb.getAsInt() | (0xff << 24) }
  setNightColor(rgb: RGBColor): void { this.m_colorNight = rgb.getAsInt() | (0xff << 24) }
}

export class MultiplayerSettings extends SubsystemInterface {
  /** The parse table for INI definition. */
  static readonly m_multiplayerSettingsFieldParseTable: readonly FieldParse<MultiplayerSettings>[] = [
    ['InitialCreditsMin', INI.parseInt, null, 'm_initialCreditsMin'], // The first two are in Generals only.
    ['InitialCreditsMax', INI.parseInt, null, 'm_initialCreditsMax'],
    ['StartCountdownTimer', INI.parseInt, null, 'm_startCountdownTimerSeconds'],
    ['MaxBeaconsPerPlayer', INI.parseInt, null, 'm_maxBeaconsPerPlayer'],
    ['UseShroud', INI.parseBool, null, 'm_isShroudInMultiplayer'],
    ['ShowRandomPlayerTemplate', INI.parseBool, null, 'm_showRandomPlayerTemplate'],
    ['ShowRandomStartPos', INI.parseBool, null, 'm_showRandomStartPos'],
    ['ShowRandomColor', INI.parseBool, null, 'm_showRandomColor'],
  ]

  m_initialCreditsMin: number = 0
  m_initialCreditsMax: number = 0
  m_startCountdownTimerSeconds: number = 0
  m_maxBeaconsPerPlayer: number = 3
  m_isShroudInMultiplayer: boolean = true
  m_showRandomPlayerTemplate: boolean = true
  m_showRandomStartPos: boolean = true
  m_showRandomColor: boolean = true

  /** The keys are 0, 1, 2 and so on, so the Map is walked in their order. */
  readonly m_colorList = new Map<number, MultiplayerColorDefinition>()
  m_numColors: number = 0
  readonly m_observerColor = new MultiplayerColorDefinition()
  readonly m_randomColor = new MultiplayerColorDefinition()
  readonly m_startingMoneyList: Money[] = []
  readonly m_defaultStartingMoney = new Money()

  override init(): void {}
  override update(): void {}
  override reset(): void {}

  getFieldParse(): readonly FieldParse<MultiplayerSettings>[] { return MultiplayerSettings.m_multiplayerSettingsFieldParseTable }

  getMaxBeaconsPerPlayer(): number { return this.m_maxBeaconsPerPlayer }
  getStartCountdownTimerSeconds(): number { return this.m_startCountdownTimerSeconds }
  isShroudInMultiplayer(): boolean { return this.m_isShroudInMultiplayer }
  showRandomPlayerTemplate(): boolean { return this.m_showRandomPlayerTemplate }
  showRandomStartPos(): boolean { return this.m_showRandomStartPos }
  showRandomColor(): boolean { return this.m_showRandomColor }

  getNumColors(): number {
    if (this.m_numColors === 0) this.m_numColors = this.m_colorList.size
    return this.m_numColors
  }

  getColor(which: number): MultiplayerColorDefinition | null {
    if (which === PLAYERTEMPLATE_RANDOM) return this.m_randomColor
    else if (which === PLAYERTEMPLATE_OBSERVER) return this.m_observerColor
    else if (which < 0 || which >= this.getNumColors()) return null

    return this.m_colorList.get(which)!
  }

  findMultiplayerColorDefinitionByName(name: string): MultiplayerColorDefinition | null {
    for (const color of this.m_colorList.values()) if (color.getTooltipName() === name) return color
    return null
  }

  newMultiplayerColorDefinition(name: string): MultiplayerColorDefinition {
    const tmp = new MultiplayerColorDefinition()
    const numColors = this.getNumColors()

    this.m_colorList.set(numColors, tmp)
    this.m_numColors = this.m_colorList.size

    return tmp
  }

  /** Not in the C++: behind the files' own those for up to 64 who play (manycolours.ts), for a page with more than eight slots. With eight there are only the files', or chance would give out others. */
  addColorsForMany(): void {
    for (const color of this.m_colorList.size < 64 ? MORE_COLOURS : []) {
      const rgb = new RGBColor(), more = new MultiplayerColorDefinition()
      rgb.setFromInt(color)
      more.setColor(rgb)
      more.setNightColor(rgb)
      more.m_rgbValue.set(rgb)
      more.m_rgbValueNight.set(rgb)
      this.m_colorList.set(this.m_colorList.size, more)
    }
    this.m_numColors = this.m_colorList.size
  }
  /** Behind such a game: a menu for eight players gives out the files' own again, and a game of eight knows no others. */
  dropColorsForMany(): void {
    if (this.m_colorList.size < 64) return
    for (let i = this.m_colorList.size - MORE_COLOURS.length; this.m_colorList.delete(i); i++);
    this.m_numColors = this.m_colorList.size
  }

  getDefaultStartingMoney(): Money { return this.m_defaultStartingMoney }
  getStartingMoneyList(): Money[] { return this.m_startingMoneyList }

  addStartingMoneyChoice(money: Money, isDefault: boolean): void {
    this.m_startingMoneyList.push(new Money().set(money))
    if (isDefault) {
      this.m_defaultStartingMoney.set(money)
    }
  }
}
