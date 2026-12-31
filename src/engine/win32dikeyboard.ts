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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/Win32Device/GameClient/Win32DIKeyboard.h. Take this line away when the file is translated.

import { Keyboard, KeyboardIO, untranslated } from './all.ts'

export class DirectInputKeyboard extends Keyboard {
  m_pDirectInput: number = 0
  m_pKeyboardDevice: unknown = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Keyboard>));  }
  override destroy(): void { return untranslated('DirectInputKeyboard::~DirectInputKeyboard') }
  override init(): void { return untranslated('DirectInputKeyboard::init') }
  override reset(): void { return untranslated('DirectInputKeyboard::reset') }
  override update(): void { return untranslated('DirectInputKeyboard::update') }
  override getCapsState(): boolean { return untranslated('DirectInputKeyboard::getCapsState') }
  override getKey(key: KeyboardIO | null): void { return untranslated('DirectInputKeyboard::getKey') }
  openKeyboard(): void { return untranslated('DirectInputKeyboard::openKeyboard') }
  closeKeyboard(): void { return untranslated('DirectInputKeyboard::closeKeyboard') }
}
