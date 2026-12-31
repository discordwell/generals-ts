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

// Translated to TypeScript and changed: Color.cpp and Color.h.
//
// A Color is an Int: alpha in the highest byte, then red, green and blue.

import { type Ref } from './all.ts'

const fround = Math.fround

/** Each part is an UnsignedByte. Pure solid white (255, 255, 255, 255) is -1. */
export function GameMakeColor(red: number, green: number, blue: number, alpha: number): number {
  return ((alpha & 255) << 24) | ((red & 255) << 16) | ((green & 255) << 8) | (blue & 255)
}

/** Get the RGB color components of a color */
export function GameGetColorComponents(color: number, red: Ref<number> | null, green: Ref<number> | null, blue: Ref<number> | null, alpha: Ref<number> | null): void {
  alpha!.value = color >>> 24
  red!.value = (color >> 16) & 255
  green!.value = (color >> 8) & 255
  blue!.value = color & 255
}

export function GameGetColorComponentsReal(color: number, red: Ref<number> | null, green: Ref<number> | null, blue: Ref<number> | null, alpha: Ref<number> | null): void {
  alpha!.value = fround((color >>> 24) / 255)
  red!.value = fround(((color >> 16) & 255) / 255)
  green!.value = fround(((color >> 8) & 255) / 255)
  blue!.value = fround((color & 255) / 255)
}

export function GameDarkenColor(color: number, percent = 10): number {
  // if they try to go to dark, just return their old color
  if (percent >= 90 || percent <= 0) return color

  let r = (color >> 16) & 255
  let g = (color >> 8) & 255
  let b = color & 255
  r -= ((r * percent) / 100) | 0
  g -= ((g * percent) / 100) | 0
  b -= ((b * percent) / 100) | 0

  return GameMakeColor(r, g, b, color >>> 24)
}
