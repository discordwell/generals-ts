// The player's folders for the engine in a worker, which cannot wait: FileReaderSync reads a piece of a File at once.

import type { DiskEntry, DiskFolder, DiskPiece } from '../engine/disk.ts'
import { giveBack } from '../engine/giveback.ts'
import type { GameFile } from './page/folders.ts'
import { waitsForReads } from './waits.ts'

/** Only a worker has it, and the types of a worker and of a page do not go together. */
declare class FileReaderSync {
  readAsArrayBuffer(blob: Blob): ArrayBuffer
}

/** At once. */
const readNow = (blob: Blob): Uint8Array<ArrayBuffer> => waitsForReads()?.read(blob) ?? new Uint8Array(new FileReaderSync().readAsArrayBuffer(blob))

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

/**
 * Whoever hosts plays with files that the program hands him which also has the rooms. When it ends while he is among others, both are there again as soon as it has started again (tools/host/files.ts), and until
 * then no clock runs.
 */
export const program = { comesBack: (): boolean => false, onWait: (_is: boolean): void => {} }
const COMES_BACK = 3 * 60_000
function rest(milliseconds: number): void {
  if (globalThis.crossOriginIsolated) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, milliseconds)
  else for (const end = performance.now() + milliseconds; performance.now() < end;);
}

/** Fills the buffer from the place on, and returns how much was there. */
type Read = (offset: number, buffer: Uint8Array) => number

/** Asks the program on this machine for parts of a file, one behind the other: `10-20,50-70` */
function ask(path: string, source: string, parts: string): Uint8Array {
  // They do not stand in a header, since a browser may ask first whether it can send that to another port.
  const send = (): { status: number; response: Uint8Array } => {
    const address = `${source}?${parts}`
    try {
      const other = waitsForReads()?.get(address)
      if (other) return { status: other.status, response: other.bytes }
    } catch {} // That worker answers no more, and nobody asks it again.
    const request = new XMLHttpRequest()
    request.open('GET', address, false)
    request.responseType = 'arraybuffer'
    try {
      request.send()
    } catch {} // The browser's own words have the address, which is a secret (tools/host/files.ts).
    return { status: request.status, response: new Uint8Array(request.status === 0 ? new ArrayBuffer(0) : request.response as ArrayBuffer) }
  }
  let request = send()
  if (request.status === 0 && program.comesBack()) {
    for (const begun = performance.now(); request.status === 0 && performance.now() - begun < COMES_BACK; request = send()) {
      program.onWait(true)
      rest(500)
    }
    program.onWait(false)
  }
  if (request.status !== 200) throw new Unreadable(path, `status ${request.status}`)
  return request.response
}

/** From an answer that nobody else has. How many bytes there were. */
function moved(bytes: Uint8Array, buffer: Uint8Array): number {
  const { length } = bytes
  buffer.set(bytes)
  giveBack(bytes.buffer)
  return length
}

function readerOf({ path, source, size }: GameFile): Read {
  if (typeof source === 'string') {
    return (offset, buffer) => {
      const end = Math.min(offset + buffer.length, size)
      if (offset >= end) return 0
      return moved(ask(path, source, `${offset}-${end}`), buffer)
    }
  }
  return (offset, buffer) => {
    let bytes: Uint8Array
    try {
      bytes = readNow(source.slice(offset, offset + buffer.length))
    } catch (error) {
      throw new Unreadable(path, String(error))
    }
    return moved(bytes, buffer)
  }
}

/**
 * To ask the program on this machine takes as long as to get a megabyte from it. So the files that it has found come in blocks as large as that while the engine starts, and the last ones that were used stay. What is read later lies here
 * and there, and most of it comes with one question for many (`expect`): then a large block is mostly thrown away again. In the first minute of a game they were 1.8 GB, which a browser lets lie until it has the time to look for them.
 */
const BLOCK = { start: 1 << 20, later: 1 << 17 }
const BLOCKS = 32
/** A thread of the engine in Rust reads the rules once for each game, what it needs of them with one question, and has no start. */
let wide = BLOCK.later
/** By the number of the file and the place in it. */
const blocks = new Map<string, Uint8Array>()
/** Which ones the engine has asked for, until it is ready. */
const asked = new Set<string>()
/** Those of the last start, which this one gets all at once. One after the other they take three times as long. */
const early = new Map<string, Uint8Array>()
const numberOf = ({ source }: GameFile): string => (source as string).slice((source as string).lastIndexOf('/') + 1)

