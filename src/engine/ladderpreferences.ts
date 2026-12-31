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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/LadderPreferences.h. Take this line away when the file is translated.

import { UserPreferences, untranslated } from './all.ts'

export class LadderPref {
  name: string = ''
  address: string = ''
  port: number = 0
  lastPlayDate: number = 0
  equals(other: LadderPref): boolean { return untranslated('LadderPref::operator==') }
}

export class LadderPreferences extends UserPreferences {
  m_ladders: Map<number, LadderPref> = new Map()
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UserPreferences>));  }
  override destroy(): void { return untranslated('LadderPreferences::~LadderPreferences') }
  loadProfile(profileID: number): boolean { return untranslated('LadderPreferences::loadProfile') }
  override write(): boolean { return untranslated('LadderPreferences::write') }
  getRecentLadders(): Map<number, LadderPref> { return untranslated('LadderPreferences::getRecentLadders') }
  addRecentLadder(ladder: LadderPref): void { return untranslated('LadderPreferences::addRecentLadder') }
}
