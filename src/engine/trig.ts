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

// Translated to TypeScript and changed: Common/System/Trig.cpp and Lib/trig.h.

import { gm_acosf, gm_asinf, gm_cosf, gm_sinf, gm_tanf } from './gamemath.ts'

/** All of a float and in float. The table lookups of the C++ are not compiled there. */
export const Sin = (x: number): number => gm_sinf(x)
export const Cos = (x: number): number => gm_cosf(x)
export const Tan = (x: number): number => gm_tanf(x)
export const ACos = (x: number): number => gm_acosf(x)
export const ASin = (x: number): number => gm_asinf(x)
/** Only in the reference, there also of a double: that one is Math.sqrt. */
export const Sqrt = (x: number): number => Math.fround(Math.sqrt(x))
