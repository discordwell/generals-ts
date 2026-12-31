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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/string.h. Take this line away when the file is translated.

import { format, untranslated } from './all.ts'

export class WSYS_String {
  m_data: string | null = null
  constructor(string?: string | null) { untranslated('WSYS_String::WSYS_String') }
  destroy(): void { return untranslated('WSYS_String::~WSYS_String') }
  equals(rvalue: string | null): boolean { return untranslated('WSYS_String::operator==') }
  notEquals(rvalue: string | null): boolean { return untranslated('WSYS_String::operator!=') }
  set(string: WSYS_String): WSYS_String { return untranslated('WSYS_String::operator=') }
  set_Char(string: string | null): WSYS_String { return untranslated('WSYS_String::operator=(const Char *)') }
  plusEquals(string: WSYS_String): WSYS_String { return untranslated('WSYS_String::operator+=') }
  plusEquals_Char(string: string | null): WSYS_String { return untranslated('WSYS_String::operator+=(const Char *)') }
  at(index: number): number { return untranslated('WSYS_String::operator[]') }
  makeUpperCase(): void { return untranslated('WSYS_String::makeUpperCase') }
  makeLowerCase(): void { return untranslated('WSYS_String::makeLowerCase') }
  length(): number { return untranslated('WSYS_String::length') }
  isEmpty(): boolean { return untranslated('WSYS_String::isEmpty') }
  format(format: string | null): number { return untranslated('WSYS_String::format') }
  get(): string | null { return untranslated('WSYS_String::get') }
}
