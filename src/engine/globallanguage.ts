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

// Translated to TypeScript and changed: GlobalLanguage.cpp and GlobalLanguage.h.
//
// Left out: Language9x.ini, which only Windows 95 to Me read.
// The C++ asks for that file on every system, since the question takes a number of TheNameKeyGenerator: NameKeyGenerator::syncNameKeyID does that here.

import { Comfort, type FieldParse, FontDesc, G, GetRegistryLanguage, INI, INILoadType, type Ref, SubsystemInterface, REAL_TO_INT_FLOOR, WinGdi, format, theTypeTable, USUAL_HEIGHT } from './all.ts'

const fround = Math.fround

export class GlobalLanguage extends SubsystemInterface {
  m_unicodeFontName = ''
  m_useHardWrap = false
  m_militaryCaptionSpeed = 0
  m_militaryCaptionDelayMS = 750
  m_copyrightFont = new FontDesc()
  m_messageFont = new FontDesc()
  m_militaryCaptionTitleFont = new FontDesc()
  m_militaryCaptionFont = new FontDesc()
  m_superweaponCountdownNormalFont = new FontDesc()
  m_superweaponCountdownReadyFont = new FontDesc()
  m_namedTimerCountdownNormalFont = new FontDesc()
  m_namedTimerCountdownReadyFont = new FontDesc()
  m_drawableCaptionFont = new FontDesc()
  m_defaultWindowFont = new FontDesc()
  m_defaultDisplayStringFont = new FontDesc()
  m_tooltipFontName = new FontDesc()
  m_nativeDebugDisplay = new FontDesc()
  m_drawGroupInfoFont = new FontDesc()
  m_creditsTitleFont = new FontDesc()
  m_creditsPositionFont = new FontDesc()
  m_creditsNormalFont = new FontDesc()

  m_resolutionFontSizeAdjustment = fround(0.7)

  /** List of the font filenames that are in our local directory */
  m_localFonts: string[] = []

  override init(): void {
    const fname = format('Data\\%s\\Language.ini', GetRegistryLanguage())

    const ini = new INI()
    ini.load(fname, INILoadType.INI_LOAD_OVERWRITE, null)

    for (const font of this.m_localFonts) WinGdi.gdi32?.AddFontResource(font)
  }

  override reset(): void {}

  override update(): void {}

  /** Adjusts font size for resolution. jba. */
  adjustFontSize(theFontSize: number): number {
    const { m_xResolution, m_yResolution } = G.TheWritableGlobalData!
    // Not in the C++: on a screen with more points a letter has the share of the picture that it has on a usual one of the same shape. By the width alone it would have 91 of 100 of it on one of 3840x2400.
    const finer = Comfort.m_largeText ? Math.max(1, m_yResolution / USUAL_HEIGHT) : 1
    let adjustFactor = fround(m_xResolution / finer / 800)
    adjustFactor = fround(finer * fround(1 + fround(fround(adjustFactor - 1) * this.m_resolutionFontSizeAdjustment)))
    const most = Comfort.m_largeText ? fround(m_yResolution / 600) : 2
    if (adjustFactor > most) adjustFactor = most
    if (adjustFactor < 1) adjustFactor = 1
    const pointSize = REAL_TO_INT_FLOOR(fround(theFontSize * adjustFactor))
    return pointSize
  }

  static parseFontDesc(ini: INI, instance: unknown, store: Ref<FontDesc>, userData: unknown): void {
    const fontDesc = store.value
    fontDesc.name = ini.getNextQuotedAsciiString()
    fontDesc.size = INI.scanInt(ini.getNextToken())
    fontDesc.bold = INI.scanBool(ini.getNextToken())
  }

  static parseFontFileName(ini: INI, instance: GlobalLanguage, store: unknown, userData: unknown): void {
    const asciiString = ini.getNextAsciiString()
    instance.m_localFonts.unshift(asciiString)
  }
}

const TheGlobalLanguageDataFieldParseTable: readonly FieldParse<GlobalLanguage>[] = [
  ['UnicodeFontName', INI.parseAsciiString, null, 'm_unicodeFontName'],
  ['LocalFontFile', GlobalLanguage.parseFontFileName, null, 0],
  ['MilitaryCaptionSpeed', INI.parseInt, null, 'm_militaryCaptionSpeed'],
  ['UseHardWordWrap', INI.parseBool, null, 'm_useHardWrap'],
  ['ResolutionFontAdjustment', INI.parseReal, null, 'm_resolutionFontSizeAdjustment'],
  ['CopyrightFont', GlobalLanguage.parseFontDesc, null, 'm_copyrightFont'],
  ['MessageFont', GlobalLanguage.parseFontDesc, null, 'm_messageFont'],
  ['MilitaryCaptionTitleFont', GlobalLanguage.parseFontDesc, null, 'm_militaryCaptionTitleFont'],
  ['MilitaryCaptionDelayMS', INI.parseInt, null, 'm_militaryCaptionDelayMS'],
  ['MilitaryCaptionFont', GlobalLanguage.parseFontDesc, null, 'm_militaryCaptionFont'],
  ['SuperweaponCountdownNormalFont', GlobalLanguage.parseFontDesc, null, 'm_superweaponCountdownNormalFont'],
  ['SuperweaponCountdownReadyFont', GlobalLanguage.parseFontDesc, null, 'm_superweaponCountdownReadyFont'],
  ['NamedTimerCountdownNormalFont', GlobalLanguage.parseFontDesc, null, 'm_namedTimerCountdownNormalFont'],
  ['NamedTimerCountdownReadyFont', GlobalLanguage.parseFontDesc, null, 'm_namedTimerCountdownReadyFont'],
  ['DrawableCaptionFont', GlobalLanguage.parseFontDesc, null, 'm_drawableCaptionFont'],
  ['DefaultWindowFont', GlobalLanguage.parseFontDesc, null, 'm_defaultWindowFont'],
  ['DefaultDisplayStringFont', GlobalLanguage.parseFontDesc, null, 'm_defaultDisplayStringFont'],
  ['TooltipFontName', GlobalLanguage.parseFontDesc, null, 'm_tooltipFontName'],
  ['NativeDebugDisplay', GlobalLanguage.parseFontDesc, null, 'm_nativeDebugDisplay'],
  ['DrawGroupInfoFont', GlobalLanguage.parseFontDesc, null, 'm_drawGroupInfoFont'],
  ['CreditsTitleFont', GlobalLanguage.parseFontDesc, null, 'm_creditsTitleFont'],
  ['CreditsMinorTitleFont', GlobalLanguage.parseFontDesc, null, 'm_creditsPositionFont'],
  ['CreditsNormalFont', GlobalLanguage.parseFontDesc, null, 'm_creditsNormalFont'],
  [null, null, null, 0], // keep this last
]

/** INI::parseLanguageDefinition */
export function parseLanguageDefinition(ini: INI): void {
  if (!G.TheGlobalLanguageData) return

  // parse the ini weapon definition
  ini.initFromINI(G.TheGlobalLanguageData, TheGlobalLanguageDataFieldParseTable)
}
theTypeTable.Language = parseLanguageDefinition
