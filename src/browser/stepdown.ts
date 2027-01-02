// The better graphics (src/rust/enhance.ts) take the card time. Here the dearest step goes before a picture takes the card so long that fewer than 60 come in a second, and comes back when there has been room for it for a while.

import { WITHOUT } from '../rust/enhance.ts'
import type { Spared } from './sparing.ts'

/** From the second step of the light on a point has several samples, if they are not left out. */
const hasSamples = (enhance: number): boolean => (enhance & 15) >= 2 && !(enhance & WITHOUT.samples)

/** From this step of the pictures on the ground is ours (rust/draw/src/enhance_ground.rs). */
const OWN_GROUND = 2

/**
 * From everything to the least: the samples of a point, of which one sees the least, then the light, then our own ground, and the shapes, which cost the least. Our ground takes three to six times as long as the game's where a processor
 * draws, since it reads 12 to 17 textures for each point and not 4. So it goes in two steps: what is left of it in between (`LEAN_COLOUR` in rust/draw/src/enhance_ground.rs) reads 4 to 8. Larger pictures need memory and hardly any time, so they stay.
 */
export function stepsOf(most: number): number[] {
  const steps = [most]
  let pictures = most >> 8 & 15, shapes = most >> 4 & 15, light = most & 15
  const put = (): void => void steps.push((light >= 2 ? WITHOUT.samples : 0) | pictures << 8 | shapes << 4 | light)
  if (hasSamples(most)) put()
  while (light > 0) (light--, put())
  if (pictures >= OWN_GROUND) {
    steps.push(WITHOUT.rich | steps.at(-1)!)
    pictures = OWN_GROUND - 1
    put()
  }
  while (shapes > 0) (shapes--, put())
  return steps
}

/** Of the time from one picture to the next the card may take so much. The browser and other windows want the rest. */
const TOO_LONG = 0.8
/** With what comes back it may take no more than this. */
const ROOM = 0.6
/** So many pictures say how long one takes: the one in the middle, since a picture for which something new is made takes long only once. */
const SEEN = 15
/** Milliseconds from a change until the first picture is known that has it. */
const KNOWN = 150
/** So long the card needs, when fewer pictures come, until it is done with those that it still had to draw. */
const CATCHES_UP = 500
/** Milliseconds in which light goes and comes, so that nobody sees it jump. */
const GOES = 500, COMES = 1500
/** So long there has to be room before something comes back, and twice as long each time that it could not stay for two minutes. */
const PATIENCE = 10_000, MOST_PATIENCE = 300_000, STAYED = 120_000
/** How many times as long a picture may take with a step, as long as nobody has seen it: all of our own ground beside what is left of it, that beside the game's, and any other. */
const UNKNOWN_GROUND = 3, UNKNOWN_LEAN = 2, UNKNOWN = 1.4
/** Pictures that come so many times later than they should for so long are late, whatever the clock of the card says: it does not know of what the processor and the browser do for a step. */
const LATE = 1.2, LATE_FOR = 2000
/** They come sooner without a step when they need less than this part of the time. */
const SOONER = 0.85
/** So long a step stays away without which they came sooner; and for so long, twice as long each time, no step is suspected any more when they came no sooner without any. */
const FORGOTTEN = 300_000, TRUSTED = 300_000, MOST_TRUSTED = 2_400_000

export class StepDown {
  private readonly steps: number[]
  private at: number
  /** The step that is on next, and since when the one before goes. */
  private leaving: { to: number; since: number } | null = null
  private changed = -Infinity
  private isComing = false
  private readonly last: number[] = []
  private readonly gaps: number[] = []
  /** Since when pictures have been late */
  private late = -1
  /** One step after the other goes, to see whether pictures come sooner then: from which one on, and how long it was from one picture to the next. */
  private trial: { from: number; gap: number } | null = null
  /** Until when it is known of a step that pictures come late with it, and of all that it is none of them. */
  private readonly slow: number[]
  private trusted = -Infinity
  private trust = TRUSTED
  /** When there was no room for one step more */
  private crowded = 0
  private patience = PATIENCE
  /** For each step how many times as long a picture takes as with the next one. */
  private readonly worth: number[]
  /** The step before the last change, and how long a picture took. */
  private old: { at: number; took: number } | null = null

  private readonly isThere: (enhance: number) => boolean

