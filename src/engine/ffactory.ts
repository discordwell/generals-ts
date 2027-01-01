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

// Translated to TypeScript and changed: ffactory.h and wwfile.h, as far as the asset manager reads files.

/** A file that is found when it gets its name. */
export interface FileClass {
  Is_Available(): boolean
  Open(): boolean
  Size(): number
  Read(buffer: Uint8Array, len: number): number
  /** Not in the C++, which reads into memory of its own: all of a file that is open, without a copy. It is closed then. */
  Read_All(): Uint8Array
  Close(): void
}
export interface FileFactoryClass {
  Get_File(filename: string): FileClass | null
  Return_File(file: FileClass): void
}
/** W3DFileSystem puts itself in here. */
export const FileFactoryFile: { _TheFileFactory: FileFactoryClass | null } = { _TheFileFactory: null }
