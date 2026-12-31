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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/StreamingArchiveFile.h. Take this line away when the file is translated.

import { File, File_seekMode, RAMFile, type Ref, untranslated } from './all.ts'

export class StreamingArchiveFile extends RAMFile {
  m_file: File | null = null
  m_startingPos: number = 0
  m_size_StreamingArchiveFile: number = 0
  m_curPos: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof RAMFile>));  }
  override destroy(): void { return untranslated('StreamingArchiveFile::~StreamingArchiveFile') }
  override open(filename: string | null, access?: number): boolean { return untranslated('StreamingArchiveFile::open') }
  override close(): void { return untranslated('StreamingArchiveFile::close') }
  override read(buffer: Uint8Array | null, bytes: number): number { return untranslated('StreamingArchiveFile::read') }
  override write(buffer: Uint8Array | null, bytes: number): number { return untranslated('StreamingArchiveFile::write') }
  override seek(new_pos: number, mode?: File_seekMode): number { return untranslated('StreamingArchiveFile::seek') }
  override nextLine(buf?: string | null, bufSize?: number): void { return untranslated('StreamingArchiveFile::nextLine') }
  override scanInt(newInt: Ref<number>): boolean { return untranslated('StreamingArchiveFile::scanInt') }
  override scanReal(newReal: Ref<number>): boolean { return untranslated('StreamingArchiveFile::scanReal') }
  override scanString(newString: Ref<string>): boolean { return untranslated('StreamingArchiveFile::scanString') }
  override open_File(file: File | null): boolean { return untranslated('StreamingArchiveFile::open(File *)') }
  override openFromArchive(archiveFile: File | null, filename: string, offset: number, size: number): boolean { return untranslated('StreamingArchiveFile::openFromArchive') }
  override copyDataToFile(localFile: File | null): boolean { return untranslated('StreamingArchiveFile::copyDataToFile') }
  override readEntireAndClose(): Uint8Array { return untranslated('StreamingArchiveFile::readEntireAndClose') }
  override convertToRAMFile(): File | null { return untranslated('StreamingArchiveFile::convertToRAMFile') }
}