/** `names` is what readSoFar said at the last start. Without one it is where each start begins: the tables of the archives, and the pointers. */
export async function readBefore(files: readonly GameFile[], names: readonly string[]): Promise<void> {
  wide = BLOCK.start
  const known = new Map(files.filter(({ source }) => typeof source === 'string').map(file => [numberOf(file), file]))
  const first = (): string[] => [...known].filter(([, { path }]) => /\.(big|ani)$/i.test(path)).map(([number]) => `${number} 0`)
  await Promise.all((names.length > 0 ? names : first()).map(async name => {
    const [number, offset] = name.split(' ') as [string, string]
    const { source, size } = known.get(number) ?? { source: '', size: 0 }
    if (Number(offset) >= size) return
    const answer = await fetch(`${source as string}?${offset}-${Number(offset) + BLOCK.start}`)
    if (answer.ok) early.set(name, new Uint8Array(await answer.arrayBuffer()))
  })).catch(() => {}) // Then the engine asks for it again.
}
/** The engine is ready, and what it reads from now on is another thing each time. */
export function readSoFar(): string[] {
  const names = [...asked]
  asked.clear()
  for (const all of [early, blocks]) {
    for (const { buffer } of all.values()) giveBack(buffer)
    all.clear()
  }
  wide = BLOCK.later
  return names
}

