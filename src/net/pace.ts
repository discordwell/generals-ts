// When a frame is due. The relay closes 30 frames a second, and each packet says how many it has closed and when. The quickest packets show how the two clocks lie to each other. A frame runs a cushion later
// than it would come over the quickest line, so that one that is a little late is still in time.

import { FRAMES_PER_SECOND } from './protocol.ts'

const PERIOD = 1000 / FRAMES_PER_SECOND
/** Milliseconds. What is later than the longest cushion is a line that has broken off, and nobody plays that much later for it. */
const SHORTEST = 5
const LONGEST = 500
/** The cushion stays as long as something needed it within these seconds, and then shrinks by so many milliseconds in a second. */
const MEMORY = 20_000
const SHRINKS = 10
/** So long the quickest packet counts: clocks drift, and lines change. */
const QUICKEST = 30_000

/** The least or the most of what came in the last while. It holds two halves, so it looks back once to twice as far as `span`. */
class Extreme {
  private now: number
  private before: number
  private since: number = -Infinity
  private readonly none: number
  private readonly pick: (a: number, b: number) => number
  private readonly span: number

  constructor(pick: (a: number, b: number) => number, none: number, span: number) {
    this.pick = pick
    this.span = span
    this.now = this.before = this.none = none
  }
  add(value: number, now: number): void {
    if (now - this.since >= this.span) {
      this.before = now - this.since < this.span * 2 ? this.now : this.none
      this.now = this.none
      this.since = now
    }
    this.now = this.pick(this.now, value)
  }
  /** As long as nothing new comes the old counts. */
  get value(): number {
    return this.pick(this.now, this.before)
  }
}

export class Pace {
  /** Milliseconds. */
  cushion: number = 20
  /** By the last packet: so many frames were closed when the relay's clock stood at `stamp`. */
  closed: number = 0
  private stamp: number = 0
  /** Of the relay's clock: 1, or less when a machine is too slow. */
  speed: number = 1
  /** From the relay's clock to this one, over the quickest way. */
  private quickest = new Extreme(Math.min, Infinity, QUICKEST)
  private latest = new Extreme(Math.max, 0, MEMORY)
  private shrunkAt: number = 0
  /** What comes now has waited for a line that had broken off, and says nothing about the line as it is. */
  private isBroken = false

  /** The way is another one now. */
  restart(): void {
    this.quickest = new Extreme(Math.min, Infinity, QUICKEST)
  }
  /** `first` is the first frame that this packet has brought, or 0 when it has brought nothing new. */
  heard(now: number, closed: number, stamp: number, speed: number, first: number): void {
    if (closed < this.closed) return
    this.quickest.add(now - stamp, now)
    Object.assign(this, { closed, stamp, speed: speed / 100 })
    if (first === 0) return
    const late = now - this.comes(first)
    this.isBroken = late > (this.isBroken ? this.cushion : LONGEST)
    if (this.isBroken) return
    this.latest.add(late, now)
    if (late <= this.cushion) return
    this.cushion = late
    this.shrunkAt = now
  }
  /** When this frame would have come over the quickest line. */
  private comes(frame: number): number {
    return this.stamp + this.quickest.value - (this.closed - frame) * PERIOD / this.speed
  }
  /** The frame that is due now. It may be one that has not come. */
  frame(now: number): number {
    const needed = Math.max(SHORTEST, this.latest.value)
    if (this.cushion > needed) this.cushion = Math.max(needed, this.cushion - (now - this.shrunkAt) * SHRINKS / 1000)
    this.shrunkAt = now
    return Math.floor(this.closed + (now - this.comes(this.closed) - this.cushion) * this.speed / PERIOD)
  }
}
