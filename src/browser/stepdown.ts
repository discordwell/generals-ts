// The better graphics (src/rust/enhance.ts) take the card time. Here the dearest part goes before a picture takes the card so long that fewer than 60 come in a second, and comes back when there has been room for it for a while.

import { WITHOUT } from '../rust/enhance.ts'
import { Comeback } from './comeback.ts'
import type { Spared } from './sparing.ts'

/** From the second step of the light on a point has several samples, if they are not left out. */
const hasSamples = (enhance: number): boolean => (enhance & 15) >= 2 && !(enhance & WITHOUT.samples)

/** From this step of the pictures on the ground is ours (rust/draw/src/enhance_ground.rs). */
const OWN_GROUND = 2

/** How many times as long a picture may take with a step as with the next one, as long as nobody has seen it: all of our own ground beside what is left of it, that beside the game's, and any other. */
const UNKNOWN_GROUND = 3, UNKNOWN_LEAN = 2, UNKNOWN = 1.4

interface Step {
  /** Of the number that says what is on (src/rust/enhance.ts) */
  bits: number
  /** How many times as long a picture takes with it as with the next one, if nobody has seen it, and as it was seen, until when that counts */
  usual: number
  worth: number
  until: number
}
/** A part of the better graphics: its steps from everything to nothing, and which one is on. Nothing before `floor` comes back, since the processors have no time for it. */
class Part {
  readonly steps: Step[] = []
  readonly comeback = new Comeback()
  at = 0
  floor = 0
  get last(): number { return this.steps.length - 1 }
  put(bits: number, usual = UNKNOWN): void { this.steps.push({ bits, usual, worth: 1, until: -Infinity }) }
  worthOf(at: number, now: number): number {
    const { usual, worth, until } = this.steps[at]!
    return now < until ? worth : usual
  }
}

/**
 * In the order in which they go: the light from the top down, and first of it the samples of a point, which cost the most and of which one sees the least; then our own ground; and the shapes, with our own models. Our ground takes three to six times as long as the
 * game's where a processor draws, since it reads 12 to 17 textures for each point and not 4. So it goes in two steps: what is left of it in between (`LEAN_COLOUR` in rust/draw/src/enhance_ground.rs) reads 4 to 8. Larger pictures need memory and hardly any time,
 * so they stay. None of them needs another one: what was no help comes back without the one that was.
 */
function partsOf(most: number): [light: Part, ground: Part, shapes: Part] {
  const light = new Part(), ground = new Part(), shapes = new Part(), pictures = most >> 8 & 15, steps = most & 15
  light.put(most & (15 | WITHOUT.samples))
  if (hasSamples(most)) light.put(WITHOUT.samples | steps)
  for (let step = steps - 1; step >= 0; step--) light.put((step >= 2 ? WITHOUT.samples : 0) | step)
  ground.put(pictures << 8, UNKNOWN_GROUND)
  if (pictures >= OWN_GROUND) {
    ground.put(WITHOUT.rich | pictures << 8, UNKNOWN_LEAN)
    ground.put(OWN_GROUND - 1 << 8)
  }
  for (let step = most >> 4 & 15; step >= 0; step--) shapes.put(step << 4)
  return [light, ground, shapes]
}

/** Of the time from one picture to the next the card may take so much. The browser and other windows want the rest. */
const TOO_LONG = 0.8
/** With what comes back it may take no more than this. */
const ROOM = 0.6
/** So many pictures say how long one takes: the one in the middle, since a picture for which something new is made takes long only once. And it has to be too long for so many milliseconds: an explosion before the camera is over sooner. */
const SEEN = 15, TOO_LONG_FOR = 1000
/** While larger pictures are made on the card beside it, it may take so many times as long: they will be there soon, and what goes for them would have to come back. */
const UNTIL_MADE = 2
/** Milliseconds from a change until the first picture is known that has it. */
const KNOWN = 150
/** So long the card needs, when fewer pictures come, until it is done with those that it still had to draw. */
const CATCHES_UP = 500
/** Milliseconds in which light goes and comes, so that nobody sees it jump. */
const GOES = 500, COMES = 1500
/** What was seen of a step counts for so long: a scene with other things in it takes another time. No more than this many times as long is believed. */
const FORGOTTEN = 300_000, MOST_WORTH = 8
/** Pictures that come so many times later than they should for so long are late, whatever the clock of the card says: it does not know of what the processor and the browser do for a step. */
const LATE = 1.2, LATE_FOR = 3000
/** They come sooner without a step when they need less than this part of the time. */
const SOONER = 0.85
/** So long, twice as long each time, no step is suspected any more when they came no sooner without any. */
const TRUSTED = 300_000, MOST_TRUSTED = 2_400_000

