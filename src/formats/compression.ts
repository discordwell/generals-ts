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

// Translated to TypeScript and changed: Compression.h and CompressionManager.cpp of the library Compression.

import { Untranslated } from '../engine/ref.ts'
import { REF_decode_bounded, REF_encode } from './refpack.ts'

export const CompressionType = {
  COMPRESSION_MIN: 0,
  COMPRESSION_NONE: 0,
  COMPRESSION_REFPACK: 1,
  COMPRESSION_MAX: 1,
  COMPRESSION_NOXLZH: 2,
  COMPRESSION_ZLIB1: 3,
  COMPRESSION_ZLIB2: 4,
  COMPRESSION_ZLIB3: 5,
  COMPRESSION_ZLIB4: 6,
  COMPRESSION_ZLIB5: 7,
  COMPRESSION_ZLIB6: 8,
  COMPRESSION_ZLIB7: 9,
  COMPRESSION_ZLIB8: 10,
  COMPRESSION_ZLIB9: 11,
  COMPRESSION_BTREE: 12,
  COMPRESSION_HUFF: 13,
} as const
export type CompressionType = (typeof CompressionType)[keyof typeof CompressionType]
const { COMPRESSION_NONE, COMPRESSION_REFPACK, COMPRESSION_NOXLZH, COMPRESSION_ZLIB1, COMPRESSION_BTREE, COMPRESSION_HUFF } = CompressionType

const viewOf = (mem: Uint8Array): DataView => new DataView(mem.buffer, mem.byteOffset, mem.byteLength)

/**
 * The first four bytes of a packed file name how it is packed, the next four its unpacked size, little-endian.
 * The editor that came with the game packs with RefPack or not at all. The other kinds are recognised and not translated.
 */
export class CompressionManager {
  static isDataCompressed(mem: Uint8Array | null, len: number): boolean {
    const t = CompressionManager.getCompressionType(mem, len)
    return t !== COMPRESSION_NONE
  }

  static getPreferredCompression(): CompressionType {
    return COMPRESSION_REFPACK
  }

  static getCompressionType(mem: Uint8Array | null, len: number): CompressionType {
    if (mem === null || len < 8) return COMPRESSION_NONE

    const tag = String.fromCharCode(mem[0]!, mem[1]!, mem[2]!, mem[3]!)
    if (tag === 'NOX\0') return COMPRESSION_NOXLZH
    if (/^ZL[1-9]\0$/.test(tag)) return (COMPRESSION_ZLIB1 + mem[2]! - 0x31) as CompressionType
    if (tag === 'EAB\0') return COMPRESSION_BTREE
    if (tag === 'EAH\0') return COMPRESSION_HUFF
    if (tag === 'EAR\0') return COMPRESSION_REFPACK
    return COMPRESSION_NONE
  }

  static getMaxCompressedSize(uncompressedLen: number, compType: CompressionType): number {
    if (compType === COMPRESSION_NONE) return 0
    if (compType !== COMPRESSION_REFPACK) throw new Untranslated('CompressionManager::getMaxCompressedSize')
    return uncompressedLen + 8 // guessing here
  }

  static getUncompressedSize(mem: Uint8Array | null, len: number): number {
    if (mem === null || len < 8) return len

    const compType = CompressionManager.getCompressionType(mem, len)
    return compType === COMPRESSION_NONE ? len : viewOf(mem).getInt32(4, true)
  }

  /** 0 on error, also when `destVoid` is too short: the C++ writes past its end then, since its guess of the size leaves no room for data that do not shrink. */
  static compressData(compType: CompressionType, srcVoid: Uint8Array, srcLen: number, destVoid: Uint8Array, destLen: number): number {
    if (destLen < 8 || compType === COMPRESSION_NONE) return 0
    if (compType !== COMPRESSION_REFPACK) throw new Untranslated('CompressionManager::compressData')

    destLen -= 8

    destVoid.set([0x45, 0x41, 0x52, 0]) // EAR
    viewOf(destVoid).setInt32(4, 0, true)
    const ret = REF_encode(destVoid.subarray(8), srcVoid, srcLen)
    if (ret > destLen) return 0
    viewOf(destVoid).setInt32(4, srcLen, true)
    return ret + 8
  }

  /** 0 on error. */
  static decompressData(srcVoid: Uint8Array, srcLen: number, destVoid: Uint8Array, destLen: number): number {
    const compType = CompressionManager.getCompressionType(srcVoid, srcLen)
    if (compType === COMPRESSION_NONE) return 0
    if (compType !== COMPRESSION_REFPACK) throw new Untranslated('CompressionManager::decompressData')
    return REF_decode_bounded(destVoid, destLen, srcVoid.subarray(8), srcLen - 8)
  }
}