  /** Begins with no more of each part than `first` has, and with all pictures if it says nothing of them. `isThere` has made what a step needs, and is asked until it is so before one comes back. */
  constructor(most: number, first: number, isThere: (enhance: number) => boolean = () => true) {
    this.isThere = isThere
    this.steps = stepsOf(most)
    const begin = this.steps.findIndex(step => (step & 0xf00) <= (first & 0xf00 || 0xf00) && (step & 0xf0) <= (first & 0xf0) && (step & 15) <= (first & 15) && ((step | ~first) & WITHOUT.rich || (step & 0xf00) < OWN_GROUND << 8) && (hasSamples(first) || !hasSamples(step)))
    this.at = begin < 0 ? this.steps.length - 1 : begin
    this.worth = this.steps.map((step, at) => step & WITHOUT.rich ? UNKNOWN_LEAN : (this.steps[at + 1] ?? 0) & WITHOUT.rich ? UNKNOWN_GROUND : UNKNOWN)
    this.slow = this.steps.map(() => -Infinity)
  }

  /** Nothing of the steps before this one comes back, since the processors have no time for it. */
  private floor = 0
  spare(what: Spared['graphics']): void {
    const last = this.steps.length - 1, dark = this.steps.findIndex(step => (step & 15) === 0)
    this.floor = what === 'all' ? 0 : what === 'least' || dark < 0 ? last : dark
  }

  /** Nothing is left that could go. */
  get isLeast(): boolean { return this.at === this.steps.length - 1 && !this.leaving }

  /** What the next picture has: a number of enhance.ts, and how much of the highest step of its light, from 0 to 1. */
  next(now: number): { enhance: number; strength: number } {
    if (this.at < this.floor && (this.leaving?.to ?? 0) < this.floor) this.leaving = { to: this.floor, since: this.leaving?.since ?? now }
    const { steps, leaving } = this
    let strength = this.isComing ? Math.min(1, (now - this.changed) / COMES) : 1
    if (leaving) {
      const isLight = ((steps[this.at]! ^ steps[leaving.to]!) & 15) !== 0
      strength = isLight ? 1 - (now - leaving.since) / GOES : 0
      if (strength <= 0) {
        this.turnTo(leaving.to, now)
        strength = 1
      }
    }
    return { enhance: steps[this.at]!, strength }
  }
  private turnTo(to: number, now: number): void {
    this.isComing = to < this.at && ((this.steps[this.at]! ^ this.steps[to]!) & 15) !== 0
    this.at = to
    this.leaving = null
    this.changed = now
    this.last.length = this.gaps.length = 0
  }

  /** When there were more than some 60 pictures a second last */
  private quick = -Infinity
  /**
   * A picture took the card so many milliseconds, it came `gap` after the one before, and it should be `between`. `isQuick`: more than some 60 come in a second. Those go before anything does here (`Even` in sparing.ts), but something may come back.
   */
  took(milliseconds: number, gap: number, between: number, now: number, isQuick = false): void {
    const { at, last, gaps, steps, worth, old } = this
    if (isQuick) this.quick = now
    else if (now - this.quick < CATCHES_UP) last.length = gaps.length = 0
    if (this.leaving || now - this.changed < KNOWN || (!isQuick && now - this.quick < CATCHES_UP)) return
    if (last.push(milliseconds) > SEEN) last.shift()
    if (gaps.push(gap) > SEEN) gaps.shift()
    if (last.length < SEEN) return
    const middle = last.toSorted((a, b) => a - b)[SEEN >> 1]!
    // The mean, since a screen shows a picture for one turn or for two; without the longest, which something else may have held up.
    const usual = (gaps.reduce((sum, gap) => sum + gap, 0) - Math.max(...gaps)) / (SEEN - 1), isLate = usual > LATE * between
    if (!isLate) this.late = -1
    else if (this.late < 0) this.late = now
    if (old) {
      const each = (at > old.at ? old.took / middle : middle / old.took) ** (1 / Math.abs(at - old.at))
      for (let i = Math.min(at, old.at); i < Math.max(at, old.at); i++) worth[i] = Math.min(Math.max(each, 1.05), 3)
      this.old = null
    }
    if (at <= this.floor || isLate || now < this.slow[at - 1]! || middle * worth[at - 1]! > ROOM * between) this.crowded = now
    const isLast = at === steps.length - 1
    if (middle > TOO_LONG * between && !isLast && !isQuick) {
      let to = at
      for (let rest = middle; to < steps.length - 1 && rest > TOO_LONG * between; to++) rest /= worth[to]!
      if (this.isComing && now - this.changed < STAYED) this.patience = Math.min(2 * this.patience, MOST_PATIENCE)
      this.trial = null
      return this.leaveFor(to, middle, now)
    }
    if (this.trial && this.trial.from < this.floor) this.trial = null
    if (this.trial) {
      const { from, gap } = this.trial
      if (usual < SOONER * gap) {
        this.slow[at - 1] = now + FORGOTTEN
        this.trial = null
      } else if (!isLast) return this.leaveFor(at + 1, middle, now)
      else {
        this.trial = null
        this.trusted = now + this.trust
        this.trust = Math.min(2 * this.trust, MOST_TRUSTED)
        return this.turnTo(from, now)
      }
    }
    if (isLate && now - this.late > LATE_FOR && now > this.trusted && !isLast) {
      this.trial = { from: at, gap: usual }
      this.leaveFor(at + 1, middle, now)
    } else if (now - Math.max(this.crowded, this.changed) > this.patience && this.isThere(steps[at - 1]!)) {
      this.old = { at, took: middle }
      this.turnTo(at - 1, now)
    }
  }
  private leaveFor(to: number, took: number, now: number): void {
    this.old = { at: this.at, took }
    this.leaving = { to, since: now }
  }
}

