// Something large beside a running game: the state of an engine on its way from one machine to another. It takes what the line has left over. As soon as packets come later than usual something waits in front of the line, and orders
// would wait there too, so it sends less until that is gone.

import { Least } from './pace.ts'
import { type Piece, type Store } from './streams.ts'

/** Bytes that are on their way at once: in the beginning, at least and at most. */
const FIRST = 0x2000
const SMALLEST = 0x1800
const LARGEST = 0x20000
/** In so many packets, but none smaller than that, since each has its heads, and none larger, or what comes behind it would wait. */
const PACKETS = 8
const SMALLEST_PACKET = 1100
const LARGEST_PACKET = 0x4000
/** Milliseconds that it may hold up everything else, and as long as nobody plays. */
const HOLDS_UP = 25
const HOLDS_UP_FREELY = 250
/** What of the last round trip's bytes is added in the next one, when the line has been full before. */
const GROWS = 0.2
/** After so many without a confirmation what is on its way has been lost. */
const PATIENCE = 1000

export class Freight {
  private readonly store: Store
  private readonly size: number
  private confirmed = 0
  private sent = 0
  private window = FIRST
  private readonly quickest = new Least()
  /** What is on its way since the last look, and the quickest trip of it. */
  private round = { to: 0, size: 0 }
  private usual = Infinity
  /** It has found out how much the line carries. */
  private hasFilled = false
  private movedAt = 0
  /** All wait for what it brings, and no orders go over the line. */
  isAwaited = false

  /** Of these bytes, of which more may still come into the store, there will be so many. */
  constructor(store: Store, size: number) {
    this.store = store
    this.size = size
  }
  get isOver(): boolean {
    return this.confirmed === this.size
  }
  /** On a new connection. */
  restart(): void {
    this.sent = this.confirmed
    this.window = Math.min(this.window, FIRST)
    this.quickest.forget()
    this.round = { to: 0, size: 0 }
    this.usual = Infinity
  }
  /** What may go now, and again until it is null. */
  next(now: number, room: number): Piece | null {
    if (this.sent > this.confirmed && now - this.movedAt > PATIENCE) this.restart()
    const packet = Math.min(room, LARGEST_PACKET, Math.max(SMALLEST_PACKET, this.window / PACKETS | 0))
    const to = Math.min(this.store.length, this.sent + packet)
    if (to <= this.sent || to > this.confirmed + Math.max(this.window, packet)) return null
    if (this.sent === this.confirmed) this.movedAt = now
    const piece = { at: this.sent, bytes: this.store.read(this.sent, to) }
    this.sent = to
    return piece
  }
  /**
   * The other side has so many bytes, and the last of them took so long to get there and back. So much of it, at most, it may have lain there unheard, since that page was busy with its map or its game: nobody knows then whether the line
   * was full, and it does not count as that.
   */
  confirm(has: number, trip: number, now: number, unheard = 0): void {
    if (has > this.store.length) return
    this.quickest.add(trip, now)
    this.usual = Math.min(this.usual, Math.max(trip - unheard, this.quickest.value))
    if (has <= this.confirmed) return
    this.confirmed = has
    this.sent = Math.max(this.sent, has)
    this.movedAt = now
    if (has >= this.round.to) this.look()
  }
  /** Once in each round trip. On an uneven line single packets come later too, but when something waits all of them do, also the quickest of this round. */
  private look(): void {
    const late = this.usual - this.quickest.value, holdsUp = this.isAwaited ? HOLDS_UP_FREELY : HOLDS_UP
    // As much as was on its way when nothing waited.
    if (late > holdsUp) {
      this.window = Math.max(SMALLEST, this.window * (this.quickest.value + holdsUp / 2) / this.usual)
      this.hasFilled = true
    } else if (this.round.size > this.window / 2) this.window = Math.min(LARGEST, this.window + this.round.size * (1 - late / holdsUp) * (this.hasFilled && !this.isAwaited ? GROWS : 1))
    this.round = { to: this.sent, size: this.sent - this.confirmed }
    this.usual = Infinity
  }
}
