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

// Translated to TypeScript and changed: LocalFile.h, LocalFile.cpp.

import { File, File_access, File_seekMode, RAMFile, type Ref, XferDisk, atof, atoi } from './all.ts'

// fcntl.h of Visual C++
export const _O_RDONLY = 0x0000
export const _O_WRONLY = 0x0001
export const _O_RDWR = 0x0002
export const _O_APPEND = 0x0008
export const _O_CREAT = 0x0100
export const _O_TRUNC = 0x0200
export const _O_TEXT = 0x4000
export const _O_BINARY = 0x8000

const SEEK_SET = 0
const SEEK_CUR = 1
const SEEK_END = 2

/** What the C++ does with the handle of an open file. Each function gives -1 when it fails. */
export interface LocalFileHandle {
  _read(buffer: Uint8Array, bytes: number): number
  _write(buffer: Uint8Array, bytes: number): number
  _lseek(pos: number, origin: number): number
  _flush(): void
  _close(): void
}

/** A file of XferDisk.files, held in memory. What was written is there from _close() on. A text is taken as it is, with its \r, as in the reference on Linux. */
class StoredFile implements LocalFileHandle {
  declare readonly name: string
  declare readonly flags: number
  declare data: Uint8Array
  declare length: number
  position = 0
  written = false
  /** From here on it has changed since the last _flush(). */
  changed = Infinity

  constructor(name: string, flags: number, data: Uint8Array) {
    this.name = name
    this.flags = flags
    this.data = data
    this.length = data.length
  }

  _read(buffer: Uint8Array, bytes: number): number {
    if (this.flags & _O_WRONLY) return -1
    const count = Math.max(0, Math.min(bytes, this.length - this.position))
    if (count > 0) buffer.set(this.data.subarray(this.position, this.position + count))
    this.position += count
    return count
  }

  _write(buffer: Uint8Array, bytes: number): number {
    if (!(this.flags & (_O_WRONLY | _O_RDWR))) return -1
    if (this.flags & _O_APPEND) this.position = this.length
    const end = this.position + bytes
    if (!this.written || end > this.data.length) {
      const larger = new Uint8Array(Math.max(2 * end, this.length))
      larger.set(this.data.subarray(0, this.length))
      this.data = larger
      this.written = true
    }
    for (let i = 0; i < bytes; ++i) this.data[this.position + i] = buffer[i]!
    this.changed = Math.min(this.changed, this.position)
    this.position = end
    this.length = Math.max(this.length, end)
    return bytes
  }

  _lseek(pos: number, origin: number): number {
    const position = pos + (origin === SEEK_SET ? 0 : origin === SEEK_CUR ? this.position : this.length)
    if (position < 0) return -1
    this.position = position
    return position
  }

  _flush(): void {
    if (this.changed < this.length) XferDisk.files.grow(this.name, this.data.subarray(0, this.length), this.changed)
    this.changed = Infinity
  }

  _close(): void {
    if (this.written) XferDisk.files.set(this.name, this.data.slice(0, this.length))
  }
}

/** Where LocalFile finds its files: in the same store as the saved games. Who has files that are too large to be held in memory, such as the archives, puts another _open in here. */
export const LocalDisk = {
  _open(filename: string, flags: number): LocalFileHandle | null {
    let data = XferDisk.files.get(filename)
    if (data === undefined && !(flags & _O_CREAT)) return null
    if (data === undefined || flags & _O_TRUNC) {
      data = new Uint8Array(0)
      XferDisk.files.set(filename, data)
    }
    return new StoredFile(filename, flags, data)
  },
}

/** The byte that was read last. */
const c = new Uint8Array(1)

const isdigit = (c: number): boolean => c >= 48 && c <= 57
const isspace = (c: number): boolean => c === 32 || (c >= 9 && c <= 13)
const NEWLINE = 10
const MINUS = 45
const POINT = 46

/** File abstraction for standard C file operators: open, close, lseek, read, write. Abstract in the C++, where Win32LocalFile adds nothing but its memory pool. */
export class LocalFile extends File {
  m_handle: LocalFileHandle | null = null

  override destroy(): void {
    this.closeFile()
    super.destroy()
  }

  /** Access flags are mapped to the appropriate open flags. Returns true if file was opened successfully. */
  override open(filename: string | null, access = 0): boolean {
    if (!super.open(filename, access)) return false

    /* here we translate WSYS file access to the std C equivalent */
    let flags = 0

    if (this.m_access & File_access.CREATE) flags |= _O_CREAT
    if (this.m_access & File_access.TRUNCATE) flags |= _O_TRUNC
    if (this.m_access & File_access.APPEND) flags |= _O_APPEND
    if (this.m_access & File_access.TEXT) flags |= _O_TEXT
    if (this.m_access & File_access.BINARY) flags |= _O_BINARY

    if ((this.m_access & File_access.READWRITE) === File_access.READWRITE) {
      flags |= _O_RDWR
    } else if (this.m_access & File_access.WRITE) {
      flags |= _O_WRONLY
      flags |= _O_CREAT
    } else {
      flags |= _O_RDONLY
    }

    this.m_handle = LocalDisk._open(filename!, flags)

    if (this.m_handle === null || (this.m_access & File_access.APPEND && this.seek(0, File_seekMode.END) < 0)) {
      this.close()
      return false
    }

    return true
  }

