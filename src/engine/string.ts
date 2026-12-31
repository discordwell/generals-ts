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

// Translated to TypeScript and changed: string.h, String.cpp.

import { format, toLower } from './all.ts'

/** A string of the WSYS library. Nothing in the game uses it. The functions for a `const Char *` end in _Char, and get() is also the conversion to one. */
export class WSYS_String {
  m_data = ''

  constructor(string: string | null = null) { this.set_Char(string) }
  destroy(): void {}

  equals(rvalue: string): boolean { return this.get() === rvalue }
  notEquals(rvalue: string): boolean { return this.get() !== rvalue }

  set(string: WSYS_String): WSYS_String {
    this.set_Char(string.get())
    return this
  }
  set_Char(string: string | null): WSYS_String {
    this.m_data = string ?? ''
    return this
  }

  plusEquals(string: WSYS_String): WSYS_String {
    this.m_data += string.get()
    return this
  }
  plusEquals_Char(string: string | null): WSYS_String {
    if (string !== null) this.m_data += string
    return this
  }

  plus(string2: WSYS_String): WSYS_String { return new WSYS_String(this.m_data).plusEquals(string2) }
  plus_Char(string2: string | null): WSYS_String { return new WSYS_String(this.m_data).plusEquals_Char(string2) }
  static plus_Char_WSYS_String(string1: string | null, string2: WSYS_String): WSYS_String { return new WSYS_String(string1).plusEquals(string2) }

  /** The character as a number, 0 at the end. */
  at(index: number): number { return this.m_data.charCodeAt(index) || 0 }

  length(): number { return this.m_data.length }
  isEmpty(): boolean { return this.m_data === '' }

  format(string: string, ...args: (number | string | boolean | null)[]): number {
    this.set_Char(format(string, ...args))
    return this.m_data.length
  }

  makeUpperCase(): void { this.m_data = this.m_data.replace(/[a-z]+/g, letters => letters.toUpperCase()) }
  makeLowerCase(): void { this.m_data = toLower(this.m_data) }

  get(): string { return this.m_data }
}
