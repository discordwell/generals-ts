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

// Translated to TypeScript and changed: StreamingArchiveFile.h, StreamingArchiveFile.cpp.

import { File, File_access, File_seekMode, G, RAMFile, type Ref } from './all.ts'

/** A file inside of an archive that is read from there piece by piece. */
export class StreamingArchiveFile extends RAMFile {
  /** The archive file that I came from */
  m_file: File | null = null
  /** My starting position in the archive */
  m_startingPos = 0
  /** My length. RAMFile has a second m_size. */
  m_size_StreamingArchiveFile = 0
  /** My current position. */
  m_curPos = 0

  // Electronic Arts' destructor calls File::close, which deletes a file once more that is still open. The reference leaves that out.

  // Ini's should not be parsed with streaming files, that's just dumb.
  override nextLine(): void {}
  override scanInt(_newInt: Ref<number>): boolean { return false }
  override scanReal(_newReal: Ref<number>): boolean { return false }
  override scanString(_newString: Ref<string>): boolean { return false }

  override copyDataToFile(_localFile: File | null): boolean { return false }

  override readEntireAndClose(): Uint8Array { return null as unknown as Uint8Array }
  override convertToRAMFile(): File | null { return this }

  /** What the C++ opens here it neither reads nor closes. The game opens these files with openFromArchive only. */
  override open(filename: string | null, access: number = 0): boolean {
    const file = G.TheFileSystem!.openFile(filename, access)

    if (file === null) return false

    return this.open_File(file)
  }

  override open_File(_file: File | null): boolean {
    return true
  }

  override openFromArchive(archiveFile: File | null, filename: string, offset: number, size: number): boolean {
    if (archiveFile === null) return false

    if (!File.prototype.open.call(this, filename, File_access.READ | File_access.BINARY | File_access.STREAMING)) return false

    this.m_file = archiveFile
    this.m_startingPos = offset
    this.m_size_StreamingArchiveFile = size
    this.m_curPos = 0

    if (this.m_file.seek(offset, File_seekMode.START) !== offset) return false

    if (this.m_file.seek(size) !== this.m_startingPos + size) return false

    // We know this will succeed.
    this.m_file.seek(offset, File_seekMode.START)

    this.m_nameStr = filename

    return true
  }

  override close(): void {
    File.prototype.close.call(this)
  }

  /** if buffer is null, just advance the current position by 'bytes' */
  override read(buffer: Uint8Array | null, bytes: number): number {
    if (!this.m_file) return 0

    // There shouldn't be a way that this can fail, because we've already verified that the file
    // contains at least this many bits.
    this.m_file.seek(this.m_startingPos + this.m_curPos, File_seekMode.START)

    if (bytes + this.m_curPos > this.m_size_StreamingArchiveFile) bytes = this.m_size_StreamingArchiveFile - this.m_curPos

    const bytesRead = this.m_file.read(buffer, bytes)

    this.m_curPos += bytesRead

    return bytesRead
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
        newPos = this.m_curPos + pos
        break
      case File_seekMode.END:
        newPos = this.m_size_StreamingArchiveFile + pos
        break
      default:
        // bad seek mode
        return -1
    }

    if (newPos < 0) newPos = 0
    else if (newPos > this.m_size_StreamingArchiveFile) newPos = this.m_size_StreamingArchiveFile

    this.m_curPos = newPos

    return this.m_curPos
  }
}
