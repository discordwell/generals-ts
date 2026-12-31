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

// Translated to TypeScript and changed: RAMFile.h, RAMFile.cpp.

import { File, File_access, File_seekMode, G, type Ref, atof, atoi } from './all.ts'

const isdigit = (c: number): boolean => c >= 48 && c <= 57
const isspace = (c: number): boolean => c === 32 || (c >= 9 && c <= 13)
const NEWLINE = 10
const MINUS = 45
const POINT = 46

export class RAMFile extends File {
  /** File data in memory */
  m_data: Uint8Array | null = null
  /** current read position */
  m_pos = 0
  /** size of file in memory */
  m_size = 0

  override destroy(): void {
    this.m_data = null
    super.destroy()
  }

  override open(filename: string | null, access = 0): boolean {
    const file = G.TheFileSystem!.openFile(filename, access)

    if (file === null) return false

    const result = this.open_File(file)

    file.close()

    return result
  }

  /** Open file for fast RAM access */
  open_File(file: File | null): boolean {
    if (file === null) return false

    const access = file.getAccess()

    if (!super.open(file.getName(), access)) return false

    // read whole file in to memory
    this.m_size = file.size()
    this.m_data = new Uint8Array(this.m_size)

    this.m_size = file.read(this.m_data, this.m_size)

    if (this.m_size < 0) {
      this.m_data = null
      return false
    }

    this.m_pos = 0

    return true
  }

  /** copy file data from the given file at the given offset for the given size. */
  openFromArchive(archiveFile: File | null, filename: string, offset: number, size: number): boolean {
    if (archiveFile === null) return false

    if (!super.open(filename, File_access.READ | File_access.BINARY)) return false

    this.m_data = new Uint8Array(size)
    this.m_size = size

    if (archiveFile.seek(offset, File_seekMode.START) !== offset) return false
    if (archiveFile.read(this.m_data, size) !== size) return false
    this.m_nameStr = filename

    return true
  }

  override close(): void {
    this.m_data = null

    super.close()
  }

  /** if buffer is null, just advance the current position by 'bytes' */
  override read(buffer: Uint8Array | null, bytes: number): number {
    if (this.m_data === null) return -1

    const bytesLeft = this.m_size - this.m_pos

    if (bytes > bytesLeft) bytes = bytesLeft

    if (bytes > 0 && buffer !== null) buffer.set(this.m_data.subarray(this.m_pos, this.m_pos + bytes))

    this.m_pos += bytes

    return bytes
  }

  override write(_buffer: Uint8Array | null, _bytes: number): number {
    return -1
  }

  override seek(pos: number, mode: File_seekMode = File_seekMode.CURRENT): number {
    let newPos: number

    switch (mode) {
      case File_seekMode.START:
        newPos = pos
        break
      case File_seekMode.CURRENT:
        newPos = this.m_pos + pos
        break
      case File_seekMode.END:
        newPos = this.m_size + pos
        break
      default:
        // bad seek mode
        return -1
    }

    if (newPos < 0) newPos = 0
    else if (newPos > this.m_size) newPos = this.m_size

    this.m_pos = newPos

    return this.m_pos
  }

  override scanInt(newInt: Ref<number>): boolean {
    const m_data = this.m_data!
    newInt.value = 0
    let tempstr = ''

    while (this.m_pos < this.m_size && !isdigit(m_data[this.m_pos]!) && m_data[this.m_pos] !== MINUS) ++this.m_pos

    if (this.m_pos >= this.m_size) {
      this.m_pos = this.m_size
      return false
    }

    do {
      tempstr += String.fromCharCode(m_data[this.m_pos]!)
      ++this.m_pos
    } while (this.m_pos < this.m_size && isdigit(m_data[this.m_pos]!))

    newInt.value = atoi(tempstr)
    return true
  }

  override scanReal(newReal: Ref<number>): boolean {
    const m_data = this.m_data!
    newReal.value = 0
    let tempstr = ''
    let sawDec = false

    while (this.m_pos < this.m_size && !isdigit(m_data[this.m_pos]!) && m_data[this.m_pos] !== MINUS && m_data[this.m_pos] !== POINT) ++this.m_pos

    if (this.m_pos >= this.m_size) {
      this.m_pos = this.m_size
      return false
    }

    do {
      tempstr += String.fromCharCode(m_data[this.m_pos]!)
      if (m_data[this.m_pos] === POINT) sawDec = true
      ++this.m_pos
    } while (this.m_pos < this.m_size && (isdigit(m_data[this.m_pos]!) || (m_data[this.m_pos] === POINT && !sawDec)))

    newReal.value = Math.fround(atof(tempstr))
    return true
  }

  override scanString(newString: Ref<string>): boolean {
    const m_data = this.m_data!
    newString.value = ''

    while (this.m_pos < this.m_size && isspace(m_data[this.m_pos]!)) ++this.m_pos

    if (this.m_pos >= this.m_size) {
      this.m_pos = this.m_size
      return false
    }

    do {
      if (m_data[this.m_pos]) newString.value += String.fromCharCode(m_data[this.m_pos]!) // AsciiString::concat adds nothing for a 0
      ++this.m_pos
    } while (this.m_pos < this.m_size && !isspace(m_data[this.m_pos]!))

    return true
  }

  override flush(): boolean {
    return false
  }

  /** moves current position to after the next new-line */
  override nextLine(buf: Ref<string> | null = null, bufSize = 0): void {
    const m_data = this.m_data!
    let line = ''
    // seek to the next new-line character
    while (this.m_pos < this.m_size && m_data[this.m_pos] !== NEWLINE) {
      if (buf !== null && line.length < bufSize - 1) line += String.fromCharCode(m_data[this.m_pos]!)
      ++this.m_pos
    }

    // we got to the new-line character, now go one past it.
    if (this.m_pos < this.m_size) {
      if (buf !== null && line.length < bufSize) line += String.fromCharCode(m_data[this.m_pos]!)
      ++this.m_pos
    }
    if (buf !== null) buf.value = line
    if (this.m_pos >= this.m_size) this.m_pos = this.m_size
  }

  /** write the contents of the RAM file to the given local file. This could be REALLY slow. */
  copyDataToFile(localFile: File | null): boolean {
    if (localFile === null) return false

    return localFile.write(this.m_data, this.m_size) === this.m_size
  }

  override convertToRAMFile(): File | null {
    return this
  }

  /** The buffer belongs to the caller from here on. */
  override readEntireAndClose(): Uint8Array {
    if (this.m_data === null) return new Uint8Array(1) // just to avoid crashing...

    const tmp = this.m_data
    this.m_data = null // will belong to our caller!

    this.close()

    return tmp
  }
}
