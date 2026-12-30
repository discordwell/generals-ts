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
// Translated to TypeScript from Common/Xfer.h and Common/System/Xfer.cpp, and changed.
//
// What is saved and summed are the bytes that a value has in the memory of the C++, low byte first. `XferType` spells them out.
//
// `xfer->xferInt( &m_count )` is `xfer.xferInt(refTo(this, 'm_count'))`, and a local variable is a `ref` as everywhere.
//
// `xferUser( &x, sizeof( x ) )` has three forms:
// - `xferUser_Ref(refTo(this, 'm_state'), XferType.Enum)`: a single enum, ID or mask
// - `xferUser_Matrix3D(matrix)`
// - `xferUser(array, dataSize)`: memory as it lies there. An array of numbers is a typed array, one of Bool a Uint8Array. The owner of any other struct writes it
//   into one and reads it back when loading. The checksum goes by words of four bytes from the start of each piece, so four Bools in one piece are not four
//   pieces of one Bool.

import { type Ref, ref } from './ref.ts'
import type { Snapshot } from './snapshot.ts'

export const XferMode = {
  XFER_INVALID: 0,
  XFER_SAVE: 1,
  XFER_LOAD: 2,
  XFER_CRC: 3,
  NUM_XFER_TYPES: 4,
} as const
export type XferMode = (typeof XferMode)[keyof typeof XferMode]

export const XferStatus = {
  XFER_STATUS_INVALID: 0,
  XFER_OK: 1,
  XFER_EOF: 2,
  XFER_FILE_NOT_FOUND: 3,
  XFER_FILE_NOT_OPEN: 4,
  XFER_FILE_ALREADY_OPEN: 5,
  XFER_READ_ERROR: 6,
  XFER_WRITE_ERROR: 7,
  XFER_MODE_UNKNOWN: 8,
  XFER_SKIP_ERROR: 9,
  XFER_BEGIN_END_MISMATCH: 10,
  XFER_OUT_OF_MEMORY: 11,
  XFER_STRING_ERROR: 12,
  XFER_INVALID_VERSION: 13,
  XFER_INVALID_PARAMETERS: 14,
  XFER_LIST_NOT_EMPTY: 15,
  XFER_UNKNOWN_STRING: 16,
  XFER_ERROR_UNKNOWN: 17,
  NUM_XFER_STATUS: 18,
} as const
export type XferStatus = (typeof XferStatus)[keyof typeof XferStatus]

export const XferOptions = {
  XO_NONE: 0x00000000,
  XO_NO_POST_PROCESSING: 0x00000001,
  XO_ALL: 0xffffffff,
} as const
export type XferOptions = (typeof XferOptions)[keyof typeof XferOptions]

/** `&object->key`: a field of an object or an element of an array as a reference. */
export function refTo<O extends object, K extends keyof O>(object: O, key: K): Ref<O[K]> {
  return new FieldRef(object, key)
}
class FieldRef<O extends object, K extends keyof O> implements Ref<O[K]> {
  readonly object: O
  readonly key: K
  constructor(object: O, key: K) {
    this.object = object
    this.key = key
  }
  get value(): O[K] {
    return this.object[this.key]
  }
  set value(value: O[K]) {
    this.object[this.key] = value
  }
}

const memory = new DataView(new ArrayBuffer(48))
const bytes = new Uint8Array(memory.buffer)

