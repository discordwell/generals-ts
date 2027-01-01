// A stream of blocks over packets that may be lost, come twice or late. A block is its length and its bytes.

import { Malformed, withLength } from './bytes.ts'

export interface Piece {
  /** The place of the first byte in the stream. */
  at: number
  bytes: Uint8Array
}

/** What a packet needs beside the pieces of the streams. */
export const HEAD = 48
/** So many bytes may be on their way, and have to be kept by the receiver. */
const WINDOW = 0x40000
/** So much of what nobody has read yet is confirmed. Then the sender has to wait. */
const UNREAD = 0x20000
/** So many pieces are kept that came before what stands in front of them. */
const MOST_LATE = 512
/** On a line that loses packets, so that a thin one is not flooded. */
const LOSSY_WINDOW = 0x10000
/** Milliseconds for WebSockets side by side. One of them may have died, and nobody says so. */
const LONG_PATIENCE = 5000
/** The largest block that surely comes through. */
export const LARGEST_BLOCK = UNREAD

/** A number made of all bytes so far, 0 at first. Two streams with the same one are the same up to there. */
export function sumOn(sum: number, bytes: Uint8Array): number {
  for (let i = 0; i < bytes.length; ++i) sum = Math.imul(sum ^ bytes[i]! + 1, 0x01000193)
  return sum >>> 0
}

/** All bytes of a stream, from where they are still needed. */
export class Store {
  private readonly chunk: number
  private readonly chunks: (Uint8Array | null)[] = []
  private forgotten: number = 0
  length: number = 0

  /** `from`: what comes before it is known elsewhere. */
  constructor(chunk = 0x1000, from = 0) {
    this.chunk = chunk
    this.length = from
    this.forgotten = Math.floor(from / chunk)
    for (let i = 0; i < from; i += chunk) this.chunks.push(i + chunk > from ? new Uint8Array(chunk) : null)
  }
  append(bytes: Uint8Array): void {
    for (let from = 0; from < bytes.length;) {
      const at = this.length % this.chunk
      if (at === 0) this.chunks.push(new Uint8Array(this.chunk))
      const part = bytes.subarray(from, from + this.chunk - at)
      this.chunks.at(-1)!.set(part, at)
      from += part.length
      this.length += part.length
    }
  }
  block(bytes: Uint8Array): void {
    this.append(withLength(bytes))
  }
  read(from: number, to: number): Uint8Array {
    const bytes = new Uint8Array(to - from)
    for (let at = from; at < to;) {
      const start = at % this.chunk
      const part = this.chunks[(at - start) / this.chunk]!.subarray(start, start + to - at)
      bytes.set(part, at - from)
      at += part.length
    }
    return bytes
  }
  /** The place behind the block that begins at `at`. */
  after(at: number): number {
    const length = lengthIn(this.read(at, Math.min(at + 5, this.length)), 0)!
    return at + length.head + length.size
  }
  forget(before: number): void {
    for (; (this.forgotten + 1) * this.chunk <= before; ++this.forgotten) this.chunks[this.forgotten] = null
  }
}

export function lengthIn(bytes: Uint8Array, at: number, end = bytes.length): { head: number; size: number } | null {
  let size = 0
  for (let head = 0, scale = 1; at + head < end; scale *= 128) {
    const byte = bytes[at + head++]!
    size += byte % 128 * scale
    if (byte < 128) return { head, size }
    if (head === 4) throw new Malformed('block')
  }
  return null
}

/** What the sender knows of one receiver of a stream. */
export class Outflow {
  readonly store: Store
  /** So many times more each byte goes over a line that has lost packets lately, and so many times at least. */
  more = 0
  private readonly least: number
  /** The receiver has everything before this. */
  confirmed: number = 0
  /** Sent on this connection up to here. */
  private sent: number = 0
  /** Sent up to here before the last round, and before the one before it; and the next byte of this round. */
  private lastRound: number = 0
  private roundBefore: number = 0
  private again: number = 0
  private movedAt: number = 0
  private probe: { to: number; at: number } | null = null
  /** After so many milliseconds without a confirmation everything goes again. */
  private patience: number = 500

