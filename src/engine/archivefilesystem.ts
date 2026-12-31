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

// Translated to TypeScript and changed: ArchiveFileSystem.h and ArchiveFileSystem.cpp.

import { type ArchiveFile, type File, type FileInfo, G, SubsystemInterface, nextToken, ref, toLower } from './all.ts'

/** The values of a std::map, which is walked in the order of its keys. */
export const valuesInOrder = <T>(map: Map<string, T>): T[] => Array.from([...map.keys()].sort(), key => map.get(key)!)

export class ArchivedDirectoryInfo {
  m_directoryName: string = ''
  m_directories: Map<string, ArchivedDirectoryInfo> = new Map()
  /** first string is the file name, second one is the archive filename. */
  m_files: Map<string, string> = new Map()

  clear(): void {
    this.m_directoryName = ''
    this.m_directories.clear()
    this.m_files.clear()
  }
}

export class DetailedArchivedDirectoryInfo {
  m_directoryName: string = ''
  m_directories: Map<string, DetailedArchivedDirectoryInfo> = new Map()
  m_files: Map<string, ArchivedFileInfo> = new Map()

  clear(): void {
    this.m_directoryName = ''
    this.m_directories.clear()
    this.m_files.clear()
  }
}

export class ArchivedFileInfo {
  m_filename: string = ''
  m_archiveFilename: string = ''
  m_offset: number = 0
  m_size: number = 0

  clear(): void {
    this.m_filename = ''
    this.m_archiveFilename = ''
    this.m_offset = 0
    this.m_size = 0
  }

  set(that: ArchivedFileInfo): this {
    this.m_filename = that.m_filename
    this.m_archiveFilename = that.m_archiveFilename
    this.m_offset = that.m_offset
    this.m_size = that.m_size
    return this
  }

  clone(): ArchivedFileInfo {
    return new ArchivedFileInfo().set(this)
  }
}

/** Creates and manages ArchiveFile interfaces. openFile() searches all archive files for the specified sub file. */
export abstract class ArchiveFileSystem extends SubsystemInterface {
  m_archiveFileMap: Map<string, ArchiveFile> = new Map()
  m_rootDirectory: ArchivedDirectoryInfo = new ArchivedDirectoryInfo()

  override destroy(): void {
    for (const file of valuesInOrder(this.m_archiveFileMap)) file.destroy()
    super.destroy()
  }

  abstract override init(): void
  abstract override update(): void
  abstract override reset(): void
  abstract override postProcessLoad(): void

  /** Create new or return existing Archive file from file name */
  abstract openArchiveFile(filename: string | null): ArchiveFile | null
  /** Close the one specified big file. */
  abstract closeArchiveFile(filename: string | null): void
  /** Close all Archivefiles currently open */
  abstract closeAllArchiveFiles(): void
  /** Close all files associated with ArchiveFiles */
  abstract closeAllFiles(): void
  abstract loadBigFilesFromDirectory(dir: string, fileMask: string, overwrite?: boolean): boolean

  /** load the archive file's header information and apply it to the global archive directory tree. */
  loadIntoDirectoryTree(archiveFile: ArchiveFile, archiveFilename: string, overwrite: boolean = false): void {
    const filenameList: string[] = []

    archiveFile.getFileListInDirectory('', '', '*', filenameList, true)

    for (const it of filenameList) {
      // add this filename to the directory tree.
      const path = ref(toLower(it))
      const token = ref('')

      let dirInfo = this.m_rootDirectory

      let infoInPath = nextToken(path, token, '\\/')

      while (infoInPath && (!token.value.includes('.') || path.value.includes('.'))) {
        let directory = dirInfo.m_directories.get(token.value)
        if (directory === undefined) {
          directory = new ArchivedDirectoryInfo()
          directory.m_directoryName = token.value
          dirInfo.m_directories.set(token.value, directory)
        }

        dirInfo = directory
        infoInPath = nextToken(path, token, '\\/')
      }

      // token is the filename, and dirInfo is the directory that this file is in.
      if (!dirInfo.m_files.has(token.value) || overwrite) dirInfo.m_files.set(token.value, archiveFilename)
    }
  }

  loadMods(): void {
    const { m_modBIG, m_modDir } = G.TheWritableGlobalData!
    if (m_modBIG !== '') {
      const archiveFile = this.openArchiveFile(m_modBIG)

      if (archiveFile !== null) {
        this.loadIntoDirectoryTree(archiveFile, m_modBIG, true)
        this.m_archiveFileMap.set(m_modBIG, archiveFile)
      }
    }

    if (m_modDir !== '') this.loadBigFilesFromDirectory(m_modDir, '*.big', true)
  }

  /** return true if that file exists in an archive file somewhere. */
  doesFileExist(filename: string | null): boolean {
    const path = ref(toLower(filename ?? ''))
    const token = ref('')

    let dirInfo = this.m_rootDirectory

    nextToken(path, token, '\\/')

    while (!token.value.includes('.') || path.value.includes('.')) {
      const directory = dirInfo.m_directories.get(token.value)
      if (directory === undefined) return false // the directory doesn't exist
      dirInfo = directory
      nextToken(path, token, '\\/')
    }

    // token is the filename, and dirInfo is the directory that this file is in.
    return dirInfo.m_files.has(token.value)
  }

  /** Search Archive files for specified file name and open it if found */
  openFile(filename: string | null, access: number = 0): File | null {
    const archiveFilename = this.getArchiveFilenameForFile(filename ?? '')

    if (archiveFilename.length === 0) return null

    return this.m_archiveFileMap.get(archiveFilename)!.openFile(filename, access)
  }

  /** see filesystem.ts */
  getFileInfo(filename: string, fileInfo: FileInfo | null): boolean {
    if (fileInfo === null) return false

    if (filename.length <= 0) return false

    const archiveFilename = this.getArchiveFilenameForFile(filename)
    const it = this.m_archiveFileMap.get(archiveFilename)
    if (it === undefined) return false
    return it.getFileInfo(filename, fileInfo)
  }

  getArchiveFilenameForFile(filename: string): string {
    const path = ref(toLower(filename))
    const token = ref('')

    let dirInfo = this.m_rootDirectory

    nextToken(path, token, '\\/')

    while (!token.value.includes('.') || path.value.includes('.')) {
      const directory = dirInfo.m_directories.get(token.value)
      if (directory === undefined) return '' // the directory doesn't exist
      dirInfo = directory
      nextToken(path, token, '\\/')
    }

    return dirInfo.m_files.get(token.value) ?? ''
  }

  /** search the given directory for files matching the searchName (egs. *.ini, *.rep). Possibly search subdirectories. Scans each Archive file. */
  getFileListInDirectory(currentDirectory: string, originalDirectory: string, searchName: string, filenameList: string[], searchSubdirectories: boolean): void {
    for (const it of valuesInOrder(this.m_archiveFileMap)) it.getFileListInDirectory(currentDirectory, originalDirectory, searchName, filenameList, searchSubdirectories)
  }
}
