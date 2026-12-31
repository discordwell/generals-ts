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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/ArchiveFileSystem.h. Take this line away when the file is translated.

import { ArchiveFile, File, FileInfo, SubsystemInterface, blank, untranslated } from './all.ts'

export class ArchivedDirectoryInfo {
  m_directoryName: string = ''
  m_directories: Map<string, ArchivedDirectoryInfo> = new Map()
  m_files: Map<string, string> = new Map()
  clear(): void { return untranslated('ArchivedDirectoryInfo::clear') }
}

export class DetailedArchivedDirectoryInfo {
  m_directoryName: string = ''
  m_directories: Map<string, DetailedArchivedDirectoryInfo> = new Map()
  m_files: Map<string, ArchivedFileInfo> = new Map()
  clear(): void { return untranslated('DetailedArchivedDirectoryInfo::clear') }
}

export class ArchivedFileInfo {
  m_filename: string = ''
  m_archiveFilename: string = ''
  m_offset: number = 0
  m_size: number = 0
  constructor() {  }
  clear(): void { return untranslated('ArchivedFileInfo::clear') }
}

export class ArchiveFileSystem extends SubsystemInterface {
  m_archiveFileMap: Map<string, ArchiveFile | null> = new Map()
  m_rootDirectory: ArchivedDirectoryInfo = blank(() => new ArchivedDirectoryInfo())
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('ArchiveFileSystem::~ArchiveFileSystem') }
  override init(): void { return untranslated('ArchiveFileSystem::init = 0') }
  override update(): void { return untranslated('ArchiveFileSystem::update = 0') }
  override reset(): void { return untranslated('ArchiveFileSystem::reset = 0') }
  override postProcessLoad(): void { return untranslated('ArchiveFileSystem::postProcessLoad = 0') }
  openArchiveFile(filename: string | null): ArchiveFile | null { return untranslated('ArchiveFileSystem::openArchiveFile = 0') }
  closeArchiveFile(filename: string | null): void { return untranslated('ArchiveFileSystem::closeArchiveFile = 0') }
  closeAllArchiveFiles(): void { return untranslated('ArchiveFileSystem::closeAllArchiveFiles = 0') }
  openFile(filename: string | null, access?: number): File | null { return untranslated('ArchiveFileSystem::openFile') }
  closeAllFiles(): void { return untranslated('ArchiveFileSystem::closeAllFiles = 0') }
  doesFileExist(filename: string | null): boolean { return untranslated('ArchiveFileSystem::doesFileExist') }
  getFileListInDirectory(currentDirectory: string, originalDirectory: string, searchName: string, filenameList: Set<string>, searchSubdirectories: boolean): void { return untranslated('ArchiveFileSystem::getFileListInDirectory') }
  getFileInfo(filename: string, fileInfo: FileInfo | null): boolean { return untranslated('ArchiveFileSystem::getFileInfo') }
  loadBigFilesFromDirectory(dir: string, fileMask: string, overwrite?: boolean): boolean { return untranslated('ArchiveFileSystem::loadBigFilesFromDirectory = 0') }
  getArchiveFilenameForFile(filename: string): string { return untranslated('ArchiveFileSystem::getArchiveFilenameForFile') }
  loadMods(): void { return untranslated('ArchiveFileSystem::loadMods') }
  loadIntoDirectoryTree(archiveFile: ArchiveFile | null, archiveFilename: string, overwrite?: boolean): void { return untranslated('ArchiveFileSystem::loadIntoDirectoryTree') }
}
