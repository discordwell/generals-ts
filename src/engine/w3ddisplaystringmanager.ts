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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DDisplayStringManager.h. Take this line away when the file is translated.

import { DisplayString, DisplayStringManager, untranslated } from './all.ts'

export class W3DDisplayStringManager extends DisplayStringManager {
  m_groupNumeralStrings: (DisplayString | null)[] = Array.from({ length: 10 }, () => null)
  m_formationLetterDisplayString: DisplayString | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof DisplayStringManager>));  }
  override destroy(): void { return untranslated('W3DDisplayStringManager::~W3DDisplayStringManager') }
  override postProcessLoad(): void { return untranslated('W3DDisplayStringManager::postProcessLoad') }
  override update(): void { return untranslated('W3DDisplayStringManager::update') }
  override newDisplayString(): DisplayString | null { return untranslated('W3DDisplayStringManager::newDisplayString') }
  override freeDisplayString(string: DisplayString | null): void { return untranslated('W3DDisplayStringManager::freeDisplayString') }
  override getGroupNumeralString(numeral: number): DisplayString | null { return untranslated('W3DDisplayStringManager::getGroupNumeralString') }
  override getFormationLetterString(): DisplayString | null { return untranslated('W3DDisplayStringManager::getFormationLetterString') }
}