/** For each part which step is on */
type State = readonly number[]

export class StepDown {
  private readonly parts: [light: Part, ground: Part, shapes: Part]
  private readonly more: number
  /** What is on next, and since when what is on goes. */
  private leaving: { to: State; since: number } | null = null
  private changed = -Infinity
  private isComing = false
  private readonly last: number[] = []
  private readonly gaps: number[] = []
  private before = 0
  /** For how long pictures have taken the card too long, and since when they have been late */
  private long = 0
  private late = -1
  /** One step after the other goes, to see whether pictures come sooner then: what was on before, and how long it was from one picture to the next. */
  private trial: { from: State; gap: number } | null = null
  /** The part without a step of which pictures came sooner then. That may have been by chance: so it comes back as all else does, and only when they are late again with it is it known. */
  private suspect: Part | null = null
  /** Until when it is known that pictures come late whatever is on. */
  private trusted = -Infinity
  private trust = TRUSTED
  /** What was on before the last change, and how long a picture took. */
  private old: { at: State; took: number } | null = null
  private isMaking = false

  private readonly isThere: (enhance: number) => boolean

  /** Begins with no more of each part than `first` has, and with all pictures if it says nothing of them. `isThere` has made what a step needs, and is asked until it is so before one comes back. */
  constructor(most: number, first: number, isThere: (enhance: number) => boolean = () => true) {
    this.isThere = isThere
    this.parts = partsOf(most)
    this.more = most & ~(0xfff | WITHOUT.samples | WITHOUT.rich)
    const [light, ground, shapes] = this.parts, pictures = first & 0xf00 || 0xf00
    const begin = (part: Part, isBorne: (bits: number) => boolean): void => void (part.at = Math.max(0, part.steps.findIndex(({ bits }) => isBorne(bits))))
    begin(light, bits => (bits & 15) <= (first & 15) && (hasSamples(first) || !hasSamples(bits)))
    begin(ground, bits => (bits & 0xf00) <= pictures && (((bits | ~first) & WITHOUT.rich) !== 0 || (bits & 0xf00) < OWN_GROUND << 8))
    begin(shapes, bits => bits <= (first & 0xf0))
  }

  private get state(): State { return this.parts.map(({ at }) => at) }
  private enhanceOf(state: State): number { return this.parts.reduce((all, { steps }, i) => all | steps[state[i]!]!.bits, this.more) }

  /** What of it the processors leave. */
  spare(what: Spared['graphics']): void {
    for (const [i, part] of this.parts.entries()) part.floor = what === 'least' || (what === 'no light' && i === 0) ? part.last : 0
  }
  /** A new game: what had to go in the last one comes back sooner. */
  begin(): void {
    for (const { comeback } of this.parts) comeback.begin()
    this.trusted = -Infinity
    this.trust = TRUSTED
  }

  /** Nothing is left that could go. */
  get isLeast(): boolean { return !this.leaving && this.parts.every(({ at, last }) => at === last) }

  /** What the next picture has: a number of enhance.ts, and how much of the highest step of its light, from 0 to 1. */
  next(now: number): { enhance: number; strength: number } {
    const to = this.leaving?.to ?? this.state
    if (this.parts.some(({ floor }, i) => to[i]! < floor)) this.leaving = { to: this.parts.map(({ floor }, i) => Math.max(floor, to[i]!)), since: this.leaving?.since ?? now }
    let strength = this.isComing ? Math.min(1, (now - this.changed) / COMES) : 1
    if (this.leaving) {
      strength = this.leaving.to[0] !== this.parts[0].at ? 1 - (now - this.leaving.since) / GOES : 0
      if (strength <= 0) {
        this.turnTo(this.leaving.to, now)
        strength = 1
      }
    }
    return { enhance: this.enhanceOf(this.state), strength }
  }
  private turnTo(to: State, now: number): void {
    this.isComing = to[0]! < this.parts[0].at
    for (const [i, part] of this.parts.entries()) {
      if (to[i]! > part.at) part.comeback.went(now)
      else if (to[i]! < part.at) part.comeback.came(now)
      else part.comeback.rest() // One thing after the other
      part.at = to[i]!
    }
    this.leaving = null
    this.changed = now
    this.last.length = this.gaps.length = 0
  }

  /** The step that goes next of these, which is the first that is left, and null when none is. */
  private without(state: State): State | null {
    const which = this.parts.findIndex(({ last }, i) => state[i]! < last)
    return which < 0 ? null : state.map((at, i) => i === which ? at + 1 : at)
  }
  /** What a picture took before the last change and takes since says what the steps are worth that went or came. */
  private learn(middle: number, now: number): void {
    const { old, parts } = this
    this.old = null
    if (!old) return
    const between = parts.flatMap(({ at, steps }, i) => steps.slice(Math.min(at, old.at[i]!), Math.max(at, old.at[i]!))), isFewer = parts.some(({ at }, i) => at > old.at[i]!)
    const each = (isFewer ? old.took / middle : middle / old.took) ** (1 / between.length)
    for (const step of between) Object.assign(step, { worth: Math.min(Math.max(each, 1.05), MOST_WORTH), until: now + FORGOTTEN })
  }

