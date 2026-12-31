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

// Translated to TypeScript and changed: file.h and File.cpp.

import { File_access, File_seekMode, type Ref, format } from './all.ts'

const { NONE, READ, WRITE, APPEND, TRUNCATE, TEXT, BINARY, STREAMING } = File_access

/** Basic file operations. All code should use this class and not its derivatives. TheFileSystem opens the files. */
export abstract class File {
  /** Stores file name */
  m_nameStr: string = '<no file>'
  /** How the file was opened */
  m_access: number = NONE
  m_open: boolean = false
  /** delete File object on close() */
  m_deleteOnClose: boolean = false

  destroy(): void {
    File.prototype.close.call(this)
  }

  /** Any derived open() must first call this one. If it succeeds but the derived class's open fails, then call File's close() before returning. */
  open(filename: string | null, access: number = 0): boolean {
    if (this.m_open) return false

    this.setName(filename)

    // illegal access
    if ((access & (STREAMING | WRITE)) === (STREAMING | WRITE)) return false
    if ((access & (TEXT | BINARY)) === (TEXT | BINARY)) return false

    if ((access & (READ | WRITE)) === 0) access |= READ
    if (!(access & (READ | APPEND))) access |= TRUNCATE
    if ((access & (TEXT | BINARY)) === 0) access |= BINARY

    this.m_access = access
    this.m_open = true
    return true
  }

  /** Must be called for each successful open(). */
  close(): void {
    if (this.m_open) {
      this.setName('<no file>')
      this.m_open = false
      if (this.m_deleteOnClose) this.destroy() // on special cases File object will delete itself when closing
    }
  }

  /** Returns the number of bytes read, -1 if an error occured. */
  abstract read(buffer: Uint8Array | null, bytes: number): number
  /** Returns the number of bytes written, -1 if an error occured. */
  abstract write(buffer: Uint8Array | null, bytes: number): number
  /** Returns the new position from the start of the file, -1 if an error occured. */
  abstract seek(bytes: number, mode?: File_seekMode): number
  /** flush data to disk */
  abstract flush(): boolean
  /** reads until it reaches a new-line character */
  abstract nextLine(buf?: Ref<string> | null, bufSize?: number): void
  abstract scanInt(newInt: Ref<number>): boolean
  abstract scanReal(newReal: Ref<number>): boolean
  abstract scanString(newString: Ref<string>): boolean

  /** Derived classes can optimize this member function. */
  size(): number {
    const pos = this.seek(0, File_seekMode.CURRENT)
    const size = this.seek(0, File_seekMode.END)

    this.seek(pos, File_seekMode.START)

    return size < 0 ? 0 : size
  }

  position(): number {
    return this.seek(0, File_seekMode.CURRENT)
  }

  /** Prints formated string to text file. `format` cuts it long before the 10240 characters at which the C++ gives up. Nobody calls it. */
  print(text: string, ...args: (number | string | boolean | null)[]): boolean {
    if (!(this.m_access & TEXT)) return false
    const buffer = Uint8Array.from(format(text, ...args), c => c.charCodeAt(0))
    return this.write(buffer, buffer.length) === buffer.length
  }

  eof(): boolean {
    return this.position() === this.size()
  }

  setName(name: string | null): void {
    this.m_nameStr = name ?? ''
  }

  getName(): string {
    return this.m_nameStr
  }

  getAccess(): number {
    return this.m_access
  }

  /** Causes the File object to delete itself when it closes */
  deleteOnClose(): void {
    this.m_deleteOnClose = true
  }

  abstract readEntireAndClose(): Uint8Array
  abstract convertToRAMFile(): File | null
}
