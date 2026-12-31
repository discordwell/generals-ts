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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/GameFont.h. Take this line away when the file is translated.

import { SubsystemInterface, untranslated } from './all.ts'

export class GameFont {
  next: GameFont | null = null
  nameString: string = ''
  pointSize: number = 0
  height: number = 0
  fontData: void | null = null
  bold: boolean = false
  destroy(): void { return untranslated('GameFont::~GameFont') }
}

export class FontLibrary extends SubsystemInterface {
  m_fontList: GameFont | null = null
  m_count: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('FontLibrary::~FontLibrary') }
  override init(): void { return untranslated('FontLibrary::init') }
  override reset(): void { return untranslated('FontLibrary::reset') }
  override update(): void { return untranslated('FontLibrary::update') }
  getFont(name: string, pointSize: number, bold: boolean): GameFont | null { return untranslated('FontLibrary::getFont') }
  firstFont(): GameFont | null { return untranslated('FontLibrary::firstFont') }
  nextFont(font: GameFont | null): GameFont | null { return untranslated('FontLibrary::nextFont') }
  getCount(): number { return untranslated('FontLibrary::getCount') }
  deleteAllFonts(): void { return untranslated('FontLibrary::deleteAllFonts') }
  linkFont(font: GameFont | null): void { return untranslated('FontLibrary::linkFont') }
  unlinkFont(font: GameFont | null): void { return untranslated('FontLibrary::unlinkFont') }
  loadFontData(font: GameFont | null): boolean { return untranslated('FontLibrary::loadFontData = 0') }
  releaseFontData(font: GameFont | null): void { return untranslated('FontLibrary::releaseFontData') }
}
