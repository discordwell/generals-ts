// What of the better graphics each picture has, in the worker that draws: as much of what the player has chosen as the card can bear.

import { WITHOUT } from '../../rust/enhance.ts'
import { picturesOf } from '../larger.ts'
import { memorySaid } from '../littlememory.ts'
import type { Spared } from '../sparing.ts'
import { CardTime, Crowd, StepDown } from '../stepdown.ts'

/** What a card could bear, for the next visit. */
export interface Borne {
  card: string
  points: number
  enhance: number
  /** So many steps of the pictures its memory could bear. Not there: as many as `enhance` has. */
  pictures?: number
}
export interface Chosen {
  /** A number of src/rust/enhance.ts */
  most: number
  /** Whoever tries something gets just that, however long it takes. */
  isFixed: boolean
  borne: Borne | null
  /** Addresses of the set of enlarged pictures. */
  art: string[]
}

interface Next { enhance: number; strength: number }

const PICTURES = 0x100
/** Cards that have too little for all of the better shapes, by their names, without the (R) and (TM) in them. "Radeon Graphics" and no more is the name of those that are a part of an AMD processor. */
const WEAK = /\bIntel.*\b(HD|UHD|Iris(?! *Xe)|GMA)\b|Mali|PowerVR|VideoCore|Adreno\D*[1-6]\d\d\b|GeForce (GT |MX|[2-8]\d\dM|9[1-4]\dM)|Radeon.*\b(HD|R[2-7]|Vega ([3-9]|1[01]))\b|Radeon Graphics\b|Apple A\d+ /i
export const isWeak = (card: string): boolean => WEAK.test(card.replace(/\((R|TM)\)/gi, ''))
/** What a card begins with that nobody has measured yet, for a picture of so many points. The light costs the most and is out of it, and for a weak one our own ground too: they come by and by where there is room, and nobody begins a game with pictures that come late. */
function guess(card: string, points: number): number {
  const isLarge = points > 3e6 // A screen with fine points has about 5 million.
  return isWeak(card) ? (isLarge ? 0x100 : 0x110) : 0xff0
}

const deviceMemory = memorySaid ?? 8
const picturesFor = deviceMemory >= 8 ? 15 : deviceMemory >= 4 ? 2 : 1

const STEADY = 20_000
/** So long at most nobody sees yet what he has chosen. */
const LONGEST = 15_000
/** So many times as long as it should be from one picture to the next is late. */
const LATE = 1.2
const BUSY = 0.6
/** So many milliseconds a card may need until it is as quick as before. */
const WAKES = 500

export class Graphics {
  private readonly gl: WebGL2RenderingContext
  private readonly card: { name: string; isProcessor: boolean }
  private readonly remember: (borne: Borne) => void
  private readonly isThere: (enhance: number) => boolean
  private readonly time: CardTime
  private readonly crowd = new Crowd()
  private asked: Chosen | null = null
  private most = 0
  /** So many steps of the pictures the memory of the card can bear, as far as one knows. */
  private room = 15
  private steps: StepDown | null = null
  /** Milliseconds from one picture to the next: as it should be at most, as the last one came, and as the last ones did */
  private between = 1000 / 60
  private came = 1000 / 60
  private gap = 1000 / 60
  /** How many milliseconds the card took for one of the last pictures, and how long it was from the one before the last to that one: null when there was nothing to show between them */
  took = 0
  private isQuick = false
  private isMaking = false
  waited: number | null = null
  /** When the last picture was drawn. 0: there was nothing to show since. */
  private drawn = 0
  private last = 0
  private since = 0
  private wakes = 0
  /** What the last picture had, and what those have that come until all is there that the player has chosen since */
  private shown: Next | null = null
  private held: { as: Next; until: number } | null = null

