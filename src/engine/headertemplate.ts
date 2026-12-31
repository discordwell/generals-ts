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

// Translated to TypeScript and changed: HeaderTemplate.h and HeaderTemplate.cpp. Left out: HeaderTemplate9x.ini for Windows 95, 98 and ME.

import { type FieldParse, G, type GameFont, GetRegistryLanguage, INI, INILoadType, theTypeTable } from './all.ts'

export class HeaderTemplate {
  m_font: GameFont | null = null
  m_name: string = ''
  m_fontName: string = ''
  m_point: number = 0
  m_bold: boolean = false
  destroy(): void {}
}

export class HeaderTemplateManager {
  static readonly m_headerFieldParseTable: readonly FieldParse<HeaderTemplate>[] = [
    ['Font', INI.parseQuotedAsciiString, null, 'm_fontName'],
    ['Point', INI.parseInt, null, 'm_point'],
    ['Bold', INI.parseBool, null, 'm_bold'],
    [null, null, null, 0],
  ]
  m_headerTemplateList: HeaderTemplate[] = []
  destroy(): void {
    for (const hTemplate of this.m_headerTemplateList) {
      hTemplate.m_font = null
      hTemplate.destroy()
    }
    this.m_headerTemplateList.length = 0
  }
  init(): void {
    const ini = new INI()
    const fname = `Data\\${GetRegistryLanguage()}\\HeaderTemplate.ini`
    ini.load(fname, INILoadType.INI_LOAD_OVERWRITE, null)
    this.populateGameFonts()
  }
  getFieldParse(): readonly FieldParse<HeaderTemplate>[] { return HeaderTemplateManager.m_headerFieldParseTable }
  findHeaderTemplate(name: string): HeaderTemplate | null {
    for (const hTemplate of this.m_headerTemplateList) if (hTemplate.m_name === name) return hTemplate
    return null
  }
  newHeaderTemplate(name: string): HeaderTemplate {
    const newHTemplate = new HeaderTemplate()

    newHTemplate.m_name = name
    this.m_headerTemplateList.unshift(newHTemplate)
    return newHTemplate
  }
  getFontFromTemplate(name: string): GameFont | null {
    const ht = this.findHeaderTemplate(name)
    if (!ht) return null

    return ht.m_font
  }
  getFirstHeader(): HeaderTemplate | null { return this.m_headerTemplateList[0] ?? null }
  getNextHeader(ht: HeaderTemplate | null): HeaderTemplate | null {
    const it = ht === null ? -1 : this.m_headerTemplateList.indexOf(ht)
    return it === -1 ? null : this.m_headerTemplateList[it + 1] ?? null
  }
  headerNotifyResolutionChange(): void { this.populateGameFonts() }
  populateGameFonts(): void {
    for (const hTemplate of this.m_headerTemplateList) {
      const pointSize = G.TheGlobalLanguageData!.adjustFontSize(hTemplate.m_point)
      const font = G.TheFontLibrary!.getFont(hTemplate.m_fontName, pointSize, hTemplate.m_bold)

      hTemplate.m_font = font
    }
  }
}

/** INI::parseHeaderTemplateDefinition */
export function parseHeaderTemplateDefinition(ini: INI): void {
  // read the name
  const name = ini.getNextToken()

  // find existing item if present
  let hTemplate = G.TheHeaderTemplateManager!.findHeaderTemplate(name)
  if (hTemplate === null) {
    // allocate a new item
    hTemplate = G.TheHeaderTemplateManager!.newHeaderTemplate(name)
  }
  // parse the ini definition
  ini.initFromINI(hTemplate, G.TheHeaderTemplateManager!.getFieldParse())
}
theTypeTable.HeaderTemplate = parseHeaderTemplateDefinition
