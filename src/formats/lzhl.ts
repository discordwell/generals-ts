/*
 *  LZH-Light algorithm implementation v 1.0
 *  Copyright (C) Sergey Ignatchenko 1998
 *  This  software  is  provided  "as is"  without  express  or implied
 *  warranty.
 *
 *  Permission to use, copy, modify, distribute and sell this  software
 *  for any purpose is hereby  granted  without  fee,  subject  to  the
 *  following restrictions:
 *  1. this notice may not be removed or altered;
 *  2. altered source versions must be plainly marked as such, and must
 *     not be misrepresented as being the original software.
 */

// ALTERED. Written anew after LZHLDecompressor::decompress and HuffStat of Huff.cpp, and only what unpacks.

const LZBUFBITS = 16
const LZMIN = 4
const NHUFFSYMBOLS = 256 + 16 + 2
/** The two symbols behind the lengths of the copies */
const NEW_TABLES = NHUFFSYMBOLS - 2, END = NHUFFSYMBOLS - 1

/** Of a copy longer than 7 + LZMIN bytes: how many more bits its length has, and from where it counts */
const MATCH_BITS = [1, 2, 3, 4, 5, 6, 7, 8], MATCH_BASE = [8, 10, 14, 22, 38, 70, 134, 262]
/** Of the distance of a copy, by its first three bits */
const WAY_BITS = [0, 0, 1, 2, 3, 4, 5, 6], WAY_BASE = [0, 1, 2, 4, 8, 16, 32, 64]

/** So many symbols at least lie between two tables, one with another: a table costs as much as a thousand of them, and a damaged file can have nothing else. */
const LEAST_BETWEEN = 128

/**
 * A symbol is four bits for one of 16 groups, then as many bits as the group has for its place in it. Now and then the packer orders the symbols anew, by how often each came
 * so far, and says how many bits each group has. Both hold over the ends of the blocks of 500000 bytes in which a file is packed.
 *
 * Gives the length of what was unpacked, or 0 when the data are damaged or `dest` is too short.
 */
export function LZHLDecompress(dest: Uint8Array, source: Uint8Array): number {
  const stat = new Int16Array(NHUFFSYMBOLS)
  let symbols = [...Array.from({ length: 16 }, (_, i) => 256 + i), 0, 32, 48, 255]
  symbols = [...symbols, ...Array.from({ length: 255 }, (_, i) => i).filter(i => !symbols.includes(i)), NEW_TABLES, END]
  const nBits = [2, 3, 3, ...Array<number>(10).fill(4), 5, 5, 5], first: number[] = []
  const place = (): void => { for (let i = 0, pos = 0; i < 16; pos += 1 << nBits[i++]!) first[i] = pos }
  place()

  let at = 0, d = 0, bits = 0, have = 0, symbolCount = 0, tableCount = 0
  const get = (n: number): number => {
    while (have < n) {
      if (at >= source.length) throw new RangeError()
      bits = ((bits << 8) | source[at++]!) & 0xffffff
      have += 8
    }
    have -= n
    return (bits >> have) & ((1 << n) - 1)
  }

  try {
    for (;;) {
      const group = get(4)
      const symbol = symbols[first[group]! + get(nBits[group]!)]
      if (symbol === undefined) return 0
      stat[symbol]!++
      symbolCount++
      if (symbol < 256) {
        if (d >= dest.length) return 0
        dest[d++] = symbol
      } else if (symbol === NEW_TABLES) {
        if (++tableCount > 16 + symbolCount / LEAST_BETWEEN) return 0
        symbols.sort((a, b) => stat[b]! - stat[a]! || b - a)
        for (let i = 0; i < NHUFFSYMBOLS; i++) stat[i]! >>= 1
        for (let i = 0, last = 0; i < 16; i++) {
          while (!get(1)) last++
          if (last > 8) return 0
          nBits[i] = last
        }
        place()
      } else if (symbol === END) {
        if (at >= source.length) return d
        have = 0 // The next block begins with a byte.
      } else {
        const long = symbol - 256 - 8
        const length = LZMIN + (long < 0 ? symbol - 256 : MATCH_BASE[long]! + get(MATCH_BITS[long]!))
        const prefix = get(3)
        const way = (WAY_BASE[prefix]! << (LZBUFBITS - 7)) + get(WAY_BITS[prefix]! + LZBUFBITS - 7)
        if (way === 0 || d + length > dest.length) return 0
        // Byte by byte: the copy may run into what it writes. The packer also looks before the first byte, where its memory is empty.
        for (let i = 0; i < length; i++, d++) dest[d] = d < way ? 0 : dest[d - way]!
      }
    }
  } catch (error) {
    if (error instanceof RangeError) return 0
    throw error
  }
}
