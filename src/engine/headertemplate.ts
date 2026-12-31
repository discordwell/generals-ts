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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/HeaderTemplate.h. Take this line away when the file is translated.

import { type FieldParse, GameFont, untranslated } from './all.ts'

export class HeaderTemplate {
  m_font: GameFont | null = null
  m_name: string = ''
  m_fontName: string = ''
  m_point: number = 0
  m_bold: boolean = false
  constructor() {  }
  destroy(): void { return untranslated('HeaderTemplate::~HeaderTemplate') }
}

export class HeaderTemplateManager {
  static m_headerFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  m_headerTemplateList: (HeaderTemplate | null)[] = []
  constructor() {  }
  destroy(): void { return untranslated('HeaderTemplateManager::~HeaderTemplateManager') }
  init(): void { return untranslated('HeaderTemplateManager::init') }
  getFieldParse(): FieldParse | null { return untranslated('HeaderTemplateManager::getFieldParse') }
  findHeaderTemplate(name: string): HeaderTemplate | null { return untranslated('HeaderTemplateManager::findHeaderTemplate') }
  newHeaderTemplate(name: string): HeaderTemplate | null { return untranslated('HeaderTemplateManager::newHeaderTemplate') }
  getFontFromTemplate(name: string): GameFont | null { return untranslated('HeaderTemplateManager::getFontFromTemplate') }
  getFirstHeader(): HeaderTemplate | null { return untranslated('HeaderTemplateManager::getFirstHeader') }
  getNextHeader(ht: HeaderTemplate | null): HeaderTemplate | null { return untranslated('HeaderTemplateManager::getNextHeader') }
  headerNotifyResolutionChange(): void { return untranslated('HeaderTemplateManager::headerNotifyResolutionChange') }
  populateGameFonts(): void { return untranslated('HeaderTemplateManager::populateGameFonts') }
}
