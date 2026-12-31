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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/ArchiveFile.h. Take this line away when the file is translated.

import { ArchivedFileInfo, type Bool, DetailedArchivedDirectoryInfo, File, FileInfo, blank, untranslated } from './all.ts'

export class ArchiveFile {
  m_file: File | null = null
  m_rootDirectory: DetailedArchivedDirectoryInfo = blank(() => new DetailedArchivedDirectoryInfo())
  constructor() {  }
  destroy(): void { return untranslated('ArchiveFile::~ArchiveFile') }
  getFileInfo(filename: string, fileInfo: FileInfo | null): boolean { return untranslated('ArchiveFile::getFileInfo = 0') }
  openFile(filename: string | null, access?: number): File | null { return untranslated('ArchiveFile::openFile = 0') }
  closeAllFiles(): void { return untranslated('ArchiveFile::closeAllFiles = 0') }
  getName(): string { return untranslated('ArchiveFile::getName = 0') }
  getPath(): string { return untranslated('ArchiveFile::getPath = 0') }
  setSearchPriority(new_priority: number): void { return untranslated('ArchiveFile::setSearchPriority = 0') }
  close(): void { return untranslated('ArchiveFile::close = 0') }
  attachFile(file: File | null): void { return untranslated('ArchiveFile::attachFile') }
  getFileListInDirectory(currentDirectory: string, originalDirectory: string, searchName: string, filenameList: Set<string>, searchSubdirectories: boolean): void { return untranslated('ArchiveFile::getFileListInDirectory') }
  getFileListInDirectory_DetailedArchivedDirectoryInfo_AsciiString_AsciiString_FilenameList_Bool(dirInfo: DetailedArchivedDirectoryInfo | null, currentDirectory: string, searchName: string, filenameList: Set<string>, searchSubdirectories: boolean): void { return untranslated('ArchiveFile::getFileListInDirectory(const DetailedArchivedDirectoryInfo *, const AsciiString &, const AsciiString &, FilenameList &, Bool)') }
  addFile(path: string, fileInfo: ArchivedFileInfo | null): void { return untranslated('ArchiveFile::addFile') }
  getArchivedFileInfo(filename: string): ArchivedFileInfo | null { return untranslated('ArchiveFile::getArchivedFileInfo') }
}
