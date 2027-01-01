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

import { type ArchiveFile, Comfort, type File, FileInfo, File_access, File_seekMode, G, SubsystemInterface, nextToken, ref, toLower } from './all.ts'
import { knownFormat, formatInfo, unpackDXT } from './d3dformat.ts'

/** The values of a std::map, which is walked in the order of its keys. */
export const valuesInOrder = <T>(map: Map<string, T>): T[] => Array.from([...map.keys()].sort(), key => map.get(key)!)

export class ArchivedDirectoryInfo {
  m_directories: Map<string, ArchivedDirectoryInfo> = new Map()
  /** first string is the file name, second one is the archive filename. */
  m_files: Map<string, string> = new Map()
}

export class DetailedArchivedDirectoryInfo {
  m_directoryName: string = ''
  m_directories: Map<string, DetailedArchivedDirectoryInfo> = new Map()
  m_files: Map<string, ArchivedFileInfo> = new Map()
}

export class ArchivedFileInfo {
  m_filename: string = ''
  m_archiveFilename: string = ''
  m_offset: number = 0
  m_size: number = 0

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

const keyOf = (path: string): string => toLower(path).replaceAll('/', '\\')

function sizeIn(archive: ArchiveFile, path: string): number {
  const info = new FileInfo()
  return archive.getFileInfo(path, info) ? info.sizeLow : 0
}

const HEADER = 128, FOUR_CC = 84, LEVELS = 3
/** Of a .dds file in blocks: which kind, and the first pixel of each of its smallest levels, whose blocks are the last three. */
function smallestLevels(file: File): { format: number; pixels: Uint8Array } | null {
  const header = new Uint8Array(HEADER)
  if (file.read(header, HEADER) !== HEADER) return null
  const format = new DataView(header.buffer).getUint32(FOUR_CC, true)
  if (!knownFormat(format) || !formatInfo(format).block) return null
  const { bytes } = formatInfo(format), blocks = new Uint8Array(LEVELS * bytes), pixels = new Uint8Array(LEVELS * 4)
  file.seek(-blocks.length, File_seekMode.END)
  if (file.read(blocks, blocks.length) !== blocks.length) return null
  for (let i = 0; i < LEVELS; i++) unpackDXT(format, blocks, i * bytes, 1, 1, pixels, i * 4)
  return { format, pixels }
}
function isSamePicture(a: File, b: File): boolean {
  const p = smallestLevels(a), q = smallestLevels(b)
  return p !== null && q !== null && p.format === q.format && p.pixels.every((value, i) => Math.abs(value - q.pixels[i]!) < 64)
}

/** Creates and manages ArchiveFile interfaces. openFile() searches all archive files for the specified sub file. */
export abstract class ArchiveFileSystem extends SubsystemInterface {
  m_archiveFileMap: Map<string, ArchiveFile> = new Map()
  m_rootDirectory: ArchivedDirectoryInfo = new ArchivedDirectoryInfo()
  /** Textures that a later archive has too, and larger, by keyOf their path, until somebody opens them. */
  private readonly m_larger: Map<string, { files: Map<string, string>; name: string; archive: string }> = new Map()

  abstract override init(): void
  abstract override update(): void
  abstract override reset(): void
  abstract override postProcessLoad(): void

  /** Create new or return existing Archive file from file name */
  abstract openArchiveFile(filename: string | null): ArchiveFile | null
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
          dirInfo.m_directories.set(token.value, directory)
        }

        dirInfo = directory
        infoInPath = nextToken(path, token, '\\/')
      }

      // token is the filename, and dirInfo is the directory that this file is in.
      const known = dirInfo.m_files.get(token.value)
      if (known === undefined || overwrite) dirInfo.m_files.set(token.value, archiveFilename)
      else if (Comfort.m_sharpTextures && token.value.endsWith('.dds') && sizeIn(archiveFile, it) > sizeIn(this.m_archiveFileMap.get(known)!, it)) {
        this.m_larger.set(keyOf(it), { files: dirInfo.m_files, name: token.value, archive: archiveFilename })
      }
    }
  }

  /**
   * Not in the C++. Zero Hour brings some hundred textures of the first game along once more, with half the width and height, and finds these first. The larger one is taken where it shows the same:
   * the smallest levels of both, whose blocks are the last of the file, have the same colours. A few are other pictures, or have another meaning of alpha. What a mod has put before them stays.
   */
  lookForLarger(filename: string): void {
    const key = keyOf(filename), larger = this.m_larger.get(key)
    if (larger === undefined) return
    this.m_larger.delete(key)
    const now = larger.files.get(larger.name)!
    if (!/(^|[\\/])TexturesZH\.big$/i.test(now)) return
    const small = this.m_archiveFileMap.get(now)!.openFile(filename, File_access.STREAMING)
    const large = this.m_archiveFileMap.get(larger.archive)!.openFile(filename, File_access.STREAMING)
    if (small && large && isSamePicture(small, large)) larger.files.set(larger.name, larger.archive)
    small?.close()
    large?.close()
  }

  /** The two archives between which lookForLarger has to settle for this file, or null */
  candidatesFor(filename: string): ArchiveFile[] | null {
    const larger = this.m_larger.get(keyOf(filename))
    return larger ? [this.m_archiveFileMap.get(larger.files.get(larger.name)!)!, this.m_archiveFileMap.get(larger.archive)!] : null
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
    if (this.m_larger.size > 0) this.lookForLarger(filename ?? '')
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
