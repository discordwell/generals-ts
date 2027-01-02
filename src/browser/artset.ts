// Gets the enlarged pictures of the game that a battle needs, one pack after the other: from what is kept on this machine, else from the net. Nothing here ever stops the game: a picture that is missing, broken or late is null,
// or comes later, and until then the game plays with the player's own.

import { ArtIndex, type ArtPicture, INDEX, Large, nameOf, pathOf, pictureIn, type Sum } from './artform.ts'
import { Turn } from '../net/errands.ts'
import { checksum } from './checksum.ts'

/** Why a file did not come. */
export class LineError extends Error {
  /** The server's answer, or 0 when there was none. */
  readonly status: number
  /** So many seconds the server wants to be left alone, or null. */
  readonly rest: number | null
  constructor(status: number, rest: number | null = null) {
    super(`The line says ${status}.`)
    this.status = status
    this.rest = rest
  }
}
/** The net. Throws LineError. `most`: so many bytes and no more, and then `onBytes` hears how many have come. */
export type Line = (path: string, how: { isUrgent: boolean; isNew: boolean; most?: number; onBytes?: (have: number) => void; stop?: AbortSignal }) => Promise<ArrayBuffer>
/** What is kept on this machine. It never throws. */
export interface Store {
  read(name: string): Promise<ArrayBuffer | null>
  write(name: string, bytes: ArrayBuffer): void
  /** All names, and away with one. */
  names(): Promise<string[]>
  remove(name: string): void
}

/** So many files that somebody waits for are on their way at once. What will only be needed some time comes alone, and the line rests behind it so many times as long as it took: a game over the same line must not wait for it. */
const LINES = 6, RESTS = 2
/** Twice, and then nobody waits for it any longer. */
const TRIES = 2
/** Milliseconds until the second time */
const AGAIN = 500
/** When so many have failed one after the other, the line is left alone for so many seconds. */
const FAILED = 3, REST = 60
/** Packs that lie in memory: those who are in one are asked for together. */
const NEAR = 8
/** Below so many bytes a second, once so many have come, a picture comes half as large. */
const SLOW = 1e6, KNOWN = 1e6

interface Job {
  /** The pack: its checksum as a name, and how long it is. */
  name: string
  size: number
  /** Whoever waits. Nobody: it will be needed soon. */
  waiting: ((pack: ArrayBuffer | null) => void)[]
}

export class ArtSet {
  private readonly line: Line
  private readonly store: Store
  /** Beside a match that comes over the same line. */
  readonly turn = new Turn()
  private index: ArtIndex | null = null
  private opening: Promise<void> | null = null
  /** Without an index, not before then */
  private opensAgain = Infinity
  private readonly jobs = new Map<string, Job>()
  private readonly running = new Set<Job>()
  private readonly near = new Map<string, ArrayBuffer>()
  /** What was chosen for a picture holds: who asks for it with another colour gets one of the same size. */
  private readonly chosen = new Map<string, { name: string; size: number } | null>()
  /** Lie in the store, as far as anybody knows. */
  private readonly there = new Set<string>()
  private failed = 0
  private restsUntil = 0
  /** Bytes that have come over the line, and the milliseconds in which some were on their way. */
  bytes = 0
  private busy = 0
  private busySince = 0
  private lines = 0
  /** Until then nothing comes ahead of its time. */
  private aheadAt = 0

  constructor(line: Line, store: Store) {
    this.line = line
    this.store = store
  }

  /** Bytes a second, or null as long as too few have come. */
  get speed(): number | null {
    const busy = this.busy + (this.lines > 0 ? performance.now() - this.busySince : 0)
    return this.bytes < KNOWN || busy === 0 ? null : this.bytes / busy * 1000
  }

  /** The picture for this file of the player's, or null: there is none, or it does not come now. */
  async ask(sum: Sum, large: Large): Promise<ArtPicture | null> {
    const pack = await this.packOf(sum, large)
    if (!pack) return null
    const bytes = this.near.get(pack.name) ?? await new Promise<ArrayBuffer | null>(resolve => {
      const job = this.jobs.get(pack.name) ?? { ...pack, waiting: [] }
      this.jobs.delete(pack.name)
      this.jobs.set(pack.name, job) // Behind those that somebody waits for already.
      job.waiting.push(resolve)
      this.next()
    })
    if (!bytes && this.turn.is !== 'stop') this.chosen.set(nameOf(sum) + large, null)
    return bytes && pictureIn(bytes, sum)
  }

