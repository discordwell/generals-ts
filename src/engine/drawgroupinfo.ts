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

// Translated to TypeScript and changed: DrawGroupInfo.h, DrawGroupInfo.cpp and INIDrawGroupInfo.cpp.

import { type FieldParse, GameMakeColor, INI, type Ref, refTo } from './all.ts'

function parseInt(ini: INI, _instance: unknown, store: Ref<DrawGroupInfo>, userData: number): void {
  const dgi = store.value
  let offset: Ref<number>
  if (userData === 0) {
    offset = refTo(dgi, 'm_pixelOffsetX')
    dgi.m_usingPixelOffsetX = true
  } else {
    offset = refTo(dgi, 'm_pixelOffsetY')
    dgi.m_usingPixelOffsetY = true
  }

  INI.parseInt(ini, null, offset, null)
}

function parsePercentToReal(ini: INI, _instance: unknown, store: Ref<DrawGroupInfo>, userData: number): void {
  const dgi = store.value
  let offset: Ref<number>
  if (userData === 0) {
    offset = refTo(dgi, 'm_percentOffsetX')
    dgi.m_usingPixelOffsetX = false
  } else {
    offset = refTo(dgi, 'm_percentOffsetY')
    dgi.m_usingPixelOffsetY = false
  }

  INI.parsePercentToReal(ini, null, offset, null)
}

export class DrawGroupInfo {
  declare m_fontName: string
  declare m_fontSize: number
  declare m_fontIsBold: boolean

  declare m_usePlayerColor: boolean
  declare m_colorForText: number
  declare m_colorForTextDropShadow: number

  declare m_dropShadowOffsetX: number
  declare m_dropShadowOffsetY: number

  // The two offsets are a union in the C++, and m_usingPixelOffsetX says which one it holds.
  m_pixelOffsetX: number = 0
  declare m_percentOffsetX: number
  declare m_usingPixelOffsetX: boolean

  declare m_pixelOffsetY: number
  m_percentOffsetY: number = 0
  declare m_usingPixelOffsetY: boolean

  // Useful defaults.
  constructor() {
    this.m_fontName = 'Arial'
    this.m_fontSize = 10
    this.m_fontIsBold = false

    this.m_usePlayerColor = true
    this.m_colorForText = GameMakeColor(255, 255, 255, 255)
    this.m_colorForTextDropShadow = GameMakeColor(0, 0, 0, 255)

    this.m_dropShadowOffsetX = -1
    this.m_dropShadowOffsetY = -1

    this.m_percentOffsetX = Math.fround(-0.05)
    this.m_usingPixelOffsetX = false

    this.m_pixelOffsetY = -10
    this.m_usingPixelOffsetY = true
  }

  /** the parse table for INI definition */
  static readonly s_fieldParseTable: readonly FieldParse<DrawGroupInfo>[] = [
    ['UsePlayerColor', INI.parseBool, null, 'm_usePlayerColor'],
    ['ColorForText', INI.parseColorInt, null, 'm_colorForText'],
    ['ColorForTextDropShadow', INI.parseColorInt, null, 'm_colorForTextDropShadow'],
    ['FontName', INI.parseQuotedAsciiString, null, 'm_fontName'],
    ['FontSize', INI.parseInt, null, 'm_fontSize'],
    ['FontIsBold', INI.parseBool, null, 'm_fontIsBold'],
    ['DropShadowOffsetX', INI.parseInt, null, 'm_dropShadowOffsetX'],
    ['DropShadowOffsetY', INI.parseInt, null, 'm_dropShadowOffsetY'],
    ['DrawPositionXPixel', parseInt, 0, 0],
    ['DrawPositionXPercent', parsePercentToReal, 0, 0],
    ['DrawPositionYPixel', parseInt, 1, 0],
    ['DrawPositionYPercent', parsePercentToReal, 1, 0],
    [null, null, null, 0],
  ]
  getFieldParse(): readonly FieldParse<DrawGroupInfo>[] {
    return DrawGroupInfo.s_fieldParseTable
  }
}
