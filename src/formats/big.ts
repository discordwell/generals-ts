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

/** A piece of a file on the player's disk, shorter where the file ends. An archive is never read whole. */
export type ReadAt = (offset: number, length: number) => Uint8Array

export interface BigEntry {
  /** As it stands in the archive, with backslashes. */
  name: string
  offset: number
  size: number
}

const PIECE = 1 << 16
const _MAX_PATH = 260

/**
 * The table of contents of a `.big` archive, or `null` when the file is none, or when the table breaks off or has a name that is too long. Numbers in it are big-endian, except the size of the
 * archive. The head also says where the table ends; the original does not look at that, since the number of files is enough.
 */
export function readBigEntries(read: ReadAt): BigEntry[] | null {
  let start = 0
  let piece = read(0, PIECE)
  let at = 0
  /** -1 at the end of the file */
  const byte = (): number => {
    if (at === piece.length) {
      start += at
      piece = read(start, PIECE)
      at = 0
      if (piece.length === 0) return -1
    }
    return piece[at++]!
  }
  const number = (): number => ((byte() << 24) | (byte() << 16) | (byte() << 8) | byte()) >>> 0

  if (piece.length < 16 || String.fromCharCode(...piece.subarray(0, 4)) !== 'BIGF') return null
  at = 8
  const count = number()
  at = 16

  const entries: BigEntry[] = []
  for (let i = 0; i < count; i++) {
    const offset = number()
    const size = number()
    let name = ''
    let c: number
    while ((c = byte()) > 0 && name.length < _MAX_PATH) name += String.fromCharCode(c)
    if (c < 0 || name.length >= _MAX_PATH) return null
    entries.push({ name, offset, size })
  }
  return entries
}
