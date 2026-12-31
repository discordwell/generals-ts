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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/GlobalLanguage.h. Take this line away when the file is translated.

import { FontDesc, INI, SubsystemInterface, blank, untranslated } from './all.ts'

export class GlobalLanguage extends SubsystemInterface {
  m_unicodeFontName: string = ''
  m_unicodeFontFileName: string = ''
  m_useHardWrap: boolean = false
  m_militaryCaptionSpeed: number = 0
  m_militaryCaptionDelayMS: number = 0
  m_copyrightFont: FontDesc = blank(() => new FontDesc())
  m_messageFont: FontDesc = blank(() => new FontDesc())
  m_militaryCaptionTitleFont: FontDesc = blank(() => new FontDesc())
  m_militaryCaptionFont: FontDesc = blank(() => new FontDesc())
  m_superweaponCountdownNormalFont: FontDesc = blank(() => new FontDesc())
  m_superweaponCountdownReadyFont: FontDesc = blank(() => new FontDesc())
  m_namedTimerCountdownNormalFont: FontDesc = blank(() => new FontDesc())
  m_namedTimerCountdownReadyFont: FontDesc = blank(() => new FontDesc())
  m_drawableCaptionFont: FontDesc = blank(() => new FontDesc())
  m_defaultWindowFont: FontDesc = blank(() => new FontDesc())
  m_defaultDisplayStringFont: FontDesc = blank(() => new FontDesc())
  m_tooltipFontName: FontDesc = blank(() => new FontDesc())
  m_nativeDebugDisplay: FontDesc = blank(() => new FontDesc())
  m_drawGroupInfoFont: FontDesc = blank(() => new FontDesc())
  m_creditsTitleFont: FontDesc = blank(() => new FontDesc())
  m_creditsPositionFont: FontDesc = blank(() => new FontDesc())
  m_creditsNormalFont: FontDesc = blank(() => new FontDesc())
  m_resolutionFontSizeAdjustment: number = 0
  m_localFonts: (string)[] = []
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('GlobalLanguage::~GlobalLanguage') }
  override init(): void { return untranslated('GlobalLanguage::init') }
  override reset(): void { return untranslated('GlobalLanguage::reset') }
  override update(): void { return untranslated('GlobalLanguage::update') }
  adjustFontSize(theFontSize: number): number { return untranslated('GlobalLanguage::adjustFontSize') }
  static parseFontFileName(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('GlobalLanguage::parseFontFileName') }
  static parseFontDesc(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('GlobalLanguage::parseFontDesc') }
}
