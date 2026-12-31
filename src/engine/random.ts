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

// Translated to TypeScript and changed: WWLib/RANDOM.H and random.cpp. Only Random3Class is here: nothing calls the others.

const Mix1 = Int32Array.of(0xbaa96887, 0x1e17d32c, 0x03bcdc3c, 0x0f33d1b2)
const Mix2 = Int32Array.of(0x4b0f3b58, 0xe874f0c3, 0x6955c5a6, 0x55a7ca46)

/** A random number generator with good properties and a long period: it hashes a running index. Only drawing uses it, never the simulation. */
export class Random3Class {
  declare Seed: number
  declare Index: number
  constructor(seed1 = 0, seed2 = 0) {
    this.Seed = seed1 | 0
    this.Index = seed2 | 0
  }

  /** `operator ()`: any int. */
  Get(): number {
    let loword = this.Seed
    let hiword = this.Index
    this.Index = (this.Index + 1) | 0
    for (let i = 0; i < 4; i++) {
      const hihold = hiword // hold hiword for later
      let temp = hihold ^ Mix1[i]! // mix up bits of hiword
      const itmpl = temp & 0xffff // decompose to hi & lo 16-bit words
      const itmph = temp >> 16
      temp = (Math.imul(itmpl, itmpl) + ~Math.imul(itmph, itmph)) | 0
      temp = (temp >> 16) | (temp << 16) // swap words
      hiword = loword ^ (((temp ^ Mix2[i]!) + Math.imul(itmpl, itmph)) | 0)
      loword = hihold
    }
    return hiword
  }
}
