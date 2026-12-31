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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/StatsCollector.h. Take this line away when the file is translated.

import { GameMessage, untranslated } from './all.ts'

export class StatsCollector {
  m_statsFileName: string = ''
  m_buildCommands: number = 0
  m_moveCommands: number = 0
  m_attackCommands: number = 0
  m_scrollMapCommands: number = 0
  m_AIUnits: number = 0
  m_playerUnits: number = 0
  m_scrollBeginTime: number = 0
  m_scrollTime: number = 0
  m_isScrolling: boolean = false
  m_timeCount: number = 0
  m_lastUpdate: number = 0
  m_startFrame: number = 0
  constructor() {  }
  destroy(): void { return untranslated('StatsCollector::~StatsCollector') }
  reset(): void { return untranslated('StatsCollector::reset') }
  collectMsgStats(msg: GameMessage | null): void { return untranslated('StatsCollector::collectMsgStats') }
  collectUnitCountStats(): void { return untranslated('StatsCollector::collectUnitCountStats') }
  incrementScrollMoveCount(): void { return untranslated('StatsCollector::incrementScrollMoveCount') }
  incrementBuildCount(): void { return untranslated('StatsCollector::incrementBuildCount') }
  incrementAttackCount(): void { return untranslated('StatsCollector::incrementAttackCount') }
  incrementMoveCount(): void { return untranslated('StatsCollector::incrementMoveCount') }
  startScrollTime(): void { return untranslated('StatsCollector::startScrollTime') }
  endScrollTime(): void { return untranslated('StatsCollector::endScrollTime') }
  update(): void { return untranslated('StatsCollector::update') }
  writeFileEnd(): void { return untranslated('StatsCollector::writeFileEnd') }
  createFileName(): void { return untranslated('StatsCollector::createFileName') }
  writeInitialFileInfo(): void { return untranslated('StatsCollector::writeInitialFileInfo') }
  writeStatInfo(): void { return untranslated('StatsCollector::writeStatInfo') }
  zeroOutStats(): void { return untranslated('StatsCollector::zeroOutStats') }
}