  /** `from`: the receiver has everything before this already. */
  constructor(store: Store, least = 1, from = 0) {
    this.store = store
    this.least = least
    this.confirmed = from
    this.restart()
  }
  /** On a new connection, or when the receiver says that something is missing. */
  restart(): void {
    this.sent = this.lastRound = this.roundBefore = this.confirmed
    this.probe = null
  }
  get waiting(): number {
    return this.store.length - this.confirmed
  }
  /** Where the next round begins. */
  private from(repeats: number): number {
    const times = repeats === 0 ? 1 : repeats === Infinity ? 3 : Math.max(this.least, 1 + this.more)
    return Math.max(this.confirmed, times === 1 ? this.sent : times === 2 ? this.lastRound : this.roundBefore)
  }
  /** Something has not gone yet. */
  isNew(end = this.store.length): boolean {
    return this.sent < Math.min(end, this.confirmed + WINDOW)
  }
  /** Something has to go once more, in a round of its own if nothing new comes. */
  isUnsure(repeats: number): boolean {
    return (repeats === Infinity ? this.confirmed : this.from(repeats)) < this.sent
  }
  confirm(to: number, now: number): void {
    if (to > this.store.length) throw new Malformed('confirmed')
    if (to <= this.confirmed) return
    this.confirmed = to
    this.movedAt = now
    if (this.sent < to) this.sent = to
    if (this.probe && this.probe.to <= to) {
      this.patience = Math.max(this.patience * 0.8, (now - this.probe.at) * 1.5 + 70)
      this.probe = null
    }
  }
  /**
   * What goes into the next packet, or null. It is asked again and again in one round until there is nothing more.
   * `repeats` is that of the line. With 2 each byte goes in up to three rounds, one after the other, if the line loses packets. With Infinity always, and also as long as it is not confirmed, whenever there is room. If all that does not help,
   * everything goes again.
   */
  next(now: number, room: number, repeats: number, isFirst: boolean, end = this.store.length): Piece | null {
    const isLossy = repeats === Infinity
    if (repeats > 0) {
      if (this.sent > this.confirmed && now - this.movedAt > (isLossy ? this.patience : LONG_PATIENCE)) {
        this.sent = this.lastRound = this.roundBefore = this.confirmed
        this.probe = null
      }
      if (isFirst) {
        this.again = isLossy ? Math.max(this.confirmed, Math.min(this.roundBefore, end - room)) : this.from(repeats)
        this.roundBefore = this.lastRound
        this.lastRound = this.sent
      }
    }
    const from = repeats === 0 ? this.sent : this.again
    const to = Math.min(end, from + room, this.confirmed + (isLossy ? LOSSY_WINDOW : WINDOW))
    if (to <= from) return null
    if (this.sent <= this.confirmed) this.movedAt = now
    if (to > this.sent) {
      this.probe ??= { to, at: now }
      this.sent = to
    }
    this.again = to
    return { at: from, bytes: this.store.read(from, to) }
  }
}

/** What the receiver has of a stream. */
export class Inflow {
  /** Everything before this has come. */
  private end: number
  /** What has come and is not read: `bytes` from `start` to `stop`. */
  private bytes = new Uint8Array(256)
  private start: number = 0
  private stop: number = 0
  /** Behind a gap. */
  private readonly late = new Map<number, Uint8Array>()
  private lateBytes: number = 0

  constructor(from = 0) {
    this.end = from
  }
  /** Behind the last block that was read. */
  get read(): number {
    return this.end - (this.stop - this.start)
  }
  /** Something came that lies behind what is missing. */
  get hasGap(): boolean {
    return this.late.size > 0
  }
  /** How far the sender may forget. */
  get confirmed(): number {
    return Math.min(this.end, this.end - (this.stop - this.start) + UNREAD)
  }
  /** Whether the sender may have sent it by what it knows of this side. What lies farther was for an earlier try, when this one has begun anew. */
  isWithin({ at, bytes }: Piece): boolean {
    return at + bytes.length <= this.confirmed + WINDOW
  }
  add(piece: Piece): void {
    const { at, bytes } = piece
    if (!this.isWithin(piece)) throw new Malformed('window')
    if (at > this.end) {
      if (bytes.length === 0 || this.late.has(at) || this.late.size === MOST_LATE || this.lateBytes + bytes.length > WINDOW) return
      this.late.set(at, bytes.slice())
      this.lateBytes += bytes.length
      return
    }
    this.join(at, bytes)
    for (let before = -1; before < this.end;) {
      before = this.end
      for (const [at, bytes] of this.late) {
        if (at > this.end) continue
        this.late.delete(at)
        this.lateBytes -= bytes.length
        this.join(at, bytes)
      }
    }
  }
  private join(at: number, bytes: Uint8Array): void {
    if (at + bytes.length <= this.end) return
    const fresh = bytes.subarray(this.end - at)
    if (this.stop + fresh.length > this.bytes.length) {
      const unread = this.bytes.subarray(this.start, this.stop)
      const larger = new Uint8Array(Math.max(256, (unread.length + fresh.length) * 2))
      larger.set(unread)
      this.bytes = larger
      this.start = 0
      this.stop = unread.length
    }
    this.bytes.set(fresh, this.stop)
    this.stop += fresh.length
    this.end += fresh.length
  }
  /** All that is here and has not been read, of a stream without blocks. */
  take(): Uint8Array {
    const bytes = this.bytes.slice(this.start, this.stop)
    this.start = this.stop
    return bytes
  }
  /** The next whole block, or null. The bytes are the caller's. */
  block(): Uint8Array | null {
    const length = lengthIn(this.bytes, this.start, this.stop)
    if (!length) return null
    if (length.size > LARGEST_BLOCK - 4) throw new Malformed('block')
    const from = this.start + length.head
    if (from + length.size > this.stop) return null
    this.start = from + length.size
    return this.bytes.slice(from, this.start)
  }
}
