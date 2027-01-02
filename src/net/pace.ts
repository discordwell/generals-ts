// Which time it is in the game. The relay closes 30 frames a second, and each packet says how many it has closed and when. The quickest packets show how the two clocks lie to each other. The time of the pictures
// is a cushion later than a frame would come over the quickest line, so that one that is a little late is still in time. An order does not wait for that: the logic runs a frame when it comes, up to 1.4 before
// its time, and the pictures show the way to it (FramePacer).

import { BRIDGED } from './line.ts'
import { FRAMES_PER_SECOND } from './protocol.ts'

const PERIOD = 1000 / FRAMES_PER_SECOND
/** A host sends 15 letters a second where there are many, and more rarely one is lost. */
const SILENCE = 250
/** Milliseconds. What is later than the longest cushion is a line that has broken off, and nobody plays that much later for it. */
const SHORTEST = 5
const LONGEST = 500
const LOST = 80
/** The logic may be so many frames before the time of the pictures. They know the way of the last two and show it where it was 0.6 frames before (FramePacer), so nothing leaps. */
const AHEAD = 1.4
/** So many seconds are remembered. In one of them a frame may come too late: a single hitch is over when it is noticed, and a longer cushion would make each order later for nothing. */
const MEMORY = 30
/** Milliseconds by which the cushion shrinks in a second when it is no longer needed. */
const SHRINKS = 30
/** So long the quickest packet counts: clocks drift, and lines change. */
const QUICKEST = 30_000

/** The least of what came in the last while. It holds two halves, so it looks back once to twice as far as QUICKEST. */
export class Least {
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
  cushion: number = SHORTEST
  /** By the last packet: so many frames are closed, and the relay's clock stands at `stamp` when it is time for the last of them. */
  closed: number = 0
  private stamp: number = 0
  /** Of the relay's clock: 1, or less when a machine is too slow. */
  speed: number = 1
  /** The way of that packet, from the relay's clock to this one. */
  private way: number = 0
  /** From the relay's clock to this one, over the quickest way. */
  private readonly quickest = new Least()
  private readonly late = new Seconds()
  private shrunkAt: number = 0
  /** What comes now has waited for a line that had broken off, and says nothing about the line as it is. */
  private isBroken = false

  private heardAt: number = Infinity
  /** So many milliseconds the last packet was longer on its way than the quickest, or the next one is by now if nothing comes. */
  behind(now: number): number { return Math.max(this.way - this.quickest.value, now - this.heardAt - SILENCE, 0) }

  /** The way is another one now. */
  restart(): void {
    this.quickest.forget()
  }
  /**
   * `cameAt` is the first moment at which this packet can have come: earlier than now when this machine was busy. The last frame was closed `early` milliseconds before its time. `first` is the first frame that the
   * packet has brought, or 0 when it has brought nothing new. Says whether it came so long after a later one that it must have been lost on its way: longer than that one, and not longer than the quickest ever. In front of a line that is full all
   * wait, and who takes that for a loss has everything sent again and fills it more.
   */
  heard(now: number, cameAt: number, closed: number, stamp: number, early: number, speed: number, first: number): boolean {
    if (closed < this.closed) return cameAt - stamp + early - this.way > LOST
    this.way = cameAt - stamp + early
    this.quickest.add(now - stamp + early, now)
    this.heardAt = now
    Object.assign(this, { closed, stamp, speed: speed / 100 })
    if (first === 0) return false
    const late = cameAt - this.comes(first)
    // Whoever watches gets several frames at once, and the first of them has always waited for the last one.
    this.isBroken = late > LONGEST || (this.isBroken && cameAt - this.comes(closed) > this.cushion)
    if (!this.isBroken) this.late.add(late, now)
    return false
  }
  /** When this frame would have come over the quickest line. */
  private comes(frame: number): number {
    return this.stamp + this.quickest.value - (this.closed - frame) * PERIOD / this.speed
  }
  /** The frame whose time it is, with the part of the next one that has passed. It may be one that has not come. */
  time(now: number): number {
    const needed = Math.max(SHORTEST, this.late.usualMost - BRIDGED * PERIOD)
    this.cushion = Math.max(needed, this.cushion - (now - this.shrunkAt) * SHRINKS / 1000)
    this.shrunkAt = now
    return this.closed + (now - this.comes(this.closed) - this.cushion) * this.speed / PERIOD
  }
  /** Milliseconds until this frame may run. */
  until(frame: number, now: number): number {
    return (frame - AHEAD - this.time(now)) * PERIOD / this.speed
  }
  /** The last frame that may run now. */
  frame(now: number): number {
    return Math.floor(this.time(now) + AHEAD)
  }
}
