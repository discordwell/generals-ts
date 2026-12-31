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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/LanguageFilter.h. Take this line away when the file is translated.

import { File, type Ref, SubsystemInterface, untranslated } from './all.ts'

export class LanguageFilter extends SubsystemInterface {
  m_wordList: Map<string, boolean> = new Map()
  m_subWordList: Map<string, boolean> = new Map()
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('LanguageFilter::~LanguageFilter') }
  override init(): void { return untranslated('LanguageFilter::init') }
  override reset(): void { return untranslated('LanguageFilter::reset') }
  override update(): void { return untranslated('LanguageFilter::update') }
  filterLine(line: Ref<string>): void { return untranslated('LanguageFilter::filterLine') }
  readWord(file1: File | null, buf: Ref<number> | null): boolean { return untranslated('LanguageFilter::readWord') }
  unHaxor(word: Ref<string>): void { return untranslated('LanguageFilter::unHaxor') }
}

export function createLanguageFilter(): LanguageFilter | null { return untranslated('createLanguageFilter') }
