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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/DisplayStringManager.h. Take this line away when the file is translated.

import { DisplayString, SubsystemInterface, untranslated } from './all.ts'

export class DisplayStringManager extends SubsystemInterface {
  m_stringList: DisplayString | null = null
  m_currentCheckpoint: DisplayString | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('DisplayStringManager::~DisplayStringManager') }
  override init(): void { return untranslated('DisplayStringManager::init') }
  override reset(): void { return untranslated('DisplayStringManager::reset') }
  override update(): void { return untranslated('DisplayStringManager::update') }
  newDisplayString(): DisplayString | null { return untranslated('DisplayStringManager::newDisplayString = 0') }
  freeDisplayString(string: DisplayString | null): void { return untranslated('DisplayStringManager::freeDisplayString = 0') }
  getGroupNumeralString(numeral: number): DisplayString | null { return untranslated('DisplayStringManager::getGroupNumeralString = 0') }
  getFormationLetterString(): DisplayString | null { return untranslated('DisplayStringManager::getFormationLetterString = 0') }
  link(string: DisplayString | null): void { return untranslated('DisplayStringManager::link') }
  unLink(string: DisplayString | null): void { return untranslated('DisplayStringManager::unLink') }
}