  /** Somebody will ask for it before long. */
  async expect(sum: Sum, large: Large): Promise<void> {
    const pack = await this.packOf(sum, large)
    if (!pack || this.there.has(pack.name) || this.jobs.has(pack.name)) return
    this.jobs.set(pack.name, { ...pack, waiting: [] })
    this.next()
  }

  private async packOf(sum: Sum, large: Large): Promise<{ name: string; size: number } | null> {
    if (!this.index && performance.now() > this.opensAgain) this.opening = null
    await (this.opening ??= this.open())
    const { index, speed } = this, key = nameOf(sum) + large, chosen = this.chosen.get(key)
    if (!index || chosen !== undefined) return chosen ?? null
    const number = index.find(sum, speed !== null && speed < SLOW ? Large.HALF : large), pack = number === null ? null : index.pack(number)
    const found = pack && { name: nameOf(pack.sum), size: pack.bytes }
    this.chosen.set(key, found)
    return found
  }

  /** With the index of the last visit it begins at once. */
  private async open(): Promise<void> {
    const read = (bytes: ArrayBuffer | null): ArtIndex | null => {
      try {
        return bytes && new ArtIndex(bytes)
      } catch {
        return null
      }
    }
    const fresh = this.over(INDEX, { isUrgent: true, isNew: true }).then(bytes => {
      const index = read(bytes)
      if (!index) return
      this.index = index
      this.store.write(INDEX, bytes)
      void this.tidy(index)
    }).catch(() => {})
    const kept = read(await this.store.read(INDEX))
    for (const name of await this.store.names()) this.there.add(name)
    this.index ??= kept
    if (!this.index) await fresh
    this.opensAgain = performance.now() + REST * 1000
  }
  /** What the index does not name any more goes. */
  private async tidy(index: ArtIndex): Promise<void> {
    const named = new Set([INDEX, ...Array.from({ length: index.packs }, (_, number) => nameOf(index.pack(number).sum))])
    for (const name of await this.store.names()) if (!named.has(name)) this.store.remove(name)
  }

  private next(): void {
    for (;;) {
      const idle = [...this.jobs.values()].filter(job => !this.running.has(job))
      const urgent = idle.find(({ waiting }) => waiting.length > 0), job = urgent ?? idle[0], now = performance.now()
      if (!job || this.running.size >= (urgent ? LINES : 1)) return
      if (!urgent && now < this.aheadAt) return void setTimeout(() => this.next(), this.aheadAt - now)
      const before = this.bytes
      this.running.add(job)
      void this.get(job).then(bytes => {
        if (!urgent && this.bytes > before) this.aheadAt = performance.now() + RESTS * (performance.now() - now)
        this.running.delete(job)
        this.jobs.delete(job.name)
        for (const resolve of job.waiting) resolve(bytes)
        this.next()
      })
    }
  }

  private async get({ name, size, waiting }: Job): Promise<ArrayBuffer | null> {
    const isWhole = (bytes: ArrayBuffer): boolean => bytes.byteLength === size && nameOf(checksum(new Uint8Array(bytes))) === name
    const keep = (bytes: ArrayBuffer): ArrayBuffer => {
      this.there.add(name)
      this.near.set(name, bytes)
      if (this.near.size > NEAR) this.near.delete(this.near.keys().next().value!)
      return bytes
    }
    const kept = await this.store.read(name)
    if (kept && isWhole(kept)) return keep(kept)
    let isNew = false
    for (let tried = 0; tried < TRIES && performance.now() >= this.restsUntil; tried++) {
      if (tried > 0) await new Promise(resolve => setTimeout(resolve, AGAIN))
      try {
        // Who waits for it makes one himself when it does not come in this match.
        const bytes = await this.turn.take(stop => this.over(pathOf(name), { isUrgent: waiting.length > 0, isNew, stop }), true)
        this.failed = 0
        if (isWhole(bytes)) {
          this.store.write(name, bytes)
          return keep(bytes)
        }
        isNew = true // Something on the way keeps a broken one.
      } catch (error) {
        if (this.turn.is === 'stop') return null
        const { status, rest } = error instanceof LineError ? error : new LineError(0)
        if (status === 404) return null // The set is newer than the index, which the next visit has anew.
        if (rest !== null || ++this.failed >= FAILED) {
          this.failed = 0
          this.restsUntil = performance.now() + 1000 * Math.max(rest ?? 0, REST)
        }
      }
    }
    return null
  }

  private async over(...[path, how]: Parameters<Line>): Promise<ArrayBuffer> {
    if (this.lines++ === 0) this.busySince = performance.now()
    try {
      const bytes = await this.line(path, how)
      this.bytes += bytes.byteLength
      return bytes
    } finally {
      if (--this.lines === 0) this.busy += performance.now() - this.busySince
    }
  }
}
