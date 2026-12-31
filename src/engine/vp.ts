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

// Translated to TypeScript and changed: WWMath/vp.cpp and vp.h, as far as meshes need them. A vector is three numbers in an array, and count vectors from the one with the number `first` on
// are read and written.

import type { Matrix3D } from './matrix3d.ts'

export const VectorProcessorClass = {
  Transform(dst: Float32Array, src: Float32Array, { Row }: Matrix3D, first: number, count: number): void {
    const xx = Row[0]!, xy = Row[1]!, xz = Row[2]!, xw = Row[3]!
    const yx = Row[4]!, yy = Row[5]!, yz = Row[6]!, yw = Row[7]!
    const zx = Row[8]!, zy = Row[9]!, zz = Row[10]!, zw = Row[11]!
    const end = 3 * (first + count)
    for (let i = 3 * first; i < end; i += 3) {
      const x = src[i]!, y = src[i + 1]!, z = src[i + 2]!
      dst[i] = xx * x + xy * y + xz * z + xw
      dst[i + 1] = yx * x + yy * y + yz * z + yw
      dst[i + 2] = zx * x + zy * y + zz * z + zw
    }
  },
  /** Transform with a matrix that moves nothing. */
  Rotate(dst: Float32Array, src: Float32Array, { Row }: Matrix3D, first: number, count: number): void {
    const xx = Row[0]!, xy = Row[1]!, xz = Row[2]!
    const yx = Row[4]!, yy = Row[5]!, yz = Row[6]!
    const zx = Row[8]!, zy = Row[9]!, zz = Row[10]!
    const end = 3 * (first + count)
    for (let i = 3 * first; i < end; i += 3) {
      const x = src[i]!, y = src[i + 1]!, z = src[i + 2]!
      dst[i] = xx * x + xy * y + xz * z
      dst[i + 1] = yx * x + yy * y + yz * z
      dst[i + 2] = zx * x + zy * y + zz * z
    }
  },
  Normalize(dst: Float32Array, count: number): void {
    for (let i = 0; i < 3 * count; i += 3) {
      const len2 = dst[i]! ** 2 + dst[i + 1]! ** 2 + dst[i + 2]! ** 2
      if (len2 === 0) continue
      const oolen = 1 / Math.sqrt(len2)
      dst[i]! *= oolen
      dst[i + 1]! *= oolen
      dst[i + 2]! *= oolen
    }
  },
}
