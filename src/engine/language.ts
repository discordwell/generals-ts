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

// Translated to TypeScript and changed: Language.cpp and Language.h.

import { LanguageID } from './enums.ts'

export const LanguageFile = {
  /** our current language definition. The game asks for it and never changes it. */
  OurLanguage: LanguageID.LANGUAGE_ID_US as LanguageID,
}

// Greater than 0 for yes, GameIsAlpha a boolean. Windows asks its table of all characters, so letters and digits are not only the English ones.
export const GameIsDigit = (c: number): number => (/^\p{Nd}$/u.test(String.fromCharCode(c)) ? 1 : 0)
export const GameIsAscii = (c: number): number => (c >= 0 && c < 0x80 ? 1 : 0)
export const GameIsAlNum = (c: number): number => (/^[\p{L}\p{Nd}]$/u.test(String.fromCharCode(c)) ? 1 : 0)
export const GameIsAlpha = (c: number): boolean => /^\p{L}$/u.test(String.fromCharCode(c))
