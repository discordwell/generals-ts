// When a frame is due. The relay closes 30 frames a second, and each packet says how many it has closed and when. The quickest packets show how the two clocks lie to each other. A frame runs a cushion later
// than it would come over the quickest line, so that one that is a little late is still in time.

import { FRAMES_PER_SECOND } from './protocol.ts'

const PERIOD = 1000 / FRAMES_PER_SECOND
/** Milliseconds. What is later than the longest cushion is a line that has broken off, and nobody plays that much later for it. */
const SHORTEST = 5
const LONGEST = 500
/** So many seconds are remembered. In one of them a frame may come too late: a single hitch is over when it is noticed, and a longer cushion would make each order later for nothing. */
const MEMORY = 30
/** Milliseconds by which the cushion shrinks in a second when it is no longer needed. */
const SHRINKS = 10
/** So long the quickest packet counts: clocks drift, and lines change. */
const QUICKEST = 30_000

/** The least of what came in the last while. It holds two halves, so it looks back once to twice as far as QUICKEST. */
class Least {
  private now: number = Infinity
  private before: number = Infinity
  private since: number = -Infinity

  add(value: number, now: number): void {
    if (now - this.since >= QUICKEST) {
      this.before = now - this.since < QUICKEST * 2 ? this.now : Infinity
      this.now = Infinity
      this.since = now
    }
    this.now = Math.min(this.now, value)
  }
  /** What comes next counts alone. */
  forget(): void {
    this.since = -Infinity
  }
  /** As long as nothing new comes the old counts. */
  get value(): number {
    return Math.min(this.now, this.before)
  }
}

/** The most of each second, without those in which nothing came. */
class Seconds {
  private readonly most = new Float64Array(MEMORY)
  private place: number = 0
  private second: number = 0

  add(value: number, now: number): void {
    const second = Math.floor(now / 1000)
    if (second !== this.second) {
      this.second = second
      this.place = (this.place + 1) % MEMORY
      this.most[this.place] = 0
    }
    this.most[this.place] = Math.max(this.most[this.place]!, value)
  }
  /** In only one of the seconds there was more. */
  get usualMost(): number {
    let first = 0, second = 0
    for (const value of this.most) {
      if (value > first) {
        second = first
        first = value
      } else if (value > second) second = value
    }
    return second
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
  private readonly quickest = new Least()
  private readonly late = new Seconds()
  private shrunkAt: number = 0
  /** What comes now has waited for a line that had broken off, and says nothing about the line as it is. */
  private isBroken = false

  /** The way is another one now. */
  restart(): void {
    this.quickest.forget()
  }
  /** `cameAt` is the first moment at which this packet can have come: earlier than now when this machine was busy. `first` is the first frame that it has brought, or 0 when it has brought nothing new. */
  heard(now: number, cameAt: number, closed: number, stamp: number, speed: number, first: number): void {
    if (closed < this.closed) return
    this.quickest.add(now - stamp, now)
    Object.assign(this, { closed, stamp, speed: speed / 100 })
    if (first === 0) return
    const late = cameAt - this.comes(first)
    this.isBroken = late > (this.isBroken ? this.cushion : LONGEST)
    if (this.isBroken) return
    this.late.add(late, now)
  }
  /** When this frame would have come over the quickest line. */
  private comes(frame: number): number {
    return this.stamp + this.quickest.value - (this.closed - frame) * PERIOD / this.speed
  }
  /** The frame that is due now. It may be one that has not come. */
  frame(now: number): number {
    const needed = Math.max(SHORTEST, this.late.usualMost)
    this.cushion = Math.max(needed, this.cushion - (now - this.shrunkAt) * SHRINKS / 1000)
    this.shrunkAt = now
    return Math.floor(this.closed + (now - this.comes(this.closed) - this.cushion) * this.speed / PERIOD)
  }
}
