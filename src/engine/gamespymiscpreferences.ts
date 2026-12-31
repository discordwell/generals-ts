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

// Translated to TypeScript and changed: UserPreferences.cpp and GameSpyMiscPreferences.h.

import { G, UserPreferences, format } from './all.ts'

export class GameSpyMiscPreferences extends UserPreferences {
  constructor() {
    super()
    const localProfile = G.TheGameSpyInfo?.getLocalProfileID() ?? 0
    const userPrefFilename = format('GeneralsOnline\\GSMiscPref%d.ini', localProfile)
    this.load(userPrefFilename)
  }
  override destroy(): void { super.destroy() }

  getLocale(): number { return this.getInt('Locale', 0) }
  setLocale(val: number): void { this.setInt('Locale', val) }
  getCachedStats(): string { return this.getAsciiString('CachedStats', '') }
  setCachedStats(val: string): void { this.setAsciiString('CachedStats', val) }
  getQuickMatchResLocked(): boolean { return this.getBool('QMResLock', false) }
  getMaxMessagesPerUpdate(): number { return this.getInt('MaxMessagesPerUpdate', 100) }
}
