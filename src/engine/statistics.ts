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

// Translated to TypeScript and changed: Statistics.cpp and Statistics.h.

import { gm_logf, sign } from './all.ts'

const fround = Math.fround

/** A value in [-1, 1] for one between 0 and maxValueForVal. mu designates the steepness of the curve. */
export function MuLaw(valueToRun: number, maxValueForVal: number, mu: number): number {
  const testVal = fround(fround(valueToRun - fround(maxValueForVal / 2)) / fround(maxValueForVal / 2))
  return fround(fround(sign(testVal) * gm_logf(fround(1 + fround(mu * Math.abs(testVal))))) / gm_logf(fround(1 + mu)))
}

/** A value in [0, 1] for one in minRange..maxRange. */
export function Normalize_Real_Real_Real(valueToNormalize: number, minRange: number, maxRange: number): number {
  return fround(fround(valueToNormalize - minRange) / fround(maxRange - minRange))
}

/** same as Normalize, except that output will be in the range [outRangeMin, outRangeMax] */
export function NormalizeToRange(valueToNormalize: number, minRange: number, maxRange: number, outRangeMin: number, outRangeMax: number): number {
  return fround(fround(Normalize_Real_Real_Real(valueToNormalize, minRange, maxRange) * fround(outRangeMax - outRangeMin)) + outRangeMin)
}
