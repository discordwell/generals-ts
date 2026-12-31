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

// Translated to TypeScript and changed: Win32LocalFileSystem.h and Win32LocalFileSystem.cpp. What it asks of Windows is in disk.ts.

import { CreateDirectory, type File, File_access, type FileInfo, LocalFileSystem, Win32LocalFile, _access, findFiles, insertFilename, nextToken, ref } from './all.ts'

const _MAX_DIR = 256

export class Win32LocalFileSystem extends LocalFileSystem {
  /** open the given file. */
  openFile(filename: string | null, access: number = 0): File | null {
    // sanity check
    if (!filename) return null

    if (access & File_access.WRITE) {
      // if opening the file for writing, we need to make sure the directory is there
      // before we try to create the file.
      const string = ref(filename)
      const token = ref('')
      nextToken(string, token, '\\/')
      let dirName = token.value
      // Electronic Arts' code stops at the last name with a point in it, and never when no name has one. This is the reference's condition.
      while (string.value !== '') {
        this.createDirectory(dirName)
        nextToken(string, token, '\\/')
        dirName += '\\' + token.value
      }
    }

    const file = new Win32LocalFile()
    if (!file.open(filename, access)) {
      file.close()
      file.destroy()
      return null
    }
    file.deleteOnClose()

    return file
  }

  override update(): void {}

  override init(): void {}

  override reset(): void {}

  /** does the given file exist? */
  doesFileExist(filename: string | null): boolean {
    return _access(filename!, 0) === 0
  }

  /** search the given directory for files matching the searchName (egs. *.ini, *.rep).  Possibly search subdirectories. */
  getFileListInDirectory(currentDirectory: string, originalDirectory: string, searchName: string, filenameList: string[], searchSubdirectories: boolean): void {
    for (const findData of findFiles(originalDirectory + currentDirectory + searchName)) {
      // if we haven't already, add this filename to the list.
      if (!findData.isDirectory) insertFilename(filenameList, originalDirectory + currentDirectory + findData.name)
    }

    if (searchSubdirectories) {
      // Only folders without a point in their names.
      for (const findData of findFiles(`${originalDirectory}${currentDirectory}*.`)) {
        // recursively add files in subdirectories if required.
        if (findData.isDirectory) this.getFileListInDirectory(`${currentDirectory}${findData.name}\\`, originalDirectory, searchName, filenameList, searchSubdirectories)
      }
    }
  }

  getFileInfo(filename: string, fileInfo: FileInfo | null): boolean {
    const findData = findFiles(filename)[0]

    if (findData === undefined) return false

    // Windows counts in 100 nanoseconds since 1601.
    const ftLastWriteTime = (BigInt(Math.floor(findData.time)) + 11644473600000n) * 10000n
    fileInfo!.timestampHigh = Number(ftLastWriteTime >> 32n) | 0
    fileInfo!.timestampLow = Number(ftLastWriteTime & 0xffffffffn) | 0
    fileInfo!.sizeHigh = Math.floor(findData.size / 2 ** 32)
    fileInfo!.sizeLow = findData.size | 0

    return true
  }

  createDirectory(directory: string): boolean {
    if (directory.length > 0 && directory.length < _MAX_DIR) return CreateDirectory(directory)
    return false
  }
}