/** How a type of the C++ lies in memory. */
export interface XferType<T> {
  readonly size: number
  write(value: T, at: number): void
  read(at: number): T
}
export const XferType = {
  Bool: { size: 1, write: (v: boolean, at) => memory.setUint8(at, v ? 1 : 0), read: at => memory.getUint8(at) !== 0 } as XferType<boolean>,
  Byte: { size: 1, write: (v: number, at) => memory.setInt8(at, v), read: at => memory.getInt8(at) } as XferType<number>,
  UnsignedByte: { size: 1, write: (v: number, at) => memory.setUint8(at, v), read: at => memory.getUint8(at) } as XferType<number>,
  Short: { size: 2, write: (v: number, at) => memory.setInt16(at, v, true), read: at => memory.getInt16(at, true) } as XferType<number>,
  UnsignedShort: { size: 2, write: (v: number, at) => memory.setUint16(at, v, true), read: at => memory.getUint16(at, true) } as XferType<number>,
  Int: { size: 4, write: (v: number, at) => memory.setInt32(at, v, true), read: at => memory.getInt32(at, true) } as XferType<number>,
  UnsignedInt: { size: 4, write: (v: number, at) => memory.setUint32(at, v, true), read: at => memory.getUint32(at, true) } as XferType<number>,
  /** Visual C++ makes every enum an int, so a -1 stays a -1. */
  Enum: { size: 4, write: (v: number, at) => memory.setInt32(at, v, true), read: at => memory.getInt32(at, true) } as XferType<number>,
  Int64: { size: 8, write: (v: bigint, at) => memory.setBigInt64(at, v, true), read: at => memory.getBigInt64(at, true) } as XferType<bigint>,
  /** JavaScript does not tell one NaN from another. The one that an x86 makes has the bits 0xFFC00000. */
  Real: { size: 4, write: (v: number, at) => (v === v ? memory.setFloat32(at, v, true) : memory.setUint32(at, 0xffc00000, true)), read: at => memory.getFloat32(at, true) } as XferType<number>,
}

/** The characters of an AsciiString (one byte each) and of a UnicodeString (two, as on Windows) without the zero behind them. */
export function asciiBytes(s: string): Uint8Array {
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}
export function wideBytes(s: string): Uint8Array {
  const out = new Uint8Array(s.length * 2)
  for (let i = 0; i < s.length; i++) {
    out[2 * i] = s.charCodeAt(i)
    out[2 * i + 1] = s.charCodeAt(i) >> 8
  }
  return out
}

// The shapes of the C++'s structs, as far as they are needed here.
type Coord2D = { x: number, y: number }
type Coord3D = { x: number, y: number, z: number }
type RGBColor = { red: number, green: number, blue: number }
type RGBAColor = RGBColor & { alpha: number }
type Matrix3D = { at(row: number): { X: number, Y: number, Z: number, W: number } }
type UpgradeMaskType = { test(i: number): boolean, testForAll(that: UpgradeMaskType): boolean, clear(): void, set_BitFlags(that: UpgradeMaskType): void }
type UpgradeTemplate = { friend_getNext(): UpgradeTemplate | null, getUpgradeMask(): UpgradeMaskType, getUpgradeName(): string }

/** What Xfer calls and what is not translated yet. */
export const G = {} as {
  TheGameState: {
    realMapPathToPortableMapPath(path: string): string
    portableMapPathToRealMapPath(path: string): string
    addPostProcessSnapshot(snapshot: Snapshot): void
  }
  TheScienceStore: { getInternalNameForScience(science: number): string, getScienceFromInternalName(name: string): number }
  TheUpgradeCenter: { firstUpgradeTemplate(): UpgradeTemplate | null, findUpgrade(name: string): UpgradeTemplate | null }
  KindOfMaskType: { getNameFromSingleBit(i: number): string | null, getSingleBitFromName(token: string): number }
}

const SCIENCE_INVALID = -1

export abstract class Xfer {
  m_options: number = XferOptions.XO_NONE
  m_xferMode: XferMode = XferMode.XFER_INVALID
  m_identifier = ''

  destroy(): void {}

  getXferMode(): XferMode {
    return this.m_xferMode
  }
  getIdentifier(): string {
    return this.m_identifier
  }

  setOptions(options: number): void {
    this.m_options = (this.m_options | options) >>> 0
  }
  clearOptions(options: number): void {
    this.m_options = (this.m_options & ~options) >>> 0
  }
  getOptions(): number {
    return this.m_options
  }
  open(identifier: string): void {
    this.m_identifier = identifier
  }
  abstract close(): void
  abstract beginBlock(): number
  abstract endBlock(): void
  abstract skip(dataSize: number): void

