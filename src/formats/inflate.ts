/*
 * After puff.c of zlib
 * Copyright (C) 2002-2013 Mark Adler
 * For conditions of distribution and use, see NOTICES.md
 */

// Written anew after contrib/puff/puff.c of zlib, and changed. What zlib packed (RFC 1950 and 1951), for the maps of the first game that an early editor saved.

const LENGTH_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258]
const LENGTH_BITS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0]
const WAY_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577]
const WAY_BITS = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13]
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]

/** How many codes each length has, and the symbols in the order of their codes. */
interface Codes { counts: Uint16Array; symbols: Uint16Array }

function codesOf(lengths: number[]): Codes {
  const counts = new Uint16Array(16), symbols = new Uint16Array(lengths.length), next = new Uint16Array(17)
  for (const length of lengths) counts[length]!++
  counts[0] = 0
  for (let i = 1; i < 16; i++) next[i + 1] = next[i]! + counts[i]!
  lengths.forEach((length, symbol) => { if (length) symbols[next[length]!++] = symbol })
  return { counts, symbols }
}

const FIXED = codesOf(Array.from({ length: 288 }, (_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))
const FIXED_WAYS = codesOf(Array(30).fill(5))

/** Unpacks `source` into `out` and says how many bytes that made; 0 when the data are damaged or `out` is too short. */
export function inflate(out: Uint8Array, source: Uint8Array): number {
  let at = 2, bit = 0, end = 0, isLast = false // the first two bytes say that it is zlib
  const bits = (n: number): number => {
    let value = 0
    for (let i = 0; i < n; i++) {
      if (at >= source.length) throw new RangeError()
      value |= (source[at]! >> bit & 1) << i
      if (++bit === 8) { bit = 0; at++ }
    }
    return value
  }
  const symbol = ({ counts, symbols }: Codes): number => {
    for (let length = 1, code = 0, first = 0, index = 0; length < 16; length++) {
      code |= bits(1)
      const count = counts[length]!
      if (code - first < count) return symbols[index + code - first]!
      index += count
      first = (first + count) << 1
      code <<= 1
    }
    throw new RangeError()
  }
  const put = (from: Uint8Array, start: number, length: number): void => {
    if (start < 0 || start + length > from.length && from !== out || end + length > out.length) throw new RangeError()
    for (let i = 0; i < length; i++) out[end++] = from[start + i]!
  }

  if (source.length < 2 || (source[0]! & 15) !== 8 || (source[0]! << 8 | source[1]!) % 31 || source[1]! & 32) return 0
  try {
    while (!isLast) {
      isLast = bits(1) === 1
      const kind = bits(2)
      if (kind === 3) return 0
      if (kind === 0) {
        if (bit) { bit = 0; at++ }
        const length = bits(16)
        if ((length ^ 0xffff) !== bits(16)) return 0
        put(source, at, length)
        at += length
        continue
      }
      let codes = FIXED, ways = FIXED_WAYS
      if (kind === 2) {
        const literals = bits(5) + 257, distances = bits(5) + 1, count = bits(4) + 4, small = Array(19).fill(0) as number[]
        for (let i = 0; i < count; i++) small[ORDER[i]!] = bits(3)
        const lengthCodes = codesOf(small), lengths: number[] = []
        while (lengths.length < literals + distances) {
          const s = symbol(lengthCodes)
          if (s < 16) lengths.push(s)
          else {
            if (s === 16 && !lengths.length) return 0
            const value = s === 16 ? lengths.at(-1)! : 0
            for (let n = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); n > 0; n--) lengths.push(value)
          }
        }
        if (lengths.length > literals + distances) return 0
        codes = codesOf(lengths.slice(0, literals))
        ways = codesOf(lengths.slice(literals))
      }
      for (let s; (s = symbol(codes)) !== 256;) {
        if (s < 256) {
          if (end >= out.length) return 0
          out[end++] = s
          continue
        }
        if (s > 285) return 0
        const length = LENGTH_BASE[s - 257]! + bits(LENGTH_BITS[s - 257]!), w = symbol(ways)
        if (w > 29) return 0
        put(out, end - WAY_BASE[w]! - bits(WAY_BITS[w]!), length)
      }
    }
  } catch (e) {
    if (e instanceof RangeError) return 0
    throw e
  }
  return end
}
