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

// Translated to TypeScript and changed: MissionStats.h, MissionStats.cpp.

import { MAX_PLAYER_COUNT, Snapshot, type Xfer, ref, refTo } from './all.ts'

export class MissionStats extends Snapshot {
  readonly m_unitsKilled = new Int32Array(MAX_PLAYER_COUNT)
  m_unitsLost = 0
  readonly m_buildingsKilled = new Int32Array(MAX_PLAYER_COUNT)
  m_buildingsLost = 0

  constructor() {
    super()
    this.init()
  }

  init(): void {
    for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
      this.m_unitsKilled[i] = 0
      this.m_buildingsKilled[i] = 0
    }
    this.m_unitsLost = 0
    this.m_buildingsLost = 0
  }

  override crc(_xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferUser(this.m_unitsKilled, 4 * MAX_PLAYER_COUNT)
    xfer.xferInt(refTo(this, 'm_unitsLost'))
    xfer.xferUser(this.m_buildingsKilled, 4 * MAX_PLAYER_COUNT)
    xfer.xferInt(refTo(this, 'm_buildingsLost'))
  }

  override loadPostProcess(): void {}
}
