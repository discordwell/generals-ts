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

// Translated to TypeScript and changed: RankInfo.cpp and RankInfo.h.

import { type FieldParse, G, INI, INILoadType, Overridable, type ScienceType, SubsystemInterface, theTypeTable } from './all.ts'

export class RankInfo extends Overridable {
  m_rankName: string = ''
  m_skillPointsNeeded: number = 0
  m_sciencePurchasePointsGranted: number = 0
  m_sciencesGranted: ScienceType[] = []

  /** operator=, which copies m_nextOverride and m_isOverride too */
  set(that: RankInfo): this {
    this.m_nextOverride = that.m_nextOverride
    this.m_isOverride = that.m_isOverride
    this.m_rankName = that.m_rankName
    this.m_skillPointsNeeded = that.m_skillPointsNeeded
    this.m_sciencePurchasePointsGranted = that.m_sciencePurchasePointsGranted
    this.m_sciencesGranted = that.m_sciencesGranted.slice()
    return this
  }

  override destroy(): void {
    super.destroy()
  }
}

const myFieldParse: readonly FieldParse<RankInfo>[] = [
  ['RankName', INI.parseAndTranslateLabel, null, 'm_rankName'],
  ['SkillPointsNeeded', INI.parseInt, null, 'm_skillPointsNeeded'],
  ['SciencesGranted', INI.parseScienceVector, null, 'm_sciencesGranted'],
  ['SciencePurchasePointsGranted', INI.parseInt, null, 'm_sciencePurchasePointsGranted'], // parseUnsignedInt in the C++, for an Int
  [null, null, null, 0],
]

export class RankInfoStore extends SubsystemInterface {
  m_rankInfos: (RankInfo | null)[] = []

  override destroy(): void {
    for (let level = 0; level < this.getRankLevelCount(); level++) {
      const ri = this.m_rankInfos[level]
      if (ri) {
        ri.destroy()
      }
    }
    this.m_rankInfos.length = 0
    super.destroy()
  }

  override init(): void {
    this.m_rankInfos.length = 0
  }

  override reset(): void {
    for (let it = 0; it !== this.m_rankInfos.length; /*++it*/) {
      const ri = this.m_rankInfos[it]
      if (ri) {
        const temp = ri.deleteOverrides()
        if (!temp) {
          this.m_rankInfos.splice(it, 1)
        } else {
          ++it
        }
      }
    }
  }

  override update(): void {}

  getRankLevelCount(): number {
    return this.m_rankInfos.length
  }

  /** note that level is 1...n, NOT 0...n-1 */
  getRankInfo(level: number): RankInfo | null {
    if (level >= 1 && level <= this.getRankLevelCount()) {
      const ri = this.m_rankInfos[level - 1]
      if (ri) {
        return ri.getFinalOverride() as RankInfo
      }
    }
    return null
  }

  static friend_parseRankDefinition(ini: INI): void {
    if (G.TheRankInfoStore) {
      const rank = INI.scanInt(ini.getNextToken())

      if (ini.getLoadType() === INILoadType.INI_LOAD_CREATE_OVERRIDES) {
        // we aren't allowed to add ranks in overrides, only to override existing ones.
        if (rank < 1 || rank > G.TheRankInfoStore.m_rankInfos.length) {
          throw new Error('INI_INVALID_DATA: Rank not found in map.ini')
        }

        let info = G.TheRankInfoStore.m_rankInfos[rank - 1]
        if (!info) {
          throw new Error('INI_INVALID_DATA: Rank not found in map.ini')
        }

        const newInfo = new RankInfo()

        // copy data from final override to 'newInfo' as a set of initial default values
        info = info.friend_getFinalOverride() as RankInfo

        newInfo.set(info)
        info.setNextOverride(newInfo)
        newInfo.markAsOverride() // must do AFTER the copy

        ini.initFromINI(newInfo, myFieldParse)
      } else {
        if (rank !== G.TheRankInfoStore.m_rankInfos.length + 1) {
          throw new Error('INI_INVALID_DATA: Ranks must increase monotonically')
        }
        const info = new RankInfo()
        ini.initFromINI(info, myFieldParse)
        G.TheRankInfoStore.m_rankInfos.push(info)
      }
    }
  }
}

function parseRankDefinition(ini: INI): void {
  RankInfoStore.friend_parseRankDefinition(ini)
}
theTypeTable.Rank = parseRankDefinition
