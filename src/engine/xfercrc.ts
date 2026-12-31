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
// Translated to TypeScript and changed: Common/XferCRC.h, Common/XferDeepCRC.h and Common/System/XferCRC.cpp.

import { type Ref, ref } from './ref.ts'
import type { Snapshot } from './snapshot.ts'
import { asciiBytes, wideBytes, Xfer, XferFile } from './xfer.ts'
import { XferMode } from './enums.ts'

/** The bytes of an unsigned int in the other order, as on every little-endian machine. */
const htonl = (val: number): number => ((val << 24) | ((val & 0xff00) << 8) | ((val >>> 8) & 0xff00) | (val >>> 24)) >>> 0

export class XferCRC extends Xfer {
  override m_xferMode: XferMode = XferMode.XFER_CRC
  m_crc = 0

  override open(identifier: string): void {
    super.open(identifier)

    // initialize CRC to brand new one at zero
    this.m_crc = 0
  }
  override close(): void {}
  override beginBlock(): number {
    return 0
  }
  override endBlock(): void {}

  protected addCRC(val: number): void {
    val = htonl(val)
    const hibit = this.m_crc & 0x80000000 ? 1 : 0
    this.m_crc = ((this.m_crc << 1) + val + hibit) >>> 0
  }

  override xferSnapshot(snapshot: Snapshot | null): void {
    if (snapshot === null) return

    // run the crc function of the snapshot
    snapshot.crc(this)
  }

  /** Words of four bytes, low byte first, from the start of each piece. One to three bytes that are left count as a word with zeros. */
  protected override xferImplementation(data: Uint8Array, dataSize: number): void {
    if (dataSize < 1) return

    const words = dataSize & ~3
    // addCRC, written out: the checksum of a frame has a million words
    let crc = this.m_crc
    for (let i = 0; i < words; i += 4) crc = ((crc << 1) + (((data[i]! << 24) | (data[i + 1]! << 16) | (data[i + 2]! << 8) | data[i + 3]!) >>> 0) + (crc >>> 31)) >>> 0
    this.m_crc = crc

    const leftover = dataSize & 3
    if (leftover) {
      let val = 0
      for (let i = 0; i < leftover; i++) val += data[words + i]! << (i * 8)
      // turned here and once more in addCRC: these bytes are added the other way round than the words above
      val = htonl(val)
      this.addCRC(val)
    }
  }

  override skip(_dataSize: number): void {}

  /** The computed CRC in network byte order. */
  getCRC(): number {
    return htonl(this.m_crc)
  }
}

/**
 * Sums, writes into a file what it sums, and puts the length before each string. The mode is XFER_SAVE, but of a snapshot it calls `crc` like its base.
 *
 * With `toFile` false it only sums, in the mode XFER_CRC. That is how the reference makes the checksum of a frame in GameLogic::getCRC, where Electronic Arts'
 * code takes an XferCRC: the two differ by the lengths of the strings.
 */
export class XferDeepCRC extends XferCRC {
  declare readonly toFile: boolean
  m_fileFP: XferFile | null = null

  constructor(toFile = true) {
    super()
    this.toFile = toFile
    this.m_xferMode = toFile ? XferMode.XFER_SAVE : XferMode.XFER_CRC
  }
  override destroy(): void {
    if (this.m_fileFP !== null) this.close()
    super.destroy()
  }

  override open(identifier: string): void {
    // sanity, check to see if we're already open
    if (this.m_fileFP !== null) throw new Error('XFER_FILE_ALREADY_OPEN')

    super.open(identifier)
    if (!this.toFile) return

    this.m_fileFP = XferFile.fopen(identifier, 'w+b')
    if (this.m_fileFP === null) throw new Error('XFER_FILE_NOT_FOUND')
  }
  override close(): void {
    if (this.toFile) {
      // sanity, if we don't have an open file we can do nothing
      if (this.m_fileFP === null) throw new Error('XFER_FILE_NOT_OPEN')

      this.m_fileFP.fclose()
      this.m_fileFP = null
    }

    // erase the filename
    this.m_identifier = ''
  }

  protected override xferImplementation(data: Uint8Array, dataSize: number): void {
    if (dataSize < 1) return

    if (this.toFile && this.m_fileFP!.fwrite(data, dataSize) !== 1) throw new Error('XFER_WRITE_ERROR')

    super.xferImplementation(data, dataSize)
  }

  override xferAsciiString(asciiStringData: Ref<string>): void {
    if (asciiStringData.value.length > 16385) throw new Error('XFER_STRING_ERROR')

    const len = ref(asciiStringData.value.length)
    this.xferUnsignedShort(len)

    if (len.value > 0) this.xferUser(asciiBytes(asciiStringData.value), len.value)
  }
  override xferUnicodeString(unicodeStringData: Ref<string>): void {
    if (unicodeStringData.value.length > 255) throw new Error('XFER_STRING_ERROR')

    // The C++'s length is a Byte with a sign: of a string of 128 characters and more only the length is written.
    const len = ref((unicodeStringData.value.length << 24) >> 24)
    this.xferByte(len)

    if (len.value > 0) this.xferUser(wideBytes(unicodeStringData.value), 2 * len.value)
  }
}