  abstract xferSnapshot(snapshot: Snapshot | null): void

  /** What each kind of xfer does with the bytes. Loading writes into `data`. */
  protected abstract xferImplementation(data: Uint8Array, dataSize: number): void

  /** The value is written back only when loading: a game that is saved or summed must not change by it. */
  private xferValue<T>(data: Ref<T>, type: XferType<T>): void {
    type.write(data.value, 0)
    this.xferImplementation(bytes, type.size)
    if (this.m_xferMode === XferMode.XFER_LOAD) data.value = type.read(0)
  }

  xferByte(byteData: Ref<number>): void {
    this.xferValue(byteData, XferType.Byte)
  }
  xferVersion(versionData: Ref<number>, currentVersion: number): void {
    this.xferValue(versionData, XferType.UnsignedByte)

    // after the xfer, version data is never allowed to be higher than the current version
    if (versionData.value > currentVersion) throw new Error('XFER_INVALID_VERSION')
  }
  xferUnsignedByte(unsignedByteData: Ref<number>): void {
    this.xferValue(unsignedByteData, XferType.UnsignedByte)
  }
  xferBool(boolData: Ref<boolean>): void {
    this.xferValue(boolData, XferType.Bool)
  }
  xferInt(intData: Ref<number>): void {
    this.xferValue(intData, XferType.Int)
  }
  xferInt64(int64Data: Ref<bigint>): void {
    this.xferValue(int64Data, XferType.Int64)
  }
  xferUnsignedInt(unsignedIntData: Ref<number>): void {
    this.xferValue(unsignedIntData, XferType.UnsignedInt)
  }
  xferShort(shortData: Ref<number>): void {
    this.xferValue(shortData, XferType.Short)
  }
  xferUnsignedShort(unsignedShortData: Ref<number>): void {
    this.xferValue(unsignedShortData, XferType.UnsignedShort)
  }
  xferReal(realData: Ref<number>): void {
    this.xferValue(realData, XferType.Real)
  }

  /** Does nothing for a checksum, not even to the path. */
  xferMapName(mapNameData: Ref<string>): void {
    if (this.getXferMode() === XferMode.XFER_SAVE) {
      const tmp = ref(G.TheGameState.realMapPathToPortableMapPath(mapNameData.value))
      this.xferAsciiString(tmp)
    } else if (this.getXferMode() === XferMode.XFER_LOAD) {
      this.xferAsciiString(mapNameData)
      mapNameData.value = G.TheGameState.portableMapPathToRealMapPath(mapNameData.value)
    }
  }
  /** Characters only. Saving, loading and the deep checksum put the length before them. */
  xferAsciiString(asciiStringData: Ref<string>): void {
    this.xferImplementation(asciiBytes(asciiStringData.value), asciiStringData.value.length)
  }
  xferMarkerLabel(_asciiStringData: string): void {}
  xferUnicodeString(unicodeStringData: Ref<string>): void {
    this.xferImplementation(wideBytes(unicodeStringData.value), 2 * unicodeStringData.value.length)
  }

