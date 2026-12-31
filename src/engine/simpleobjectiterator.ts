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

// Translated to TypeScript and changed: SimpleObjectIterator.cpp, and its class in ObjectIter.h.

import { type IterOrderType, type Object, ObjectIterator, type Ref } from './all.ts'

const fround = Math.fround

export class SimpleObjectIterator_Clump {
  m_nextClump: SimpleObjectIterator_Clump | null = null
  m_obj: Object | null = null
  m_numeric: number = 0 // typically, dist-squared
  destroy(): void {}
}

type ClumpCompareProc = (a: SimpleObjectIterator_Clump, b: SimpleObjectIterator_Clump) => number

export class SimpleObjectIterator extends ObjectIterator {
  static theClumpCompareProcs: (ClumpCompareProc | null)[] = [
    null, // "fastest" gets no proc
    SimpleObjectIterator.sortNearToFar,
    SimpleObjectIterator.sortFarToNear,
    SimpleObjectIterator.sortCheapToExpensive,
    SimpleObjectIterator.sortExpensiveToCheap,
  ]

  m_firstClump: SimpleObjectIterator_Clump | null = null
  m_curClump: SimpleObjectIterator_Clump | null = null
  m_clumpCount: number = 0

  override destroy(): void {
    this.makeEmpty()
    super.destroy()
  }

  override first(): Object | null {
    return this.firstWithNumeric(null)
  }

  override next(): Object | null {
    return this.nextWithNumeric(null)
  }

  firstWithNumeric(num: Ref<number> | null = null): Object | null {
    this.reset()
    return this.nextWithNumeric(num)
  }

  getCount(): number {
    return this.m_clumpCount
  }

  /** At the head of the list. The number only serves sort(). */
  insert(obj: Object | null, numeric: number = 0): void {
    const clump = new SimpleObjectIterator_Clump()

    clump.m_nextClump = this.m_firstClump
    this.m_firstClump = clump

    clump.m_obj = obj
    clump.m_numeric = numeric

    ++this.m_clumpCount
  }

  nextWithNumeric(num: Ref<number> | null = null): Object | null {
    let obj: Object | null = null
    if (num) num.value = 0

    if (this.m_curClump) {
      obj = this.m_curClump.m_obj
      if (num) num.value = this.m_curClump.m_numeric
      this.m_curClump = this.m_curClump.m_nextClump
    }

    return obj
  }

  reset(): void {
    this.m_curClump = this.m_firstClump
  }

  makeEmpty(): void {
    while (this.m_firstClump) {
      const next: SimpleObjectIterator_Clump | null = this.m_firstClump.m_nextClump
      this.m_firstClump.destroy()
      this.m_firstClump = next
      --this.m_clumpCount
    }

    this.m_firstClump = null
    this.m_curClump = null
    this.m_clumpCount = 0
  }

  sort(order: IterOrderType): void {
    if (this.m_clumpCount === 0) return

    const cmpProc = SimpleObjectIterator.theClumpCompareProcs[order]

    if (!cmpProc) return // my, that was easy

    // do a basic mergesort, which works nicely for linked lists,
    // and is reasonably efficient (N log N).

    for (let n = 1; ; n *= 2) {
      let to_do: SimpleObjectIterator_Clump | null = this.m_firstClump
      let tail: SimpleObjectIterator_Clump | null = null
      this.m_firstClump = null

      let mergeCount = 0

      while (to_do) {
        ++mergeCount

        let to_do_count = 0

        // make two lists of length 'n' (to_do is one, sub is the other)
        let sub: SimpleObjectIterator_Clump | null = to_do
        for (let i = 0; i < n; i++) {
          ++to_do_count
          sub = sub!.m_nextClump
          if (!sub) break
        }
        let subCount = sub ? n : 0

        // merge the two lists.
        while (to_do_count + subCount > 0) {
          let tmp: SimpleObjectIterator_Clump

          if (subCount === 0) {
            tmp = to_do!
            to_do = to_do!.m_nextClump
            --to_do_count
          } else if (to_do_count === 0) {
            tmp = sub!
            sub = sub!.m_nextClump
            --subCount
          } else if (cmpProc(to_do!, sub!) <= 0) {
            tmp = to_do!
            to_do = to_do!.m_nextClump
            --to_do_count
          } else {
            tmp = sub!
            sub = sub!.m_nextClump
            --subCount
          }
          if (!sub) subCount = 0
          if (!to_do) to_do_count = 0

          if (tail) tail.m_nextClump = tmp
          else this.m_firstClump = tmp
          tail = tmp
        }

        to_do = sub
      }
      if (tail) tail.m_nextClump = null

      // when we have done just one (or none) swap, we're done
      if (mergeCount <= 1) break
    }

    // always reset after sorting, to prevent weirdness
    this.reset()
  }

  static sortNearToFar(a: SimpleObjectIterator_Clump, b: SimpleObjectIterator_Clump): number {
    return fround(a.m_numeric - b.m_numeric)
  }

  static sortFarToNear(a: SimpleObjectIterator_Clump, b: SimpleObjectIterator_Clump): number {
    return fround(b.m_numeric - a.m_numeric)
  }

  static sortCheapToExpensive(a: SimpleObjectIterator_Clump, b: SimpleObjectIterator_Clump): number {
    return fround(a.m_obj!.getTemplate()!.friend_getBuildCost() - b.m_obj!.getTemplate()!.friend_getBuildCost())
  }

  static sortExpensiveToCheap(a: SimpleObjectIterator_Clump, b: SimpleObjectIterator_Clump): number {
    return fround(b.m_obj!.getTemplate()!.friend_getBuildCost() - a.m_obj!.getTemplate()!.friend_getBuildCost())
  }
}
