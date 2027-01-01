// The rules on a thread of their own, in invented time: the same letters, the same table and the same healing as rust/engine/src/desk.rs and rust/line/src/game.rs have, and a state that is one number made of all orders. For freepages.ts.

/** As in rust/line/src/game.rs: steps from one word to the next, before a word that nobody can trust any more, from one copy to the next, for which the oldest one is kept, and milliseconds that a step may take longer while the last seconds are played again. */
const WORDS = 20, TOLD = 140, EVERY = 300, OLD = 440, ROUND = 50
/** As in rust/engine/src/desk.rs, milliseconds: a step that is due so soon tells of those before it too. */
const SOON = 40
/** Where the page lays what it says, and finds the bytes of an answer */
const SAID_AT = 1 << 20, BYTES_AT = 1 << 19

const PRIME = 0x01000193
const mixed = (hash: number, bytes: Uint8Array): number => Math.imul(bytes.reduce((sum, byte) => Math.imul(sum ^ byte, PRIME), hash | 0) ^ 0x9e3779b9, PRIME) >>> 0
const wordOf = (hash: number): number => (Math.imul(hash, 0x85ebca6b) ^ 0x5bd1e995) >>> 0

interface Copy { step: number; went: number; hash: number }

export class FreeGame implements Copy {
  step = 0
  went = 0
  /** All of its state */
  hash = 1
  /** Steps that the line has given it */
  steps = 0
  /** In this step a bit flips. */
  partsAt = Infinity
  /** Milliseconds of a step */
  cost = 5
  /** What it has said behind each step, and behind which the line wanted the sum of the whole state */
  readonly words = new Map<number, number>()
  readonly asked = new Set<number>()
  private readonly orders = new Map<number, Uint8Array>()
  private copies: Copy[] = []
  private again: { step: number; wanted: number | null; said: number; isGood: boolean | null } | null = null
  /** What the page has not heard yet: words, and how the last healing has ended (0 back, 1 as before, 2 needs a state) and of which step it was */
  toSay: [step: number, word: number][] = []
  healed: [how: number, step: number] | null = null

  get isHealing(): boolean { return this.again !== null }
  /** Each of these says how many milliseconds it has taken. */
  frame(orders: Uint8Array): number {
    if (orders.length > 0) this.orders.set(this.steps, orders)
    this.steps++
    if (this.again) return this.catchUp()
    this.keep()
    const word = this.play(orders)
    if (word !== null) {
      this.words.set(this.step, word)
      this.toSay.push([this.step, word])
    }
    return this.cost
  }
  private keep(): void {
    const { step, went, hash, copies } = this, last = copies.at(-1)
    if (last && step < last.step + EVERY) return
    while (copies[1] && copies[1].step + OLD <= step) copies.shift()
    copies.push({ step, went, hash })
  }
  private play(orders: Uint8Array): number | null {
    this.hash = mixed(this.hash, orders)
    if (this.step === this.partsAt) {
      this.hash = (this.hash ^ 4) >>> 0
      this.partsAt = Infinity
    }
    this.step++
    this.went++
    return this.step % WORDS === 0 ? wordOf(this.hash) : null
  }
  asks(step: number): void {
    this.asked.add(step)
    if (this.step === step) this.words.set(step, this.hash)
  }
  differs(step: number, sums: readonly number[]): number {
    const said = this.words.get(step), wanted = sums.find(sum => sums.filter(other => other === sum).length * 2 > sums.length) ?? null
    if (this.again) return 0
    if (said !== undefined && wanted === said) {
      this.saySince(step)
      return 0
    }
    const copy = said === undefined ? undefined : this.copies.findLast(copy => copy.step === 0 || copy.step + TOLD <= step)
    if (said === undefined || !copy) {
      this.healed = [wanted === null ? 1 : 2, step]
      return 0
    }
    this.copies = []
    Object.assign(this, copy)
    this.again = { step, wanted, said, isGood: null }
    return this.catchUp()
  }
  private catchUp(): number {
    const again = this.again!
    let took = 0
    while (this.step < this.steps && took <= ROUND) {
      this.keep()
      const word = this.play(this.orders.get(this.step) ?? new Uint8Array(0)), says = this.asked.has(this.step) ? this.hash : word
      took += this.cost
      if (says === null) continue
      this.words.set(this.step, says)
      if (again.step === this.step) again.isGood ??= again.wanted === null ? says !== again.said : says === again.wanted
    }
    if (this.step < this.steps) return took
    this.again = null
    this.healed = [again.isGood ? 0 : again.wanted === null ? 1 : 2, again.step]
    this.saySince(again.step)
    return took
  }
  private saySince(step: number): void { this.toSay = [...this.words].filter(([at]) => at >= step).sort(([a], [b]) => a - b) }

