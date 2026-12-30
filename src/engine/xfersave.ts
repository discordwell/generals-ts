/*
 * Command & Conquer Generals Zero Hour(tm)
 * Copyright 2025 Electronic Arts Inc.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 */
// Translated to TypeScript from Common/XferSave.h and Common/System/XferSave.cpp, and changed.

import { type Ref, ref } from './ref.ts'
import type { Snapshot } from './snapshot.ts'
import { asciiBytes, wideBytes, Xfer, XferFile } from './xfer.ts'
import { XferMode, XferStatus } from './enums.ts'

/** An open block: where in the file its size has to go, and the block around it. */
interface XferBlockData {
  filePos: number
  next: XferBlockData | null
}

export class XferSave extends Xfer {
  override m_xferMode: XferMode = XferMode.XFER_SAVE
  m_fileFP: XferFile | null = null
  m_blockStack: XferBlockData | null = null

  override destroy(): void {
    if (this.m_fileFP !== null) this.close()
    this.m_blockStack = null
    super.destroy()
  }

  override open(identifier: string): void {
    // sanity, check to see if we're already open
    if (this.m_fileFP !== null) throw new Error('XFER_FILE_ALREADY_OPEN')

    super.open(identifier)

    this.m_fileFP = XferFile.fopen(identifier, 'w+b')
    if (this.m_fileFP === null) throw new Error('XFER_FILE_NOT_FOUND')
  }
  override close(): void {
    // sanity, if we don't have an open file we can do nothing
    if (this.m_fileFP === null) throw new Error('XFER_FILE_NOT_OPEN')

    this.m_fileFP.fclose()
    this.m_fileFP = null

    // erase the filename
    this.m_identifier = ''
  }

  /** Writes a placeholder and keeps its place, for the next endBlock to put in how many bytes came between. */
  override beginBlock(): number {
    const filePos = this.m_fileFP!.position

    this.m_fileFP!.fwrite(new Uint8Array(4), 4)

    // save this block position on the top of the "stack"
    this.m_blockStack = { filePos, next: this.m_blockStack }
    return XferStatus.XFER_OK
  }
  override endBlock(): void {
    // sanity, make sure we have a block started
    if (this.m_blockStack === null) throw new Error('XFER_BEGIN_END_MISMATCH')

    const currentFilePos = this.m_fileFP!.position

    // pop the block descriptor off the top of the block stack
    const top = this.m_blockStack
    this.m_blockStack = this.m_blockStack.next

    // write the size at the block position, and go back
    this.m_fileFP!.seek(top.filePos)
    this.m_fileFP!.fwrite(new Uint8Array(Int32Array.of(currentFilePos - top.filePos - 4).buffer), 4)
    this.m_fileFP!.seek(currentFilePos)
  }

  /** Behind the end of the file too: what lies between becomes zeros with the next byte that is written. */
  override skip(dataSize: number): void {
    this.m_fileFP!.seek(this.m_fileFP!.position + dataSize)
  }

  override xferSnapshot(snapshot: Snapshot | null): void {
    if (snapshot === null) throw new Error('XFER_INVALID_PARAMETERS')

    // run the xfer function of the snapshot
    snapshot.xfer(this)
  }

  override xferAsciiString(asciiStringData: Ref<string>): void {
    if (asciiStringData.value.length > 255) throw new Error('XFER_STRING_ERROR')

    const len = ref(asciiStringData.value.length)
    this.xferUnsignedByte(len)

    if (len.value > 0) this.xferUser(asciiBytes(asciiStringData.value), len.value)
  }
  override xferUnicodeString(unicodeStringData: Ref<string>): void {
    if (unicodeStringData.value.length > 255) throw new Error('XFER_STRING_ERROR')

    const len = ref(unicodeStringData.value.length)
    this.xferUnsignedByte(len)

    if (len.value > 0) this.xferUser(wideBytes(unicodeStringData.value), 2 * len.value)
  }

  /** No bytes at all are an error here, as in the C++. */
  protected override xferImplementation(data: Uint8Array, dataSize: number): void {
    if (this.m_fileFP!.fwrite(data, dataSize) !== 1) throw new Error('XFER_WRITE_ERROR')
  }
}