  /**
   * `isThere` makes what a step needs, and says whether it is ready. `tooMany` hears that the card cannot bear so many points, whatever else is left out. `hear` is told how long each picture took the card, by whoever measures.
   */
  constructor(gl: WebGL2RenderingContext, card: { name: string; isProcessor: boolean }, remember: (borne: Borne) => void, isThere: (enhance: number) => boolean, tooMany: () => void, hear: ((milliseconds: number) => void) | null) {
    this.gl = gl
    this.card = card
    this.remember = remember
    this.isThere = isThere
    this.time = new CardTime(gl, milliseconds => {
      hear?.(milliseconds)
      this.took = milliseconds
      if (this.held) return // That was a picture with what had been chosen before.
      if (this.isMaking || (this.steps && !this.steps.isLeast)) this.crowd.forget()
      else if (!this.asked?.isFixed && this.crowd.hear(milliseconds, performance.now())) tooMany()
      // A fence does not know of what the card did while the picture was still being said. So when pictures come late and it is busy for most of the time, it is the card that is late.
      this.steps?.took(this.gap > LATE * this.between && milliseconds > BUSY * this.between ? this.gap : milliseconds, this.came, this.between, performance.now(), this.isQuick, this.isMaking)
    })
  }
  /** Of the picture, or of the last one that there was: a card that is lost has one of none. */
  private get points(): number { return (this.counted = this.gl.drawingBufferWidth * this.gl.drawingBufferHeight || this.counted) }
  private counted = 0

  private choose({ most, isFixed, borne }: Chosen): void {
    this.steps = null
    this.most = isFixed || !this.card.isProcessor ? most : 0
    if (isFixed || this.most === 0) return
    const isKnown = borne?.card === this.card.name && borne.points > 0.8 * this.points
    this.room = isKnown ? borne.pictures ?? picturesOf(borne.enhance) : 15
    const pictures = Math.min(picturesOf(most), picturesFor, this.room)
    this.steps = new StepDown(pictures * PICTURES | most & (0xff | WITHOUT.samples), isKnown ? borne.enhance : guess(this.card.name, this.points), this.isThere)
    this.steps.spare(this.spared)
  }

  /** The processors have not enough time, and this goes, whatever the card could bear (src/browser/sparing.ts). */
  spare(what: Spared['graphics']): void {
    this.spared = what
    this.steps?.spare(what)
  }
  private spared: Spared['graphics'] = 'all'

  /** A new game: what had to go in the last one comes back sooner. */
  begin(): void { this.steps?.begin() }

  /** What the next picture has: a number of enhance.ts, and how much of the highest step of its light. */
  next(chosen: Chosen, now: number): Next {
    if (chosen.most !== this.asked?.most || chosen.isFixed !== this.asked.isFixed) {
      // In the middle of a game: what it needs is built beside the pictures that go on as they are. At its beginning the loading screen stands for as long.
      this.held = this.asked && !chosen.isFixed && this.shown ? { as: this.shown, until: now + LONGEST } : null
      this.choose(this.asked = chosen)
    }
    const next = this.steps?.next(now) ?? { enhance: this.most, strength: 1 }
    if (this.held && now < this.held.until && !this.isThere(next.enhance)) return this.held.as
    this.held = null
    this.shown = next
    if (!this.steps) return next
    if (next.enhance !== this.last) {
      this.last = next.enhance
      this.since = now
    } else if (this.since > 0 && now - this.since > STEADY) {
      this.since = 0
      this.remember({ card: this.card.name, points: this.points, enhance: next.enhance, pictures: this.room })
    }
    return next
  }
  /** The browser has taken the card away. Mostly it has too little memory. */
  lost(): void {
    if (!this.steps || picturesOf(this.last) === 0) return
    const borne = { card: this.card.name, points: this.points, enhance: this.last - PICTURES, pictures: picturesOf(this.last) - 1 }
    this.remember(borne)
    this.choose({ ...this.asked!, borne })
  }
  /** Nothing has changed since the last picture, so none is drawn, and the next one is not late. */
  rest(): void { this.drawn = 0 }
  /** Draws a picture and has an eye on how long the card takes. `between` are the milliseconds that it may take to the next one before something of the graphics goes: those of some 60 a second, also when more come (`isQuick`). `isMaking`: larger pictures are being made beside it. `isCalm`: there are fewer of them on purpose, and a card that has little to do takes its time: what it needs says nothing then, nor for a moment behind it. */
  draw(draw: () => void, between: number, isQuick: boolean, isMaking = false, isCalm = false): void {
    const now = performance.now()
    if (isCalm) this.wakes = now + WAKES
    if (now < this.wakes) {
      this.drawn = 0
      return draw()
    }
    this.isQuick = isQuick
    this.isMaking = isMaking
    this.between = between
    this.waited = this.drawn > 0 ? now - this.drawn : null
    this.came = Math.min(this.waited ?? between, 100)
    this.gap += (this.came - this.gap) / 15
    this.drawn = now
    this.time.begin()
    draw()
    this.time.end()
  }
}
