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

// Translated to TypeScript and changed: DataChunk.h, DataChunk.cpp and MapReaderWriterInfo.h.
// The destructors that only free memory are left out. DataChunkOutput writes in its destructor, so its destroy() has to be called.

import { CompressionManager, LARGEST_UNPACKED } from '../formats/compression.ts'
import { text } from '../formats/struct.ts'
import { giveBack } from './giveback.ts'
import { Dict } from './dict.ts'
import { Dict_DataType, type NameKeyType } from './enums.ts'
import { G } from './globals.ts'
import { type Ref, ref } from './ref.ts'

const File = { READ: 0x00000001, BINARY: 0x00000040 } as const

export const K_HEIGHT_MAP_VERSION_1 = 1 // Height map cell = 5.0
export const K_HEIGHT_MAP_VERSION_3 = 3 // Added m_borderSize
export const K_HEIGHT_MAP_VERSION_4 = 4 // Major rev. See comments at bottom of file.
export const K_BLEND_TILE_VERSION_1 = 1 // Height map cell = 5.0
export const K_BLEND_TILE_VERSION_3 = 3 // Added long diagonal blends.
export const K_BLEND_TILE_VERSION_4 = 4 // Added custom edge blends.
export const K_BLEND_TILE_VERSION_5 = 5 // Added custom cliff u/v coordinates.
export const K_BLEND_TILE_VERSION_6 = 6 // Added extra blend layer for 3 textures in cell.
export const K_BLEND_TILE_VERSION_7 = 7 // Added flag for painting passable/impassable to cells.
export const K_OBJECTS_VERSION_2 = 2 // includes dict
export const K_TRIGGERS_VERSION_1 = 1
export const K_TRIGGERS_VERSION_2 = 2 // Added m_isWaterArea
export const K_TRIGGERS_VERSION_3 = 3 // Added m_isRiver & m_riverStart
export const K_TRIGGERS_VERSION_4 = 4 // Added layer name.
export const K_LIGHTING_VERSION_2 = 2 // Added 2 additional global lights for objects.
export const K_LIGHTING_VERSION_3 = 3 // Added 2 additional global lights for terrain.

export interface OutputStream {
  write(pData: Uint8Array, numBytes: number): number
}

export interface InputStream {
  read(pData: Uint8Array, numBytes: number): number
}

export interface ChunkInputStream extends InputStream {
  tell(): number
  absoluteSeek(pos: number): boolean
  eof(): boolean
  bytesLeft(): number
}

function isSame(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}

/** A map of so many bytes stays for whoever plays it once more. */
const KEPT = 8 << 20

/** A whole file in memory, unpacked if it was packed. */
export class CachedFileInputStream implements ChunkInputStream {
  /** Not in the C++: what was unpacked last. While a map is loaded its file is opened three times, and whoever plays once more often stays with it. Nobody writes into it. */
  static last: { packed: Uint8Array; unpacked: Uint8Array } | null = null
  /** Once the game runs. The largest maps have 40 MB unpacked, and a fifth of a second unpacks them again. */
  static forgetLarge(): void {
    if (!this.last || this.last.unpacked.length <= KEPT) return
    for (const { buffer } of Object.values(this.last)) giveBack(buffer)
    this.last = null
  }
  m_size = 0
  m_buffer: Uint8Array | null = null
  m_pos = 0

  /** Returns true if open succeeded. */
  open(path: string): boolean {
    let file = G.TheFileSystem!.openFile(path, File.READ | File.BINARY)
    this.m_size = 0

    if (file) {
      this.m_size = file.size()
      if (this.m_size) {
        this.m_buffer = file.readEntireAndClose()
        file = null
      }
      this.m_pos = 0
    }

    if (this.m_buffer && CompressionManager.isDataCompressed(this.m_buffer, this.m_size)) {
      const packed = this.m_buffer, { last } = CachedFileInputStream
      if (last && isSame(last.packed, packed)) {
        this.m_buffer = last.unpacked
        this.m_size = last.unpacked.length
        return this.m_size !== 0
      }
      const uncompLen = CompressionManager.getUncompressedSize(this.m_buffer, this.m_size)
      const uncompBuffer = new Uint8Array(uncompLen >= 0 && uncompLen <= LARGEST_UNPACKED ? uncompLen : 0)
      const actualLen = CompressionManager.decompressData(this.m_buffer, this.m_size, uncompBuffer, uncompBuffer.length)
      // decompression failed.  Maybe we invalidly thought it was compressed?
      if (actualLen === uncompLen) {
        this.m_buffer = uncompBuffer
        this.m_size = uncompLen
        CachedFileInputStream.last = { packed, unpacked: uncompBuffer }
      }
    }

    if (file) file.close()
    return this.m_size !== 0
  }

