// What the machines that play have written down of the match, and the relays of their rooms, on this computer too, some seconds old: when one is gone for good another one goes on with that (tools/evening-side.ts replace). It has the names of
// those who play and the words with which they come in, so it lies in a folder that only this user reads, and goes with `wipe`.

import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { type CopyOptions, type Has, MARK, type Piece } from './copy.ts'
import { COPIED } from '../relay/shelf.ts'
import { lineTo } from './there.ts'

/** Milliseconds between two looks there. */
const EACH = 10_000
const AGAIN = 3000

/** A folder that is the same as one there. When nothing of ours is there any more this one stays as it was. */
export class Copy {
  heardAt = -Infinity
  private readonly folder: string

  constructor(folder: string) {
    this.folder = folder
    mkdirSync(folder, { recursive: true, mode: 0o700 })
  }
  private get names(): string[] {
    return readdirSync(this.folder, { recursive: true, withFileTypes: true }).filter(each => each.isFile()).map(each => relative(this.folder, join(each.parentPath, each.name)))
  }
  get has(): Has {
    return Object.fromEntries(this.names.map(name => {
      const all = readFileSync(join(this.folder, name))
      return [name, { size: all.length, sum: createHash('sha256').update(all).digest('hex') }]
    }))
  }
  take(piece: Piece, packed: Uint8Array): void {
    this.heardAt = Date.now()
    if (piece.kind === 'all') for (const name of this.names) if (!piece.names.includes(name)) rmSync(join(this.folder, name))
    if (piece.kind !== 'part') return
    const path = join(this.folder, piece.name), content = gunzipSync(packed)
    if (relative(this.folder, path).startsWith('..')) throw new Error('This is no file of the folder.')
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
    if (piece.at === 0) writeFileSync(path, content, { mode: 0o600 })
    else if (piece.at === statSync(path).size) appendFileSync(path, content)
    else throw new Error('A piece is missing.')
  }
}
/** Takes the pieces out of what comes over a line. */
export class Pieces {
  private parts: Buffer[] = []
  private size = 0
  /** So much has to be here before it makes sense to look. */
  private needs = 0
  private readonly hear: (piece: Piece, packed: Uint8Array) => void
  constructor(hear: (piece: Piece, packed: Uint8Array) => void) { this.hear = hear }
  add(bytes: Buffer): void {
    this.parts.push(bytes)
    this.size += bytes.length
    if (this.size < this.needs) return
    let rest = Buffer.concat(this.parts)
    for (this.needs = 0; ;) {
      const end = rest.indexOf(10)
      if (end < 0) break
      const piece = JSON.parse(rest.subarray(0, end).toString()) as Piece
      this.needs = end + 1 + piece.bytes
      if (rest.length < this.needs) break
      this.hear(piece, rest.subarray(end + 1, this.needs))
      rest = rest.subarray(this.needs)
      this.needs = 0
    }
    this.parts = [rest]
    this.size = rest.length
  }
}

const program = Buffer.from(readFileSync(new URL('copy.ts', import.meta.url))).toString('base64')

/** Of each of these machines, in a folder of its own, for as long as this runs. */
export class Copies {
  readonly all: { name: string; copy: Copy }[]
  private readonly lines = new Map<string, ReturnType<typeof lineTo>>()
  private isClosed = false

  constructor(folder: string, names: readonly string[], place: string) {
    this.all = names.map(name => {
      const copy = new Copy(join(folder, name))
      this.open(name, copy, { place, each: EACH })
      return { name, copy }
    })
  }
  private open(name: string, copy: Copy, options: CopyOptions): void {
    if (this.isClosed) return
    // It works when nothing else wants to.
    const line = lineTo(name, `exec nice -n 19 node --disable-warning=ExperimentalWarning --input-type=module-typescript -e "$(echo ${program} | base64 -d)" ${MARK} '${JSON.stringify(options)}'`)
    this.lines.set(name, line)
    const pieces = new Pieces((piece, packed) => copy.take(piece, packed))
    line.stdin.on('error', () => {}).write(`${JSON.stringify(copy.has)}\n`)
    line.stdout.on('data', (bytes: Buffer) => {
      try {
        pieces.add(bytes)
      } catch {
        line.kill() // The next one says anew what is here.
      }
    })
    line.once('error', () => {}).once('close', () => setTimeout(() => this.open(name, copy, options), AGAIN))
  }
  close(): void {
    this.isClosed = true
    for (const line of this.lines.values()) line.kill()
  }
}

/** Two copies of the same match are hardly further apart, in milliseconds. */
const TOGETHER = 60_000
/** Of these folders the one with the youngest copy of a match, or null. Of two machines that play the second one alone writes states down, and without one the whole match would have to be played again. */
export function youngest(folders: readonly string[]): { folder: string; age: number } | null {
  const all = folders.filter(folder => existsSync(join(folder, 'match'))).map(folder => ({ folder, at: statSync(join(folder, 'match')).mtimeMs, step: Math.max(-1, ...readdirSync(folder).map(name => Number(/^state-(\d+)$/.exec(name)?.[1] ?? -1))) }))
  const last = Math.max(...all.map(({ at }) => at)), [best] = all.filter(({ at }) => last - at < TOGETHER).sort((a, b) => b.step - a.step || b.at - a.at)
  return best ? { folder: best.folder, age: Date.now() - best.at } : null
}
/** The same of relays: all rooms of the one that has written something last. */
export function youngestRooms(folders: readonly string[]): { folder: string; age: number } | null {
  const roomsIn = (folder: string): { folder: string; at: number }[] => readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(name => name.endsWith('.room')).map(name => ({ folder, at: statSync(join(folder, name)).mtimeMs }))
  const [best] = folders.filter(folder => existsSync(folder)).flatMap(roomsIn).sort((a, b) => b.at - a.at)
  if (!best) return null
  // Each process of a relay has a folder of its own, and has to know that the players have more than this.
  for (const sign of readdirSync(best.folder, { withFileTypes: true })) if (sign.isDirectory()) writeFileSync(join(best.folder, sign.name, COPIED), '')
  return { folder: best.folder, age: Date.now() - best.at }
}
