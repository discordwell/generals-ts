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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/MissionStats.h. Take this line away when the file is translated.

import { Snapshot, Xfer, untranslated } from './all.ts'

export class MissionStats extends Snapshot {
  m_unitsKilled: (number)[] = Array.from({ length: 16 }, () => 0)
  m_unitsLost: number = 0
  m_buildingsKilled: (number)[] = Array.from({ length: 16 }, () => 0)
  m_buildingsLost: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  init(): void { return untranslated('MissionStats::init') }
  override crc(xfer: Xfer | null): void { return untranslated('MissionStats::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('MissionStats::xfer') }
  override loadPostProcess(): void { return untranslated('MissionStats::loadPostProcess') }
}