  /** When there were more than some 60 pictures a second last */
  private quick = -Infinity
  /**
   * A picture took the card so many milliseconds, it came `gap` after the one before, and it should be `between`. `isQuick`: more than some 60 come in a second. Those go before anything does here (`Even` in sparing.ts), but something may come back.
   * `isMaking`: larger pictures are being made on the card beside it (`Larger.isMaking`).
   */
  took(milliseconds: number, gap: number, between: number, now: number, isQuick = false, isMaking = false): void {
    const { last, gaps, parts } = this, isCatchingUp = !isQuick && now - this.quick < CATCHES_UP, passed = Math.min(now - this.before, 100)
    this.before = now
    if (isQuick) this.quick = now
    if (isCatchingUp || (this.isMaking && !isMaking)) {
      last.length = gaps.length = this.long = 0
      this.late = -1
    }
    this.isMaking = isMaking
    if (this.leaving || now - this.changed < KNOWN || isCatchingUp) return
    if (last.push(milliseconds) > SEEN) last.shift()
    if (gaps.push(gap) > SEEN) gaps.shift()
    if (last.length < SEEN) return
    const middle = last.toSorted((a, b) => a - b)[SEEN >> 1]!, { state } = this, next = this.without(state), most = between * (isMaking ? UNTIL_MADE : 1)
    // The mean, since a screen shows a picture for one turn or for two; without the longest, which something else may have held up.
    const usual = (gaps.reduce((sum, gap) => sum + gap, 0) - Math.max(...gaps)) / (SEEN - 1), isLate = usual > LATE * most
    if (!isLate) this.late = -1
    else if (this.late < 0) this.late = now
    this.learn(middle, now)

    const isTooLong = middle > TOO_LONG * most && !isQuick
    this.long = isTooLong ? this.long + passed : 0
    /** One step more of a part may come, and first of the one that one would miss the most. */
    let comes = -1
    for (const [i, part] of parts.entries()) {
      if (part.at > part.floor && part.comeback.isTime(!isTooLong && !isLate && middle * part.worthOf(part.at - 1, now) <= ROOM * between ? 'enough' : 'none', middle, now)) comes = i
    }
    if (isTooLong && next) {
      if (this.long < TOO_LONG_FOR) return
      let to = next
      const restOf = (to: State): number => parts.reduce((rest, { at, steps }, i) => steps.slice(at, to[i]).reduce((rest, _, k) => rest / parts[i]!.worthOf(at + k, now), rest), middle)
      for (let more = this.without(to); more && restOf(to) > TOO_LONG * most; more = this.without(to)) to = more
      this.trial = null
      return this.leaveFor(to, middle, now)
    }
    if (this.trial) {
      const { from, gap } = this.trial, which = parts.findLastIndex(({ at }, i) => at > from[i]!)
      if (which >= 0 && usual < SOONER * gap) {
        // That may be it. All else was no help, and is there again.
        this.trial = null
        this.suspect = parts[which]!
        return this.turnTo(from.map((at, i) => i === which ? parts[i]!.at : Math.max(at, parts[i]!.floor)), now)
      }
      if (next) return this.leaveFor(next, middle, now)
      this.trial = null
      this.trusted = now + this.trust
      this.trust = Math.min(2 * this.trust, MOST_TRUSTED)
      return this.turnTo(from.map((at, i) => Math.max(at, parts[i]!.floor)), now)
    }
    if (isLate && now - this.late > LATE_FOR && now > this.trusted && next) {
      const { suspect } = this
      this.suspect = null
      if (suspect?.comeback.isNew(now) && suspect.at < suspect.last) {
        Object.assign(suspect.steps[suspect.at]!, { worth: Infinity, until: now + FORGOTTEN })
        this.leaving = { to: parts.map(part => part === suspect ? part.at + 1 : part.at), since: now }
        return
      }
      this.trial = { from: state, gap: usual }
      return this.leaveFor(next, middle, now)
    }
    if (comes < 0) return
    const to = state.map((at, i) => i === comes ? at - 1 : at)
    if (!this.isThere(this.enhanceOf(to))) return
    this.old = { at: state, took: middle }
    this.turnTo(to, now)
  }
  private leaveFor(to: State, took: number, now: number): void {
    this.old = { at: this.state, took }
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