  state(): Uint8Array<ArrayBuffer> { return new TextEncoder().encode(JSON.stringify([this.step, this.went, this.hash]).padEnd(5000)) }
  take(state: Uint8Array): void {
    const [step, went, hash] = JSON.parse(new TextDecoder().decode(state)) as [number, number, number]
    Object.assign(this, { step, went, hash, steps: step, again: null, healed: null, copies: [], toSay: [] })
    for (const at of this.orders.keys()) if (at >= step) this.orders.delete(at)
    for (const at of this.words.keys()) if (at > step) this.words.delete(at)
  }
}

interface Ahead { orders: Uint8Array; due: number; came: number; frame: number; asks: number }
interface Told { rows: number[]; states: Uint8Array<ArrayBuffer>[] }
/** What the page that calls has of time. */
export interface PageTime {
  now(): number
  /** It may be held up here. */
  holdUp(): void
  /** It waits for the rules until this moment. */
  waitsUntil(time: number): void
  /** They say at this moment that they have laid something down. */
  onTold(time: number): void
  /** So many milliseconds longer takes the next step. */
  spike(): number
}

/** What the program exports to src/rust/logic.ts, as far as a room needs it. Only a room: without the line nobody says when a step is due. */
export class FreeDesk {
  readonly buffer = new ArrayBuffer(2 * SAID_AT)
  readonly game = new FreeGame()
  private readonly page: PageTime
  // On the thread of the rules: what it has been told and has not heard yet, the step that it is at, and since when it is free
  private readonly inbox: { at: number; order: () => void }[] = []
  private working: { until: number; then: () => void } | null = null
  private time = 0
  private ahead: Ahead[] = []
  private heads: number[] = []
  private frames = 0
  private untold = 0
  private states: Uint8Array<ArrayBuffer>[] = []
  // What both have
  private table: Told | null = null
  // On the thread of the page
  private isFree = false
  private rows: number[] = []
  private bytes = new Uint8Array(0)
  private size = 0
  private readonly given: Uint8Array<ArrayBuffer>[] = []
  constructor(page: PageTime) { this.page = page }

  /** The thread goes on until this moment. */
  advance(to: number): void { while (this.goOn(to)); }
  private goOn(to: number): boolean {
    if (this.working) {
      const { until, then } = this.working
      if (until > to) return false
      this.working = null
      this.time = until
      then()
      return true
    }
    const [first] = this.inbox, at = Math.max(this.time, Math.min(first?.at ?? Infinity, this.ahead[0]?.due ?? Infinity))
    if (at > to) return false
    this.time = at
    if (!first || first.at > at) this.step(this.ahead.shift()!)
    else {
      this.inbox.shift()
      first.order()
    }
    return true
  }
  private tell(order: () => void): void {
    this.page.holdUp()
    this.inbox.push({ at: this.page.now(), order })
    this.advance(this.page.now())
  }
  private ask<T>(question: () => T): T {
    const answers: T[] = []
    this.page.holdUp()
    this.inbox.push({ at: this.page.now(), order: () => void answers.push(question()) })
    while (answers.length === 0) this.goOn(Infinity)
    this.page.waitsUntil(this.time)
    return answers[0]!
  }

