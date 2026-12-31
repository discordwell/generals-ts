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

// Translated to TypeScript and changed: FileSystem.h and FileSystem.cpp.

import { File, MUSIC_BIG, SubsystemInterface, compareNoCase, toLower } from './all.ts'
import { G } from './globals.ts'

export class FileInfo {
  sizeHigh: number = 0
  sizeLow: number = 0
  timestampHigh: number = 0
  timestampLow: number = 0
}

/** `insert` of the C++'s FilenameList, a set that does not tell upper from lower case: a name that is there already stays as it is. */
export function insertFilename(filenameList: string[], filename: string): void {
  let i = filenameList.length
  for (; i > 0; i--) {
    const order = compareNoCase(filenameList[i - 1]!, filename)
    if (order === 0) return
    if (order < 0) break
  }
  filenameList.splice(i, 0, filename)
}

/** Finds a file on the disk first and then in the archives. */
export class FileSystem extends SubsystemInterface {
  m_fileExist: Map<string, boolean> = new Map()

  override destroy(): void {
    super.destroy()
  }

  override init(): void {
    G.TheLocalFileSystem!.init()
    G.TheArchiveFileSystem!.init()
  }

  override update(): void {
    G.TheLocalFileSystem!.update()
    G.TheArchiveFileSystem!.update()
  }

  override reset(): void {
    G.TheLocalFileSystem!.reset()
    G.TheArchiveFileSystem!.reset()
  }

  openFile(filename: string | null, access: number = 0): File | null {
    let file: File | null = null
    if (G.TheLocalFileSystem !== null) file = G.TheLocalFileSystem.openFile(filename, access)
    if (G.TheArchiveFileSystem !== null && file === null) file = G.TheArchiveFileSystem.openFile(filename)
    return file
  }

  /**
   * The first answer for a name stays, also when the file is made later. The C++ keeps it under the number that TheNameKeyGenerator gives the name in lower case. The reference
   * takes no number here, but calls NameKeyGenerator::syncNameKeyID, and so does the port.
   */
  doesFileExist(filename: string): boolean {
    const key = toLower(filename)
    const known = this.m_fileExist.get(key)
    if (known !== undefined) return known

    if (G.TheLocalFileSystem!.doesFileExist(filename)) {
      this.m_fileExist.set(key, true)
      return true
    }
    if (G.TheArchiveFileSystem!.doesFileExist(filename)) {
      this.m_fileExist.set(key, true)
      return true
    }

    this.m_fileExist.set(key, false)
    return false
  }

  /** search the given directory for files matching the searchName (egs. *.ini, *.rep).  Possibly search subdirectories. */
  getFileListInDirectory(directory: string, searchName: string, filenameList: string[], searchSubdirectories: boolean): void {
    G.TheLocalFileSystem!.getFileListInDirectory('', directory, searchName, filenameList, searchSubdirectories)
    G.TheArchiveFileSystem!.getFileListInDirectory('', directory, searchName, filenameList, searchSubdirectories)
  }

  /** fills in the FileInfo struct for the file given. returns TRUE if successful. */
  getFileInfo(filename: string, fileInfo: FileInfo | null): boolean {
    if (fileInfo === null) return false
    // The C++ clears only as many bytes as a pointer has. The reference clears all.
    fileInfo.sizeHigh = 0
    fileInfo.sizeLow = 0
    fileInfo.timestampHigh = 0
    fileInfo.timestampLow = 0

    if (G.TheLocalFileSystem!.getFileInfo(filename, fileInfo)) return true
    if (G.TheArchiveFileSystem!.getFileInfo(filename, fileInfo)) return true
    return false
  }

  createDirectory(directory: string): boolean {
    if (G.TheLocalFileSystem !== null) return G.TheLocalFileSystem.createDirectory(directory)
    return false
  }

  areMusicFilesOnCD(): boolean {
    if (!G.TheCDManager) return false

    const dc = G.TheCDManager.driveCount()
    for (let i = 0; i < dc; ++i) {
      const cdi = G.TheCDManager.getDrive(i)
      if (!cdi) continue

      let cdRoot = cdi.getPath()
      if (!cdRoot.endsWith('\\')) cdRoot += '\\'
      cdRoot += 'genseczh.big'
      const musicBig = G.TheLocalFileSystem!.openFile(cdRoot)
      if (musicBig) {
        musicBig.close()
        return true
      }
    }
    return false
  }

  loadMusicFilesFromCD(): void {
    if (!G.TheCDManager) return

    const dc = G.TheCDManager.driveCount()
    for (let i = 0; i < dc; ++i) {
      const cdi = G.TheCDManager.getDrive(i)
      if (!cdi) continue
      if (G.TheArchiveFileSystem!.loadBigFilesFromDirectory(cdi.getPath(), MUSIC_BIG)) break
    }
  }

  unloadMusicFilesFromCD(): void {
    if (!(G.TheAudio && G.TheAudio.isMusicPlayingFromCD())) return
    G.TheArchiveFileSystem!.closeArchiveFile(MUSIC_BIG)
  }
}
