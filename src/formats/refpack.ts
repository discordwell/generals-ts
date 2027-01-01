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
// Translated to TypeScript and changed: EAC/refdecode.cpp and EAC/refencode.cpp of the library Compression.

/**
 * Backward references of up to 131072 bytes, after a header of two bytes with the kind (0x100 a size to skip, 0x8000 sizes of four bytes) and the unpacked size:
 *
 *     0ffnnndd ffffffff                      copy 3 to 10 bytes from up to 1024 back
 *     10nnnnnn ddffffff ffffffff             copy 4 to 67 bytes from up to 16384 back
 *     110fnndd ffffffff ffffffff nnnnnnnn    copy 5 to 1028 bytes from up to 131072 back
 *     111ddddd                               4 to 112 new bytes
 *     111111dd                               the end
 *
 * f is the distance less one, d the number of new bytes that come before the copy.
 *
 * The published REF_decode reads and writes past the ends of a damaged stream. This is the reference's version, which gives 0 there;
 * for a whole stream both do the same.
 */
export function REF_decode_bounded(dest: Uint8Array, destLen: number, compresseddata: Uint8Array, srcLen: number): number {
  if (srcLen < 2 || destLen < 0) return 0

  let s = 0
  let d = 0

  let type = compresseddata[s++]! << 8
  type += compresseddata[s++]!

  let ulen = 0
  const fieldBytes = type & 0x8000 ? 4 : 3
  if (type & 0x100) {
    if (srcLen - s < fieldBytes) return 0
    s += fieldBytes
  }
  if (srcLen - s < fieldBytes) return 0
  for (let i = 0; i < fieldBytes; ++i) ulen = ((ulen << 8) + compresseddata[s++]!) | 0

  if (ulen < 0 || ulen > destLen) return 0

  for (;;) {
    if (s >= srcLen) return 0
    const first = compresseddata[s++]!

    let litRun: number
    let offset: number
    let matchRun: number
    if (!(first & 0x80)) { // short form
      if (s >= srcLen) return 0
      const second = compresseddata[s++]!
      litRun = first & 3
      offset = ((first & 0x60) << 3) + second + 1
      matchRun = ((first & 0x1c) >> 2) + 3
    } else if (!(first & 0x40)) { // int form
      if (srcLen - s < 2) return 0
      const second = compresseddata[s++]!
      const third = compresseddata[s++]!
      litRun = second >> 6
      offset = ((second & 0x3f) << 8) + third + 1
      matchRun = (first & 0x3f) + 4
    } else if (!(first & 0x20)) { // very int form
      if (srcLen - s < 3) return 0
      const second = compresseddata[s++]!
      const third = compresseddata[s++]!
      const forth = compresseddata[s++]!
      litRun = first & 3
      offset = (((first & 0x10) >> 4) << 16) + (second << 8) + third + 1
      matchRun = (((first & 0x0c) >> 2) << 8) + forth + 5
    } else {
      litRun = ((first & 0x1f) << 2) + 4 // literal
      offset = 0
      matchRun = 0
      if (litRun > 112) litRun = first & 3 // eof (+0..3 literal)
    }

    if (srcLen - s < litRun || destLen - d < litRun) return 0
    for (let i = 0; i < litRun; ++i) dest[d++] = compresseddata[s++]!
    if (first >= 0xfc) break
    if (offset > d || destLen - d < matchRun) return 0
    // Byte by byte: the copy may run into what it writes.
    if (matchRun > 32 && offset >= matchRun) {
      dest.copyWithin(d, d - offset, d - offset + matchRun)
      d += matchRun
    } else for (let ref = d - offset, i = 0; i < matchRun; ++i) dest[d++] = dest[ref++]!
  }

  return d === ulen ? ulen : 0
}

const hashOf = (from: Uint8Array, cptr: number): number => ((from[cptr]! << 8) | from[cptr + 2]!) ^ (from[cptr + 1]! << 4)

function matchlen(from: Uint8Array, s: number, d: number, maxmatch: number): number {
  let current = 0
  while (current < maxmatch && from[s++] === from[d++]) ++current
  return current
}

/** `maxback` and `quick` of the C++ are the same at every call, 131071 and 0. */
function refcompress(from: Uint8Array, len: number, dest: Uint8Array): number {
  let to = 0
  let run = 0
  let cptr = 0
  let rptr = 0

  const hashtbl = new Int32Array(65536).fill(-1)
  const link = new Int32Array(131072)
  const remember = (): void => {
    const hash = hashOf(from, cptr)
    link[cptr & 131071] = hashtbl[hash]!
    hashtbl[hash] = cptr
    ++cptr
  }
  const literals = (): void => {
    while (run > 3) {
      const tlen = Math.min(112, run & ~3)
      run -= tlen
      dest[to++] = 0xe0 + (tlen >> 2) - 1
      copy(tlen)
    }
  }
  const copy = (count: number): void => {
    for (let i = 0; i < count; ++i) dest[to++] = from[rptr++]!
  }

  len -= 4
  while (len >= 0) {
    let boffset = 0
    let blen = 2
    let bcost = 2
    const mlen = Math.min(len, 1028)
    const minhoffset = Math.max(cptr - 131071, 0)

    for (let tptr = hashtbl[hashOf(from, cptr)]!; tptr >= minhoffset; tptr = link[tptr & 131071]!) {
      if (from[cptr + blen] !== from[tptr + blen]) continue
      const tlen = matchlen(from, cptr, tptr, mlen)
      if (tlen <= blen) continue
      const toffset = cptr - 1 - tptr
      const tcost = toffset < 1024 && tlen <= 10 ? 2 : toffset < 16384 && tlen <= 67 ? 3 : 4
      if (tlen - tcost > blen - bcost) {
        blen = tlen
        bcost = tcost
        boffset = toffset
        if (blen >= 1028) break
      }
    }

    if (bcost >= blen || len < 4) {
      remember()
      ++run
      --len
    } else {
      literals()
      if (bcost === 2) { // two byte int form
        dest[to++] = ((boffset >> 8) << 5) + ((blen - 3) << 2) + run
        dest[to++] = boffset
      } else if (bcost === 3) { // three byte int form
        dest[to++] = 0x80 + (blen - 4)
        dest[to++] = (run << 6) + (boffset >> 8)
        dest[to++] = boffset
      } else { // four byte very int form
        dest[to++] = 0xc0 + ((boffset >> 16) << 4) + (((blen - 5) >> 8) << 2) + run
        dest[to++] = boffset >> 8
        dest[to++] = boffset
        dest[to++] = blen - 5
      }
      copy(run)
      run = 0
      for (let i = 0; i < blen; ++i) remember()
      rptr = cptr
      len -= blen
    }
  }
  len += 4
  run += len
  literals() // no match at end, use literal

  dest[to++] = 0xfc + run // end of stream command + 0..3 literal
  copy(run)
  return to
}

/** Gives the length that the packed data has, also when `compresseddata` is too short for it. */
export function REF_encode(compresseddata: Uint8Array, source: Uint8Array, sourcesize: number): number {
  const wide = sourcesize > 0xffffff // 32 bit header required
  let hlen = 0
  compresseddata[hlen++] = wide ? 0x90 : 0x10
  compresseddata[hlen++] = 0xfb
  if (wide) compresseddata[hlen++] = sourcesize >> 24
  compresseddata[hlen++] = sourcesize >> 16
  compresseddata[hlen++] = sourcesize >> 8
  compresseddata[hlen++] = sourcesize
  return hlen + refcompress(source, sourcesize, compresseddata.subarray(hlen))
}