  close(): void {
    this.m_buffer = null
    this.m_pos = 0
    this.m_size = 0
  }

  read(pData: Uint8Array, numBytes: number): number {
    if (this.m_buffer) {
      if (numBytes + this.m_pos > this.m_size) numBytes = this.m_size - this.m_pos
      if (numBytes > 64) pData.set(this.m_buffer.subarray(this.m_pos, this.m_pos + numBytes))
      else for (let i = 0; i < numBytes; i++) pData[i] = this.m_buffer[this.m_pos + i]!
      this.m_pos += numBytes
      return numBytes
    }
    return 0
  }

  tell(): number {
    return this.m_pos
  }

  absoluteSeek(pos: number): boolean {
    if (pos > this.m_size) pos = this.m_size
    this.m_pos = pos
    return true
  }

  eof(): boolean {
    return this.m_size === this.m_pos
  }

  bytesLeft(): number {
    return this.m_size - this.m_pos
  }

  rewind(): void {
    this.m_pos = 0
  }
}

// ----------------------------------------------------------- numbers and strings as bytes, little-endian

const bytes = new Uint8Array(4)
const view = new DataView(bytes.buffer)

function writeUnsignedInt(out: OutputStream, value: number): void {
  view.setUint32(0, value, true)
  out.write(bytes, 4)
}

function writeUnsignedShort(out: OutputStream, value: number): void {
  view.setUint16(0, value, true)
  out.write(bytes, 2)
}

function writeUnsignedByte(out: OutputStream, value: number): void {
  bytes[0] = value
  out.write(bytes, 1)
}

/** What lies past the end of the file reads as zero. The C++ leaves there what was in memory. */
function readBytes(file: InputStream, numBytes: number): void {
  view.setUint32(0, 0)
  file.read(bytes, numBytes)
}

function writeChars(out: OutputStream, s: string, len: number): void {
  const chars = new Uint8Array(len)
  for (let i = 0; i < len; i++) chars[i] = s.charCodeAt(i)
  out.write(chars, len)
}

/** As long as readUnsignedShort can say */
const letters = new Uint8Array(1 << 16)
/** Strings that were read lately, by a checksum: maps and scripts have the same few thousand words again and again. */
const words: string[] = new Array<string>(1 << 13).fill('')
/** The strings of the C++ end at their first zero. */
function readChars(file: InputStream, len: number): string {
  const chars = len <= letters.length ? letters : new Uint8Array(len)
  const count = Math.max(0, file.read(chars, len))
  let end = 0, sum = 0
  for (; end < count && chars[end] !== 0; end++) sum = (Math.imul(sum, 31) + chars[end]!) | 0
  const at = (sum ^ sum >>> 13) & words.length - 1, known = words[at]!
  let same = known.length === end ? 0 : -1
  while (same >= 0 && same < end) same = known.charCodeAt(same) === chars[same] ? same + 1 : -1
  return same === end ? known : (words[at] = text(chars.subarray(0, end)))
}

// ----------------------------------------------------------- table of contents

export class Mapping {
  next: Mapping | null = null
  name = ''
  id = 0
}

export class OutputChunk {
  next: OutputChunk | null = null
  id = 0 // chunk symbol type from table of contents
  filepos = 0 // position of file at start of data offset
}

export class InputChunk {
  next: InputChunk | null = null
  id = 0 // chunk symbol type from table of contents
  version = 0 // version of data
  chunkStart = 0 // tell position of the start of chunk data (past header).
  dataSize = 0 // total data size of chunk
  dataLeft = 0 // data left to read in this chunk
}

export class DataChunkTableOfContents {
  m_list: Mapping | null = null
  m_listLength = 0
  m_nextID = 1 // simple ID allocator
  m_headerOpened = false
  /** Not in the C++, which goes through the list for each chunk and each property. Of several the last one counts, as there. */
  readonly #byName = new Map<string, Mapping>()
  readonly #byID = new Map<number, Mapping>()

