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
      const request = new XMLHttpRequest()
      request.open('GET', source, false)
      request.responseType = 'arraybuffer'
      request.setRequestHeader('range', `bytes=${offset}-${Math.min(offset + buffer.length, size) - 1}`)
      request.send()
      if (request.status !== 206) throw new Error(`${source}: the server answers ${request.status}`)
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
      if (read === undefined) readers.set(path, (read = readAhead(readerOf(byPath.get(path)!))))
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