  private step({ orders, due, came, frame, asks }: Ahead): void {
    const late = Math.max(0, this.time - Math.max(came, due)), took = this.game.frame(orders) + this.page.spike()
    this.untold++
    this.working = { until: this.time + took, then: () => {
      if (asks > 0) this.game.asks(frame)
      if (asks === 2) this.states.push(this.game.state())
      const isTold = this.table === null
      this.head(true, [took * 1000, 0, late * 1000, Math.floor(due * 100) % 2 ** 32, asks > 0 ? this.game.hash : 0, frame], isTold)
      if (isTold) this.lay()
    } }
  }
  /** `Play::tell` */
  private tellOf(isTold: boolean): number[] {
    const { game } = this, [how, step] = game.healed ? [game.healed[0] + 1, game.healed[1]] : [0, 0], frames = isTold && !game.isHealing ? Math.max(1, this.untold) : 0
    game.healed = null
    if (frames > 0) this.untold = 0
    return [game.isHealing ? 2 : 0, game.went, 30, how, step, frames, game.toSay.length, ...game.toSay.splice(0).flat()]
  }
  private head(isFrame: boolean, numbers: number[], isTold: boolean): void {
    this.heads.push(Number(isFrame), Number(isFrame), ...numbers, ...this.tellOf(isTold))
    this.frames++
  }
  /** What was left untold. Whether there was something, and the page has read what lay there. */
  private rest(): boolean {
    if (this.table !== null || (this.frames === 0 && this.untold === 0)) return false
    this.head(false, [0, 0, 0, 0, 0, 0], true)
    this.lay()
    return true
  }
  private lay(): void {
    if (this.table !== null) throw new Error('a letter is laid over one that the page has not read')
    this.table = { rows: [this.frames, ...this.heads.splice(0)], states: this.states.splice(0) }
    this.frames = 0
    this.page.onTold(this.time)
  }
  private take(): Told | null {
    const told = this.table
    this.table = null
    return told
  }
  private get said(): Uint8Array<ArrayBuffer> { return new Uint8Array(this.buffer.slice(SAID_AT, SAID_AT + this.size)) }
  /** It works for so many milliseconds while the page waits, and then says how the game stands. */
  private answer(work: () => number, isTold = true): void {
    this.ask(() => {
      this.time += work()
      this.rows = this.tellOf(isTold)
    })
  }

  readonly exports = {
    _initialize: (): void => {},
    room: (size: number): number => (this.size = size, SAID_AT),
    play_rows: (): number => (new Int32Array(this.buffer).set(this.rows.map(word => word | 0)), 0),
    play_words: (): number => this.rows.length,
    play_bytes: (): number => (new Uint8Array(this.buffer).set(this.bytes, BYTES_AT), BYTES_AT),
    play_sit: (): void => this.tell(() => {}),
    play_eyes: (): void => this.tell(() => {}),
    play_lent: (): void => {},
    play_catch_up: (): void => this.answer(() => 0),
    play_frame: (isTold: boolean): void => {
      const { said } = this
      this.answer(() => {
        this.untold++
        return this.game.frame(said) + this.page.spike()
      }, isTold)
    },
    play_ahead: (wait: number, frame: number, asks: number): void => {
      const { said: orders } = this, came = this.page.now()
      this.isFree = true
      this.tell(() => void this.ahead.push({ orders, due: came + wait, came, frame, asks }))
    },
    play_news: (): number => {
      this.page.holdUp()
      this.advance(this.page.now())
      let told = this.take()
      if (!told && !this.isFree) {
        this.ask(() => this.rest())
        told = this.take()
      }
      if (!told) return 0
      this.given.push(...told.states)
      if (this.isFree) this.tell(() => { if ((this.ahead[0]?.due ?? Infinity) - this.time >= SOON) this.rest() })
      this.rows = told.rows
      return 1
    },
    play_given: (): number => (this.bytes = this.given.shift() ?? new Uint8Array(0)).length,
    play_rest: (): void => {
      if (this.isFree) this.ask(() => { this.ahead = [] })
      this.isFree = false
    },
    play_sum: (): number => this.ask(() => this.game.hash),
    play_asks: (step: number): void => this.ask(() => this.game.asks(step)),
    play_differs: (step: number): void => {
      const { said } = this
      this.answer(() => this.game.differs(step, [...new Uint32Array(said.buffer)]))
    },
    play_take: (): number => {
      const { said } = this
      this.answer(() => (this.game.take(said), 0))
      return 1
    },
    play_state: (): number => (this.bytes = this.ask(() => this.game.state())).length,
    play_parted: (): number => (this.bytes = new Uint8Array(0)).length,
    play_ground: (): number => (this.bytes = new Uint8Array(0)).length,
  }
}