function readBlocks(read: Read, file: GameFile): Read {
  const number = numberOf(file), { path, source, size } = file
  const blockAt = (offset: number): Uint8Array => {
    const name = `${number} ${offset}`
    if (wide === BLOCK.start) asked.add(name)
    const block = blocks.get(name) ?? early.get(name) ?? (offset < size ? ask(path, source as string, `${offset}-${Math.min(offset + wide, size)}`) : new Uint8Array(0))
    blocks.delete(name)
    blocks.set(name, block) // Behind all others.
    if (blocks.size > BLOCKS) {
      const [oldest, { buffer }] = blocks.entries().next().value!
      blocks.delete(oldest)
      if (!early.has(oldest)) giveBack(buffer)
    }
    return block
  }
  return (offset, buffer) => {
    if (buffer.length >= wide) return read(offset, buffer)
    let count = 0
    while (count < buffer.length) {
      const from = (offset + count) % wide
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

interface Part {
  from: number
  to: number
}
/** So much that nobody has asked for is read along rather than begin a new part. */
const GAP = 1 << 14
/** In the order of the file, each byte once */
function partsOf(pieces: readonly DiskPiece[], size: number): Part[] {
  const parts: Part[] = []
  for (const { offset, size: length } of pieces.toSorted((a, b) => a.offset - b.offset)) {
    const last = parts.at(-1), to = Math.min(offset + length, size)
    if (last && offset <= last.to + GAP) last.to = Math.max(last.to, to)
    else if (offset < to) parts.push({ from: offset, to })
  }
  return parts
}
/** More parts would make an address longer than a server takes. */
const PARTS = 300

/** What was read of each file */
type Parts = Map<string, { from: number; bytes: Uint8Array }[]>
const letGo = (parts: Parts): void => { for (const list of parts.values()) for (const { bytes } of list) giveBack(bytes.buffer) }

/** What is read next, from all files at once: the program on this machine sends many parts of a file with one answer, and a browser reads many parts of files as one Blob. */
function readParts(wanted: readonly { file: GameFile; parts: Part[] }[]): Parts {
  const read: Parts = new Map(wanted.map(({ file }) => [file.path, []]))
  const share = (bytes: Uint8Array, list: readonly { path: string; part: Part }[]): void => {
    let at = 0
    for (const { path, part: { from, to } } of list) read.get(path)!.push({ from, bytes: bytes.subarray(at, (at += to - from)) })
  }
  const blobs: { path: string; part: Part; blob: Blob }[] = []
  for (const { file: { path, source }, parts } of wanted) {
    if (typeof source !== 'string') blobs.push(...parts.map(part => ({ path, part, blob: source.slice(part.from, part.to) })))
    else for (let i = 0; i < parts.length; i += PARTS) {
      const some = parts.slice(i, i + PARTS)
      share(ask(path, source, some.map(({ from, to }) => `${from}-${to}`).join()), some.map(part => ({ path, part })))
    }
  }
  if (blobs.length > 0) share(readNow(new Blob(blobs.map(({ blob }) => blob))), blobs)
  return read
}

/** The player's folder, which also gives a piece of a file to the browser, to play or to read later. */
export interface FilesFolder extends DiskFolder {
  piece(path: string, offset: number, size: number): Blob
}

/** Which pieces of the files of a folder each of the last maps has read: from and to, one after the other. */
export type Notes = Record<string, Record<string, number[]>>
const MAPS = 20
const MOST_NOTED = 1 << 26
const piecesOf = (notes: Notes[string] = {}): DiskPiece[] =>
  Object.entries(notes).flatMap(([path, parts]) => Array.from({ length: parts.length / 2 }, (_, i) => ({ path, offset: parts[2 * i]!, size: parts[2 * i + 1]! - parts[2 * i]! })))

/** With `notes` of earlier games a map that was loaded before comes from the disk together. `keep` gets the new ones. A piece that is no longer of use costs a little time, and what is missing is read when it is asked for. */
export function filesFolder(files: readonly GameFile[], notes: Notes = {}, keep: (notes: Notes) => void = () => {}): FilesFolder {
  const lists = new Map<string, DiskEntry[]>([['', []]])
  const readers = new Map<string, Read>()
  let expected: Parts = new Map()
  /** What the map that is loaded now has read the last time, and what it reads beside what is expected */
  let again: Parts = new Map()
  let now: DiskPiece[] = []
  let loaded: string | null = null
  const readAll = (pieces: readonly DiskPiece[]): Parts => {
    const ofEach = new Map<string, DiskPiece[]>()
    for (const piece of pieces) {
      const list = ofEach.get(piece.path)
      if (list) list.push(piece)
      else if (byPath.has(piece.path)) ofEach.set(piece.path, [piece])
    }
    try {
      return readParts([...ofEach].map(([path, pieces]) => ({ file: byPath.get(path)!, parts: partsOf(pieces, byPath.get(path)!.size) })))
    } catch {
      return new Map() // Then each is read by itself, and whoever cannot be read is named.
    }
  }
  const take = (from: Parts, path: string, offset: number, buffer: Uint8Array): boolean => {
    const part = from.get(path)?.findLast(({ from }) => from <= offset)
    if (!part || offset + buffer.length > part.from + part.bytes.length) return false
    buffer.set(part.bytes.subarray(offset - part.from, offset - part.from + buffer.length))
    return true
  }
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
    expect(pieces) {
      letGo(expected)
      expected = readAll(pieces)
    },
    begin(what) {
      letGo(again)
      // One that nobody has loaded yet needs much of what the last one did: windows, water, smoke.
      again = readAll(piecesOf(notes[what] ?? Object.values(notes).at(-1)))
      now = []
      loaded = what
    },
    end() {
      if (loaded === null) return
      // What it did not have to read since an earlier game has left it there is for the next visit.
      const before = piecesOf(notes[loaded])
      if (before.reduce((sum, { size }) => sum + size, 0) < MOST_NOTED) now.push(...before)
      const pieces: Notes[string] = {}
      for (const path of new Set(now.map(({ path }) => path))) pieces[path] = partsOf(now.filter(piece => piece.path === path), byPath.get(path)?.size ?? 0).flatMap(({ from, to }) => [from, to])
      delete notes[loaded] // It becomes the last one.
      notes[loaded] = pieces
      for (const what of Object.keys(notes).slice(0, -MAPS)) delete notes[what]
      keep(notes)
      letGo(again)
      again = new Map()
      now = []
      loaded = null
    },
    read(path, offset, buffer) {
      if (take(expected, path, offset, buffer)) return buffer.length
      if (loaded !== null) {
        now.push({ path, offset, size: buffer.length })
        if (take(again, path, offset, buffer)) return buffer.length
      }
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
      const copy = new Blob([bytes])
      giveBack(bytes.buffer)
      return copy
    },
  }
}