  /** prepend to list */
  #prepend(m: Mapping): void {
    m.next = this.m_list
    this.m_list = m
    this.m_listLength++
    this.#byName.set(m.name, m)
    this.#byID.set(m.id, m)
  }

  /** return mapping data */
  findMapping(name: string): Mapping | null {
    return this.#byName.get(name) ?? null
  }

  /** convert integer identifier to name */
  getName(id: number): string {
    return this.#byID.get(id)?.name ?? ''
  }

  /** create new ID for given name or return existing mapping */
  allocateID(name: string): number {
    let m = this.findMapping(name)
    if (m) return m.id

    m = new Mapping()
    m.id = this.m_nextID++
    m.name = name
    this.#prepend(m)
    return m.id
  }

  isOpenedForRead(): boolean {
    return this.m_headerOpened
  }

  write(s: OutputStream): void {
    writeChars(s, 'CkMp', 4) // Chunky height map. jba.

    // output number of elements in the table
    writeUnsignedInt(s, this.m_listLength)

    // output symbol table
    for (let m = this.m_list; m; m = m.next) {
      const len = m.name.length & 0xff
      writeUnsignedByte(s, len)
      writeChars(s, m.name, len)
      writeUnsignedInt(s, m.id)
    }
  }

  /** Append symbols to table */
  read(s: ChunkInputStream): void {
    let maxID = 0

    if (readChars(s, 4) !== 'CkMp') return // Don't throw, may happen with legacy files.

    // get number of symbols in table
    readBytes(s, 4)
    const count = view.getInt32(0, true)

    for (let i = 0; i < count && !s.eof(); i++) { // Behind the end there are only zeros, and none of them names anything.
      const m = new Mapping()

      readBytes(s, 1)
      const len = bytes[0]!
      if (len > 0) m.name = readChars(s, len)

      readBytes(s, 4)
      m.id = view.getUint32(0, true)
      this.#prepend(m)

      // track max ID used
      if (m.id > maxID) maxID = m.id
    }
    this.m_headerOpened = count > 0 && !s.eof()

    // adjust next ID so no ID's are reused
    this.m_nextID = Math.max(this.m_nextID, (maxID + 1) >>> 0)
  }
}

// ----------------------------------------------------------- DataChunkOutput

/** Stands in for the temporary file in the player's folder. */
class TemporaryFile implements OutputStream {
  buffer = new Uint8Array(4096)
  length = 0
  pos = 0

  write(pData: Uint8Array, numBytes: number): number {
    const end = this.pos + numBytes
    if (end > this.buffer.length) {
      const larger = new Uint8Array(Math.max(end, this.buffer.length * 2))
      larger.set(this.buffer)
      this.buffer = larger
    }
    for (let i = 0; i < numBytes; i++) this.buffer[this.pos + i] = pData[i]!
    this.pos = end
    if (end > this.length) this.length = end
    return numBytes
  }
}

/** Data is kept back until destroy(). Then the table of contents is written and the data after it. */
export class DataChunkOutput {
  declare m_pOut: OutputStream // The actual output stream.
  m_tmp_file = new TemporaryFile()
  m_contents = new DataChunkTableOfContents() // table of contents of data chunk types
  m_chunkStack: OutputChunk | null = null // current stack of open data chunks

  constructor(pOut: OutputStream) {
    this.m_pOut = pOut
  }

  destroy(): void {
    // store the table of m_contents
    this.m_contents.write(this.m_pOut)

    // append the temp m_tmp_file m_contents
    this.m_pOut.write(this.m_tmp_file.buffer, this.m_tmp_file.length)
  }

  openDataChunk(name: string, ver: number): void {
    // allocate (or get existing) ID from the table of m_contents
    const id = this.m_contents.allocateID(name)

    // allocate a new chunk and place it on top of the chunk stack
    const c = new OutputChunk()
    c.next = this.m_chunkStack
    this.m_chunkStack = c
    this.m_chunkStack.id = id

    // store the chunk ID
    writeUnsignedInt(this.m_tmp_file, id)

    // store the chunk version number
    writeUnsignedShort(this.m_tmp_file, ver)

    // remember this m_tmp_file position so we can write the real data size later
    c.filepos = this.m_tmp_file.pos

    // store a placeholder for the data size
    writeUnsignedInt(this.m_tmp_file, 0xffff)
  }

  closeDataChunk(): void {
    if (this.m_chunkStack === null) return

    // remember where we are
    const here = this.m_tmp_file.pos

    // rewind to store the data size
    this.m_tmp_file.pos = this.m_chunkStack.filepos

    // compute data size (not including the actual data size itself)
    writeUnsignedInt(this.m_tmp_file, here - this.m_chunkStack.filepos - 4)

    // go back to where we were
    this.m_tmp_file.pos = here

    // pop the chunk off the stack
    this.m_chunkStack = this.m_chunkStack.next
  }