  xferCoord3D(coord3D: Coord3D): void {
    this.xferReal(refTo(coord3D, 'x'))
    this.xferReal(refTo(coord3D, 'y'))
    this.xferReal(refTo(coord3D, 'z'))
  }
  xferICoord3D(iCoord3D: Coord3D): void {
    this.xferInt(refTo(iCoord3D, 'x'))
    this.xferInt(refTo(iCoord3D, 'y'))
    this.xferInt(refTo(iCoord3D, 'z'))
  }
  xferRegion3D(region3D: { lo: Coord3D, hi: Coord3D }): void {
    this.xferCoord3D(region3D.lo)
    this.xferCoord3D(region3D.hi)
  }
  xferIRegion3D(iRegion3D: { lo: Coord3D, hi: Coord3D }): void {
    this.xferICoord3D(iRegion3D.lo)
    this.xferICoord3D(iRegion3D.hi)
  }
  xferCoord2D(coord2D: Coord2D): void {
    this.xferReal(refTo(coord2D, 'x'))
    this.xferReal(refTo(coord2D, 'y'))
  }
  xferICoord2D(iCoord2D: Coord2D): void {
    this.xferInt(refTo(iCoord2D, 'x'))
    this.xferInt(refTo(iCoord2D, 'y'))
  }
  xferRegion2D(region2D: { lo: Coord2D, hi: Coord2D }): void {
    this.xferCoord2D(region2D.lo)
    this.xferCoord2D(region2D.hi)
  }
  xferIRegion2D(iRegion2D: { lo: Coord2D, hi: Coord2D }): void {
    this.xferICoord2D(iRegion2D.lo)
    this.xferICoord2D(iRegion2D.hi)
  }
  xferRealRange(realRange: { lo: number, hi: number }): void {
    this.xferReal(refTo(realRange, 'lo'))
    this.xferReal(refTo(realRange, 'hi'))
  }
  /** `Color` is an int. */
  xferColor(color: Ref<number>): void {
    this.xferValue(color, XferType.Int)
  }
  xferRGBColor(rgbColor: RGBColor): void {
    this.xferReal(refTo(rgbColor, 'red'))
    this.xferReal(refTo(rgbColor, 'green'))
    this.xferReal(refTo(rgbColor, 'blue'))
  }
  xferRGBAColorReal(rgbaColorReal: RGBAColor): void {
    this.xferReal(refTo(rgbaColorReal, 'red'))
    this.xferReal(refTo(rgbaColorReal, 'green'))
    this.xferReal(refTo(rgbaColorReal, 'blue'))
    this.xferReal(refTo(rgbaColorReal, 'alpha'))
  }
  xferRGBAColorInt(rgbaColorInt: RGBAColor): void {
    this.xferUnsignedInt(refTo(rgbaColorInt, 'red'))
    this.xferUnsignedInt(refTo(rgbaColorInt, 'green'))
    this.xferUnsignedInt(refTo(rgbaColorInt, 'blue'))
    this.xferUnsignedInt(refTo(rgbaColorInt, 'alpha'))
  }
  xferObjectID(objectID: Ref<number>): void {
    this.xferValue(objectID, XferType.Enum)
  }
  xferDrawableID(drawableID: Ref<number>): void {
    this.xferValue(drawableID, XferType.Enum)
  }

  /** A version, a count and the elements: what the three functions for STL containers have in common. */
  private xferSTL(data: number[], xferElement: (element: Ref<number>) => void): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    this.xferVersion(version, currentVersion)

    const listCount = ref(data.length & 0xffff)
    this.xferUnsignedShort(listCount)

