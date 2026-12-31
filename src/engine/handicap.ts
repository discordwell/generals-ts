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

// Translated to TypeScript and changed: Handicap.h, Handicap.cpp.

import { type Dict, G, Handicap_HandicapType, Handicap_ThingType, Handicap_htNames, Handicap_ttNames, KindOfType, type ThingTemplate, ref } from './all.ts'

/** Factors for the cost and the time of building, by the kind of the thing. */
export class Handicap {
  m_handicaps: number[][] = Array.from({ length: Handicap_HandicapType.HANDICAP_TYPE_COUNT }, () => Array.from({ length: Handicap_ThingType.THING_TYPE_COUNT }, () => 0))

  constructor() {
    this.init()
  }

  /** operator= */
  set(that: Handicap): this {
    that.m_handicaps.forEach((row, t) => row.forEach((x, tt) => (this.m_handicaps[t]![tt] = x)))
    return this
  }

  init(): void {
    for (let i = 0; i < Handicap_HandicapType.HANDICAP_TYPE_COUNT; ++i) {
      for (let j = 0; j < Handicap_ThingType.THING_TYPE_COUNT; ++j) this.m_handicaps[i]![j] = 1
    }
  }

  /** Does not call init(): only what the Dict has is set. */
  readFromDict(d: Dict): void {
    const exists = ref(false)
    for (let i = 0; i < Handicap_HandicapType.HANDICAP_TYPE_COUNT; ++i) {
      for (let j = 0; j < Handicap_ThingType.THING_TYPE_COUNT; ++j) {
        const k = G.TheNameKeyGenerator!.nameToKey(`HANDICAP_${Handicap_htNames[i]}_${Handicap_ttNames[j]}`)
        const r = d.getReal(k, exists)
        if (exists.value) this.m_handicaps[i]![j] = r
      }
    }
  }

  getHandicap(ht: Handicap_HandicapType, tmpl: ThingTemplate): number {
    const tt = Handicap.getBestThingType(tmpl)
    return this.m_handicaps[ht]![tt]!
  }

  static getBestThingType(tmpl: ThingTemplate): Handicap_ThingType {
    if (tmpl.isKindOf(KindOfType.KINDOF_STRUCTURE)) return Handicap_ThingType.BUILDINGS

    return Handicap_ThingType.GENERIC
  }
}
