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

// Translated to TypeScript and changed: AsciiString.h, AsciiString.cpp, UnicodeString.h and UnicodeString.cpp.

// Both classes are JavaScript strings. Here is what JavaScript lacks. It has: the operators, concat, startsWith, endsWith, getLength, removeLastChar (slice(0, -1)),
// find (indexOf) and reverseFind (lastIndexOf). A condition `s.find('x')` is `s.includes('x')`, since a place is not a pointer: the first one is 0.
// Not to be used are toLowerCase and trim: they know more letters and spaces than the C++.
import type { Ref } from './ref.ts'

const MAX_FORMAT_BUF_LEN = 2048

const tolower = (c: number): number => (c >= 65 && c <= 90 ? c + 32 : c)

/** strcmp and wcscmp: only the sign of the result counts. */
export const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

/** _stricmp and _wcsicmp: only the letters A to Z have two cases. */
export function compareNoCase(a: string, b: string): number { return compareStart(a, b, Math.min(a.length, b.length)) || a.length - b.length }
/** _strnicmp, where both are as long as `length`. */
function compareStart(a: string, b: string, length: number): number {
  for (let i = 0; i < length; i++) {
    const difference = tolower(a.charCodeAt(i)) - tolower(b.charCodeAt(i))
    if (difference) return difference
  }
  return 0
}

export const startsWithNoCase = (s: string, p: string): boolean => s.length >= p.length && compareStart(s, p, p.length) === 0
export const endsWithNoCase = (s: string, p: string): boolean => s.length >= p.length && compareNoCase(s.slice(s.length - p.length), p) === 0
export const isNone = (s: string): boolean => compareNoCase(s, 'None') === 0
export function toLower(s: string): string {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    if (c >= 65 && c <= 90) return s.replace(/[A-Z]+/g, letters => letters.toLowerCase())
  }
  return s
}
export const equalNoCase = (a: string, b: string): boolean => a.length === b.length && compareNoCase(a, b) === 0
export const trim = (s: string): string => s.replace(/^[\t-\r ]+/, '').replace(/[\t-\r ]+$/, '')

/**
 * Takes the next token off the front of `self`. On an empty string Electronic Arts' code left the old token standing, and loops that wait for an empty one never ended.
 * The reference clears it, and so does this.
 */
export function nextToken(self: Ref<string>, tok: Ref<string>, seps = ' \n\r\t'): boolean {
  if (tok === self) return false
  const s = self.value
  let start = 0
  while (start < s.length && seps.includes(s[start]!)) start++
  let end = start
  while (end < s.length && !seps.includes(s[end]!)) end++
  tok.value = s.slice(start, end)
  self.value = s.slice(end)
  return end > start
}

const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })

/** AsciiString::translate. Electronic Arts' code is right for 7 bits only and says so. The reference writes UTF-8, and so does this. */
export function translate_UnicodeString(s: string): string {
  let bytes = ''
  for (const b of new TextEncoder().encode(s)) bytes += String.fromCharCode(b)
  return bytes
}

/** UnicodeString::translate, the way back. What is not UTF-8 is taken byte by byte. */
export function translate_AsciiString(s: string): string {
  try {
    return utf8.decode(Uint8Array.from(s, c => c.charCodeAt(0)))
  } catch {
    return s
  }
}

/** The digits of x >= 0 as C writes them: a number that lies right between two goes to the even digit, where JavaScript goes up. */
function round(x: number, how: 'toFixed' | 'toExponential', digits: number): string {
  if (how === 'toFixed' && x >= 1e21) return `${BigInt(x)}${digits ? '.' : ''}${'0'.repeat(digits)}`
  const longer = x[how](digits + 1)
  const [mantissa, exponent = ''] = longer.split('e') as [string, string?]
  const decimals = digits + 1 - Number(exponent)
  // Is x just what `longer` says? Then it lies right between.
  const between = mantissa.endsWith('5') && Number.isInteger(x * 2 ** Math.max(decimals, 0)) && (decimals >= 0 || BigInt(x) % 10n ** BigInt(-decimals) === 0n)
  if (!between || !'02468'.includes(mantissa.replace('.', '').at(-2)!)) return x[how](digits)
  return mantissa.slice(0, digits ? -1 : -2) + (exponent && `e${exponent}`)
}

/** printf's %g */
function shortest(x: number, precision: number): string {
  const [mantissa, e] = round(x, 'toExponential', precision - 1).split('e') as [string, string]
  const exponent = Number(e)
  const strip = (s: string): string => (s.includes('.') ? s.replace(/\.?0+$/, '') : s)
  if (exponent >= -4 && exponent < precision) return strip(round(x, 'toFixed', precision - 1 - exponent))
  return `${strip(mantissa)}e${exponent < 0 ? '-' : '+'}${String(Math.abs(exponent)).padStart(2, '0')}`
}

/** format, format_va and sprintf, with the conversions that the game uses. A result that is too long is cut, as in the reference; Electronic Arts' code ended the game there. */
export function format(format: string, ...args: (number | string | boolean | null)[]): string {
  let next = 0
  return format.replace(/%([-+ 0]*)(\d*)(?:\.(\d*))?(?:hh?|l)?(.)/g, (all, flags: string, width: string, precision: string | undefined, conversion: string) => {
    const pad = (s: string): string => (flags.includes('-') ? s.padEnd(Number(width)) : s.padStart(Number(width)))
    const places = precision === undefined ? 6 : Number(precision)
    if (conversion === '%') return '%'
    if (!'csSfgdiuxX'.includes(conversion)) return all
    const arg = args[next++]
    if (conversion === 'c') return pad(typeof arg === 'string' ? arg : String.fromCharCode(Number(arg)))
    if (conversion === 's' || conversion === 'S') return pad(String(arg ?? '(null)').slice(0, precision === undefined ? undefined : places))
    const value = 'fg'.includes(conversion) ? Number(arg) : 'di'.includes(conversion) ? Number(arg) | 0 : Number(arg) >>> 0
    const x = Math.abs(value)
    const sign = value < 0 || Object.is(value, -0) ? '-' : 'uxX'.includes(conversion) ? '' : flags.includes('+') ? '+' : flags.includes(' ') ? ' ' : ''
    if (!Number.isFinite(x)) return pad(sign + (x ? 'inf' : 'nan'))
    let digits: string
    if (conversion === 'f') digits = round(x, 'toFixed', places)
    else if (conversion === 'g') digits = shortest(x, places || 1)
    else {
      digits = x.toString('xX'.includes(conversion) ? 16 : 10).padStart(precision === undefined ? 1 : places, '0')
      if (conversion === 'X') digits = digits.toUpperCase()
    }
    if (flags.includes('0') && !flags.includes('-') && (precision === undefined || 'fg'.includes(conversion))) digits = digits.padStart(Number(width) - sign.length, '0')
    return pad(sign + digits)
  }).slice(0, MAX_FORMAT_BUF_LEN - 1)
}