    const element = ref(0)
    if (this.getXferMode() === XferMode.XFER_SAVE || this.getXferMode() === XferMode.XFER_CRC) {
      for (const it of data) {
        element.value = it
        xferElement(element)
      }
    } else if (this.getXferMode() === XferMode.XFER_LOAD) {
      // the list should be empty before we transfer more data into it
      if (data.length !== 0) throw new Error('XFER_LIST_NOT_EMPTY')

      for (let i = 0; i < listCount.value; ++i) {
        xferElement(element)
        data.push(element.value)
      }
    } else throw new Error('XFER_MODE_UNKNOWN')
  }
  xferSTLObjectIDVector(objectIDVectorData: number[]): void {
    this.xferSTL(objectIDVectorData, objectID => this.xferObjectID(objectID))
  }
  xferSTLObjectIDList(objectIDListData: number[]): void {
    this.xferSTL(objectIDListData, objectID => this.xferObjectID(objectID))
  }
  xferSTLIntList(intListData: number[] | null): void {
    if (intListData === null) return
    this.xferSTL(intListData, intData => this.xferInt(intData))
  }

  xferScienceType(science: Ref<number>): void {
    const scienceName = ref('')
    if (this.getXferMode() === XferMode.XFER_SAVE) {
      scienceName.value = G.TheScienceStore.getInternalNameForScience(science.value)
      this.xferAsciiString(scienceName)
    } else if (this.getXferMode() === XferMode.XFER_LOAD) {
      this.xferAsciiString(scienceName)
      science.value = G.TheScienceStore.getScienceFromInternalName(scienceName.value)
      if (science.value === SCIENCE_INVALID) throw new Error('XFER_UNKNOWN_STRING')
    } else if (this.getXferMode() === XferMode.XFER_CRC) {
      this.xferValue(science, XferType.Enum)
    } else throw new Error('XFER_MODE_UNKNOWN')
  }
  xferScienceVec(scienceVec: number[]): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    this.xferVersion(version, currentVersion)

    const count = ref(scienceVec.length & 0xffff)
    this.xferUnsignedShort(count)

    const science = ref(0)
    if (this.getXferMode() === XferMode.XFER_SAVE) {
      for (const it of scienceVec) {
        science.value = it
        this.xferScienceType(science)
      }
    } else if (this.getXferMode() === XferMode.XFER_LOAD) {
      // Things can give you sciences on creation. (Generals without Zero Hour throws XFER_LIST_NOT_EMPTY here.)
      scienceVec.length = 0

      for (let i = 0; i < count.value; ++i) {
        this.xferScienceType(science)
        scienceVec.push(science.value)
      }
    } else if (this.getXferMode() === XferMode.XFER_CRC) {
      for (const it of scienceVec) {
        science.value = it
        this.xferValue(science, XferType.Enum)
      }
    } else throw new Error('XFER_MODE_UNKNOWN')
  }

  /** Saved as a name, so that the numbers may change. A name that is not known leaves the value as it was. */
  xferKindOf(kindOfData: Ref<number>): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    this.xferVersion(version, currentVersion)

    if (this.getXferMode() === XferMode.XFER_SAVE) {
      const kindOfName = ref(G.KindOfMaskType.getNameFromSingleBit(kindOfData.value) ?? '')
      this.xferAsciiString(kindOfName)
    } else if (this.getXferMode() === XferMode.XFER_LOAD) {
      const kindOfName = ref('')
      this.xferAsciiString(kindOfName)

      const bit = G.KindOfMaskType.getSingleBitFromName(kindOfName.value)
      if (bit !== -1) kindOfData.value = bit
    } else if (this.getXferMode() === XferMode.XFER_CRC) {
      this.xferValue(kindOfData, XferType.Enum)
    } else throw new Error('XFER_MODE_UNKNOWN')
  }

  /** Saved as names, since the bits follow from the order of the upgrades in the INI files. */
  xferUpgradeMask(upgradeMaskData: UpgradeMaskType): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    this.xferVersion(version, currentVersion)

    if (this.getXferMode() === XferMode.XFER_SAVE) {
      const upgradeName = ref('')

      // count how many bits are set in the mask
      const count = ref(0)
      let upgradeTemplate: UpgradeTemplate | null
      for (upgradeTemplate = G.TheUpgradeCenter.firstUpgradeTemplate(); upgradeTemplate; upgradeTemplate = upgradeTemplate.friend_getNext()) {
        if (upgradeMaskData.testForAll(upgradeTemplate.getUpgradeMask())) count.value++
      }
      this.xferUnsignedShort(count)

      for (upgradeTemplate = G.TheUpgradeCenter.firstUpgradeTemplate(); upgradeTemplate; upgradeTemplate = upgradeTemplate.friend_getNext()) {
        if (upgradeMaskData.testForAll(upgradeTemplate.getUpgradeMask())) {
          upgradeName.value = upgradeTemplate.getUpgradeName()
          this.xferAsciiString(upgradeName)
        }
      }
    } else if (this.getXferMode() === XferMode.XFER_LOAD) {
      const upgradeName = ref('')

      const count = ref(0)
      this.xferUnsignedShort(count)

      upgradeMaskData.clear()

      for (let i = 0; i < count.value; ++i) {
        this.xferAsciiString(upgradeName)

        const upgradeTemplate = G.TheUpgradeCenter.findUpgrade(upgradeName.value)
        if (upgradeTemplate === null) throw new Error('XFER_UNKNOWN_STRING')

        upgradeMaskData.set_BitFlags(upgradeTemplate.getUpgradeMask())
      }
    } else if (this.getXferMode() === XferMode.XFER_CRC) {
      // The mask has 128 bits. (In Generals without Zero Hour it is an Int64: the first eight bytes.)
      const mask = new Uint8Array(16)
      for (let i = 0; i < 128; i++) if (upgradeMaskData.test(i)) mask[i >> 3]! |= 1 << (i & 7)
      this.xferImplementation(mask, 16)
    } else throw new Error('XFER_MODE_UNKNOWN')
  }

  /** See the top of this file. */
  xferUser(data: ArrayBufferView, dataSize: number): void {
    this.xferImplementation(new Uint8Array(data.buffer, data.byteOffset, dataSize), dataSize)
  }
  xferUser_Ref<T>(data: Ref<T>, type: XferType<T>): void {
    this.xferValue(data, type)
  }
  xferUser_Matrix3D(mtx: Matrix3D): void {
    const rows = [mtx.at(0), mtx.at(1), mtx.at(2)]
    rows.forEach((row, r) => MATRIX_ROW.forEach((name, c) => XferType.Real.write(row[name], 16 * r + 4 * c)))
    this.xferImplementation(bytes, 48)
    if (this.m_xferMode !== XferMode.XFER_LOAD) return
    rows.forEach((row, r) => MATRIX_ROW.forEach((name, c) => (row[name] = XferType.Real.read(16 * r + 4 * c))))
  }

  xferMatrix3D(mtx: Matrix3D): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    this.xferVersion(version, currentVersion)

    for (let r = 0; r < 3; r++) {
      const tmp = mtx.at(r)
      for (const name of MATRIX_ROW) this.xferReal(refTo(tmp, name))
    }
  }
}
const MATRIX_ROW = ['X', 'Y', 'Z', 'W'] as const

