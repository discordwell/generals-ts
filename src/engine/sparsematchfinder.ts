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

// Translated to TypeScript and changed: SparseMatchFinder.h.

import type { BitFlags } from './bitflags.ts'

export interface Matchable<BITSET extends BitFlags> {
  getConditionsYesCount(): number
  getNthConditionsYes(i: number): BITSET
}

interface Match<MATCHABLE> {
  bits: BitFlags
  info: MATCHABLE
  next: Match<MATCHABLE> | undefined
}

export const SparseMatchFinderFlags_NoCopy = 1 << 0

/**
 * Finds the entry of a list whose conditions fit best, and remembers it.
 *
 * With SparseMatchFinderFlags_NoCopy a copy begins with no memory. The reference has that for the weapon and armor sets of a ThingTemplate. In Electronic Arts' code the copy
 * remembered entries of the template it came from, so a template that a map changes could go on with old weapons, depending on what had been looked up before.
 */
export class SparseMatchFinder<MATCHABLE extends Matchable<BITSET>, BITSET extends BitFlags> {
  declare readonly FLAGS: number
  /** By a sum over the bits, then one after the other. The C++ has a tree here and only ever looks up in it. */
  private readonly m_bestMatches = new Map<number, Match<MATCHABLE>>()

  constructor(FLAGS = 0) {
    this.FLAGS = FLAGS
  }

  /** operator= */
  set(other: SparseMatchFinder<MATCHABLE, BITSET>): this {
    if (this === other || this.FLAGS & SparseMatchFinderFlags_NoCopy) return this
    this.m_bestMatches.clear()
    // A match is never changed once it is in, so the chains can be shared.
    for (const [sum, match] of other.m_bestMatches) this.m_bestMatches.set(sum, match)
    return this
  }

  clear(): void {
    this.m_bestMatches.clear()
  }

  private findBestInfoSlow(v: readonly MATCHABLE[], bits: BITSET): MATCHABLE | null {
    let result: MATCHABLE | null = null
    let bestYesMatch = 0 // want to maximize this
    let bestYesExtraneousBits = 999 // want to minimize this
    for (const it of v) {
      for (let i = it.getConditionsYesCount() - 1; i >= 0; --i) {
        const yesFlags = it.getNthConditionsYes(i)
        const yesMatch = bits.countIntersection(yesFlags)
        const yesExtraneousBits = bits.countInverseIntersection(yesFlags)
        if (yesMatch > bestYesMatch || (yesMatch >= bestYesMatch && yesExtraneousBits < bestYesExtraneousBits)) {
          result = it
          bestYesMatch = yesMatch
          bestYesExtraneousBits = yesExtraneousBits
        }
      }
    }
    return result
  }

  findBestInfo(v: readonly MATCHABLE[], bits: BITSET): MATCHABLE | null {
    let sum = 0
    for (let w = 0; w < bits.m_bits.length; w++) sum = (Math.imul(sum, 31) + bits.m_bits[w]!) | 0
    const first = this.m_bestMatches.get(sum)
    for (let match = first; match; match = match.next) if (match.bits.equals(bits)) return match.info
    const info = this.findBestInfoSlow(v, bits)
    if (info) this.m_bestMatches.set(sum, { bits: bits.clone(), info, next: first })
    return info
  }
}
