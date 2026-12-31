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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/RAMFile.h. Take this line away when the file is translated.

import { File, File_seekMode, type Ref, untranslated } from './all.ts'

export class RAMFile extends File {
  m_data: string | null = null
  m_pos: number = 0
  m_size: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof File>));  }
  override destroy(): void { return untranslated('RAMFile::~RAMFile') }
  override open(filename: string | null, access?: number): boolean { return untranslated('RAMFile::open') }
  override close(): void { return untranslated('RAMFile::close') }
  override read(buffer: Uint8Array | null, bytes: number): number { return untranslated('RAMFile::read') }
  override write(buffer: Uint8Array | null, bytes: number): number { return untranslated('RAMFile::write') }
  override seek(new_pos: number, mode?: File_seekMode): number { return untranslated('RAMFile::seek') }
  override nextLine(buf?: Ref<string> | null, bufSize?: number): void { return untranslated('RAMFile::nextLine') }
  override scanInt(newInt: Ref<number>): boolean { return untranslated('RAMFile::scanInt') }
  override scanReal(newReal: Ref<number>): boolean { return untranslated('RAMFile::scanReal') }
  override scanString(newString: Ref<string>): boolean { return untranslated('RAMFile::scanString') }
  open_File(file: File | null): boolean { return untranslated('RAMFile::open(File *)') }
  openFromArchive(archiveFile: File | null, filename: string, offset: number, size: number): boolean { return untranslated('RAMFile::openFromArchive') }
  copyDataToFile(localFile: File | null): boolean { return untranslated('RAMFile::copyDataToFile') }
  override readEntireAndClose(): Uint8Array { return untranslated('RAMFile::readEntireAndClose') }
  override convertToRAMFile(): File | null { return untranslated('RAMFile::convertToRAMFile') }
}
