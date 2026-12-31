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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/Credits.h. Take this line away when the file is translated.

import { DisplayString, type FieldParse, ICoord2D, INI, SubsystemInterface, blank, untranslated } from './all.ts'

export class CreditsLine {
  m_style: number = 0
  m_text: string = ''
  m_secondText: string = ''
  m_useSecond: boolean = false
  m_done: boolean = false
  m_displayString: DisplayString | null = null
  m_secondDisplayString: DisplayString | null = null
  m_pos: ICoord2D = blank(() => new ICoord2D())
  m_height: number = 0
  m_color: number = 0
  constructor() {  }
  destroy(): void { return untranslated('CreditsLine::~CreditsLine') }
}

export class CreditsManager extends SubsystemInterface {
  static m_creditsFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  m_creditLineList: (CreditsLine | null)[] = []
  m_creditLineListIt: unknown = null
  m_displayedCreditLineList: (CreditsLine | null)[] = []
  m_scrollRate: number = 0
  m_scrollRatePerFrames: number = 0
  m_scrollDown: boolean = false
  m_titleColor: number = 0
  m_positionColor: number = 0
  m_normalColor: number = 0
  m_currentStyle: number = 0
  m_isFinished: boolean = false
  m_framesSinceStarted: number = 0
  m_normalFontHeight: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('CreditsManager::~CreditsManager') }
  override init(): void { return untranslated('CreditsManager::init') }
  load(): void { return untranslated('CreditsManager::load') }
  override reset(): void { return untranslated('CreditsManager::reset') }
  override update(): void { return untranslated('CreditsManager::update') }
  override draw(): void { return untranslated('CreditsManager::draw') }
  getFieldParse(): FieldParse | null { return untranslated('CreditsManager::getFieldParse') }
  static parseBlank(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('CreditsManager::parseBlank') }
  static parseText(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('CreditsManager::parseText') }
  isFinished(): boolean { return untranslated('CreditsManager::isFinished') }
  addBlank(): void { return untranslated('CreditsManager::addBlank') }
  addText(text: string): void { return untranslated('CreditsManager::addText') }
  getUnicodeString(str: string): string { return untranslated('CreditsManager::getUnicodeString') }
}
