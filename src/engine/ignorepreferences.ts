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

// Translated to TypeScript and changed: UserPreferences.cpp and IgnorePreferences.h.

import { G, UserPreferences, atoi, format } from './all.ts'

export class IgnorePreferences extends UserPreferences {
  constructor() {
    super()
    const localProfile = G.TheGameSpyInfo?.getLocalProfileID() ?? 0
    const userPrefFilename = format('GeneralsOnline\\IgnorePref%d.ini', localProfile)
    this.load(userPrefFilename)
  }
  override destroy(): void { super.destroy() }

  setIgnore(userName: string, profileID: number, ignore: boolean): void {
    const strVal = format('%d', profileID)
    if (ignore) this.set(strVal, userName)
    else this.delete(strVal)
  }

  getIgnores(): Map<number, string> {
    const ignores = new Map<number, string>()

    for (const profileStr of [...this.keys()].sort()) {
      const lastLoginStr = this.get(profileStr)!
      const profileID = atoi(profileStr)

      ignores.set(profileID, lastLoginStr)
    }

    return ignores
  }
}