  writeReal(r: number): void {
    view.setFloat32(0, r, true)
    this.m_tmp_file.write(bytes, 4)
  }

  writeInt(i: number): void {
    writeUnsignedInt(this.m_tmp_file, i)
  }

  writeByte(b: number): void {
    writeUnsignedByte(this.m_tmp_file, b)
  }

  writeArrayOfBytes(ptr: Uint8Array, len: number): void {
    this.m_tmp_file.write(ptr, len)
  }

  writeAsciiString(theString: string): void {
    const len = theString.length & 0xffff
    writeUnsignedShort(this.m_tmp_file, len)
    writeChars(this.m_tmp_file, theString, len)
  }

  writeUnicodeString(theString: string): void {
    const len = theString.length & 0xffff
    writeUnsignedShort(this.m_tmp_file, len)
    for (let i = 0; i < len; i++) writeUnsignedShort(this.m_tmp_file, theString.charCodeAt(i))
  }

  writeNameKey(key: NameKeyType): void {
    const kname = G.TheNameKeyGenerator!.keyToName(key)
    let keyAndType = this.m_contents.allocateID(kname)
    keyAndType <<= 8
    keyAndType |= Dict_DataType.DICT_ASCIISTRING & 0xff
    this.writeInt(keyAndType)
  }

  writeDict(d: Dict): void {
    const len = d.getPairCount() & 0xffff
    writeUnsignedShort(this.m_tmp_file, len)
    for (let i = 0; i < len; i++) {
      const k = d.getNthKey(i)
      const kname = G.TheNameKeyGenerator!.keyToName(k)

      let keyAndType = this.m_contents.allocateID(kname)
      keyAndType <<= 8
      const t = d.getNthType(i)
      keyAndType |= t & 0xff
      this.writeInt(keyAndType)

      switch (t) {
        case Dict_DataType.DICT_BOOL:
          this.writeByte(d.getNthBool(i) ? 1 : 0)
          break
        case Dict_DataType.DICT_INT:
          this.writeInt(d.getNthInt(i))
          break
        case Dict_DataType.DICT_REAL:
          this.writeReal(d.getNthReal(i))
          break
        case Dict_DataType.DICT_ASCIISTRING:
          this.writeAsciiString(d.getNthAsciiString(i))
          break
        case Dict_DataType.DICT_UNICODESTRING:
          this.writeUnicodeString(d.getNthUnicodeString(i))
          break
      }
    }
  }
}

// ----------------------------------------------------------- DataChunkInput

export class DataChunkInfo {
  label = ''
  parentLabel = ''
  version = 0
  dataSize = 0
}

export type DataChunkParserPtr = (file: DataChunkInput, info: DataChunkInfo, userData: unknown) => boolean

export class UserParser {
  next: UserParser | null = null
  declare parser: DataChunkParserPtr // the user parsing function
  label = '' // the data chunk label to match
  parentLabel = '' // the parent chunk's label (the scope)
  userData: unknown = null // user data pointer

  constructor(parser: DataChunkParserPtr) {
    this.parser = parser
  }
}

/** Ours has 37,000 at most, a thing of the map in each. */
const MOST_CHUNKS = 1 << 19

/** The header of a chunk has 10 bytes. The C++ counts 4 and so goes on into the 4 to 9 bytes that may be left over in a chunk. */
const CHUNK_HEADER_BYTES = 4

export class DataChunkInput {
  declare m_file: ChunkInputStream // input file stream
  m_contents = new DataChunkTableOfContents() // table of contents of data chunk types
  declare m_fileposOfFirstChunk: number // seek position of first data chunk
  m_parserList: UserParser | null = null // list of all registered parsers for this input stream
  m_chunkStack: InputChunk | null = null // current stack of open data chunks

  /**
   * user parse routines can use this to allow one chunk to create an object, and a subsequent chunk to parse values into that object.
   * However, the second chunk parser could also create and parse an object of its own if this pointer is NULL.
   * The parser of the base class should NULL this pointer.
   */
  m_currentObject: unknown = null
  m_userData: unknown = null // user data hook
  #opened = 0

  constructor(pStream: ChunkInputStream) {
    this.m_file = pStream

    // read table of m_contents
    this.m_contents.read(this.m_file)

    // store location of first data chunk
    this.m_fileposOfFirstChunk = this.m_file.tell()
  }

