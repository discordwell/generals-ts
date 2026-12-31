// The player's folders for the engine in a worker, which cannot wait: FileReaderSync reads a piece of a File at once.

import type { DiskEntry, DiskFolder } from '../engine/disk.ts'
import type { GameFile } from './page/folders.ts'

/** Only a worker has it, and the types of a worker and of a page do not go together. */
declare class FileReaderSync {
  readAsArrayBuffer(blob: Blob): ArrayBuffer
}

/** The table of an archive and small files are read in pieces of a few bytes. */
const AHEAD = 1 << 16

/** A file of the player that is gone or was changed since the folder was chosen. */
export class Unreadable extends Error {
  readonly file: string
  constructor(path: string, reason: string) {
    super(`${path}: ${reason}`)
    this.file = path.slice(path.lastIndexOf('/') + 1)
  }
}

/** Fills the buffer from the place on, and returns how much was there. */
type Read = (offset: number, buffer: Uint8Array) => number

function readerOf({ path, source, size }: GameFile): Read {
  if (typeof source === 'string') {
    return (offset, buffer) => {
      const end = Math.min(offset + buffer.length, size)
      if (offset >= end) return 0
      // The part does not stand in a header, since a browser may ask first whether it can send that to another port.
      const request = new XMLHttpRequest()
      request.open('GET', `${source}?${offset}-${end}`, false)
      request.responseType = 'arraybuffer'
      try {
        request.send()
      } catch {} // The browser's own words have the address, which is a secret (tools/host/files.ts).
      if (request.status !== 200) throw new Unreadable(path, `status ${request.status}`)
      buffer.set(new Uint8Array(request.response as ArrayBuffer))
      return (request.response as ArrayBuffer).byteLength
    }
  }
  const reader = new FileReaderSync()
  return (offset, buffer) => {
    let bytes: Uint8Array
    try {
      bytes = new Uint8Array(reader.readAsArrayBuffer(source.slice(offset, offset + buffer.length)))
    } catch (error) {
      throw new Unreadable(path, String(error))
    }
    buffer.set(bytes)
    return bytes.length
  }
}

/** To ask the program on this machine takes as long as to get a megabyte from it. So the files that it has found come in blocks as large as that, and the last ones that were used stay. */
const BLOCK = 1 << 20
const BLOCKS = 32
/** By the number of the file and the place in it. */
const blocks = new Map<string, Uint8Array>()
/** Which ones the engine has asked for, until it is ready. */
const asked = new Set<string>()
/** Those of the last start, which this one gets all at once. One after the other they take three times as long. */
const early = new Map<string, Uint8Array>()
const numberOf = ({ source }: GameFile): string => (source as string).slice((source as string).lastIndexOf('/') + 1)

/** `names` is what readSoFar said at the last start. Without one it is where each start begins: the tables of the archives, and the pointers. */
export async function readBefore(files: readonly GameFile[], names: readonly string[]): Promise<void> {
  const known = new Map(files.filter(({ source }) => typeof source === 'string').map(file => [numberOf(file), file]))
  const first = (): string[] => [...known].filter(([, { path }]) => /\.(big|ani)$/i.test(path)).map(([number]) => `${number} 0`)
  await Promise.all((names.length > 0 ? names : first()).map(async name => {
    const [number, offset] = name.split(' ') as [string, string]
    const { source, size } = known.get(number) ?? { source: '', size: 0 }
    if (Number(offset) >= size) return
    const answer = await fetch(`${source as string}?${offset}-${Number(offset) + BLOCK}`)
    if (answer.ok) early.set(name, new Uint8Array(await answer.arrayBuffer()))
  })).catch(() => {}) // Then the engine asks for it again.
}
/** The engine is ready, and what it reads from now on is another thing each time. */
export function readSoFar(): string[] {
  const names = [...asked]
  asked.clear()
  early.clear()
  return names
}

function readBlocks(read: Read, file: GameFile): Read {
  const number = numberOf(file)
  const blockAt = (offset: number): Uint8Array => {
    const name = `${number} ${offset}`
    asked.add(name)
    let block = blocks.get(name) ?? early.get(name)
    if (!block) {
      block = new Uint8Array(BLOCK)
      block = block.subarray(0, read(offset, block))
    }
    blocks.delete(name)
    blocks.set(name, block) // Behind all others.
    if (blocks.size > BLOCKS) blocks.delete(blocks.keys().next().value!)
    return block
  }
  return (offset, buffer) => {
    if (buffer.length >= BLOCK) return read(offset, buffer)
    let count = 0
    while (count < buffer.length) {
      const from = (offset + count) % BLOCK
      const part = blockAt(offset + count - from).subarray(from, from + buffer.length - count)
      if (part.length === 0) break // The file ends here.
      buffer.set(part, count)
      count += part.length
    }
    return count
  }
}

/** Keeps the piece behind the last small read. */
function readAhead(read: Read): Read {
  let kept: Uint8Array | null = null
  let start = 0
  let end = 0
  return (offset, buffer) => {
    if (offset < start || offset + buffer.length > end) {
      if (buffer.length >= AHEAD) return read(offset, buffer)
      kept ??= new Uint8Array(AHEAD)
      start = offset
      end = offset + read(offset, kept)
    }
    const count = Math.min(buffer.length, end - offset)
    buffer.set(kept!.subarray(offset - start, offset - start + count))
    return count
  }
}

/** The player's folder, which also gives a piece of a file to the browser, to play or to read later. */
export interface FilesFolder extends DiskFolder {
  piece(path: string, offset: number, size: number): Blob
}

export function filesFolder(files: readonly GameFile[]): FilesFolder {
  const lists = new Map<string, DiskEntry[]>([['', []]])
  const readers = new Map<string, Read>()
  const listOf = (path: string): DiskEntry[] => {
    let list = lists.get(path)
    if (list === undefined) {
      lists.set(path, (list = []))
      const cut = path.lastIndexOf('/')
      listOf(path.slice(0, Math.max(0, cut))).push({ name: path.slice(cut + 1), isDirectory: true, size: 0, time: 0 })
    }
    return list
  }
  const byPath = new Map(files.map(file => [file.path, file]))
  for (const { path, size, time } of files) {
    const cut = path.lastIndexOf('/')
    listOf(path.slice(0, Math.max(0, cut))).push({ name: path.slice(cut + 1), isDirectory: false, size, time })
  }
  return {
    list: path => lists.get(path) ?? [],
    read(path, offset, buffer) {
      let read = readers.get(path)
      if (read === undefined) {
        const file = byPath.get(path)!
        read = readerOf(file)
        readers.set(path, (read = typeof file.source === 'string' ? readBlocks(read, file) : readAhead(read)))
      }
      return read(offset, buffer)
    },
    piece(path, offset, size) {
      const { source } = byPath.get(path)!
      if (typeof source !== 'string') return source.slice(offset, offset + size)
      const bytes = new Uint8Array(size)
      this.read(path, offset, bytes)
      return new Blob([bytes])
    },
  }
}
