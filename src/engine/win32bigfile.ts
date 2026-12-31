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

// Translated to TypeScript and changed: Win32BIGFile.h and Win32BIGFile.cpp.

import { ArchiveFile, type File, type FileInfo, File_access, G, RAMFile, StreamingArchiveFile } from './all.ts'

export class Win32BIGFile extends ArchiveFile {
  /** BIG file name. Nobody sets it, nor the path. */
  m_name: string = ''
  /** BIG file path */
  m_path: string = ''

  /** Open the specified file within the BIG file */
  openFile(filename: string | null, access: number = 0): File | null {
    const fileInfo = this.getArchivedFileInfo(filename ?? '')

    if (fileInfo === null) return null

    const ramFile = access & File_access.STREAMING ? new StreamingArchiveFile() : new RAMFile()

    ramFile.deleteOnClose()
    if (!ramFile.openFromArchive(this.m_file, fileInfo.m_filename, fileInfo.m_offset, fileInfo.m_size)) {
      ramFile.close()
      return null
    }

    // requesting read only access. Just return the RAM file.
    if ((access & File_access.WRITE) === 0) return ramFile

    // whoever is opening this file wants write access, so copy the file to the local disk
    // and return that file pointer.
    const localFile = G.TheLocalFileSystem!.openFile(filename, access)
    if (localFile !== null) ramFile.copyDataToFile(localFile)

    ramFile.close()

    return localFile
  }

  /** Close all file opened in this BIG file */
  closeAllFiles(): void {}

  /** Returns the name of the BIG file */
  getName(): string {
    return this.m_name
  }

  /** Returns full path and name of BIG file */
  getPath(): string {
    return this.m_path
  }

  /** Set this BIG file's search priority */
  setSearchPriority(_new_priority: number): void {}

  /** Close this BIG file */
  close(): void {}

  /** fill in the fileInfo struct with info about the requested file. */
  getFileInfo(filename: string, fileInfo: FileInfo | null): boolean {
    const tempFileInfo = this.getArchivedFileInfo(filename)

    if (tempFileInfo === null) return false

    G.TheLocalFileSystem!.getFileInfo(this.m_file!.getName(), fileInfo)

    // fill in the size info.  Since the size can't be bigger than a JUNK file, the high Int will always be 0.
    fileInfo!.sizeHigh = 0
    fileInfo!.sizeLow = tempFileInfo.m_size | 0

    return true
  }
}