  /** register a parser function for data chunks with labels matching "label", whose parent chunks labels match "parentLabel" ('' for global scope) */
  registerParser(label: string, parentLabel: string, parser: DataChunkParserPtr, userData: unknown = null): void {
    // Not in the C++: whoever registers his parser in each chunk of a kind anew finds it there.
    let known = this.m_parserList
    while (known && (known.label !== label || known.parentLabel !== parentLabel)) known = known.next
    if (known?.parser === parser) return

    const p = new UserParser(parser)
    p.label = label
    p.parentLabel = parentLabel
    p.userData = userData

    // prepend parser to parser list
    p.next = this.m_parserList
    this.m_parserList = p
  }

  /**
   * parse the chunk stream using registered parsers
   * it is assumed that the file position is at the start of a data chunk (it can be inside a parent chunk) when parse is called.
   * The parsers get the `userData` of this call. The one that they were registered with is never read.
   * `most`: not in the C++. So many chunks may lie here, for a parser who goes through all that it has for each new one.
   */
  parse(userData: unknown = null, most = MOST_CHUNKS): boolean {
    let parentLabel = ''
    const ver = ref(0)
    const info = new DataChunkInfo()

    // If the header wasn't a chunk table of contents, we can't parse.
    if (!this.m_contents.isOpenedForRead()) return false

    // if we are inside a data chunk right now, get its name
    if (this.m_chunkStack) parentLabel = this.m_contents.getName(this.m_chunkStack.id)

    while (this.atEndOfFile() === false) {
      if (this.m_chunkStack) { // If we are parsing chunks in a chunk, check current length.
        if (this.m_chunkStack.dataLeft < CHUNK_HEADER_BYTES) break
      }
      if (most-- === 0) throw new Error('ERROR_CORRUPT_FILE_FORMAT')
      // open the chunk
      const label = this.openDataChunk(ver)
      if (this.atEndOfFile()) break // FILE * returns eof after you read past end of file, so check. An empty chunk at the very end is lost here.

      // find a registered parser for this chunk
      for (let parser = this.m_parserList; parser; parser = parser.next) {
        // chunk labels must match, and the parent name (scope)
        if (parser.label === label && parentLabel === parser.parentLabel) {
          // m_tmp_file out the chunk info and call the user parser
          info.label = label
          info.parentLabel = parentLabel
          info.version = ver.value
          info.dataSize = this.getChunkDataSize() | 0

          if (parser.parser(this, info, userData) === false) return false
          break
        }
      }

      // close chunk (and skip to end if need be)
      this.closeDataChunk()
    }

    return true
  }

  /** clear the stack */
  clearChunkStack(): void {
    this.m_chunkStack = null
  }

  /** reset the stream to just-opened state - ready to parse the first chunk */
  reset(): void {
    this.clearChunkStack()
    this.#opened = 0
    this.m_file.absoluteSeek(this.m_fileposOfFirstChunk)
  }

  /** Checks if the file has our initial tag word. */
  isValidFileType(): boolean {
    return this.m_contents.isOpenedForRead()
  }

