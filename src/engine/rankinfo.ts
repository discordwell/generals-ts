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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/RankInfo.h. Take this line away when the file is translated.

import { INI, Overridable, ScienceType, SubsystemInterface, untranslated } from './all.ts'

export class RankInfo extends Overridable {
  m_rankName: string = ''
  m_skillPointsNeeded: number = 0
  m_sciencePurchasePointsGranted: number = 0
  m_sciencesGranted: (ScienceType)[] = []
  override destroy(): void { return untranslated('RankInfo::~RankInfo') }
}

export class RankInfoStore extends SubsystemInterface {
  m_rankInfos: (RankInfo | null)[] = []
  override destroy(): void { return untranslated('RankInfoStore::~RankInfoStore') }
  override init(): void { return untranslated('RankInfoStore::init') }
  override reset(): void { return untranslated('RankInfoStore::reset') }
  override update(): void { return untranslated('RankInfoStore::update') }
  getRankLevelCount(): number { return untranslated('RankInfoStore::getRankLevelCount') }
  getRankInfo(level: number): RankInfo | null { return untranslated('RankInfoStore::getRankInfo') }
  static friend_parseRankDefinition(ini: INI | null): void { return untranslated('RankInfoStore::friend_parseRankDefinition') }
}
