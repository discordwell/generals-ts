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

// Translated to TypeScript and changed: chunkio.cpp and chunkio.h. The overloads for the structures of iostruct.h are called by nobody and left out.

import { readStruct, type Struct, type StructOf } from './struct.ts'

const HEADER = 8
const SUB_CHUNKS = 0x80000000

/** Stands for the C++'s FileClass: a file in memory. Reading and seeking stop at its end. */
export class MemoryFile {
  bytes: Uint8Array
  size: number
  pos = 0
  constructor(bytes: Uint8Array = new Uint8Array(0)) {
    this.bytes = bytes
    this.size = bytes.length
  }
  Read(length: number): Uint8Array {
    const from = this.pos
    this.pos = Math.min(from + length, this.size)
    return this.bytes.subarray(from, this.pos)
  }
  Write(data: Uint8Array): void {
    const end = this.pos + data.length
    if (end > this.bytes.length) {
      const larger = new Uint8Array(Math.max(end, this.bytes.length * 2, 1024))
      larger.set(this.bytes.subarray(0, this.size))
      this.bytes = larger
    }
    this.bytes.set(data, this.pos)
    this.pos = end
    this.size = Math.max(this.size, end)
  }
  /** SEEK_CUR of the C++. */
  Skip(length: number): void {
    this.pos = Math.min(this.pos + length, this.size)
  }
  contents(): Uint8Array {
    return this.bytes.subarray(0, this.size)
  }
}

export interface ChunkHeader {
  ChunkType: number
  /** The highest bit says that the chunk holds chunks and not data. */
  ChunkSize: number
}
const Get_Size = (h: ChunkHeader): number => h.ChunkSize & 0x7fffffff
const Add_Size = (h: ChunkHeader, add: number): void => {
  h.ChunkSize = ((h.ChunkSize & SUB_CHUNKS) | ((Get_Size(h) + add) & 0x7fffffff)) >>> 0
}
const bytesOf = (h: ChunkHeader): Uint8Array => new Uint8Array(new Uint32Array([h.ChunkType, h.ChunkSize]).buffer)

/** Writes a file of chunks. */
export class ChunkSaveClass {
  readonly File: MemoryFile
  private readonly PositionStack: number[] = []
  private readonly HeaderStack: ChunkHeader[] = []
  private InMicroChunk = false
  private MicroChunkPosition = 0
  private MCType = 0
  private MCSize = 0

  constructor(file: MemoryFile) {
    this.File = file
  }
  Begin_Chunk(id: number): void {
    const parent = this.HeaderStack.at(-1)
    if (parent) parent.ChunkSize = (parent.ChunkSize | SUB_CHUNKS) >>> 0
    const chunkh = { ChunkType: id, ChunkSize: 0 }
    this.PositionStack.push(this.File.pos)
    this.HeaderStack.push(chunkh)
    this.File.Write(bytesOf(chunkh))
  }
  End_Chunk(): void {
    const curpos = this.File.pos
    const chunkh = this.HeaderStack.pop()!
    this.File.pos = this.PositionStack.pop()!
    this.File.Write(bytesOf(chunkh))
    const parent = this.HeaderStack.at(-1)
    if (parent) Add_Size(parent, Get_Size(chunkh) + HEADER)
    this.File.pos = curpos
  }
  Begin_Micro_Chunk(id: number): void {
    this.MCType = id
    this.MCSize = 0
    this.MicroChunkPosition = this.File.pos
    this.Write(new Uint8Array([id, 0]))
    this.InMicroChunk = true
  }
  End_Micro_Chunk(): void {
    const curpos = this.File.pos
    this.File.pos = this.MicroChunkPosition
    this.File.Write(new Uint8Array([this.MCType, this.MCSize]))
    this.File.pos = curpos
    this.InMicroChunk = false
  }
  Write(data: Uint8Array): void {
    this.File.Write(data)
    Add_Size(this.HeaderStack.at(-1)!, data.length)
    if (this.InMicroChunk) this.MCSize = (this.MCSize + data.length) & 0xff
  }
  Cur_Chunk_Depth(): number {
    return this.HeaderStack.length
  }
}

