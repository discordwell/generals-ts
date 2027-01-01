// Sends home what a machine has written down of the match or of its rooms, as it grows. tools/side/copies.ts sends this file over ssh in the command itself, so nothing of it lies there, and it imports nothing. It reads and changes nothing.
//
// To it comes one line of JSON, what is at home already. From it come pieces: a line of JSON, and behind it so many bytes as that says, packed with gzip.

import { createHash } from 'node:crypto'
import { closeSync, existsSync, openSync, readdirSync, readSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { createInterface } from 'node:readline'
import { gzipSync } from 'node:zlib'

export interface CopyOptions {
  /** In the home folder there. What a second relay keeps in `first` is that of the first one. */
  place: string
  /** Milliseconds between two looks. */
  each: number
}
/** Of each file at home how long it is, and its checksum. */
export type Has = { [name: string]: { size: number; sum: string } }
export type Piece = { bytes: number } & (
  /** Of this file, from this place on. From 0: all that was there before is none of it. */
  | { kind: 'part'; name: string; at: number }
  /** There are these files and no others. */
  | { kind: 'all'; names: string[] }
  /** Nothing has changed, or nothing of ours is there at all: this is another machine than it was. */
  | { kind: 'nothing' })

/** By this word in its command it is known. */
export const MARK = 'evening-copy'
/** So much of a file goes at once. */
const MOST = 1 << 24
/** So much of what was sent last is compared each time: a program that starts again after a fault cuts off what it had written by half, and goes on there. */
const COMPARED = 1 << 16

/** What has been sent of a file. */
interface Sent { file: number; at: number; end: Buffer }

function read(path: string, from: number, size: number): Buffer {
  const piece = Buffer.alloc(size), file = openSync(path, 'r')
  try {
    return piece.subarray(0, readSync(file, piece, 0, size, from))
  } finally {
    closeSync(file)
  }
}

function copy({ place, each }: CopyOptions, has: Has): void {
  const root = join(homedir(), place), sent = new Map<string, Sent>()
  let told: string | null = null
  const say = (piece: object, content?: Uint8Array): void => {
    const bytes = content ? gzipSync(content, { level: 1 }) : Buffer.alloc(0)
    process.stdout.write(`${JSON.stringify({ ...piece, bytes: bytes.length })}\n`)
    process.stdout.write(bytes)
  }
  /** What is written once comes before what grows: then what has grown goes beyond it. */
  const files = (): string[] => {
    try {
      const all = readdirSync(root, { recursive: true, withFileTypes: true }).filter(each => each.isFile()).map(each => relative(root, join(each.parentPath, each.name)))
      return all.filter(name => !/new$|(^|\/)first\//.test(name)).sort((a, b) => Number(/state/.test(b)) - Number(/state/.test(a)))
    } catch {
      return [] // The match is over, and its folder is gone.
    }
  }
  const send = (name: string): boolean => {
    const path = join(root, name), { ino, size } = statSync(path)
    let last = sent.get(name)
    // A program that writes it anew makes another file. What is at home has to be the beginning of what is here.
    if (last && (last.file !== ino || size < last.at || !read(path, last.at - last.end.length, last.end.length).equals(last.end))) last = undefined
    if (last && last.at === size) return false
    last ??= { file: ino, at: 0, end: Buffer.alloc(0) }
    do {
      const piece = read(path, last.at, Math.min(MOST, size - last.at))
      if (piece.length === 0 && last.at > 0) break
      say({ kind: 'part', name, at: last.at }, piece)
      last = { file: ino, at: last.at + piece.length, end: Buffer.concat([last.end, piece]).subarray(-COMPARED) }
    } while (last.at < size)
    sent.set(name, { ...last, end: Buffer.from(last.end) })
    return true
  }
  const look = (): void => {
    if (!existsSync(dirname(root))) return say({ kind: 'nothing' })
    const names = files()
    let isNew = false
    for (const name of names) {
      try {
        isNew = send(name) || isNew
      } catch {} // It was taken away in this moment.
    }
    for (const name of sent.keys()) if (!names.includes(name)) sent.delete(name)
    if (names.join() !== told) say({ kind: 'all', names })
    else if (!isNew) say({ kind: 'nothing' })
    told = names.join()
  }
  for (const [name, { size, sum }] of Object.entries(has)) {
    try {
      const path = join(root, name), known = read(path, 0, size)
      if (known.length === size && createHash('sha256').update(known).digest('hex') === sum) sent.set(name, { file: statSync(path).ino, at: size, end: Buffer.from(known.subarray(-COMPARED)) })
    } catch {} // It is not there any more.
  }
  const turn = (): void => {
    look()
    // A line that takes nothing gets nothing new.
    if (process.stdout.writableNeedDrain) process.stdout.once('drain', () => setTimeout(turn, each))
    else setTimeout(turn, each)
  }
  turn()
}

if (process.argv.includes(MARK)) {
  const options = JSON.parse(process.argv.at(-1)!) as CopyOptions
  process.stdout.on('error', () => process.exit())
  createInterface(process.stdin).once('line', line => copy(options, JSON.parse(line) as Has)).on('close', () => process.exit())
}
