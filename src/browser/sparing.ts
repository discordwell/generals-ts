// What gives way on a machine whose processors have not enough time for the rules, the page and the picture at once, and in which order: a second of the game takes a second, so the picture goes first, then what is only to be seen, and then the
// steps of the game (src/rust/steps.ts). docs/large-battles.md, "When it is too much for the machine". What the graphics card has no time for is not decided here but in stepdown.ts.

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
 * Where there is a processor for each thread fewer pictures than 60 would give the rules no more time. But what they tell the page they tell on their own thread, and with thousands of units that is a tenth of it: so it hears of every second frame, and what moves is shown on its way
 * as ever.
 */
export const TELLS: readonly Spared[] = [LEVELS[0]!, LEVELS[1]!, { ...LEVELS[1]!, rounds: 50 }]
/** So many milliseconds behind its time a frame of the rules may begin. */
const LATE = 50
/** When that is so for this long, and it does not come nearer, one thing more goes, and that has as long to show what it brings. */
const SOON = 400
const NEARER = 0.95
/** It is there again when the rules have needed no more than this part of their time, and were never late, for so long; twice as long each time that it could not stay for a minute. */
const ROOM = 0.7, PATIENCE = 8_000, MOST_PATIENCE = 240_000, STAYED = 60_000

export class Sparing {
  level = 0
  /** So many pictures a second come when nothing is spared (`shownOf`). A level that leaves as many as there are is passed over. */
  shown = 60
  private readonly levels: readonly Spared[]
  private changed = -Infinity
  /** Since when frames have been late, and since when there is room */
  private late = -1
  private roomy = -1
  /** How late it was when somebody looked last whether it comes nearer */
  private was = 0
  private cameBack = -Infinity
  private patience = PATIENCE

  constructor(levels: readonly Spared[] = LEVELS) { this.levels = levels }

  get now(): Spared { return this.levels[this.level]! }
  get most(): number { return this.levels.length - 1 }
  /** Nothing is left that could go. */
  get isSpent(): boolean { return this.level === this.most }

  /** Behind each frame of the rules: how many milliseconds late it began, how many it took, and how many there are for one. Whether the level is another one now */
  saw(behind: number, took: number, period: number, now: number): boolean {
    if (behind <= LATE) this.late = -1
    else if (this.late < 0) {
      this.late = now
      this.was = Infinity
    }
    if (behind > LATE || took > ROOM * period) this.roomy = -1
    else if (this.roomy < 0) this.roomy = now
    if (this.late >= 0 && !this.isSpent && now - Math.max(this.late, this.changed) >= SOON) {
      const isNearer = behind < NEARER * this.was && this.was < Infinity
      this.was = behind
      if (isNearer) {
        this.changed = now
        return false
      }
      if (now - this.cameBack < STAYED) this.patience = Math.min(2 * this.patience, MOST_PATIENCE)
      this.cameBack = -Infinity
      return this.turnTo(1, now)
    }
    if (this.roomy < 0 || this.level === 0 || now - Math.max(this.roomy, this.changed) < this.patience) return false
    this.cameBack = now
    return this.turnTo(-1, now)
  }
  private turnTo(way: 1 | -1, now: number): boolean {
    const before = this.now
    do this.level += way
    while (this.level > 0 && !this.isSpent && this.isSame(this.now, before))
    while (this.level > 0 && this.isSame(this.now, this.levels[this.level - 1]!)) this.level--
    this.changed = now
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

/** The worker that draws, or the card, needs so much of the time between two pictures for one. More, and some would come after one turn of the screen and some after two: then each comes after two. */
const FULL = 0.9, CARD_FULL = 0.8
/** They come so many times later than they should, whatever those two say: the browser has something to do for each of them too. */
const LATE_ON_SCREEN = 1.15
/** So many milliseconds that has to be so, but where more than some 60 come hardly anybody sees that some go; and so long there has to be room before they come sooner again: twice as long each time that it was not for half a minute. */
const FULL_FOR = 1000, QUICK_FULL_FOR = 300, ROOMY_FOR = 4000, MOST_ROOMY = 120_000, KEPT_FOR = 30_000
/** With the pictures that come sooner they may need this part of the time. */
const ROOMY = 0.7, CARD_ROOMY = 0.65
/** A card that has less to do goes slower, and says more than it would need. So when it could just do it, it is tried, but seldom: after so many times as long. */
const TRY = 8
/** No fewer than 20 pictures a second */
const LONGEST = 50

/** What a picture cost, in milliseconds */
export interface Cost {
  /** The worker that draws, with the tapes since the one before */
  worker: number
  card: number
  /** How many times as long as it should be it was since the one before, or null when there was nothing to show */
  late: number | null
}

/** How many turns of the screen a picture stands, by what it costs: so that they come evenly, and not as they happen to be ready. What the card costs counts only as long as more than some 60 come: from there on the graphics give way (stepdown.ts). */
export class Even {
  turns = 1
  private step = 0
  private worker = 0
  private card = 0
  private late = 1
  private full = -1
  private roomy = -1
  private cameBack = -Infinity
  private patience = ROOMY_FOR

  /** `step`: from one turn of the screen to the next. */
  took({ worker, card, late }: Cost, step: number, now: number): void {
    // On another screen they come as often as before, until there has been room for more for a while.
    if (this.step > 0 && Math.abs(step / this.step - 1) > 0.1) this.turnTo(Math.max(1, Math.round(this.turns * this.step / step)))
    this.step = step
    // Something that is seen for the first time takes long once.
    this.worker += (Math.min(worker, 4 * LONGEST) - this.worker) / 20
    this.card += (Math.min(card, 4 * LONGEST) - this.card) / 20
    if (late !== null) this.late += (Math.min(late, 4) - this.late) / 20
    const sixty = sixtyOf(step), isFull = (turns: number): boolean => this.worker > FULL * turns * step || (turns < sixty && this.card > CARD_FULL * turns * step)
    if (isFull(this.turns) || (this.turns < sixty && this.late > LATE_ON_SCREEN)) {
      this.roomy = -1
      if (this.full < 0) this.full = now
      if (now - this.full < (this.turns < sixty ? QUICK_FULL_FOR : FULL_FOR) || (this.turns + 1) * step > LONGEST * 1.1) return
      if (now - this.cameBack < KEPT_FOR) this.patience = Math.min(2 * this.patience, MOST_ROOMY)
      let turns = this.turns + 1
      while (turns < sixty && isFull(turns)) turns++
      return this.turnTo(turns)
    }
    this.full = -1
    const fewer = this.turns - 1, isCardAsked = fewer < sixty
    if (fewer === 0 || this.worker > ROOMY * fewer * step || (isCardAsked && this.card > fewer * step)) this.roomy = -1
    else if (this.roomy < 0) this.roomy = now
    else if (now - this.roomy > this.patience * (isCardAsked && this.card > CARD_ROOMY * fewer * step ? TRY : 1)) {
      this.turnTo(fewer)
      this.cameBack = now
    }
  }
  private turnTo(turns: number): void {
    this.turns = turns
    this.late = 1
    this.full = this.roomy = -1
  }
}
