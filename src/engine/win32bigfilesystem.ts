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

// Translated to TypeScript and changed: Win32BIGFileSystem.h and Win32BIGFileSystem.cpp.

import { readBigEntries } from '../formats/big.ts'
import { type ArchiveFile, ArchiveFileSystem, ArchivedFileInfo, AudioAffect, File_access, File_seekMode, G, GetStringFromGeneralsRegistry, MUSIC_BIG, Win32BIGFile, compareNoCase, ref, toLower } from './all.ts'

/**
 * The archives of a folder and of the folders in it are opened in the order of their paths, compared in lower case (so `_` stands before the letters), and the first one that has a file gives it.
 * GeneralsX puts archives whose names begin with Patch before all others. The original does not, and tools/original/rules.patch takes it back in the reference.
 */
export class Win32BIGFileSystem extends ArchiveFileSystem {
  init(): void {
    if (G.TheLocalFileSystem === null) return

    this.loadBigFilesFromDirectory('', '*.big')

    // load original Generals assets
    const installPath = ref('')
    GetStringFromGeneralsRegistry('', 'InstallPath', installPath)
    if (installPath.value !== '') this.loadBigFilesFromDirectory(installPath.value, '*.big')
  }

  reset(): void {}

  update(): void {}

  postProcessLoad(): void {}

  /** `null` also for an archive whose table breaks off, as in the reference. Electronic Arts' code would read on past its end. */
  openArchiveFile(filename: string | null): ArchiveFile | null {
    const fp = G.TheLocalFileSystem!.openFile(filename, File_access.READ | File_access.BINARY)
    if (fp === null) return null

    const archiveFileName = toLower(filename!)
    const archiveFile = new Win32BIGFile()

    // read in the directory listing.
    const entries = readBigEntries((offset, length) => {
      const bytes = new Uint8Array(length)
      fp.seek(offset, File_seekMode.START)
      return bytes.subarray(0, Math.max(0, fp.read(bytes, length)))
    })
    if (entries === null) {
      fp.close()
      return null
    }

    const fileInfo = new ArchivedFileInfo()
    for (const { name, offset, size } of entries) {
      fileInfo.m_archiveFilename = archiveFileName
      fileInfo.m_offset = offset
      fileInfo.m_size = size

      const filenameIndex = Math.max(name.lastIndexOf('\\'), name.lastIndexOf('/'))
      fileInfo.m_filename = toLower(name.slice(filenameIndex + 1))

      archiveFile.addFile(name.slice(0, filenameIndex + 1), fileInfo)
    }

    // leave fp open as the archive file will be using it.
    archiveFile.attachFile(fp)

    return archiveFile
  }

  closeArchiveFile(filename: string | null): void {
    // Need to close the specified big file
    const it = this.m_archiveFileMap.get(filename!)
    if (it === undefined) return

    // Stop the current audio
    // No need to turn off other audio, as the lookups will just fail.
    if (compareNoCase(filename!, MUSIC_BIG) === 0) G.TheAudio!.stopAudio(AudioAffect.AudioAffect_Music)

    it.destroy()
    this.m_archiveFileMap.delete(filename!)
  }

  closeAllArchiveFiles(): void {}

  closeAllFiles(): void {}

  loadBigFilesFromDirectory(dir: string, fileMask: string, overwrite: boolean = false): boolean {
    const filenameList: string[] = []
    G.TheLocalFileSystem!.getFileListInDirectory(dir, '', fileMask, filenameList, true)

    let actuallyAdded = false
    for (const it of filenameList) {
      // Some editions have this archive twice. GameEngine::init deletes the second one before it comes to this.
      if (compareNoCase(it, 'Data\\INI\\INIZH.big') === 0) continue

      const archiveFile = this.openArchiveFile(it)

      if (archiveFile !== null) {
        this.loadIntoDirectoryTree(archiveFile, it, overwrite)
        this.m_archiveFileMap.set(it, archiveFile)
        actuallyAdded = true
      }
    }

    return actuallyAdded
  }
}
