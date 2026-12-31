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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/LocalFileSystem.h. Take this line away when the file is translated.

import { File, FileInfo, SubsystemInterface, untranslated } from './all.ts'

export class LocalFileSystem extends SubsystemInterface {
  override destroy(): void { return untranslated('LocalFileSystem::~LocalFileSystem') }
  override init(): void { return untranslated('LocalFileSystem::init = 0') }
  override reset(): void { return untranslated('LocalFileSystem::reset = 0') }
  override update(): void { return untranslated('LocalFileSystem::update = 0') }
  openFile(filename: string | null, access?: number): File | null { return untranslated('LocalFileSystem::openFile = 0') }
  doesFileExist(filename: string | null): boolean { return untranslated('LocalFileSystem::doesFileExist = 0') }
  getFileListInDirectory(currentDirectory: string, originalDirectory: string, searchName: string, filenameList: Set<string>, searchSubdirectories: boolean): void { return untranslated('LocalFileSystem::getFileListInDirectory = 0') }
  getFileInfo(filename: string, fileInfo: FileInfo | null): boolean { return untranslated('LocalFileSystem::getFileInfo = 0') }
  createDirectory(directory: string): boolean { return untranslated('LocalFileSystem::createDirectory = 0') }
}
