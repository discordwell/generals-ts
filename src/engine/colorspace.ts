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

// Translated to TypeScript and changed: colorspace.h.

import type { Vector3 } from './vector3.ts'

const fround = Math.fround

/** From red, green and blue in 0 to 1 to a hue in 0 to 360, saturation and value in 0 to 1. A negative hue means that there is none. */
export function RGB_To_HSV(hsv: Vector3, rgb: Vector3): void {
  const { X, Y, Z } = rgb
  const max = Math.max(X, Y, Z)
  const min = Math.min(X, Y, Z)
  hsv.Z = max
  hsv.Y = max !== 0 ? fround(fround(max - min) / max) : 0
  if (hsv.Y === 0) {
    hsv.X = -1
    return
  }
  const delta = fround(max - min)
  if (X === max) hsv.X = fround(fround(Y - Z) / delta)
  else if (Y === max) hsv.X = fround(2 + fround(fround(Z - X) / delta))
  else hsv.X = fround(4 + fround(fround(X - Y) / delta))
  hsv.X = fround(hsv.X * 60)
  if (hsv.X < 0) hsv.X = fround(hsv.X + 360)
}

export function HSV_To_RGB(rgb: Vector3, hsv: Vector3): void {
  let h = hsv.X
  const s = hsv.Y
  const v = hsv.Z
  if (s === 0) {
    rgb.Set(v, v, v)
    return
  }
  if (h === 360) h = 0
  h = fround(h / 60)
  const i = Math.floor(h)
  const f = fround(h - i)
  const p = fround(v * fround(1 - s))
  const q = fround(v * fround(1 - fround(s * f)))
  const t = fround(v * fround(1 - fround(s * fround(1 - f))))
  switch (i) {
    case 0: rgb.Set(v, t, p); break
    case 1: rgb.Set(q, v, p); break
    case 2: rgb.Set(p, v, t); break
    case 3: rgb.Set(p, q, v); break
    case 4: rgb.Set(t, p, v); break
    case 5: rgb.Set(v, p, q); break
  }
}
