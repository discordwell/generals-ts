// What gives way on a machine whose processors have not enough time for the rules, the page and the picture at once, and in which order: a second of the game takes a second, so the picture goes first, then what is only to be seen, and then the
// steps of the game (src/rust/steps.ts). docs/large-battles.md, "When it is too much for the machine". What the graphics card has no time for is not decided here but in stepdown.ts.

import { Comeback } from './comeback.ts'

/** What is left at a level. `pictures`: so many a second on the screen, at most. `rounds`: milliseconds from one time that the page hears of the game to the next, at least. */
export interface Spared {
  pictures: number
  /** Of the better graphics: all, those without the light, or as little as there is */
  graphics: 'all' | 'no light' | 'least'
  rounds: number
  /** Smoke, debris and the like: all, or only the important ones, as the original does on a slow machine */
  isFew: boolean
}
/** From what one misses least to what one misses most. 20 pictures come before anything that is to be seen goes, and nothing goes below them. */
export const LEVELS: readonly Spared[] = [
  { pictures: Infinity, graphics: 'all', rounds: 0, isFew: false },
  { pictures: 60, graphics: 'all', rounds: 0, isFew: false },
  { pictures: 45, graphics: 'all', rounds: 0, isFew: false },
  { pictures: 30, graphics: 'all', rounds: 0, isFew: false },
  { pictures: 20, graphics: 'all', rounds: 50, isFew: false },
  { pictures: 20, graphics: 'no light', rounds: 50, isFew: false },
  { pictures: 20, graphics: 'least', rounds: 50, isFew: false },
  { pictures: 20, graphics: 'least', rounds: 50, isFew: true },
  { pictures: 20, graphics: 'least', rounds: 100, isFew: true },
]
/**
 * Where there is a processor for each thread fewer pictures give the rules hardly any more time. But what they tell the page they tell on their own thread, and with thousands of units that is a tenth of it: so it hears of every second frame, and what moves is shown on its way
 * as ever. Nobody sees that, and it helps: so it goes first, and 60 pictures are left only before the steps of the game go.
 */
export const TELLS: readonly Spared[] = [LEVELS[0]!, { ...LEVELS[0]!, rounds: 50 }, { ...LEVELS[1]!, rounds: 50 }]
/** So many milliseconds behind its time a frame of the rules may begin. */
const LATE = 50
/** When that is so for this long, and it does not come nearer, one thing more goes, and that has as long to show what it brings. */
const SOON = 400
const NEARER = 0.95
/** It may come back when the rules need no more than this part of their time, and are not late. */
const ROOM = 0.7

export class Sparing {
  level = 0
  /** So many pictures a second come when nothing is spared (`shownOf`). A level that leaves as many as there are is passed over. */
  shown = 60
  private readonly levels: readonly Spared[]
  private changed = -Infinity
  /** Since when frames have been late */
  private late = -1
  /** How late it was when somebody looked last whether it comes nearer */
  private was = 0
  private readonly comeback = new Comeback()

  constructor(levels: readonly Spared[] = LEVELS) { this.levels = levels }

  get now(): Spared { return this.levels[this.level]! }
  get most(): number { return this.levels.length - 1 }
  /** Nothing is left that could go. */
  get isSpent(): boolean { return this.levels.slice(this.level + 1).every(level => this.isSame(level, this.now)) }

  /** A new game has all. */
  begin(): void {
    this.level = 0
    this.late = -1
    this.comeback.begin()
  }
  /** Behind each frame of the rules: how many milliseconds late it began, how many it took, and how many there are for one. Whether the level is another one now */
  saw(behind: number, took: number, period: number, now: number): boolean {
    if (behind <= LATE) this.late = -1
    else if (this.late < 0) {
      this.late = now
      this.was = behind
    }
    if (this.late >= 0 && !this.isSpent && now - Math.max(this.late, this.changed) >= SOON) {
      // After one long frame, whatever it was, it comes nearer by itself.
      const isNearer = behind < NEARER * this.was
      this.was = behind
      if (!isNearer) return this.turnTo(1, now)
      this.changed = now
    }
    return this.level > 0 && this.comeback.isTime(behind <= LATE && took <= ROOM * period ? 'enough' : 'none', took, now) && this.turnTo(-1, now)
  }
  private turnTo(way: 1 | -1, now: number): boolean {
    const before = this.now
    do this.level += way
    while (this.level > 0 && this.isSame(this.now, before))
    while (this.level > 0 && this.isSame(this.now, this.levels[this.level - 1]!)) this.level--
    this.changed = now
    if (way > 0) this.comeback.went(now)
    else this.comeback.came(now)
    return true
  }
  private isSame(a: Spared, b: Spared): boolean {
    return Math.min(a.pictures, this.shown) === Math.min(b.pictures, this.shown) && a.graphics === b.graphics && a.rounds === b.rounds && a.isFew === b.isFew
  }
}

