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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/GameSpyMiscPreferences.h. Take this line away when the file is translated.

import { UserPreferences, untranslated } from './all.ts'

export class GameSpyMiscPreferences extends UserPreferences {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UserPreferences>));  }
  override destroy(): void { return untranslated('GameSpyMiscPreferences::~GameSpyMiscPreferences') }
  getLocale(): number { return untranslated('GameSpyMiscPreferences::getLocale') }
  setLocale(val: number): void { return untranslated('GameSpyMiscPreferences::setLocale') }
  getCachedStats(): string { return untranslated('GameSpyMiscPreferences::getCachedStats') }
  setCachedStats(val: string): void { return untranslated('GameSpyMiscPreferences::setCachedStats') }
  getQuickMatchResLocked(): boolean { return untranslated('GameSpyMiscPreferences::getQuickMatchResLocked') }
  getMaxMessagesPerUpdate(): number { return untranslated('GameSpyMiscPreferences::getMaxMessagesPerUpdate') }
}