/** What fopen reaches: files by their names. The page and Node put their own store here; this one forgets. */
export const XferDisk: { files: { get(name: string): Uint8Array | undefined, set(name: string, content: Uint8Array): unknown } } = {
  files: new Map<string, Uint8Array>(),
}

/** As much of the C library's FILE as the xfers need, held in memory. */
export class XferFile {
  readonly name: string
  readonly written: boolean
  data: Uint8Array
  length: number
  position = 0

  private constructor(name: string, written: boolean, data: Uint8Array) {
    this.name = name
    this.written = written
    this.data = data
    this.length = data.length
  }

  static fopen(name: string, mode: 'rb' | 'w+b'): XferFile | null {
    if (mode === 'w+b') XferDisk.files.set(name, new Uint8Array(0))
    const data = XferDisk.files.get(name)
    return data ? new XferFile(name, mode === 'w+b', data) : null
  }
  fclose(): void {
    if (this.written) XferDisk.files.set(this.name, this.data.slice(0, this.length))
  }

  /** The number of items of `size` bytes that were read: 1 or 0. */
  fread(data: Uint8Array, size: number): number {
    if (size < 1) return 0
    if (this.position + size > this.length) {
      this.position = Math.max(this.position, this.length)
      return 0
    }
    for (let i = 0; i < size; i++) data[i] = this.data[this.position + i]!
    this.position += size
    return 1
  }
  fwrite(data: Uint8Array, size: number): number {
    if (size < 1) return 0
    const end = this.position + size
    if (end > this.data.length) {
      const larger = new Uint8Array(Math.max(2 * end, 65536))
      larger.set(this.data)
      this.data = larger
    }
    for (let i = 0; i < size; i++) this.data[this.position + i] = data[i]!
    this.position = end
    this.length = Math.max(this.length, end)
    return 1
  }
  /** False when it fails: the place would be before the file. Behind its end is allowed. */
  seek(position: number): boolean {
    if (position < 0) return false
    this.position = position
    return true
  }
}