/**
 * Every so manieth picture of a screen that shows one each `step` milliseconds, so that all stand equally long and no more than these come in a second. A tenth less may come than asked for, so 60 are 72 on a screen of 144 and all on one of 75 or 90. Only where
 * fewer than 60 are left it is never more than that.
 */
export const everyOf = (step: number, pictures: number, spared: number): number =>
  Math.max(1, Math.floor(1000 / step / (Math.min(pictures, Math.max(spared, 60)) * 0.9)), spared < 60 ? Math.ceil(1000 / step / (spared * 1.1)) : 1)

/** Whether it is time for the next picture, when each shall stand for so many turns of the screen. By the time and not by counting: while a picture is drawn the turns go by unheard. */
export const isPictureDue = (now: number, drawnAt: number, every: number, step: number): boolean => now - drawnAt > (every - 0.5) * step

/**
 * Whether a game that somebody plays alone stands still since nobody sees the page. The browser says when it is hidden. Where it does not, a page that is covered is only asked for no picture any more, and a slow computer asks for the next one late:
 * its clock goes on. `unasked`: so many milliseconds this thread has been free without being asked for one.
 */
export const isUnseen = (isHidden: boolean, unasked: number): boolean => isHidden || unasked > COVERED
const COVERED = 3000

/** So many turns of a screen a picture stands where some 60 come in a second. What is more than that goes before anything of the graphics does. */
export const sixtyOf = (step: number): number => everyOf(step, 60, Infinity)
/** So many pictures a second there are at most where the player wants so many, as `LEVELS` count them: some 60 are 60, also on a screen of 75 or 90. */
export const shownOf = (step: number, pictures: number): number => everyOf(step, pictures, Infinity) < sixtyOf(step) ? pictures : Math.min(pictures, 60)

/** Pictures come after two turns of the screen each when the worker that draws, or the card, needs more than this part of one turn for the middle one of the last: some would come after one and some after two, and that one sees. */
const FULL = 0.9, CARD_FULL = 0.8
/** Or when so many of the last came at least a turn too late, whatever those two say: the browser has something to do for each of them too. */
const LATE_ONES = 0.2
/** So many are looked at, and it has to be so for so long. One that takes long, or some that follow each other when something is seen for the first time, change nothing: fewer pictures are no help against that. */
const SEEN = 30, FULL_FOR = 1000
/** They come sooner again when the middle one for the worker, and nine of ten for the card, would take no more than this part of the time. */
const ROOMY = 0.7, CARD_ROOMY = 0.7, NINE = 0.9
/** A card that has less to do goes slower, and then a picture takes it up to so many times as long. */
const SLOWEST = 3
/** When they came late and nobody knows why: after so long it is seen whether fewer are a help, which is when no more than this part of them still comes late in the same time. If not they are as many as before, and lateness is no reason any more for so long. */
const SHOWS = 2000, HELPS = 0.5, TRUSTED = 300_000
/** No fewer than 20 pictures a second */
const LONGEST = 50

/** What a picture cost, in milliseconds */
export interface Cost {
  /** The worker that draws, with the tapes since the one before */
  worker: number
  card: number
  /** It came at least one turn of the screen later than it should. */
  isLate: boolean
}

