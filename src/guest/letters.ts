// What has come from the host (src/seen): read at once, so that he knows what is here, and shown when its time is there. Nothing here knows the engine.

import type { Letter as HostedLetter } from '../net/hosted.ts'
import { Pace } from '../net/pace.ts'
import { Guest } from '../seen/guest.ts'
import { GONE, type Heard, NEW, Parted } from '../seen/letter.ts'

/** The number of whoever only looks on: he is on every side, and nobody's owner (rust/door/src/capture.rs). */
export const WATCHER = 127

const PERIOD = 1000 / 30
/** So many frames go on without a letter: what moves goes on as it went. Then all stands still. */
const ALONE = 6
/** Before the first picture: all that he knows is here when a letter has no more new things than FEW, or than a fourth of what the fullest had, since in a battle some are new in each. And so many milliseconds it may take: what is near his view comes first. */
const FEW = 12, LONGEST = 3000

/** Frames between what is shown here and the first letter that begins anew: more is another moment of the match. */
const ELSEWHERE = 45

/** What the host is told of what is here. */
export interface Answers {
  /** `cameAt`: the newest one */
  confirm(newest: number, before: readonly boolean[], cameAt: number): void
  again(): void
}
export interface MapSize { across: number; cells: number }

export class Letters {
  guest: Guest | null = null
  /** The frame of the host behind which this page's first one comes. */
  before = 0
  /** So many frames have run here. */
  ran = 0
  /** The host has gone back in the match to this frame, and nobody has said so yet. */
  backTo: number | null = null
  /** Since somebody took them. */
  private events: Heard[] = []
  /** Names that have ended: who has one of them now is somebody else. */
  private ended = new Set<number>()
  /** Names of which something has been told. */
  private told = new Set<number>()
  private cells: number[] = []
  /** The match has been decided, and the clock of the host stands still. Time goes on here, so that the end is shown as in any game. */
  isOver = false
  private ownClock: { from: number; ran: number } | null = null
  /** Counts on when what was known is no longer so. */
  series = 0
  private pace = new Pace()
  private since = 0
  private newestAt = 0
  private isSettled = false
  private fullest = 0
  /** For whom they are. It counts from the next ones that begin anew. */
  player: number
  private readonly size: MapSize
  private readonly answers: Answers

  constructor(player: number, size: MapSize, answers: Answers) {
    this.player = player
    this.size = size
    this.answers = answers
  }

  /** `now` is when it is read. */
  read({ bytes, at, speed, cameAt, isFirst }: HostedLetter, now: number): void {
    if (isFirst) this.begin()
    const { guest } = this
    if (!guest) return // He has asked for everything anew, and this is still from before.
    let letter
    try {
      letter = guest.read(bytes)
    } catch (error) {
      if (!(error instanceof Parted || error instanceof RangeError)) throw error
      console.warn(`a letter does not fit: ${error.message}`)
      this.guest = null
      return this.answers.again()
    }
    if (!letter) return
    if (letter.number === guest.newest) this.newestAt = cameAt
    // `at` is a time of the match. While its clock stands, or goes slowly since the machine has too much to do, each letter comes later by what it has lost, and not since its way was longer. Else this page took itself for so much ahead for up to a
    // minute, and its pictures were of long ago for the worker that draws: it showed 30 a second in place of 60 behind a pause and at the beginning, and in a large battle hardly any.
    if (speed < 100) this.pace.restart()
    this.answers.confirm(...guest.confirmation(), this.newestAt)
    this.events.push(...letter.events)
    for (const cell of letter.cells) this.cells.push(cell)
    for (const { name, kind } of letter.listed) (kind === GONE ? this.ended : this.told).add(name)
    for (const { about, isOfThing } of letter.notes) if (isOfThing) this.told.add(about)
    if (this.since === 0) this.since = now
    // He stays at his own place in time when only the letters have begun anew. But when the host has gone back in the match, or he was away for a while, he goes on from where it is now: nobody has to see what lies between.
    const off = letter.frame - this.before - this.ran
    if (this.ran === 0) this.before = guest.frame - 1
    else if (isFirst && Math.abs(off) > ELSEWHERE) {
      this.before = letter.frame - 1 - this.ran
      this.pace = new Pace()
      if (off < 0) this.backTo = letter.frame
    }
    const fresh = letter.listed.filter(({ kind }) => kind === NEW).length
    this.fullest = Math.max(this.fullest, fresh)
    this.isSettled ||= fresh <= Math.max(FEW, this.fullest / 4) || now - this.since > LONGEST
    const frame = letter.frame - this.before
    if (frame > 0) this.pace.heard(now, cameAt, frame, at, 0, Math.max(1, speed), frame)
  }
  private begin(): void {
    this.guest = new Guest(this.size.across, this.size.cells, this.player)
    this.events = []
    this.cells = []
    this.ended.clear()
    this.told.clear()
    this.series++
  }

  /** Enough is here for the first picture. */
  get isReady(): boolean { return this.isSettled && this.guest !== null }
  /** The newest letter that has been read. */
  get newest(): number { return this.guest?.newest ?? 0 }
  private get have(): number { return this.guest ? Math.max(0, this.guest.frame - this.before) : 0 }

  /** So many frames shall run now. */
  due(now: number, most: number): number {
    if (this.isOver) {
      const { from, ran } = this.ownClock ??= { from: now, ran: this.ran }
      return Math.max(0, Math.min(most, ran + Math.floor((now - from) / PERIOD) - this.ran))
    }
    const inTime = Math.min(this.have, this.pace.frame(now)), alone = Math.min(this.have + ALONE, Math.floor(this.pace.time(now)))
    return Math.max(0, Math.min(most, Math.max(inTime, this.have > 0 ? alone : 0) - this.ran))
  }
  time(now: number): number { return this.pace.time(now) }
  behind(now: number): number { return this.pace.behind(now) }
  /** For which frame of the host it is known where everybody is: nobody goes on for longer without a letter. */
  known(frame: number): number { return Math.min(frame, this.guest!.frame + ALONE) }
  wait(now: number): number { return this.have > this.ran ? this.pace.until(this.ran + 1, now) : PERIOD }
  get cushion(): number { return this.pace.cushion }

  /** A frame runs: its number with the host. */
  next(): number { return this.before + ++this.ran }
  takeEvents(): Heard[] {
    const { events } = this
    this.events = []
    return events
  }
  takeEnded(): Set<number> {
    const { ended } = this
    this.ended = new Set()
    return ended
  }
  takeTold(): Set<number> {
    const { told } = this
    this.told = new Set()
    return told
  }
  /** Pairs of a cell and what it is now. */
  takeCells(): number[] {
    const { cells } = this
    this.cells = []
    return cells
  }
}