/** A picture for which the card takes so many milliseconds, when all is left out that can be: fewer than 30 come in a second then. */
const CROWDED = 28
/** It is so for the middle one of at least so many pictures, or of at least a few where hardly any come, and over so many milliseconds. */
const CROWD = 60, FEW = 4, CROWDED_FOR = 4000, FEW_FOR = 8000
/** So long it takes until pictures of another size come. */
const SETTLES = 3000

/** Tells when a picture has too many points for its card, whatever else is left out of it: a small card before a screen of 3840 by 2160 has eight million to fill. */
export class Crowd {
  private readonly last: number[] = []
  private since = -Infinity
  /** Milliseconds that the card took for a picture, and now. */
  hear(milliseconds: number, now: number): boolean {
    if (this.since === -Infinity) this.since = now
    if (now < this.since) return false
    this.last.push(milliseconds)
    const long = now - this.since
    if (!(long >= CROWDED_FOR && this.last.length >= CROWD) && !(long >= FEW_FOR && this.last.length >= FEW)) return false
    const isCrowded = this.last.sort((a, b) => a - b)[this.last.length >> 1]! > CROWDED
    this.last.length = 0
    this.since = isCrowded ? now + SETTLES : now
    return isCrowded
  }
  /** Something was given back or left out: what was seen before says nothing any more. */
  forget(): void {
    this.last.length = 0
    this.since = -Infinity
  }
}

/** Milliseconds from one look whether a picture is ready to the next */
const LOOKS = 2

/** Tells how long the card needed for each picture, some pictures later: by its own clock, or where the browser does not give that by looking every few milliseconds whether it is ready. */
export class CardTime {
  private readonly gl: WebGL2RenderingContext
  private readonly tell: (milliseconds: number) => void
  private clock: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null = null
  private readonly asked: WebGLQuery[] = []
  private readonly free: WebGLQuery[] = []
  private ready = 0

  constructor(gl: WebGL2RenderingContext, tell: (milliseconds: number) => void) {
    this.gl = gl
    this.tell = tell
    this.start()
    gl.canvas.addEventListener('webglcontextrestored', () => this.start())
  }
  /** At the start, and when the card comes back after it was lost: it knows nothing any more of what it was asked before. */
  private start(): void {
    this.clock = this.gl.getExtension('EXT_disjoint_timer_query_webgl2') as typeof this.clock
    this.asked.length = this.free.length = 0
  }

  begin(): void {
    const { gl, clock, asked, free } = this
    if (!clock) return
    const isBroken = gl.getParameter(clock.GPU_DISJOINT_EXT) as boolean
    while (asked.length > 0 && gl.getQueryParameter(asked[0]!, gl.QUERY_RESULT_AVAILABLE)) {
      const query = asked.shift()!
      if (!isBroken) this.tell((gl.getQueryParameter(query, gl.QUERY_RESULT) as number) / 1e6)
      free.push(query)
    }
    const query = free.pop() ?? gl.createQuery()
    gl.beginQuery(clock.TIME_ELAPSED_EXT, query)
    asked.push(query)
  }
  end(): void {
    const { gl, clock } = this
    if (clock) return gl.endQuery(clock.TIME_ELAPSED_EXT)
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    if (!fence) return
    gl.flush()
    // It begins with one picture when it is ready with the one before. When this worker is busy it looks late, so what counts is when the card was last seen at work.
    const from = Math.max(performance.now(), this.ready)
    let atWork = from
    const look = (): void => {
      const now = performance.now()
      if (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost()) {
        atWork = Math.max(atWork, now)
        return void setTimeout(look, LOOKS)
      }
      gl.deleteSync(fence)
      this.ready = Math.max(atWork, Math.min(now, atWork + LOOKS))
      this.tell(this.ready - from)
    }
    setTimeout(look, LOOKS)
  }
}
