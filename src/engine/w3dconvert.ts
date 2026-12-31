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

// Translated to TypeScript and changed: W3DConvert.h and W3DConvert.cpp.

import { REAL_TO_INT, type Ref } from './all.ts'

const fround = Math.fround

/** Translate a W3D logical pixel coord with (-1,-1) at the lower left and (1,1) at the upper right to a pixel screen coord with (0,0) at the upper left */
export function W3DLogicalScreenToPixelScreen(logX: number, logY: number, screenX: Ref<number>, screenY: Ref<number>, screenWidth: number, screenHeight: number): void {
  screenX.value = REAL_TO_INT(fround(fround(fround(screenWidth) * fround(logX + 1)) / 2))
  screenY.value = REAL_TO_INT(fround(fround(fround(screenHeight) * fround(-logY + 1)) / 2))
}

/** Translate a pixel coord with (0,0) at the upper left to the W3D logical coord system used with (-1,-1) in the lower left corner and (1,1) the upper right corner */
export function PixelScreenToW3DLogicalScreen(screenX: number, screenY: number, logX: Ref<number>, logY: Ref<number>, screenWidth: number, screenHeight: number): void {
  logX.value = fround(fround(fround(2 * fround(screenX)) / fround(screenWidth)) - 1)
  logY.value = -fround(fround(fround(2 * fround(screenY)) / fround(screenHeight)) - 1)
}
