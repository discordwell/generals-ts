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

// Translated to TypeScript and changed: QuotedPrintable.cpp and QuotedPrintable.h.
//
// Letters and digits stay, each other byte becomes _ and two digits. A UnicodeString is written as its bytes, the lower one of each character first.

const MAGIC_CHAR = 0x5f // _

const isalnum = (c: number): boolean => (c >= 0x30 && c <= 0x39) || (c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a)

// convert an ASCII representation of a hex digit into the digit itself
function hexDigitToInt(c: number): number {
  if (c <= 0x39 && c >= 0x30) return c - 0x30
  if (c <= 0x66 && c >= 0x61) return c - 0x61 + 10
  if (c <= 0x46 && c >= 0x41) return c - 0x41 + 10
  return 0
}

/**
 * A fault of the C++: its char has a sign, so the first digit of a byte above 127 is '\0', and the text ends behind the _. Gives null there.
 * The reference writes such a byte like any other.
 */
function encode(c: number): string | null {
  if (isalnum(c)) return String.fromCharCode(c)
  return c > 127 ? null : `_${c.toString(16).toUpperCase().padStart(2, '0')}`
}

// Convert unicode strings into ascii quoted-printable strings
export function UnicodeStringToQuotedPrintable(original: string): string {
  let dest = ''
  for (let i = 0; i < original.length && dest.length < 1021; ++i) {
    const unit = original.charCodeAt(i)
    const low = encode(unit & 255)
    if (low === null) return `${dest}_`
    dest += low
    const high = encode(unit >> 8)
    if (high === null) return `${dest}_`
    dest += high
  }
  return dest
}

// Convert ascii strings into ascii quoted-printable strings
export function AsciiStringToQuotedPrintable(original: string): string {
  let dest = ''
  for (let i = 0; i < original.length && dest.length < 1021; ++i) {
    const c = encode(original.charCodeAt(i))
    if (c === null) return `${dest}_`
    dest += c
  }
  return dest
}

/** Gives the count of bytes. */
function decode(original: string, dest: Uint8Array): number {
  let c = 0
  for (let src = 0; src < original.length; ++src) {
    let value = original.charCodeAt(src)
    if (value === MAGIC_CHAR) {
      if (src + 1 === original.length) break // string ends with MAGIC_CHAR
      value = hexDigitToInt(original.charCodeAt(++src))
      if (src + 1 < original.length) value = (value << 4) | hexDigitToInt(original.charCodeAt(++src))
    }
    dest[c++] = value
  }
  return c
}

const unicodeDest = new Uint8Array(2 * 1024)
// Convert ascii quoted-printable strings into unicode strings
export function QuotedPrintableToUnicodeString(original: string): string {
  let c = decode(original, unicodeDest)

  // A fault of the C++: with an odd number of bytes only the last character is made whole, and what an earlier call has left behind it follows.
  if (c % 2 === 0) unicodeDest[c++] = 0
  unicodeDest[c] = 0

  let out = ''
  for (let i = 0; i < unicodeDest.length; i += 2) {
    const unit = unicodeDest[i]! | (unicodeDest[i + 1]! << 8)
    if (unit === 0) break
    out += String.fromCharCode(unit)
  }
  return out
}

const asciiDest = new Uint8Array(1024)
// Convert ascii quoted-printable strings into ascii strings
export function QuotedPrintableToAsciiString(original: string): string {
  const c = decode(original, asciiDest)

  let out = ''
  for (let i = 0; i < c && i < asciiDest.length && asciiDest[i] !== 0; ++i) out += String.fromCharCode(asciiDest[i]!)
  return out
}
