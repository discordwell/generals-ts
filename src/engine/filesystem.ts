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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/FileSystem.h. Take this line away when the file is translated.

import { File, SubsystemInterface, untranslated } from './all.ts'

export class FileInfo {
  sizeHigh: number = 0
  sizeLow: number = 0
  timestampHigh: number = 0
  timestampLow: number = 0
}

export class FileSystem extends SubsystemInterface {
  m_fileExist: Map<number, boolean> = new Map()
  /** The C++ has others: () */
  constructor(arg0: FileSystem) { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>)); untranslated('FileSystem::FileSystem') }
  set(arg0: FileSystem): FileSystem { return untranslated('FileSystem::operator=') }
  override destroy(): void { return untranslated('FileSystem::~FileSystem') }
  override init(): void { return untranslated('FileSystem::init') }
  override reset(): void { return untranslated('FileSystem::reset') }
  override update(): void { return untranslated('FileSystem::update') }
  openFile(filename: string | null, access?: number): File | null { return untranslated('FileSystem::openFile') }
  doesFileExist(filename: string | null): boolean { return untranslated('FileSystem::doesFileExist') }
  getFileListInDirectory(directory: string, searchName: string, filenameList: Set<string>, searchSubdirectories: boolean): void { return untranslated('FileSystem::getFileListInDirectory') }
  getFileInfo(filename: string, fileInfo: FileInfo | null): boolean { return untranslated('FileSystem::getFileInfo') }
  createDirectory(directory: string): boolean { return untranslated('FileSystem::createDirectory') }
  areMusicFilesOnCD(): boolean { return untranslated('FileSystem::areMusicFilesOnCD') }
  loadMusicFilesFromCD(): void { return untranslated('FileSystem::loadMusicFilesFromCD') }
  unloadMusicFilesFromCD(): void { return untranslated('FileSystem::unloadMusicFilesFromCD') }
}
