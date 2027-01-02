// Which moment of the game a picture shows, when another worker draws than the one in which the game runs (docs/two-threads.md). Tapes come unevenly, since no two frames of the logic take equally long, and sometimes one tape holds
// several frames. What moves has to go as far in each picture as time has passed. So all is shown a little behind the clock, as little as lets the next tape be there by then, and each tape waits for its turn.
// All times are milliseconds by the clock of the engine's worker.

import { type Look, type Tape, WAITING } from './d3d8tape.ts'

/** A longer time from one to the next is a break, and nothing is on its way in it. */
const BREAK = 250
/** What a letter needs to be here and read. */
const WAY = 3
/** By so much of what is wrong with it does the time go slower in each second to get farther behind, and faster to come nearer again. */
const BACK = 4, FORTH = 1
/** A frame of the logic lasts at least this part of its time on the screen. */
const LEAST = 0.5
/** So many waits for a next one are remembered: three seconds of tapes. */
const REMEMBERED = 90
/** In a game over a network what moves is shown so many frames before the time of the line, whether the next one is there or not: BEHIND of framepacer.ts. */
const BEHIND_LINE = 0.6

/** So long behind the clock something is shown. */
class Delay {
  behind = 0
  /** From one moment until the next was handed over. */
  private readonly waits: number[] = []
  /** So long are 95 of 100 of them at most. For a few that take longer, as when something is seen for the first time, not all has to be seen late for seconds. */
  private need = 0
  private last = -Infinity

  /** What shows the moment `at` was handed over at `sent`. */
  hear(at: number, sent: number): void {
    const passed = at - this.last, { waits } = this
    if (passed > 0 && passed <= BREAK && waits.push(Math.min(sent - this.last + WAY, 2 * BREAK)) > REMEMBERED) waits.shift()
    this.last = at
    this.need = waits.toSorted((a, b) => b - a)[Math.floor(waits.length / 20)] ?? 0
    this.behind ||= this.need
  }
  /** Nothing was told up to then, since nothing went on. */
  rest(until: number): void { this.last = until }
  follow(passed: number, wanted = this.need): void {
    const way = (wanted - this.behind) * Math.min(1, (wanted > this.behind ? BACK : FORTH) * passed / 1000)
    this.behind += Math.min(way, passed) // It may stand for a moment, but never go back.
  }
}

/** Which tape has its turn, and how far what moves is on its way to where that one has it. */
export class Turns {
  private readonly coming: Tape[] = []
  private readonly delay = new Delay()
  private now = 0
  private at = 0
  private before = 0
  private step = 0
  private frame = 0
  /** So many frames of the logic the last one is behind the one before it */
  private frames = 1
  /** No less is shown of the way: as far all had gone beyond the tape before. */
  private least = 0
  private beyond = 0
  private isAtOnce = true

  add(tape: Tape): void {
    this.coming.push(tape)
    if (tape.time) this.delay.hear(tape.time.at, tape.sent)
  }
  /** The next picture is for this moment. */
  tick(now: number): void {
    this.delay.follow(Math.max(0, Math.min(now - this.now, 100)), this.beyond > 0 ? BEHIND_LINE * this.step : undefined)
    this.now = now
  }
  /** The tape whose turn it is, if there is one. */
  next(): Tape | null {
    const tape = this.coming[0]
    if (!tape || (tape.time && !tape.time.isAtOnce && !this.isAtOnce && this.now - this.delay.behind < this.at && this.coming.length <= WAITING)) return null
    if (tape.time) {
      const { frame, step, beyond, isAtOnce } = tape.time
      // In a game over a network the clock of the line is put right now and then, and then a frame is due just behind the last one, or before it. All that moves would go its way at once.
      const at = tape.time.at > this.at - BREAK ? Math.max(tape.time.at, this.at + (frame > this.frame ? step * LEAST : 0)) : tape.time.at
      const isNext = frame > this.frame, frames = isNext ? frame - this.frame : 1
      this.least = isNext ? Math.max(0, this.phase - 1) * this.frames / frames : 0
      this.before = Math.min(at, Math.max(this.at, at - BREAK))
      Object.assign(this, { frame, frames, at, step, beyond, isAtOnce })
    }
    return this.coming.shift()!
  }
  /** 0 is where the tape before the last one that next() gave has it, 1 where that one has it. */
  get phase(): number {
    if (this.isAtOnce) return 1
    const way = Math.max(1, this.step * LEAST, this.at - this.before), past = this.now - this.delay.behind - this.at
    // Who has gone faster to be there in time does not go on so.
    return Math.max(this.least, 1 + (past < 0 ? past / way : Math.min(past, this.beyond * this.step) / Math.max(way, this.step)))
  }
  /** Will the next picture look like this one, if no tape comes? */
  get isSettled(): boolean { return this.phase >= 1 && this.beyond === 0 && this.coming.length === 0 || this.now > this.at + 1000 }
  get behind(): number { return this.delay.behind }
}

/** Farther than this the camera was put, and did not move. */
const LEAP = 240
const isLeap = (from: Float32Array, to: Float32Array): boolean => {
  for (let i = 0; i < 15; i++) if (Math.abs(from[i]! - to[i]!) > (i < 12 ? 0.5 : LEAP)) return true
  return false
}

/** Where the camera stands. The player moves it, and wants to see that sooner than what the logic does: so it is told at once and more often. */
export class Camera {
  private readonly looks: Look[] = []
  private readonly delay = new Delay()
  private readonly mixed = new Float32Array(16)
  private now = 0
  private isMoving = false

  hear(look: Look): void {
    const last = this.looks.at(-1)
    // As long as it stands nothing is told.
    if (last && look.since > last.at) this.looks.push({ ...last, at: look.since })
    this.looks.push(look)
    this.delay.rest(look.since)
    this.delay.hear(look.at, look.sent)
  }
  tick(now: number): void {
    this.delay.follow(Math.max(0, Math.min(now - this.now, 100)))
    this.now = now
  }
  /** The matrix for this moment, or that of the tape when it looks somewhere else altogether, since only what is seen from there is on the tape. */
  see(tape: Float32Array): Float32Array {
    const { looks, mixed } = this, time = this.now - this.delay.behind
    while (looks.length > 1 && looks[1]!.at <= time) looks.shift()
    const [from, to] = looks
    this.isMoving = to !== undefined
    if (!from || isLeap(from.view, tape)) return tape
    if (!to || time <= from.at || isLeap(from.view, to.view)) return from.view
    const part = (time - from.at) / (to.at - from.at)
    for (let i = 0; i < 16; i++) mixed[i] = from.view[i]! + (to.view[i]! - from.view[i]!) * part
    return mixed
  }
  get isSettled(): boolean { return !this.isMoving && this.looks.length < 2 }
  get behind(): number { return this.delay.behind }
}
