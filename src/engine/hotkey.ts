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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/HotKey.h. Take this line away when the file is translated.

import { GameMessage, GameMessageDisposition, GameMessageTranslator, GameWindow, SubsystemInterface, untranslated } from './all.ts'

export class HotKeyTranslator extends GameMessageTranslator {
  override translateGameMessage(msg: GameMessage | null): GameMessageDisposition { return untranslated('HotKeyTranslator::translateGameMessage') }
  override destroy(): void { return untranslated('HotKeyTranslator::~HotKeyTranslator') }
}

export class HotKey {
  m_win: GameWindow | null = null
  m_key: string = ''
  constructor() {  }
}

export class HotKeyManager extends SubsystemInterface {
  m_hotKeyMap: Map<string, HotKey> = new Map()
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('HotKeyManager::~HotKeyManager') }
  override init(): void { return untranslated('HotKeyManager::init') }
  override update(): void { return untranslated('HotKeyManager::update') }
  override reset(): void { return untranslated('HotKeyManager::reset') }
  addHotKey(win: GameWindow | null, key: string): void { return untranslated('HotKeyManager::addHotKey') }
  executeHotKey(key: string): boolean { return untranslated('HotKeyManager::executeHotKey') }
  searchHotKey(label: string): string { return untranslated('HotKeyManager::searchHotKey') }
  searchHotKey_UnicodeString(uStr: string): string { return untranslated('HotKeyManager::searchHotKey(const UnicodeString &)') }
}
