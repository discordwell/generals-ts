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

// Translated to TypeScript and changed: NameKeyGenerator.h and NameKeyGenerator.cpp.

import { compareNoCase, toLower } from './asciistring.ts'
import type { Ref } from './ref.ts'

/** All other values are given out while the program runs. */
export const NameKeyType = {
  NAMEKEY_INVALID: 0,
  NAMEKEY_MAX: 1 << 23,
  FORCE_NAMEKEYTYPE_LONG: 0x7fffffff,
} as const
export type NameKeyType = number

export const G: { TheNameKeyGenerator: NameKeyGenerator | null } = { TheNameKeyGenerator: null }

const SOCKET_COUNT = 45007

interface Bucket {
  m_nextInSocket: Bucket | null
  m_key: NameKeyType
  m_nameString: string
}

/** A character is a signed byte here. */
function calcHashForString(p: string): number {
  let result = 0
  for (let i = 0; i < p.length; i++) result = (Math.imul(result, 33) + ((p.charCodeAt(i) << 24) >> 24)) | 0
  return result >>> 0
}

/** Above 127 tolower gives the unsigned byte in the reference, except for 255, which it takes for EOF. */
function calcHashForLowercaseString(p: string): number {
  let result = 0
  for (let i = 0; i < p.length; i++) {
    const c = p.charCodeAt(i)
    result = (Math.imul(result, 33) + (c >= 65 && c <= 90 ? c + 32 : c === 255 ? -1 : c)) | 0
  }
  return result >>> 0
}

/** Names to numbers. A new name gets the next number, so the numbers depend on the order of the calls. */
export class NameKeyGenerator {
  readonly m_sockets: (Bucket | null)[] = new Array(SOCKET_COUNT).fill(null)
  /** By key. The C++ searches all sockets for the one bucket with the key. */
  m_names: string[] = []
  /** Next available ID */
  m_nextID: number = NameKeyType.NAMEKEY_INVALID

  destroy(): void {
    this.freeSockets()
  }

  init(): void {
    this.freeSockets()
    this.m_nextID = 1
  }

  reset(): void {
    this.freeSockets()
    this.m_nextID = 1
  }

  update(): void {}

  private freeSockets(): void {
    this.m_sockets.fill(null)
    this.m_names = []
  }

  keyToName(key: NameKeyType): string {
    return this.m_names[key] ?? ''
  }

  nameToKey(nameString: string): NameKeyType {
    const hash = calcHashForString(nameString) % SOCKET_COUNT
    for (let b: Bucket | null = this.m_sockets[hash]!; b; b = b.m_nextInSocket) if (nameString === b.m_nameString) return b.m_key
    return this.createNameKey(hash, nameString)
  }

  /**
   * The bucket lies in the socket of the lower-case name, so nameToKey finds it only by that name. It does so since the reference stores the name in lower case:
   * Electronic Arts' code stored it as it was given, and nameToKey with the lower-case name then took one more number.
   */
  nameToLowercaseKey(nameString: string): NameKeyType {
    const hash = calcHashForLowercaseString(nameString) % SOCKET_COUNT
    for (let b: Bucket | null = this.m_sockets[hash]!; b; b = b.m_nextInSocket) if (compareNoCase(nameString, b.m_nameString) === 0) return b.m_key
    return this.createNameKey(hash, toLower(nameString))
  }

  private createNameKey(hash: number, name: string): NameKeyType {
    const b: Bucket = { m_key: this.m_nextID++, m_nameString: name, m_nextInSocket: this.m_sockets[hash]! }
    this.m_sockets[hash] = b
    this.m_names[b.m_key] = name
    return b.m_key
  }

  /**
   * In Electronic Arts' code FileSystem::doesFileExist took a number for each file it was asked for, three of them before the sciences and upgrades. The reference keeps
   * its files elsewhere and calls this instead, right after TheAudio is there.
   */
  syncNameKeyID(): void {
    this.nameToLowercaseKey('Data\\English\\Language9x.ini')
    this.nameToLowercaseKey('Data\\Audio\\Tracks\\English\\GLA_02.mp3')
    this.nameToLowercaseKey('Data\\Audio\\Tracks\\GLA_02.mp3')
  }

  static parseStringAsNameKeyType(ini: { getNextToken(): string }, _instance: unknown, store: Ref<NameKeyType>, _userData?: unknown): void {
    store.value = G.TheNameKeyGenerator!.nameToKey(ini.getNextToken())
  }
}

export const NAMEKEY = (name: string): NameKeyType => G.TheNameKeyGenerator!.nameToKey(name)
export const KEYNAME = (nk: NameKeyType): string => G.TheNameKeyGenerator!.keyToName(nk)

/** A name that gets its number when it is first asked for, and keeps it. This is also what `static NameKeyType key = NAMEKEY("...")` inside a function of the C++ does. */
export class StaticNameKey {
  m_key: NameKeyType = NameKeyType.NAMEKEY_INVALID
  readonly m_name: string

  constructor(p: string) {
    this.m_name = p
  }

  /** Also `operator NameKeyType`. */
  key(): NameKeyType {
    if (this.m_key === NameKeyType.NAMEKEY_INVALID && G.TheNameKeyGenerator) this.m_key = G.TheNameKeyGenerator.nameToKey(this.m_name)
    return this.m_key
  }
}