/** Reads a file of chunks. What the C++ reports as 0 bytes read is null here. */
export class ChunkLoadClass {
  private readonly File: MemoryFile
  private StackIndex = 0
  private readonly PositionStack: number[] = []
  private readonly HeaderStack: ChunkHeader[] = []
  private InMicroChunk = false
  private MicroChunkPosition = 0
  private MCType = 0
  private MCSize = 0
  /** Not in the C++: is told of each chunk that is closed, by the ids from the outermost to it, its size, and how much of it nobody read. */
  onClose: ((ids: number[], size: number, unread: number) => void) | null = null

  constructor(file: MemoryFile) {
    this.File = file
  }
  Open_Chunk(): boolean {
    const parent = this.StackIndex - 1
    if (this.StackIndex > 0 && this.PositionStack[parent] === Get_Size(this.HeaderStack[parent]!)) return false
    const head = this.File.Read(HEADER)
    if (head.length !== HEADER) return false
    const view = new DataView(head.buffer, head.byteOffset, HEADER)
    this.HeaderStack[this.StackIndex] = { ChunkType: view.getUint32(0, true), ChunkSize: view.getUint32(4, true) }
    this.PositionStack[this.StackIndex] = 0
    this.StackIndex++
    return true
  }
  Close_Chunk(): boolean {
    const csize = Get_Size(this.HeaderStack[this.StackIndex - 1]!)
    const pos = this.PositionStack[this.StackIndex - 1]! | 0
    this.onClose?.(this.HeaderStack.slice(0, this.StackIndex).map(h => h.ChunkType), csize, csize - pos)
    if (pos < csize) this.File.Skip(csize - pos)
    this.StackIndex--
    if (this.StackIndex > 0) this.PositionStack[this.StackIndex - 1] = (this.PositionStack[this.StackIndex - 1]! + csize + HEADER) >>> 0
    return true
  }
  Cur_Chunk_ID(): number {
    return this.HeaderStack[this.StackIndex - 1]!.ChunkType
  }
  Cur_Chunk_Length(): number {
    return Get_Size(this.HeaderStack[this.StackIndex - 1]!)
  }
  Cur_Chunk_Depth(): number {
    return this.StackIndex
  }
  Contains_Chunks(): boolean {
    return this.HeaderStack[this.StackIndex - 1]!.ChunkSize >= SUB_CHUNKS
  }
  Open_Micro_Chunk(): boolean {
    const head = this.Read(2)
    if (!head) return false
    this.MCType = head[0]!
    this.MCSize = head[1]!
    this.InMicroChunk = true
    this.MicroChunkPosition = 0
    return true
  }
  Close_Micro_Chunk(): boolean {
    this.InMicroChunk = false
    const csize = this.MCSize
    const pos = this.MicroChunkPosition
    if (pos < csize) {
      this.File.Skip(csize - pos)
      if (this.StackIndex > 0) this.PositionStack[this.StackIndex - 1]! += csize - pos
    }
    return true
  }
  Cur_Micro_Chunk_ID(): number {
    return this.MCType
  }
  Cur_Micro_Chunk_Length(): number {
    return this.MCSize
  }
  /** Goes over nbytes as Read does, and says whether it could. */
  Seek(nbytes: number): boolean {
    return this.Read(nbytes) !== null
  }
  /** The bytes lie in the file itself and are not a copy. null if the chunk, the micro chunk or the file ends before. */
  Read(nbytes: number): Uint8Array | null {
    const top = this.StackIndex - 1
    if ((this.PositionStack[top]! + nbytes) >>> 0 > Get_Size(this.HeaderStack[top]!)) return null
    if (this.InMicroChunk && (this.MicroChunkPosition + nbytes) >>> 0 > this.MCSize) return null
    const buf = this.File.Read(nbytes)
    if (buf.length !== nbytes) return null
    this.PositionStack[top] = (this.PositionStack[top]! + nbytes) >>> 0
    if (this.InMicroChunk) this.MicroChunkPosition += nbytes
    return buf
  }
  /** `cload.Read(&header, sizeof(header))` of the C++. */
  Read_Struct<S extends Struct>(s: S): StructOf<S> | null {
    const bytes = this.Read(s.size)
    return bytes && readStruct(s, bytes)
  }
}
