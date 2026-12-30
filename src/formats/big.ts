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

// Translated to TypeScript and changed: Win32BIGFileSystem.cpp, openArchiveFile.

/** A piece of a file on the player's disk. An archive is never read whole. */
export type ReadAt = (offset: number, length: number) => Promise<Uint8Array>

export interface BigEntry {
  /** As it stands in the archive, with backslashes. */
  name: string
  offset: number
  size: number
}

/** The table of contents of a `.big` archive: numbers in it are big-endian, except the size of the archive. */
export async function readBigEntries(read: ReadAt): Promise<BigEntry[]> {
  const head = await read(0, 16)
  const magic = String.fromCharCode(...head.subarray(0, 4))
  if (magic !== 'BIGF') throw new Error(`not a BIG archive: it begins with ${JSON.stringify(magic)}`)
  const view = new DataView(head.buffer, head.byteOffset, head.byteLength)
  const count = view.getUint32(8)
  const end = view.getUint32(12)
  const table = await read(16, end - 16)
  const numbers = new DataView(table.buffer, table.byteOffset, table.byteLength)
  const entries: BigEntry[] = []
  let at = 0
  for (let i = 0; i < count; i++) {
    const offset = numbers.getUint32(at)
    const size = numbers.getUint32(at + 4)
    const stop = table.indexOf(0, at + 8)
    if (stop < 0) throw new Error(`the table of contents ends inside entry ${i} of ${count}`)
    let name = ''
    for (let c = at + 8; c < stop; c++) name += String.fromCharCode(table[c]!)
    entries.push({ name, offset, size })
    at = stop + 1
  }
  return entries
}
