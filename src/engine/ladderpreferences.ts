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

// Translated to TypeScript and changed: UserPreferences.cpp and LadderPreferences.h.

import { AsciiStringToQuotedPrintable, QuotedPrintableToAsciiString, QuotedPrintableToUnicodeString, UnicodeStringToQuotedPrintable, UserPreferences, atoi, format } from './all.ts'

export class LadderPref {
  name: string = ''
  address: string = ''
  port: number = 0
  lastPlayDate: number = 0

  equals(other: LadderPref): boolean {
    return this.address === other.address && this.port === other.port
  }

  clone(): LadderPref {
    return Object.assign(new LadderPref(), this)
  }
}

const MAX_LADDERS = 5

export class LadderPreferences extends UserPreferences {
  /** By the date of the last game. A std::map: whoever walks it sorts the keys. */
  m_ladders: Map<number, LadderPref> = new Map()

  constructor() { super() }
  override destroy(): void { super.destroy() }

  loadProfile(profileID: number): boolean {
    this.clear()
    this.m_ladders.clear()
    const userPrefFilename = format('GeneralsOnline\\Ladders%d.ini', profileID)
    const success = this.load(userPrefFilename)
    if (!success) return success

    // parse out our ladders
    for (const it of [...this.keys()].sort()) {
      const p = new LadderPref()
      let ladName = it
      let ladData = this.get(it)!

      let ptr = ladName.lastIndexOf(':')
      if (ptr < 0) continue

      p.port = atoi(ladName.slice(ptr + 1)) & 0xffff
      ladName = ladName.slice(0, ptr)
      p.address = QuotedPrintableToAsciiString(ladName)

      ptr = ladData.lastIndexOf(':')
      if (ptr < 0) continue

      p.lastPlayDate = atoi(ladData.slice(ptr + 1))
      ladData = ladData.slice(0, ptr)
      p.name = QuotedPrintableToUnicodeString(ladData)

      this.m_ladders.set(p.lastPlayDate, p)
    }

    return true
  }

  /** The oldest five stay, not the latest: a fault of the original. */
  override write(): boolean {
    this.clear()

    for (const [, p] of [...this.m_ladders].sort((a, b) => a[0] - b[0]).slice(0, MAX_LADDERS)) {
      const ladName = format('%s:%d', AsciiStringToQuotedPrintable(p.address), p.port)
      const ladData = format('%s:%d', UnicodeStringToQuotedPrintable(p.name), p.lastPlayDate)
      this.set(ladName, ladData)
    }

    return super.write()
  }

  getRecentLadders(): Map<number, LadderPref> {
    return this.m_ladders
  }

  addRecentLadder(ladder: LadderPref): void {
    for (const [it, pref] of [...this.m_ladders].sort((a, b) => a[0] - b[0])) {
      if (pref.equals(ladder)) {
        this.m_ladders.delete(it)
        break
      }
    }

    this.m_ladders.set(ladder.lastPlayDate, ladder.clone())
  }
}
