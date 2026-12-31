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

// Copyright (C) Electronic Arts Canada Inc. 1995-2002. All rights reserved.
// Written anew after EAC/btreedecode.cpp and EAC/huffdecode.cpp of the library Compression, and changed: the published ones read and write past the ends of damaged data, these
// give 0 there.

/** Runs `unpack` with a reader of `source` and a writer into `dest`, and gives the length that the data say if as much came out. */
function bounded(dest: Uint8Array, unpack: (put: (byte: number) => void, soFar: () => number) => number): number {
  let d = 0
  try {
    const length = unpack(byte => {
      if (d >= dest.length) throw new RangeError()
      dest[d++] = byte
    }, () => d)
    return length === d ? length : 0
  } catch (error) {
    if (error instanceof RangeError) return 0
    throw error
  }
}

/** Bytes that do not come in the data stand for two others each, which can stand for two more. The rest are themselves, and a last kind (`clue`) says that the byte behind it is one that is used up. */
export function BTREE_decode(dest: Uint8Array, source: Uint8Array): number {
  let s = 0
  const next = (): number => {
    if (s >= source.length) throw new RangeError()
    return source[s++]!
  }
  return bounded(dest, put => {
    const type = (next() << 8) | next()
    if (type === 0x47fb) s += 3
    const length = (next() << 16) | (next() << 8) | next()
    const clue = next()
    const left = new Int16Array(256).fill(-1), right = new Int16Array(256)
    for (let nodes = next(); nodes > 0; nodes--) {
      const node = next()
      left[node] = next()
      right[node] = next()
    }
    const chase = (node: number, depth: number): void => {
      if (depth > 256) throw new RangeError()
      if (left[node]! < 0) return put(node)
      chase(left[node]!, depth + 1)
      chase(right[node]!, depth + 1)
    }
    for (;;) {
      let node = next()
      if (node !== clue) chase(node, 0)
      else if ((node = next())) put(node)
      else return length
    }
  })
}

/** Huffman's codes, up to 16 bits long. One of them (`clue`) says that the last byte comes some times more, or that a byte without a code follows, or the end. */
export function HUFF_decode(dest: Uint8Array, source: Uint8Array): number {
  let at = 0
  const bit = (): number => {
    if (at >= source.length * 8) throw new RangeError()
    const value = (source[at >> 3]! >> (7 - (at & 7))) & 1
    at++
    return value
  }
  const bits = (n: number): number => {
    let value = 0
    while (n-- > 0) value = value * 2 + bit()
    return value
  }
  /** 1nn, or n - 2 zeros, a one, and n bits */
  const number = (): number => {
    if (bit()) return bits(2)
    let n = 3
    while (!bit()) if (++n > 24) throw new RangeError()
    return bits(n) + 2 ** n - 4
  }

  let type = 0
  const length = bounded(dest, (put, soFar) => {
    type = bits(16)
    const size = type & 0x8000 ? 32 : 24
    if (type & 0x100) bits(size)
    const length = bits(size)
    const clue = bits(8)

    // How many codes each length has: those of the first length are the smallest, and the next begin behind them.
    const counts = [0]
    let codes = 0, below = 0, isWhole = false
    while (!isWhole) {
      const count = number(), n = counts.push(count) - 1
      if (n > 16) throw new RangeError()
      codes += count
      below = below * 2 + count
      isWhole = count > 0 && below === 1 << n
      if (below > 1 << n) throw new RangeError()
    }
    // Which byte each code is: how many of those that have none yet lie between it and the last one.
    const table: number[] = [], isTaken = new Uint8Array(256)
    if (codes > 256) throw new RangeError()
    for (let i = 0, byte = 255; i < codes; i++) {
      let leap = number() + 1
      if (leap > 256) throw new RangeError()
      while (leap > 0) if (!isTaken[(byte = (byte + 1) & 255)]) leap--
      isTaken[byte] = 1
      table.push(byte)
    }

    const symbol = (): number => {
      for (let n = 1, code = 0, first = 0, index = 0; n < counts.length; n++) {
        code = code * 2 + bit()
        first *= 2
        if (code - first < counts[n]!) return table[index + code - first]!
        index += counts[n]!
        first += counts[n]!
      }
      throw new RangeError()
    }
    for (;;) {
      const byte = symbol()
      if (byte !== clue) {
        put(byte)
        continue
      }
      let times = number()
      if (times > 0) {
        const last = dest[soFar() - 1] ?? 0
        while (times-- > 0) put(last)
      } else if (bit()) return length
      else put(bits(8))
    }
  })

  // What was packed can be how much each byte differs from the one before it, or how much this difference does.
  const kind = type & ~0x8100
  if (kind === 0x32fb || kind === 0x34fb) {
    for (let d = 0, i = 0, byte = 0; d < length; d++) {
      i += dest[d]!
      byte += i
      dest[d] = kind === 0x32fb ? i : byte
    }
  }
  return length
}