  /** Electronic Arts' code leaves the handle to the destructor. The reference closes it here, and so does this. */
  override close(): void {
    this.closeFile()
    super.close()
  }

  closeFile(): void {
    this.m_handle?._close()
    this.m_handle = null
  }

  override read(buffer: Uint8Array | null, bytes: number): number {
    if (!this.m_open) return -1

    if (buffer === null) {
      this.m_handle!._lseek(bytes, SEEK_CUR)
      return bytes
    }

    return this.m_handle!._read(buffer, bytes)
  }

  override write(buffer: Uint8Array | null, bytes: number): number {
    if (!this.m_open || !buffer) return -1

    return this.m_handle!._write(buffer, bytes)
  }

  override seek(pos: number, mode: File_seekMode = File_seekMode.CURRENT): number {
    let lmode: number

    switch (mode) {
      case File_seekMode.START:
        lmode = SEEK_SET
        break
      case File_seekMode.CURRENT:
        lmode = SEEK_CUR
        break
      case File_seekMode.END:
        lmode = SEEK_END
        break
      default:
        // bad seek mode
        return -1
    }

    return this.m_handle === null ? -1 : this.m_handle._lseek(pos, lmode)
  }

  override flush(): boolean {
    this.m_handle?._flush()
    return this.m_handle !== null
  }

  // The loops below end at the end of the file (0). An error (-1) ends them too, as in the reference; Electronic Arts' code would go round for ever.

  /** skips preceding whitespace and stops at the first non-number or at EOF */
  override scanInt(newInt: Ref<number>): boolean {
    newInt.value = 0
    let tempstr = ''
    let val: number

    // skip preceding non-numeric characters
    do {
      val = this.m_handle!._read(c, 1)
    } while (val > 0 && !isdigit(c[0]!) && c[0] !== MINUS)

    if (val <= 0) return false

    do {
      tempstr += String.fromCharCode(c[0]!)
      val = this.m_handle!._read(c, 1)
    } while (val > 0 && isdigit(c[0]!))

    // put the last read char back, since we didn't use it.
    if (val > 0) this.m_handle!._lseek(-1, SEEK_CUR)

    newInt.value = atoi(tempstr)
    return true
  }

  /** skips preceding whitespace and stops at the first non-number or at EOF */
  override scanReal(newReal: Ref<number>): boolean {
    newReal.value = 0
    let tempstr = ''
    let val: number
    let sawDec = false

    // skip the preceding white space
    do {
      val = this.m_handle!._read(c, 1)
    } while (val > 0 && !isdigit(c[0]!) && c[0] !== MINUS && c[0] !== POINT)

    if (val <= 0) return false

    do {
      tempstr += String.fromCharCode(c[0]!)
      if (c[0] === POINT) sawDec = true
      val = this.m_handle!._read(c, 1)
    } while (val > 0 && (isdigit(c[0]!) || (c[0] === POINT && !sawDec)))

    if (val > 0) this.m_handle!._lseek(-1, SEEK_CUR)

    newReal.value = Math.fround(atof(tempstr))
    return true
  }

  /** skips preceding whitespace and stops at the first whitespace or at EOF */
  override scanString(newString: Ref<string>): boolean {
    let val: number

    newString.value = ''

    // skip the preceding whitespace
    do {
      val = this.m_handle!._read(c, 1)
    } while (val > 0 && isspace(c[0]!))

    if (val <= 0) return false

    do {
      if (c[0]) newString.value += String.fromCharCode(c[0]) // AsciiString::concat adds nothing for a 0
      val = this.m_handle!._read(c, 1)
    } while (val > 0 && !isspace(c[0]!))

    if (val > 0) this.m_handle!._lseek(-1, SEEK_CUR)

    return true
  }

  /**
   * scans to the first character after a new-line or at EOF
   *
   * Where the file ends without one, or the line is longer than the buffer, the C++ leaves one old character of the buffer in front of the closing 0. Here that character is left out. With
   * a buffer only the particle editor calls this, and it does not use a line at the end of the file.
   */
  override nextLine(buf: Ref<string> | null = null, bufSize = 0): void {
    let line = ''
    let val: number

    // seek to the next new-line.
    do {
      val = this.m_handle!._read(c, 1)
      if (val > 0 && buf !== null && line.length < bufSize - 1) line += String.fromCharCode(c[0]!)
    } while (val > 0 && c[0] !== NEWLINE)

    if (buf !== null) buf.value = line
  }

  override convertToRAMFile(): File | null {
    const ramFile = new RAMFile()
    if (ramFile.open_File(this)) {
      if (this.m_deleteOnClose) {
        ramFile.deleteOnClose()
        this.close() // is deleteonclose, so should delete.
      } else {
        this.close()
        this.destroy()
      }
      return ramFile
    } else {
      ramFile.close()
      ramFile.destroy()
      return this
    }
  }

  /** Reads the entire file into a new buffer, then closes the file. */
  override readEntireAndClose(): Uint8Array {
    const fileSize = this.size()
    const buffer = new Uint8Array(fileSize)

    this.read(buffer, fileSize)

    this.close()

    return buffer
  }
}
