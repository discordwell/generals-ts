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

// Translated to TypeScript and changed: crc.h and crc.cpp.

/** A class encapsulating CRC calculation. The release build adds up in assembler what the C++ beside it says: this. */
export class CRC {
  private crc = 0

  /** Compute the CRC for a buffer, added into current CRC */
  computeCRC(buf: Uint8Array | null, len: number): void {
    if (!buf || len < 1) return
    let crc = this.crc
    for (let i = 0; i < len; i++) {
      const hibit = crc >>> 31
      crc = ((crc << 1) + buf[i]! + hibit) >>> 0
    }
    this.crc = crc
  }

  /** Clears the CRC to 0 */
  clear(): void {
    this.crc = 0
  }

  /** Get the combined CRC */
  get(): number {
    return this.crc
  }
}
