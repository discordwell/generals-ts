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

// Translated to TypeScript and changed: UserPreferences.cpp and QuickmatchPreferences.h.

import { AsciiStringToQuotedPrintable, G, UserPreferences, atoi, format } from './all.ts'

export class QuickMatchPreferences extends UserPreferences {
  constructor() {
    super()
    const localProfile = G.TheGameSpyInfo?.getLocalProfileID() ?? 0
    const userPrefFilename = format('GeneralsOnline\\QMPref%d.ini', localProfile)
    this.load(userPrefFilename)
  }
  override destroy(): void { super.destroy() }

  setMapSelected(mapName: string, selected: boolean): void {
    this.set(AsciiStringToQuotedPrintable(mapName), selected ? '1' : '0')
  }

  isMapSelected(mapName: string): boolean {
    const it = this.get(AsciiStringToQuotedPrintable(mapName))
    if (it === undefined) return true

    const ret = atoi(it)

    return ret !== 0
  }

  setLastLadder(addr: string, port: number): void {
    const strVal = format('%d', port)
    this.set('LastLadderAddr', addr)
    this.set('LastLadderPort', strVal)
  }

  getLastLadderAddr(): string {
    const it = this.get('LastLadderAddr')
    if (it === undefined) return ''
    return it
  }

  getLastLadderPort(): number {
    const it = this.get('LastLadderPort')
    if (it === undefined) return 0
    return atoi(it) & 0xffff
  }

  setMaxDisconnects(val: number): void {
    this.set('MaxDisconnects', format('%d', val))
  }

  getMaxDisconnects(): number {
    const it = this.get('MaxDisconnects')
    if (it === undefined) return 0
    return atoi(it)
  }

  setMaxPoints(val: number): void {
    this.set('MaxPoints', format('%d', val))
  }

  getMaxPoints(): number {
    const it = this.get('MaxPoints')
    if (it === undefined) return 1000
    return atoi(it)
  }

  setMinPoints(val: number): void {
    this.set('MinPoints', format('%d', val))
  }

  getMinPoints(): number {
    const it = this.get('MinPoints')
    if (it === undefined) return 0
    return atoi(it)
  }

  setWaitTime(val: number): void {
    this.set('WaitTime', format('%d', val))
  }

  getWaitTime(): number {
    const it = this.get('WaitTime')
    if (it === undefined) return 0
    return atoi(it)
  }

  setNumPlayers(val: number): void {
    this.set('NumPlayers', format('%d', val))
  }

  getNumPlayers(): number {
    const it = this.get('NumPlayers')
    if (it === undefined) return 0 // first in list, 1v1
    return atoi(it)
  }

  setMaxPing(val: number): void {
    this.set('MaxPing', format('%d', val))
  }

  getMaxPing(): number {
    const it = this.get('MaxPing')
    if (it === undefined) return 5
    return atoi(it)
  }

  setColor(val: number): void { this.setInt('Color', val) }
  getColor(): number { return this.getInt('Color', 0) }
  setSide(val: number): void { this.setInt('Side', val) }
  getSide(): number { return this.getInt('Side', 0) }
}
