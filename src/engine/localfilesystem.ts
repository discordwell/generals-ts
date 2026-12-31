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

// Translated to TypeScript and changed: LocalFileSystem.h, LocalFileSystem.cpp.

import { type File, type FileInfo, SubsystemInterface } from './all.ts'

export abstract class LocalFileSystem extends SubsystemInterface {
  override init(): void {}
  override reset(): void {}
  override update(): void {}

  abstract openFile(filename: string | null, access?: number): File | null
  abstract doesFileExist(filename: string | null): boolean
  /** search the given directory for files matching the searchName (egs. *.ini, *.rep). Possibly search subdirectories. */
  abstract getFileListInDirectory(currentDirectory: string, originalDirectory: string, searchName: string, filenameList: string[], searchSubdirectories: boolean): void
  /** see filesystem.ts */
  abstract getFileInfo(filename: string, fileInfo: FileInfo | null): boolean
  /** see filesystem.ts */
  abstract createDirectory(directory: string): boolean
}
