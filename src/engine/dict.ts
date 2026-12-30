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

// Translated to TypeScript and changed: Dict.h and Dict.cpp.

import { NameKeyType } from './namekeygenerator.ts'
import type { Ref } from './ref.ts'

export const Dict_DataType = {
  DICT_NONE: -1,
  DICT_BOOL: 0,
  DICT_INT: 1,
  DICT_REAL: 2,
  DICT_ASCIISTRING: 3,
  DICT_UNICODESTRING: 4,
} as const
export type Dict_DataType = (typeof Dict_DataType)[keyof typeof Dict_DataType]

type Value = boolean | number | string

interface DictPair {
  m_name: NameKeyType
  m_type: Dict_DataType
  m_value: Value
}

/** Copies of a Dict share it until one of them changes. JavaScript ends no local variable, so the count may be too high: then a copy is made in vain. */
interface DictPairData {
  m_refCount: number
  m_pairs: DictPair[]
}

/** Pairs of a key and a value, sorted by key. Copy with `clone` or `set`: they are cheap. */
export class Dict {
  private m_data: DictPairData | null = null

  constructor(_numPairsToPreAllocate = 0) {}

  /** The copy constructor. */
  clone(): Dict {
    return new Dict().set(this)
  }

  destroy(): void {
    this.releaseData()
  }

  /** operator= */
  set(src: Dict): this {
    if (src !== this) {
      this.releaseData()
      this.m_data = src.m_data
      if (this.m_data) this.m_data.m_refCount++
    }
    return this
  }

  clear(): void {
    this.releaseData()
  }

  private releaseData(): void {
    if (this.m_data) this.m_data.m_refCount--
    this.m_data = null
  }

  getPairCount(): number {
    return this.m_data ? this.m_data.m_pairs.length : 0
  }

  getNthKey(n: number): NameKeyType {
    return this.m_data?.m_pairs[n]?.m_name ?? NameKeyType.NAMEKEY_INVALID
  }

  getType(key: NameKeyType): Dict_DataType {
    return this.findPairByKey(key)?.m_type ?? Dict_DataType.DICT_NONE
  }

  known(key: NameKeyType, d: Dict_DataType): boolean {
    return this.getType(key) === d
  }

  getNthType(n: number): Dict_DataType {
    return this.m_data?.m_pairs[n]?.m_type ?? Dict_DataType.DICT_NONE
  }

  private findPairByKey(key: NameKeyType): DictPair | null {
    if (!this.m_data) return null
    const base = this.m_data.m_pairs
    let minIdx = 0
    let maxIdx = base.length
    while (minIdx < maxIdx) {
      const midIdx = (minIdx + maxIdx - 1) >> 1
      const mid = base[midIdx]!
      if (key > mid.m_name) minIdx = midIdx + 1
      else if (key < mid.m_name) maxIdx = midIdx
      else return mid
    }
    return null
  }

  /** Gives this Dict pairs of its own, and returns the pair that then stands for `pairToTranslate`. */
  private ensureUnique(pairToTranslate: DictPair | null): DictPair | null {
    const shared = this.m_data
    if (shared && shared.m_refCount === 1) return pairToTranslate
    const m_pairs = shared ? shared.m_pairs.map(pair => ({ ...pair })) : []
    const translated = shared && pairToTranslate ? m_pairs[shared.m_pairs.indexOf(pairToTranslate)]! : null
    this.releaseData()
    this.m_data = { m_refCount: 1, m_pairs }
    return translated
  }

  private get<T extends Value>(pair: DictPair | null | undefined, type: Dict_DataType, none: T, exists: Ref<boolean> | null): T {
    const found = pair ? pair.m_type === type : false
    if (exists) exists.value = found
    return found ? (pair!.m_value as T) : none
  }

  getBool(key: NameKeyType, exists: Ref<boolean> | null = null): boolean {
    return this.get(this.findPairByKey(key), Dict_DataType.DICT_BOOL, false as boolean, exists)
  }
  getInt(key: NameKeyType, exists: Ref<boolean> | null = null): number {
    return this.get(this.findPairByKey(key), Dict_DataType.DICT_INT, 0 as number, exists)
  }
  getReal(key: NameKeyType, exists: Ref<boolean> | null = null): number {
    return this.get(this.findPairByKey(key), Dict_DataType.DICT_REAL, 0 as number, exists)
  }
  getAsciiString(key: NameKeyType, exists: Ref<boolean> | null = null): string {
    return this.get(this.findPairByKey(key), Dict_DataType.DICT_ASCIISTRING, '' as string, exists)
  }
  getUnicodeString(key: NameKeyType, exists: Ref<boolean> | null = null): string {
    return this.get(this.findPairByKey(key), Dict_DataType.DICT_UNICODESTRING, '' as string, exists)
  }

  getNthBool(n: number): boolean {
    return this.get(this.m_data?.m_pairs[n], Dict_DataType.DICT_BOOL, false as boolean, null)
  }
  getNthInt(n: number): number {
    return this.get(this.m_data?.m_pairs[n], Dict_DataType.DICT_INT, 0 as number, null)
  }
  getNthReal(n: number): number {
    return this.get(this.m_data?.m_pairs[n], Dict_DataType.DICT_REAL, 0 as number, null)
  }
  getNthAsciiString(n: number): string {
    return this.get(this.m_data?.m_pairs[n], Dict_DataType.DICT_ASCIISTRING, '' as string, null)
  }
  getNthUnicodeString(n: number): string {
    return this.get(this.m_data?.m_pairs[n], Dict_DataType.DICT_UNICODESTRING, '' as string, null)
  }

  /** setPrep, the value and sortPairs. */
  private setPair(key: NameKeyType, m_type: Dict_DataType, m_value: Value): void {
    const pair = this.ensureUnique(this.findPairByKey(key))
    if (pair) {
      pair.m_type = m_type
      pair.m_value = m_value
      return
    }
    const pairs = this.m_data!.m_pairs
    let i = pairs.length
    for (; i > 0 && pairs[i - 1]!.m_name > key; i--) pairs[i] = pairs[i - 1]!
    pairs[i] = { m_name: key, m_type, m_value }
  }

  setBool(key: NameKeyType, value: boolean): void {
    this.setPair(key, Dict_DataType.DICT_BOOL, value)
  }
  setInt(key: NameKeyType, value: number): void {
    this.setPair(key, Dict_DataType.DICT_INT, value | 0)
  }
  setReal(key: NameKeyType, value: number): void {
    this.setPair(key, Dict_DataType.DICT_REAL, Math.fround(value))
  }
  setAsciiString(key: NameKeyType, value: string): void {
    this.setPair(key, Dict_DataType.DICT_ASCIISTRING, value)
  }
  setUnicodeString(key: NameKeyType, value: string): void {
    this.setPair(key, Dict_DataType.DICT_UNICODESTRING, value)
  }

  remove(key: NameKeyType): boolean {
    const pair = this.findPairByKey(key)
    if (!pair) return false
    const own = this.ensureUnique(pair)!
    this.m_data!.m_pairs.splice(this.m_data!.m_pairs.indexOf(own), 1)
    return true
  }

  copyPairFrom(that: Dict, key: NameKeyType): void {
    const thatPair = that.findPairByKey(key)
    if (thatPair) this.setPair(key, thatPair.m_type, thatPair.m_value)
    else if (this.findPairByKey(key)) this.remove(key)
  }
}
