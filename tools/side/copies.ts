// What the machines that play have written down of the match, and the relays of their rooms, on this computer too, some seconds old: when one is gone for good another one goes on with that (tools/evening-side.ts replace). It has the names of
// those who play and the words with which they come in, so it lies in a folder that only this user reads, and goes with `wipe`.

import { createHash } from 'node:crypto'
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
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

/** How far the orders in a folder go, in steps, of which match they are, and to which step it has gone back last. */
interface Known { folder: string; match: string; step: number; back: number; at: number; states: number[] }
/** As rust/host/src/log.rs writes them: each entry with its length and a sum in front, its kind, and for most a step. Null: there is no match, or it is over. */
function read(folder: string): Known | null {
  const path = join(folder, 'match')
  if (!existsSync(path)) return null
  const all = readFileSync(path), known: Known = { folder, match: '', step: 0, back: -1, at: statSync(path).mtimeMs, states: readdirSync(folder).flatMap(name => /^state-(\d+)$/.exec(name)?.[1] ?? []).map(Number).sort((a, b) => b - a) }
  const number = (at: number): number => {
    let value = 0
    for (let shift = 1; ; shift *= 128, ++at) {
      value += (all[at]! & 127) * shift
      if (all[at]! < 128) return value
    }
  }
  for (let at = 0; at + 8 < all.length;) {
    const from = at + 8, size = all.readUInt32LE(at)
    if (from + size > all.length) break // Its end is still on its way.
    const kind = all[from]!
    if (kind === BEGIN) known.match = all.toString('utf8', from + 2, from + 2 + all[from + 1]!)
    else if (kind === END) return null
    else if (kind === BACK) known.back = known.step = number(from + 1)
    else if (STEPPING.has(kind)) known.step = number(from + 1)
    at = from + size
  }
  return known.match === '' ? null : known
}
const BEGIN = 0, END = 5, BACK = 9, STEPPING: ReadonlySet<number> = new Set([1, 2, 3, 13])
/** Of two machines the one that leads writes few states down, and the other one all. So many go along. */
const STATES = 2
/** What is known in these folders of the match that was written down last: the orders of whoever has the most of them, and the newest states that anybody has, put together in the folder `to`. Both have played the same match, so the states of the one are good for the other. Null: there is none. */
export function gather(folders: readonly string[], to: string): { folder: string; step: number; age: number } | null {
  const all = folders.flatMap(folder => read(folder) ?? []).sort((a, b) => b.at - a.at), ofMatch = all.filter(({ match }) => match === all[0]!.match)
  const [most] = ofMatch.toSorted((a, b) => b.step - a.step)
  if (!most) return null
  rmSync(to, { recursive: true, force: true })
  mkdirSync(to, { recursive: true, mode: 0o700 })
  copyFileSync(join(most.folder, 'match'), join(to, 'match'))
  // One from before the match has gone back may be of what has not been.
  const states = ofMatch.flatMap(({ folder, states, back }) => states.filter(step => step <= most.step && (back === most.back || step <= most.back)).map(step => ({ step, path: join(folder, `state-${step}`) })))
  const newest = [...new Map(states.map(state => [state.step, state])).values()].sort((a, b) => b.step - a.step).slice(0, STATES)
  for (const { step, path } of newest) copyFileSync(path, join(to, `state-${step}`))
  return { folder: to, step: most.step, age: Date.now() - Math.max(...ofMatch.map(({ at }) => at)) }
}
/** So many steps further has somebody else to be, or a machine goes on with what lies on its own disk: that is not some seconds old. */
const FURTHER = 15 * 60
/** Whether anybody knows more of the match of this machine than it did itself when it was last heard. */
export function isBehind(own: string, others: readonly string[]): boolean {
  const known = read(own)
  return others.some(folder => {
    const other = read(folder)
    return other !== null && (known === null || (other.match === known.match ? other.step > known.step + FURTHER : other.at > known.at))
  })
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
