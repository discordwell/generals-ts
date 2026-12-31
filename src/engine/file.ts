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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/File.h. Take this line away when the file is translated.

import { File_seekMode, type Ref, format, untranslated } from './all.ts'

export class File {
  m_nameStr: string = ''
  m_access: number = 0
  m_open: boolean = false
  m_deleteOnClose: boolean = false
  constructor() {  }
  destroy(): void { return untranslated('File::~File') }
  eof(): boolean { return untranslated('File::eof') }
  open(filename: string | null, access?: number): boolean { return untranslated('File::open') }
  close(): void { return untranslated('File::close') }
  read(buffer: Uint8Array | null, bytes: number): number { return untranslated('File::read = 0') }
  write(buffer: Uint8Array | null, bytes: number): number { return untranslated('File::write = 0') }
  seek(bytes: number, mode?: File_seekMode): number { return untranslated('File::seek = 0') }
  nextLine(buf?: Ref<string> | null, bufSize?: number): void { return untranslated('File::nextLine = 0') }
  scanInt(newInt: Ref<number>): boolean { return untranslated('File::scanInt = 0') }
  scanReal(newReal: Ref<number>): boolean { return untranslated('File::scanReal = 0') }
  scanString(newString: Ref<string>): boolean { return untranslated('File::scanString = 0') }
  print(format: string | null): boolean { return untranslated('File::print') }
  size(): number { return untranslated('File::size') }
  position(): number { return untranslated('File::position') }
  setName(name: string | null): void { return untranslated('File::setName') }
  getName(): string | null { return untranslated('File::getName') }
  getAccess(): number { return untranslated('File::getAccess') }
  deleteOnClose(): void { return untranslated('File::deleteOnClose') }
  readEntireAndClose(): Uint8Array { return untranslated('File::readEntireAndClose = 0') }
  convertToRAMFile(): File | null { return untranslated('File::convertToRAMFile = 0') }
}