/** How many turns of the screen a picture stands, by what it costs: so that they come evenly, and not as they happen to be ready. What the card costs counts only as long as more than some 60 come: from there on the graphics give way (stepdown.ts). */
export class Even {
  turns = 1
  /** What was too much when they became fewer last, for tools */
  why = ''
  private step = 0
  private before = 0
  private changed = 0
  private full = 0
  private readonly seen: (Cost & { at: number })[] = []
  private readonly comeback = new Comeback()
  /** What the card needed before they became fewer, until it is known what it needs since, and how many times as much that is */
  private needed = 0
  private slower = 1
  /** They are fewer only because they came late: how many they were, and how many of them came late in the same time. */
  private trial: { turns: number; late: number } | null = null
  private trusted = -Infinity

  /** A new game: they are as many as they were, and come back sooner. */
  begin(): void {
    this.comeback.begin()
    this.trusted = -Infinity
  }

  /**
   * `step`: from one turn of the screen to the next. `isMaking`: larger pictures are being made on the card beside it, which will be over (`Larger.isMaking`). Until then what the card needs says nothing, and they become fewer only when most of them come late
   * anyway, so that nobody has fewer than before.
   */
  took(cost: Cost, step: number, now: number, isMaking = false): void {
    // On another screen they come as often as before, until there has been room for more for a while.
    if (this.step > 0 && Math.abs(step / this.step - 1) > 0.1) this.turnTo(Math.max(1, Math.round(this.turns * this.step / step)), now)
    this.step = step
    const { seen, comeback } = this, passed = Math.min(now - this.before, LONGEST)
    this.before = now
    if (seen.push({ ...cost, at: now }) > SEEN) seen.shift()
    if (seen.length < SEEN) return
    const part = (of: 'worker' | 'card', part: number): number => seen.map(cost => cost[of]).sort((a, b) => a - b)[Math.floor(part * SEEN)]!
    const worker = part('worker', 0.5), card = part('card', 0.5), late = seen.filter(({ isLate }) => isLate).length / SEEN, sixty = sixtyOf(step)
    const lateIn = late / (now - seen[0]!.at)
    if (this.trial && now - this.changed > SHOWS) {
      const { trial } = this
      this.trial = null
      if (lateIn > HELPS * trial.late) {
        this.trusted = now + TRUSTED
        return this.turnTo(trial.turns, now)
      }
    }
    if (this.needed > 0 && now - this.changed > FULL_FOR) {
      this.slower = Math.min(Math.max(1, card / this.needed), SLOWEST)
      this.needed = 0
    }

    const isTooMuch = (turns: number): boolean => worker > FULL * turns * step || (turns < sixty && !isMaking && card > CARD_FULL * turns * step)
    const isKnown = isTooMuch(this.turns), isLate = this.turns < sixty && late > (isMaking ? 0.5 : LATE_ONES) && now > this.trusted
    this.full = isKnown || isLate ? this.full + passed : Math.max(0, this.full - 2 * passed)
    if (isKnown || isLate) {
      if (this.full < FULL_FOR || (this.turns + 1) * step > LONGEST * 1.1) return
      this.why = `${worker > FULL * this.turns * step ? `the worker ${worker.toFixed(1)} ms` : isKnown ? `the card ${card.toFixed(1)} ms` : `${Math.round(100 * late)} of 100 late`}`
      const trial = isKnown ? null : { turns: this.turns, late: lateIn }
      let turns = this.turns + 1
      while (turns < sixty && isTooMuch(turns)) turns++
      this.turnTo(turns, now)
      comeback.went(now)
      this.needed = card
      this.trial = trial
      return
    }
    if (this.turns === 1) return
    const most = part('card', NINE) / this.slower, could = (turns: number, part: number): boolean => worker <= ROOMY * turns * step && (turns >= sixty || most <= part * turns * step)
    let turns = this.turns - 1
    while (turns > 1 && could(turns - 1, CARD_ROOMY)) turns--
    if (!comeback.isTime(late > LATE_ONES ? 'none' : could(turns, CARD_ROOMY) ? 'enough' : could(turns, 1) ? 'hardly' : 'none', Math.max(worker, card), now)) return
    this.turnTo(turns, now)
    comeback.came(now)
  }
  private turnTo(turns: number, now: number): void {
    this.turns = turns
    this.changed = now
    this.seen.length = this.full = this.needed = 0
    this.trial = null
  }
}
