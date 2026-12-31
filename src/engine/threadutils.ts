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

// Translated to TypeScript and changed: ThreadUtils.cpp and ThreadUtils.h.

import { translate_AsciiString, translate_UnicodeString } from './all.ts'

/** From UTF-8. What is not UTF-8 is taken byte by byte, as in the reference. */
export const MultiByteToWideCharSingleLine = (orig: string): string => translate_AsciiString(orig).replace(/[\n\r]/g, ' ')

/** To UTF-8. */
export const WideCharStringToMultiByte = (orig: string): string => translate_UnicodeString(orig)