  openDataChunk(ver: Ref<number>): string {
    if (++this.#opened > MOST_CHUNKS) throw new Error('ERROR_CORRUPT_FILE_FORMAT')
    // allocate a new chunk and place it on top of the chunk stack
    const c = new InputChunk()
    // read the chunk ID
    readBytes(this.m_file, 4)
    c.id = view.getUint32(0, true)
    this.decrementDataLeft(4)

    // read the chunk version number
    readBytes(this.m_file, 2)
    c.version = view.getUint16(0, true)
    this.decrementDataLeft(2)

    // read the chunk data size
    readBytes(this.m_file, 4)
    c.dataSize = view.getInt32(0, true)
    this.decrementDataLeft(4)

    // all of the data remains to be read
    c.dataLeft = c.dataSize
    c.chunkStart = this.m_file.tell()

    ver.value = c.version

    c.next = this.m_chunkStack
    this.m_chunkStack = c
    if (this.atEndOfFile()) return ''
    return this.m_contents.getName(c.id)
  }

  /** close chunk and move to start of next chunk */
  closeDataChunk(): void {
    if (this.m_chunkStack === null) return

    if (this.m_chunkStack.dataLeft > 0) {
      // skip past the remainder of this chunk
      this.m_file.absoluteSeek(this.m_file.tell() + this.m_chunkStack.dataLeft)
      this.decrementDataLeft(this.m_chunkStack.dataLeft)
    }

    // pop the chunk off the stack
    this.m_chunkStack = this.m_chunkStack.next
  }

  atEndOfFile(): boolean {
    return this.m_file.eof()
  }

  /** Not in the C++: of the whole file. No count of things that follow can be right when there is no room for them. */
  bytesLeft(): number {
    return this.m_file.bytesLeft()
  }

  /** return label of current data chunk */
  getChunkLabel(): string {
    if (this.m_chunkStack === null) return ''
    return this.m_contents.getName(this.m_chunkStack.id)
  }

  /** return version of current data chunk */
  getChunkVersion(): number {
    if (this.m_chunkStack === null) return 0
    return this.m_chunkStack.version
  }

  /** return size of data stored in this chunk */
  getChunkDataSize(): number {
    if (this.m_chunkStack === null) return 0
    return this.m_chunkStack.dataSize >>> 0
  }

  /** return size of data left to read in this chunk */
  getChunkDataSizeLeft(): number {
    if (this.m_chunkStack === null) return 0
    return this.m_chunkStack.dataLeft >>> 0
  }

  /** return true if all data has been read from this chunk */
  atEndOfChunk(): boolean {
    if (this.m_chunkStack) return this.m_chunkStack.dataLeft <= 0
    return true
  }

  /** since data read from a chunk is also read from all parent chunks, traverse the chunk stack and decrement the data left for each */
  decrementDataLeft(size: number): void {
    for (let c = this.m_chunkStack; c; c = c.next) c.dataLeft = (c.dataLeft - size) | 0
  }

  readReal(): number {
    readBytes(this.m_file, 4)
    this.decrementDataLeft(4)
    return view.getFloat32(0, true)
  }

  readInt(): number {
    readBytes(this.m_file, 4)
    this.decrementDataLeft(4)
    return view.getInt32(0, true)
  }

  readByte(): number {
    readBytes(this.m_file, 1)
    this.decrementDataLeft(1)
    return view.getInt8(0)
  }

  readArrayOfBytes(ptr: Uint8Array, len: number): void {
    this.m_file.read(ptr, len)
    this.decrementDataLeft(len)
  }

  readNameKey(): NameKeyType {
    const keyAndType = this.readInt()
    const kname = this.m_contents.getName((keyAndType >> 8) >>> 0)
    return G.TheNameKeyGenerator!.nameToKey(kname)
  }

  readDict(): Dict {
    const len = this.readUnsignedShort()

    const d = new Dict(len)

    for (let i = 0; i < len; i++) {
      const keyAndType = this.readInt()
      const t = keyAndType & 0xff

      const kname = this.m_contents.getName((keyAndType >> 8) >>> 0)
      const k = G.TheNameKeyGenerator!.nameToKey(kname)

      switch (t) {
        case Dict_DataType.DICT_BOOL:
          d.setBool(k, this.readByte() ? true : false)
          break
        case Dict_DataType.DICT_INT:
          d.setInt(k, this.readInt())
          break
        case Dict_DataType.DICT_REAL:
          d.setReal(k, this.readReal())
          break
        case Dict_DataType.DICT_ASCIISTRING:
          d.setAsciiString(k, this.readAsciiString())
          break
        case Dict_DataType.DICT_UNICODESTRING:
          d.setUnicodeString(k, this.readUnicodeString())
          break
        default:
          throw new Error('ERROR_CORRUPT_FILE_FORMAT')
      }
    }

    return d
  }

  readAsciiString(): string {
    const len = this.readUnsignedShort()
    if (len === 0) return ''
    const theString = readChars(this.m_file, len)
    this.decrementDataLeft(len)
    return theString
  }

  readUnicodeString(): string {
    const len = this.readUnsignedShort()
    if (len === 0) return ''
    const str = new Uint8Array(len * 2)
    this.m_file.read(str, len * 2)
    this.decrementDataLeft(len * 2)
    let theString = ''
    for (let i = 0; i < len * 2; i += 2) {
      const c = str[i]! | (str[i + 1]! << 8)
      if (c === 0) break
      theString += String.fromCharCode(c)
    }
    return theString
  }

  /** The length that comes before a string or a Dict. */
  private readUnsignedShort(): number {
    readBytes(this.m_file, 2)
    this.decrementDataLeft(2)
    return view.getUint16(0, true)
  }
}
