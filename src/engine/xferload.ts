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
// Translated to TypeScript and changed: Common/XferLoad.h and Common/System/XferLoad.cpp.

import { type Ref, ref } from './ref.ts'
import type { Snapshot } from './snapshot.ts'
import { ORIGINAL_PLAYERS, Xfer, XferFile } from './xfer.ts'
import { XferMode, XferOptions } from './enums.ts'
import { G } from './globals.ts'

export class XferLoad extends Xfer {
  override m_xferMode: XferMode = XferMode.XFER_LOAD
  m_fileFP: XferFile | null = null
  override m_players = ORIGINAL_PLAYERS

  override destroy(): void {
    if (this.m_fileFP !== null) this.close()
    super.destroy()
  }

  override open(identifier: string): void {
    // sanity, check to see if we're already open
    if (this.m_fileFP !== null) throw new Error('XFER_FILE_ALREADY_OPEN')

    super.open(identifier)

    this.m_fileFP = XferFile.fopen(identifier, 'rb')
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

  /** The size of the block that follows, for whoever wants to skip it. 0 at the end of the file. */
  override beginBlock(): number {
    const blockSize = new Int32Array(1)
    if (this.m_fileFP!.fread(new Uint8Array(blockSize.buffer), 4) !== 1) return 0
    // Not in the C++: whoever skips less than nothing comes by here again, for ever.
    if (blockSize[0]! < 0 || blockSize[0]! > this.m_fileFP!.length - this.m_fileFP!.position) throw new Error('XFER_READ_ERROR')
    return blockSize[0]!
  }
  override endBlock(): void {}

  override skip(dataSize: number): void {
    if (!this.m_fileFP!.seek(this.m_fileFP!.position + dataSize)) throw new Error('XFER_SKIP_ERROR')
  }

  override xferSnapshot(snapshot: Snapshot | null): void {
    if (snapshot === null) throw new Error('XFER_INVALID_PARAMETERS')

    // run the xfer function of the snapshot
    snapshot.xfer(this)

    // add this snapshot to the game state for later post processing if not restricted
    if ((this.getOptions() & XferOptions.XO_NO_POST_PROCESSING) === 0) G.TheGameState!.addPostProcessSnapshot(snapshot)
  }

  /** The string ends at the first zero, as a `char *` does. */
  override xferAsciiString(asciiStringData: Ref<string>): void {
    asciiStringData.value = this.xferCharacters(Uint8Array)
  }
  override xferUnicodeString(unicodeStringData: Ref<string>): void {
    unicodeStringData.value = this.xferCharacters(Uint16Array)
  }
  private xferCharacters(kind: typeof Uint8Array | typeof Uint16Array): string {
    const len = ref(0)
    this.xferUnsignedByte(len)

    const buffer = new kind(len.value)
    if (len.value > 0) this.xferUser(buffer, buffer.byteLength)

    const end = buffer.indexOf(0)
    return String.fromCharCode(...(end < 0 ? buffer : buffer.subarray(0, end)))
  }

  protected override xferImplementation(data: Uint8Array, dataSize: number): void {
    if (this.m_fileFP!.fread(data, dataSize) !== 1) throw new Error('XFER_READ_ERROR')
  }
}
