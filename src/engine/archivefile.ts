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

// Translated to TypeScript and changed: ArchiveFile.h and ArchiveFile.cpp.

import { type ArchivedFileInfo, DetailedArchivedDirectoryInfo, type File, type FileInfo, insertFilename, nextToken, ref, toLower, valuesInOrder } from './all.ts'

/** checks to see if str matches searchString. * is used to denote any number of characters, and ? is used to denote a single wildcard character. */
function SearchStringMatches(str: string, searchString: string): boolean {
  if (str.length === 0) return searchString.length === 0
  if (searchString.length === 0) return false

  let c1 = 0
  let c2 = 0

  while (str[c1] === searchString[c2] || searchString[c2] === '?' || searchString[c2] === '*') {
    if (str[c1] === searchString[c2] || searchString[c2] === '?') {
      ++c1
      ++c2
    } else {
      ++c2
      if (c2 === searchString.length) return true
      while (c1 < str.length) {
        if (SearchStringMatches(str.slice(c1), searchString.slice(c2))) return true
        ++c1
      }
    }
    if (c1 === str.length) return c2 === searchString.length
    if (c2 === searchString.length) return false
  }
  return false
}

/** An archive file is itself a collection of sub files. Each file inside the archive file has a unique name by which it can be accessed. */
export abstract class ArchiveFile {
  /** file pointer to the archive file on disk. Kept open so we don't have to continuously open and close the file all the time. */
  m_file: File | null = null
  m_rootDirectory: DetailedArchivedDirectoryInfo = new DetailedArchivedDirectoryInfo()

  destroy(): void {
    if (this.m_file !== null) {
      this.m_file.close()
      this.m_file = null
    }
  }

  /** fill in the fileInfo struct with info about the file requested. */
  abstract getFileInfo(filename: string, fileInfo: FileInfo | null): boolean
  /** Open the specified file within the archive file */
  abstract openFile(filename: string | null, access?: number): File | null
  /** Close all file opened in this archive file */
  abstract closeAllFiles(): void
  /** Returns the name of the archive file */
  abstract getName(): string
  /** Returns full path and name of archive file */
  abstract getPath(): string
  /** Set this archive file's search priority */
  abstract setSearchPriority(new_priority: number): void
  /** Close this archive file */
  abstract close(): void

  /** add this file to our directory tree. */
  addFile(path: string, fileInfo: ArchivedFileInfo): void {
    const temp = ref(toLower(path))
    const token = ref('')

    let dirInfo = this.m_rootDirectory

    nextToken(temp, token, '\\/')

    while (token.value.length > 0) {
      let directory = dirInfo.m_directories.get(token.value)
      if (directory === undefined) {
        directory = new DetailedArchivedDirectoryInfo()
        directory.m_directoryName = token.value
        dirInfo.m_directories.set(token.value, directory)
      }

      dirInfo = directory
      nextToken(temp, token, '\\/')
    }

    dirInfo.m_files.set(fileInfo.m_filename, fileInfo.clone())
  }

  getFileListInDirectory(_currentDirectory: string, originalDirectory: string, searchName: string, filenameList: string[], searchSubdirectories: boolean): void {
    let dirInfo = this.m_rootDirectory

    const searchDir = ref(toLower(originalDirectory))
    const token = ref('')

    nextToken(searchDir, token, '\\/')

    while (token.value.length > 0) {
      const directory = dirInfo.m_directories.get(token.value)
      if (directory === undefined) return // if the directory doesn't exist, then there aren't any files to be had.
      dirInfo = directory

      nextToken(searchDir, token, '\\/')
    }

    this.getFileListInDirectory_DetailedArchivedDirectoryInfo_AsciiString_AsciiString_FilenameList_Bool(dirInfo, originalDirectory, searchName, filenameList, searchSubdirectories)
  }

  /** Goes through the subdirectories whatever searchSubdirectories says, as in the original. */
  getFileListInDirectory_DetailedArchivedDirectoryInfo_AsciiString_AsciiString_FilenameList_Bool(dirInfo: DetailedArchivedDirectoryInfo, currentDirectory: string, searchName: string, filenameList: string[], searchSubdirectories: boolean): void {
    if (currentDirectory.length > 0 && !currentDirectory.endsWith('\\')) currentDirectory += '\\'

    for (const tempDirInfo of valuesInOrder(dirInfo.m_directories)) {
      const tempdirname = currentDirectory + tempDirInfo.m_directoryName
      this.getFileListInDirectory_DetailedArchivedDirectoryInfo_AsciiString_AsciiString_FilenameList_Bool(tempDirInfo, tempdirname, searchName, filenameList, searchSubdirectories)
    }

    for (const { m_filename } of valuesInOrder(dirInfo.m_files)) {
      if (SearchStringMatches(m_filename, searchName)) insertFilename(filenameList, currentDirectory + m_filename)
    }
  }

  attachFile(file: File | null): void {
    if (this.m_file !== null) {
      this.m_file.close()
      this.m_file = null
    }
    this.m_file = file
  }

  /** return the ArchivedFileInfo from the directory tree. */
  getArchivedFileInfo(filename: string): ArchivedFileInfo | null {
    const path = ref(toLower(filename))
    const token = ref('')

    let dirInfo = this.m_rootDirectory

    nextToken(path, token, '\\/')

    while (!token.value.includes('.') || path.value.includes('.')) {
      const directory = dirInfo.m_directories.get(token.value)
      if (directory === undefined) return null
      dirInfo = directory

      nextToken(path, token, '\\/')
    }

    return dirInfo.m_files.get(token.value) ?? null
  }
}
