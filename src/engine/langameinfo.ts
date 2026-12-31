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

// Translated to TypeScript and changed: LANGameInfo.cpp and LANGameInfo.h. A slot has the address that its place in the room gives it, one more than its number, and nobody's own.
//
// Left out: the list of the games in a local network, logins and names of machines, and who was last heard when: the relay knows.

import { GameInfo, GameSlot, MAX_SLOTS } from './all.ts'

/** The game that the players of a room agree on. */
export class LANGameInfo extends GameInfo {
  m_LANSlot: GameSlot[] = Array.from({ length: MAX_SLOTS }, () => new GameSlot())
  /** The first slot in the C++, whose player is gone when the game is. Here another one takes over. */
  m_hostSlot = 0
  /** The host may watch, and then he has no slot. */
  m_amIHost = false

  constructor() {
    super()
    for (let i = 0; i < MAX_SLOTS; ++i) this.setSlotPointer(i, this.m_LANSlot[i]!)
  }

  override getHostSlotNum(): number { return this.m_hostSlot }

  override amIHost(): boolean { return this.m_inGame && this.m_amIHost }
}
