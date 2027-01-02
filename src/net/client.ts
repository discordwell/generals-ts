// A player's end of the line to the relay: the room, the frames of the game, and coming back by itself when the line has broken off. Nothing here waits, and somebody has to call `step` or `due` all the time.

import { fromBytes, joined, Malformed, toBytes, toHex, withLength } from './bytes.ts'
import type { Result } from './record.ts'
import type { Asking } from './claims.ts'
import { Freight } from './freight.ts'
import type { FrameEntry, Line, LineEvent, States } from './line.ts'
import { changed, isSame } from './news.ts'
import { Pace } from './pace.ts'
import { giverIn, isAnew, Pack } from './pack.ts'
import {
  type Army, type Closed, type DownLetter, downLetter, type DownPacket, downPacket, type Frames, type HasState, MOST, type OfState, PROTOCOL, type Room, room as roomField, SLOTS, slotsIn, type UpLetter, upLetter, type UpPacket, upPacket,
} from './protocol.ts'
import { HEAD, Inflow, Outflow, Store, sumOn } from './streams.ts'

/** What carries the packets. They may be lost, come twice or late. */
export interface Transport {
  /** Bytes that fit into one packet. */
  readonly most: number
  /** 0: nothing is lost on this line, and nothing comes twice or out of order. 2: nothing is lost, but some packets come much later than others, so each byte goes three times. Infinity: packets get lost. */
  readonly repeats: number
  send(packet: Uint8Array): void
  close(): void
}
export interface TransportEvents {
  opened(): void
  /** `cameAt`: of performance.now(), when that is known better than by now. */
  packet(bytes: Uint8Array, cameAt?: number): void
  closed(): void
}
export type Connect = (events: TransportEvents) => Transport

export interface ClientOptions {
  connect: Connect
  /** Empty: make a room. */
  code: string
  /** 16 random bytes, kept: with them this player comes back to his place from any page. Two players may not have the same. */
  token: Uint8Array
  name: string
  /** Milliseconds from any beginning, without jumps. */
  now?: () => number
  /** Calls back when this thread has nothing else to do. Not needed with an invented `now`. */
  whenFree?: (then: () => void) => void
  /** Another number for each page that is loaded. */
  life?: number
  /** How quickly the page came, in kilobits a second. */
  loads?: number
  /** Calls back when frames have come that nobody has asked for yet. */
  onFrames?: () => void
  /** The engine gives and takes states. */
  hasStates?: boolean
  /** The engine that this page had before has ended with an error, in this game of the room and behind this frame. */
  fell?: { game: number; frame: number } | null
}

/** Milliseconds between two packets, but orders go at once. */
const TICK = 30
/** Milliseconds between two packets that only confirm: on a line that loses packets, where the relay repeats what is not confirmed, and on another. */
const CONFIRMS = 60
const RARE_CONFIRMS = 200
/** And as long as this machine runs all frames in time and nothing gets lost. */
const RAREST_CONFIRMS = 500
/** But so many bytes at once: a file is on its way, and the relay sends no more of it before it hears of these. */
const MUCH = 0x4000
const FEW_BEHIND = 2
/** Milliseconds that a packet may come behind a later one. If it does not, it has been lost and comes again. */
const OVERTAKEN = 25
/** For so long a packet that was lost counts: each byte goes twice then, and with so many of them three times. */
const LOSING = 60_000
const MANY_LOST = 30
/** Milliseconds in which this thread hears what has come while it was busy. Behind more of work than LONG that may last until it has worked once more. */
const HEARS = 10
const LONG = 20
/** So long nobody has called: this thread has stood still, as in Firefox, which collects the garbage of a worker all at once every five seconds. */
const STUCK = 40
const PINGS = 1000
const PACKETS_AT_ONCE = 16
/** Milliseconds without a word from the relay after which the player is told, and after which another connection is tried. The relay answers at least each second. */
const LOST = 2000
const SILENT = 4000
/** From one try to the next. One that has not come about after the longest will not: the network waits longer and longer before it knocks again. */
const RETRY = 200
const LONGEST_RETRY = 3000
const WAITING = 0x10000
/** Bytes that `hello` needs. */
const HELLO = 240
/** So many frames at once are not worth hurrying for: they run two by two. */
const FEW = 10
const NOTHING: readonly FrameEntry[] = []
/** What is not said again in the same way to a relay that has started again. */
const ONCE = new Set<UpLetter['kind']>(['order', 'loaded', 'want', 'file', 'piece', 'rest', 'took'])
/** So many orders may be on their way. Those of somebody whose army others lead now may never come back. */
const GIVEN = 1000
/** When the relay says that he differs, and has said so before of some frames earlier, it means the same. So many frames later it is another time. */
const DIFFERS_ANEW = 900

export class Client implements Line, States {
  /** Null until the relay has answered. A new object after each change. */
  room: Room | null = null
  /** The room at the start of the game whose frames come: settings, seats and seed, the same for all. Null until there is a game. */
  setup: Room | null = null
  /** Not null: it is over for good. */
  closed: Closed | null = null
  /** The file that was asked for. `bytes` is null until all has come. */
  file: { name: string; size: number; have: number; bytes: Uint8Array | null } | null = null
  /** A machine plays this game of the room for all, and lets this player in with the ticket: HostedLine in hosted.ts. With the game 0 none could be found. Another object each time. */
  played: { game: number; match: string; ticket: Uint8Array } | null = null
  /** The room beside this one in which he can play now, as the answer to the letter 'aside'. '': there is no place. Another object each time. */
  aside: { code: string } | null = null
  readonly pointers = new Map<number, { bytes: Uint8Array; isNew: boolean }>()
  /** The armies of computers that he can take, as the answer to the letter 'armies', or to `takeArmy` when he has not got it. Another object each time. */
  armies: readonly Army[] | null = null
  streamWindow: { key: string; late: number } | null = null
  /** Milliseconds to the relay and back. */
  roundTrip: number = 0
  /** Whom this player does not hear: these (Seat.id), or nobody at all. */
  muted: { isAll: boolean; ids: readonly number[] } = { isAll: false, ids: [] }
  claims: readonly Asking[] = []
  results: readonly Result[] = []

  private readonly options: ClientOptions
  private readonly now: () => number
  private life: number
  /** The relay has answered to this life. */
  private isKnown = false
  private line: Transport | null = null
  private isOpen = false
  private isAnswered = false
  /** When the last connection was tried, or when the next one will be. */
  private comesAt: number = 0
  private retry: number = RETRY
  private steppedAt: number = 0
  /** Milliseconds without a word from the relay, over this connection and at all. The time in which this machine was busy itself does not count. */
  private silent: number = 0
  private lostFor: number = 0
  /** The same since he sent the last packet of which he knows that it got there. */
  private unheardFor: number = 0
  private sentAt: number = -Infinity
  private confirmedAt: number = -Infinity
  private confirmedTo: number = 0
  private owesConfirm = false
  private readonly pings = new Map<number, number>()
  private pingId: number = 0
  private pingAt: number = 0

  /** An order goes twice also over a line that loses nothing: nobody would notice soon that it is missing. */
  private up = new Outflow(new Store(), 2)
  private down = new Inflow()
  /** Those that the relay has not confirmed, with their ends in the stream. */
  private letters: { end: number; bytes: Uint8Array; isAnew: boolean }[] = []
  private happened: LineEvent[] = []
  private readonly offered = new Map<string, Uint8Array>()
  /** The file that somebody lacks, until it is there and goes. */
  private readonly wanted = new Set<string>()
  /** The one that this player lacks. */
  private wants: string | null = null
  private parts: Uint8Array[] = []
  private sending: { bytes: Uint8Array; at: number } | null = null

  private game: number = 0
  private stream = new Inflow()
  private pack: Pack | null = null
  /** The end of what has been read of the stream, for a relay that has lost it, and the sum of all of it. */
  private past = new Store()
  private sum: number = 0
  /** Is in the game, and wants all of it. */
  private isIn = false
  /** What the stream begins with, which has to be known to read the rest of it, also when nobody begins this game any more. */
  private head: Room | null = null
  private percent: number = 0
  /** The relay has started again, and has not said yet whether what is here is right. Did it send frames before it said so? */
  private isAsking = false
  private hasMissed = false
  /** Behind so many frames all orders that have not come back have been lost, when the game goes on already. Else behind the first place after them at which the stream is packed anew. */
  private knowsAt: number | null = null
  private isOn = false
  /** Orders that are in no frame yet. */
  private given: Uint8Array[] = []
  /** When packets were lost lately, since when something is missing, and when that was told. */
  private losses: number[] = []
  private gapSince: number = Infinity
  private toldGapAt: number = -Infinity
  private pace = new Pace()
  private readonly frames = new Map<number, readonly FrameEntry[]>()
  /** Frames that have come, and that the engine has run. */
  private have: number = 0
  private hasRun: number = 0
  private differsAt: number = Infinity
  /** What has parted here does not come right by itself. */
  private isStuck = false
  /** The last frame of the game, when it is known. */
  private lastFrame: number = Infinity
  /** For whom the clock stands still, as it was last told. */
  private toldHeld: Room['held'] = null
  /** Behind these frames of the game the state is asked for, and of whom. Whoever is far behind has several before him. */
  private readonly asked = new Map<number, number>()
  private giving: { frame: number; size: number; freight: Freight } | null = null
  /** The state that comes, what was said of it, and the last packet of it that the relay has not been told of. */
  private coming: { delivery: number; frame: number; size: number; have: number; inflow: Inflow; bytes: Uint8Array } | null = null
  /** The engine has had the first frame of this very game. */
  private hasBegun = false
  private promised: Extract<DownLetter, { kind: 'state' }> | null = null
  private hasTaken: number = 0
  private owesState: Omit<HasState, 'game' | 'held'> & { at: number } | null = null
  /** The state of this delivery has been taken or refused, or this page has come farther without it. Parts of it may still be on their way, and come twice. */
  private needless = 0
  /** When the orders went that have not run. */
  private orders: number[] = []
  private measured: { delay: number; at: number } = { delay: 0, at: -Infinity }
  /** Since when this thread runs frames, if it does. A packet that is heard behind them may have come at any moment since then. */
  private busyFrom: number = 0
  private isBusy = false
  private workFrom: number = 0
  private wasLong = false
  private freeAt: number = -Infinity
  private calledAt: number = 0
  private readonly whenFree: (then: () => void) => void
  private readonly whenHeard: (then: () => void) => void
  private isTelling = false

  constructor(options: ClientOptions) {
    this.options = options
    this.now = options.now ?? (() => performance.now())
    this.whenFree = options.whenFree ?? (options.now ? then => then() : behindAll())
    this.whenHeard = options.now ? then => then() : behindAll()
    this.life = options.life ?? crypto.getRandomValues(new Uint32Array(1))[0]!
    this.step()
  }

  // The room

  /** Asks the relay for something, or tells it. What may be asked for stands in `upLetter`. The answer is the changed room. */
  tell(letter: UpLetter): void {
    this.tellBytes(toBytes(upLetter, letter), !ONCE.has(letter.kind), letter.kind === 'late' || letter.kind === 'take')
  }
  /** `isAnew`: the relay begins the stream of the game once more for it, and counts that as this end does (hasTaken). */
  private tellBytes(bytes: Uint8Array, isKept: boolean, isAnew: boolean): void {
    this.up.store.block(bytes)
    if (isKept) this.letters.push({ end: this.up.store.length, bytes, isAnew })
  }
  /** With the room as it is known here, or no longer. */
  ready(is = true): void {
    if (this.room) this.tell({ kind: 'ready', is, changes: this.room.changes })
  }
  /** Has files for those who lack them, each until there is another one in the place of `old`. */
  offer(name: string, bytes: Uint8Array, old?: string): void {
    if (bytes.length > MOST.file) throw new RangeError(`${name}: more than ${MOST.file} bytes`)
    if (old !== undefined) this.offered.delete(old)
    this.offered.set(name, bytes)
    this.giveFile()
  }
  /** Asks the host for a file. It comes into `file`. */
  fetch(name: string): void {
    this.file = null
    this.wants = name
    this.tell({ kind: 'want', name })
  }
  /** Out of the room for good. */
  quit(): void {
    this.tell({ kind: 'bye' })
    this.flush(this.now())
    this.line?.close()
    this.line = null
    this.closed = 'removed'
  }

  // The game

  get slot(): number {
    return this.room && this.room.me < SLOTS ? this.room.me : -1
  }
  get delay(): number {
    return this.now() - this.measured.at < 10_000 ? this.measured.delay : this.roundTrip
  }
  /** Of the game, 1 or less: a machine that is too slow for it makes it slower for all. */
  get speed(): number {
    return this.pace.speed
  }
  /**
   * Nothing comes from the relay any more, and this end tries again. Or the match goes on here as if all were well, and nothing that he says gets there, as when somebody in the house sends a film: no order of his counts, and
   * after a while a computer has his army.
   */
  get isLost(): boolean {
    const isUnheard = this.room?.phase === 'playing' && this.unheardFor > LOST + PINGS + this.roundTrip * 2
    return this.room !== null && !this.closed && (this.lostFor > LOST + this.roundTrip * 2 || isUnheard)
  }
  /** How far this player is: frames that he has run, and that the relay has closed. */
  get progress(): { ran: number; closed: number } {
    return { ran: this.hasRun, closed: this.pace.closed }
  }
  take(frame: number): readonly FrameEntry[] | null {
    const entries = this.frames.get(frame)
    if (!entries) return null
    this.hasBegun ||= frame === 1
    this.frames.delete(frame)
    if (this.orders.length > 0) {
      const came = this.now(), now = came + Math.max(0, this.pace.until(frame, came)) // Rules that go by themselves take it before its time.
      for (const entry of entries) {
        if (entry.slot !== this.slot || !('bytes' in entry)) continue
        const sent = this.orders.shift()
        if (sent === undefined) break
        const isFresh = now - this.measured.at < 10_000
        this.measured = { delay: isFresh ? this.measured.delay * 0.8 + (now - sent) * 0.2 : now - sent, at: now }
      }
    }
    return entries
  }
  due(now: number, most: number): number {
    this.step()
    this.busy(this.now())
    const frames = this.dueNow(now)
    return Math.max(0, Math.min(frames, most, frames > FEW ? Infinity : 2))
  }
  /** Frames that are due, have come and have not run. Less than 0: the next one is not due yet. */
  private dueNow(now: number): number {
    return this.have === this.hasRun ? 0 : Math.min(this.have, this.pace.frame(now)) - this.hasRun
  }
  time(now: number): number {
    return this.pace.time(now)
  }
  wait(now: number): number {
    return this.have === this.hasRun ? Infinity : this.pace.until(this.hasRun + 1, now)
  }
  until(frame: number, now: number): number { return this.pace.until(frame, now) }
  behind(now: number): number { return this.pace.behind(now) }
  private called(now: number): void {
    if (now - this.calledAt > STUCK) this.busy(this.calledAt)
    this.calledAt = now
  }
  private busy(from: number): void {
    if (this.isBusy) return
    this.isBusy = true
    if (!this.wasLong || from - this.freeAt > HEARS) this.busyFrom = from
    this.workFrom = from
    this.whenFree(() => this.whenFree(this.free)) // Twice, since what has come is not always heard in its order.
  }
  private readonly free = (): void => {
    this.isBusy = false
    this.freeAt = this.now()
    this.wasLong = this.freeAt - this.workFrom > LONG
  }
  send(...orders: Uint8Array[]): void {
    this.given.push(...orders)
    if (this.given.length > GIVEN) this.given.splice(0, this.given.length - GIVEN)
    if (!this.isAsking && this.knowsAt === null) this.giveNow(orders)
  }
  private giveNow(orders: readonly Uint8Array[]): void {
    const now = this.now()
    while (this.orders.length > 0 && now - this.orders[0]! > 5000) this.orders.shift()
    for (const bytes of orders) {
      this.orders.push(now)
      this.tell({ kind: 'order', bytes })
    }
    this.flush(now)
    // Over another line too: the packet may be lost, or the line held up by one that was.
    if (this.line?.repeats === 2) this.flush(now)
  }
  ran(frame: number, sum: number | null): void {
    this.hasRun = frame
    this.lookForEnd()
    this.owesConfirm = true
    if (sum !== null) this.tell({ kind: 'sum', game: this.game, frame, sum: sum >>> 0 })
  }
  bears(isFull: boolean): void {
    this.tell({ kind: 'bears', game: this.game, isFull })
  }
  asks(frame: number): 'sum' | 'state' | null {
    const place = this.asked.get(frame)
    return place === undefined ? null : place === this.room?.me ? 'state' : 'sum'
  }
  give(frame: number, bytes: Uint8Array): void {
    const store = new Store(0x10000)
    store.append(bytes)
    this.giving = { frame, size: bytes.length, freight: new Freight(store, bytes.length) }
    this.flushState(this.now())
  }
  state(): { frame: number; bytes: Uint8Array } | null {
    const { coming, promised } = this
    // When all go on from an earlier moment the engine still has the game before for a while, and would take the state for that one.
    if (!this.hasBegun || !coming || coming.have < coming.size || promised?.game !== this.game || promised.frame !== coming.frame) return null
    if (coming.frame > this.hasRun || this.differsAt < Infinity || this.isStuck) return coming
    this.needless = coming.delivery // He has been quicker himself.
    this.coming = this.promised = null
    return null
  }
  took(sum: number): void {
    const { game, frame, sum: wanted, at, before } = this.promised!
    const isRight = sum >>> 0 === wanted
    ++this.hasTaken
    this.tell({ kind: 'took', game, frame, isRight })
    this.needless = this.coming?.delivery ?? this.needless
    this.coming = this.promised = null
    if (!isRight) return this.begin(game)
    if (frame > this.have + 1) this.given = [] // In frames that he never sees they may be already.
    if (this.knowsAt !== null && frame > this.knowsAt) this.isOn = true // And the place that says so he does not see either.
    this.stream = new Inflow(at)
    this.past = new Store(undefined, at)
    this.sum = before
    this.frames.clear()
    this.have = frame - 1
    this.hasRun = frame
    this.differsAt = Infinity
    this.isStuck = false
    this.step()
  }
  again(sums: readonly { frame: number; sum: number }[]): void {
    for (const { frame, sum } of sums) this.tell({ kind: 'sum', game: this.game, frame, sum: sum >>> 0 })
    this.differsAt = Infinity
    this.isStuck = false
  }
  stuck(frame: number): void {
    this.isStuck = true
    this.tell({ kind: 'stuck', game: this.game, frame })
  }
  private lookForEnd(): void {
    if (this.hasRun < this.lastFrame) return
    this.lastFrame = Infinity
    this.isIn = false
    this.happened.push({ kind: 'over' })
  }
  /** He has lost, or gives up, and sees the rest so many seconds later. It comes as if he had just opened the page. */
  lookOn(seconds: number): void {
    ++this.hasTaken
    this.tell({ kind: 'late', game: this.game, seconds })
    this.begin(this.game)
    this.step()
  }
  /** He takes the army of the computer in this slot, and plays from now on. All of the game comes to him anew, also when somebody else has been quicker. */
  takeArmy(slot: number): void {
    this.armies = null
    this.tell({ kind: 'take', game: this.room!.game, slot })
    if (this.game !== this.room!.game) return // A machine plays it.
    ++this.hasTaken
    this.begin(this.game)
    this.step()
  }
  /** The game says it in each of its rounds while it waits for the others. */
  loaded(percent: number): void {
    if (Math.floor(percent) === this.percent) return this.step()
    this.percent = Math.floor(percent)
    this.tell({ kind: 'loaded', game: this.game, percent: this.percent })
    this.step()
  }
  chat(text: string, to: readonly number[] | null): void {
    this.tell({ kind: 'chat', to, text })
  }
  askPause(isPaused: boolean): void {
    this.tell({ kind: 'pause', is: isPaused })
  }
  leave(): void {
    this.isIn = false
    this.tell({ kind: 'leave', game: Math.max(this.game, this.played?.game ?? 0) })
    this.step()
  }
  events(): LineEvent[] {
    const events = this.happened
    if (events.length > 0) this.happened = []
    return events
  }

  // The line

  step(): void {
    const now = this.now()
    // While a map loads this is called again and again, and nothing can be heard between.
    const passed = this.isBusy ? 0 : Math.min(now - this.steppedAt, 200)
    this.called(now)
    this.busy(now)
    this.silent += passed
    this.lostFor += passed
    this.unheardFor += passed
    this.steppedAt = now
    if (this.closed) return
    if (!this.line) {
      if (now >= this.comesAt) this.open()
      return
    }
    if (this.silent > (this.isAnswered ? SILENT : LONGEST_RETRY)) return this.lost()
    if (!this.isOpen) return
    this.flushState(now)
    this.lookForGap(now)
    if (now - this.sentAt < TICK) return
    this.feed()
    this.flush(now)
  }
  private open(): void {
    this.comesAt = this.now()
    this.silent = 0
    this.isOpen = this.isAnswered = false
    this.pingAt = 0
    this.pings.clear()
    this.up.restart()
    this.pace.restart()
    this.giving?.freight.restart()
    // What an old line still says is not heard.
    const mine = (then: () => void) => (): void => void (this.line === line && !this.closed && then())
    let isOpenAtOnce = false
    let line: Transport | null = null
    const opened = (): void => {
      this.isOpen = true
      this.flush(this.now())
    }
    line = this.options.connect({
      opened: () => line ? mine(opened)() : void (isOpenAtOnce = true),
      packet: bytes => mine(() => this.receive(bytes))(),
      closed: mine(() => this.lost()),
    })
    this.line = line
    if (isOpenAtOnce) opened()
  }
  private lost(): void {
    this.line?.close()
    this.line = null
    this.comesAt = Math.max(this.now(), this.comesAt + this.retry)
    this.retry = Math.min(this.retry * 2, LONGEST_RETRY)
  }
  private lookForGap(now: number): void {
    if (this.line!.repeats !== 2) return
    if (!this.stream.hasGap && !this.down.hasGap) this.gapSince = Infinity
    else if (this.gapSince === Infinity) this.gapSince = now
    // What is missing may be here already, and this thread was too busy to hear it.
    if (this.isBusy || now - this.gapSince < OVERTAKEN || now - this.toldGapAt < this.roundTrip + OVERTAKEN * 2) return
    this.losses.push(now)
    this.toldGapAt = now
    this.flush(now, true)
  }
  private flush(now: number, isMissing = false): void {
    const { line } = this
    if (!line || !this.isOpen) return
    while (this.losses.length > 0 && now - this.losses[0]! > LOSING) this.losses.shift()
    const more = this.up.more = this.losses.length === 0 ? 0 : this.losses.length < MANY_LOST ? 1 : 2
    const behind = this.game > 0 ? Math.max(0, Math.min(this.have, Math.floor(this.pace.time(now))) - this.hasRun) : 0
    const isMuch = this.down.confirmed - this.confirmedTo >= MUCH
    const confirms = isMuch ? TICK : line.repeats === Infinity ? CONFIRMS : more > 0 || behind > FEW_BEHIND || this.sending ? RARE_CONFIRMS : RAREST_CONFIRMS
    for (let count = 0; count < PACKETS_AT_ONCE; ++count) {
      const letters = this.up.next(now, line.most - HEAD - (this.isAnswered ? 0 : HELLO), line.repeats, count === 0)
      const isPing = now >= this.pingAt
      const isConfirm = this.owesConfirm && now - this.confirmedAt >= confirms
      if (!letters && !isPing && !isConfirm && !isMissing) return
      const packet: UpPacket = { confirmed: this.down.confirmed }
      if (letters) packet.letters = letters
      if (this.game > 0 && !this.isAsking) packet.frames = { game: this.game, took: this.hasTaken, confirmed: this.stream.confirmed, ran: this.hasRun, behind }
      if (more > 0) packet.loses = { more, isMissing }
      isMissing = false
      if (isPing) {
        this.pingAt = now + (this.isAnswered ? PINGS : PINGS / 4)
        this.pings.set(++this.pingId, now)
        if (this.pings.size > 8) this.pings.delete(this.pingId - 8)
        packet.ping = { id: this.pingId, delay: Math.round(this.delay) }
      }
      if (!this.isAnswered) packet.hello = { protocol: PROTOCOL, code: this.room?.code ?? this.options.code, token: this.options.token, life: this.life, name: this.options.name, loads: this.options.loads ?? 0, isBack: this.isKnown, hasStates: this.options.hasStates ?? false, fell: this.options.fell ?? null, has: this.isAsking ? { game: this.game, bytes: this.past.length, sum: this.sum } : null }
      this.owesConfirm = false
      this.sentAt = this.confirmedAt = now
      this.confirmedTo = packet.confirmed!
      line.send(toBytes(upPacket, packet))
    }
  }
  /** Beside all else, and only as much as the line has left over. */
  private flushState(now: number): void {
    const { line, owesState, giving, game } = this
    if (!line || !this.isOpen || !this.isAnswered) return
    if (owesState) {
      const { at, ...state } = owesState
      line.send(toBytes(upPacket, { hasState: { ...state, game, held: Math.round(now - at) } }))
    }
    this.owesState = null
    if (!giving) return
    for (let count = 0; count < PACKETS_AT_ONCE; ++count) {
      const piece = giving.freight.next(now, line.most - HEAD)
      if (!piece) return
      line.send(toBytes(upPacket, { state: { game, frame: giving.frame, delivery: 0, size: giving.size, stamp: Math.floor(now) % 0x100000000, ...piece } }))
    }
  }
  private hearState({ game, frame, delivery, size, at, stamp, bytes }: OfState, now: number): void {
    if (game !== this.game || at + bytes.length > size) return
    const owes = (has: number): void => {
      this.owesState = { frame, delivery, has, stamp, at: now, unheard: Math.round(now - this.heardFrom(now)) }
      this.flushState(now)
    }
    if (delivery <= Math.max(this.needless, (this.coming?.delivery ?? 0) - 1)) return owes(size)
    if (this.coming?.delivery !== delivery) this.coming = { delivery, frame, size, have: 0, inflow: new Inflow(), bytes: new Uint8Array(size) }
    const { coming } = this
    if (!coming.inflow.isWithin({ at, bytes })) return owes(coming.have)
    coming.inflow.add({ at, bytes })
    const fresh = coming.inflow.take()
    if (coming.have + fresh.length > coming.size) throw new Malformed('state')
    coming.bytes.set(fresh, coming.have)
    coming.have += fresh.length
    owes(coming.have)
  }
  /** What is heard now may have come since then: the page was busy. */
  private heardFrom(now: number): number {
    return this.isBusy || now - this.freeAt < HEARS ? this.busyFrom : now
  }
  private hearHasState({ game, frame, has, stamp, held }: HasState, now: number): void {
    const { giving } = this
    if (!giving || game !== this.game || frame !== giving.frame) return
    giving.freight.confirm(has, Math.floor(now) % 0x100000000 - stamp - held, now, now - this.heardFrom(now))
    if (giving.freight.isOver) this.giving = null
    else this.flushState(now)
  }
  private receive(bytes: Uint8Array): void {
    const now = this.now()
    this.called(now)
    this.silent = this.lostFor = 0
    this.isAnswered = true
    this.retry = RETRY
    try {
      const { closed, pong, confirmed, letters, frames, state, hasState } = fromBytes(downPacket, bytes)
      if (closed) return this.end(closed)
      this.isKnown = true
      if (confirmed !== undefined) {
        this.up.confirm(confirmed, now)
        this.up.store.forget(this.up.confirmed)
        while (this.letters.length > 0 && this.letters[0]!.end <= confirmed) this.letters.shift()
      }
      if (pong && this.pings.has(pong.id)) {
        const since = now - this.pings.get(pong.id)!, trip = Math.max(0, since - pong.held)
        this.unheardFor = Math.min(this.unheardFor, since)
        this.pings.delete(pong.id)
        this.roundTrip = this.roundTrip === 0 ? trip : this.roundTrip * 0.7 + trip * 0.3
      }
      if (letters) {
        this.owesConfirm = true
        this.down.add(letters)
        for (let block = this.down.block(); block; block = this.down.block()) this.hear(fromBytes(downLetter, block))
      }
      if (frames) this.hearFrames(frames, now)
      if (state) this.hearState(state, now)
      if (hasState) this.hearHasState(hasState, now)
    } catch (error) {
      if (!(error instanceof Malformed)) throw error
      this.end('malformed')
    }
    if (this.have > this.hasRun) this.tellFrames()
  }
  /** When all is heard that came together: a frame that runs before would make the rest look late. */
  private tellFrames(): void {
    const { onFrames } = this.options
    if (!onFrames || this.isTelling) return
    this.isTelling = true
    this.whenHeard(() => this.whenHeard(() => {
      this.isTelling = false
      if (this.have > this.hasRun) onFrames()
    }))
  }
  private end(reason: Closed): void {
    // Whoever has a room comes again. A new one is refused for good, and the player hears why.
    if (reason === 'busy' && (this.room?.code ?? this.options.code) !== '') {
      this.retry = LONGEST_RETRY
      return this.lost()
    }
    this.line?.close()
    this.line = null
    if (reason === 'anew') return this.beginAnew()
    this.closed = reason
    this.happened.push({ kind: 'closed', reason })
  }
  /** The relay has started again, or has forgotten this page. Of what it has not confirmed nobody knows whether it was heard, so letters go again. Orders wait until it is known which are lost. */
  private beginAnew(): void {
    this.comesAt = this.now()
    this.life = (this.life + 1) >>> 0
    this.isKnown = false
    this.hasTaken = 0
    this.up = new Outflow(new Store(), 2)
    this.down = new Inflow()
    this.sending = this.giving = this.coming = this.promised = null
    this.needless = 0
    this.differsAt = Infinity // This relay has told him nothing of that yet.
    this.isStuck = false
    this.wanted.clear()
    this.orders = []
    if (this.isIn) {
      this.isAsking = true
      this.hasMissed = false
      this.stream = new Inflow(this.past.length)
      this.tell({ kind: 'loaded', game: this.game, percent: this.percent })
    }
    for (const { bytes, isAnew } of this.letters.splice(0)) {
      this.tellBytes(bytes, true, isAnew)
      if (isAnew) ++this.hasTaken
    }
    if (this.wants !== null) this.fetch(this.wants)
  }
  private stands({ right, frames, isOn }: Extract<DownLetter, { kind: 'stands' }>): void {
    const { past } = this
    if (right > 0 && right < past.length) {
      const isThere = past.length - right <= MOST.packet
      return this.tell({ kind: 'rest', game: this.game, at: right, bytes: isThere ? past.read(right, past.length) : new Uint8Array(0) })
    }
    if (right === 0) this.begin(this.game)
    this.isAsking = false
    this.knowsAt = frames
    this.isOn = isOn
    this.giveAgain()
    if (!this.hasMissed) return
    const now = this.now()
    this.losses.push(now)
    this.flush(now, true)
  }
  private giveAgain(): void {
    if (this.knowsAt === null || this.have < this.knowsAt || !this.isOn) return
    this.knowsAt = null
    if (this.given.length > 0) this.giveNow(this.given)
  }
  private hear(letter: DownLetter): void {
    switch (letter.kind) {
      case 'room': return this.compare(letter.room)
      case 'changed': return void (this.room && this.compare(changed(this.room, letter)))
      case 'chat': return void this.happened.push({ kind: 'chat', slot: letter.place < SLOTS ? letter.place : -1, name: letter.name, text: letter.text })
      case 'differs':
        if (letter.game !== this.game || (letter.frame >= this.differsAt && letter.frame - this.differsAt < DIFFERS_ANEW)) return
        this.differsAt = letter.frame
        return void this.happened.push({ kind: 'differs', frame: letter.frame, sums: letter.sums })
      case 'muted':
        this.muted = letter
        return
      case 'points':
        this.pointers.set(letter.place, { bytes: letter.bytes, isNew: true })
        return
      case 'claims':
        this.claims = letter.all
        return
      case 'result':
        this.results = [...this.results.filter(({ began, number }) => began !== letter.result.began || number !== letter.result.number), letter.result]
        return
      case 'aside':
        this.aside = { code: letter.code }
        return
      case 'armies':
        this.armies = letter.armies
        return
      case 'stream':
        this.streamWindow = { key: toHex(letter.key), late: letter.late }
        return
      case 'over':
        if (letter.game !== this.game) return
        this.isAsking = false
        this.lastFrame = letter.frames
        if (this.hasRun === 0) this.setup = null // Nobody has to begin a game that is over.
        return this.lookForEnd()
      case 'played':
        this.played = { game: letter.game, match: letter.match, ticket: letter.ticket.slice() }
        return
      case 'state':
        this.promised = letter // It may be here before the first frame of its game.
        return
      case 'stands':
        if (letter.game === this.game && this.isAsking) this.stands(letter)
        return
      case 'wanted':
        this.wanted.add(letter.name)
        return this.giveFile()
      case 'file':
        this.file = { name: letter.name, size: letter.size, have: 0, bytes: null }
        this.parts = []
        return
      case 'piece':
        if (!this.file || this.file.bytes) return
        this.parts.push(letter.bytes)
        this.file.have += letter.bytes.length
        if (this.file.have < this.file.size) return
        this.file.bytes = joined(this.parts.splice(0))
        this.wants = null
    }
  }
  /** From its beginning, also in place of another one or of the same: the relay asks only when it has nothing of it. */
  private giveFile(): void {
    const name = this.sending ? undefined : [...this.wanted].find(name => this.offered.has(name)) // One after the other
    if (name === undefined) return
    const bytes = this.offered.get(name)!
    this.wanted.delete(name)
    this.tell({ kind: 'file', name, size: bytes.length })
    this.sending = { bytes, at: 0 }
  }
  /** The next pieces of a file, not all at once, so that other letters come between them. */
  private feed(): void {
    for (; this.sending && this.up.waiting < WAITING; this.sending.at += MOST.piece) {
      const { bytes, at } = this.sending
      if (at >= bytes.length) {
        this.sending = null
        return this.giveFile()
      }
      this.tell({ kind: 'piece', bytes: bytes.subarray(at, at + MOST.piece) })
    }
  }
  private compare(room: Room): void {
    const before = this.room
    this.room = room
    // Who watches may still see the end of the game before this one.
    const isOther = room.me >= SLOTS && this.game !== 0 && this.game !== room.game
    for (const { place, isHere, loaded } of room.phase === 'room' || isOther ? [] : room.seats) {
      if (place >= SLOTS) break
      const old = before?.seats[place]
      if (loaded !== (old?.loaded ?? 0)) this.happened.push({ kind: 'loads', slot: place, percent: loaded })
      if (old?.kind === 'player' && old.isHere !== isHere) this.happened.push({ kind: isHere ? 'back' : 'gone', slot: place })
    }
    const held = isOther ? null : room.held
    if (held?.reason === this.toldHeld?.reason && held?.slots.join() === this.toldHeld?.slots.join()) return
    this.toldHeld = held
    this.happened.push(held ? { kind: 'held', ...held } : { kind: 'goes on' })
  }
  private hearFrames({ game, closed, stamp, early, speed, piece }: Frames, now: number): void {
    if (this.isAsking && game === this.game) return void (this.hasMissed = true)
    if (game < this.game) return
    if (game > this.game) {
      this.begin(game)
      this.hasTaken = 0
    }
    this.owesConfirm = true
    if (!this.stream.isWithin(piece)) return
    this.stream.add(piece)
    const before = this.have
    for (let block = this.stream.block(); block; block = this.stream.block()) {
      const whole = withLength(block)
      this.past.append(whole)
      this.sum = sumOn(this.sum, whole)
      if (!this.head) {
        this.head = fromBytes(roomField, block)
        if (this.lastFrame === Infinity) this.setup = this.head
      }
      else if (isAnew(block)) {
        const place = giverIn(block)
        if (place === null) this.isOn ||= this.have >= (this.knowsAt ?? Infinity)
        else this.asked.set(this.have + 1, place)
      } else {
        const entries = block.length === 0 ? NOTHING : this.pack!.read(block)
        // The one behind which the state was taken is only read, since what comes behind it is packed by it.
        if (++this.have > this.hasRun) this.frames.set(this.have, entries)
        this.lookForOrders(entries)
        continue
      }
      this.pack = new Pack(slotsIn(this.head))
    }
    this.past.forget(this.past.length - MOST.packet)
    this.giveAgain()
    if (this.pace.heard(now, this.heardFrom(now), closed, stamp, early, speed, this.have > before ? before + 1 : 0)) this.losses.push(now)
  }
  /** From its first frame on. */
  private begin(game: number): void {
    Object.assign(this, { game, stream: new Inflow(), past: new Store(), sum: 0, pace: new Pace(), head: null, setup: null, have: 0, hasRun: 0, differsAt: Infinity, isStuck: false, lastFrame: Infinity, hasBegun: false, orders: [], given: [], knowsAt: null, isAsking: false, isIn: true, percent: 0, giving: null, coming: null, owesState: null })
    this.frames.clear()
    this.asked.clear()
  }
  /** Orders come back in the order in which they went. One that does not was dropped on its way. */
  private lookForOrders(entries: readonly FrameEntry[]): void {
    if (this.given.length === 0) return
    for (const entry of entries) {
      if (entry.slot !== this.slot || !('bytes' in entry)) continue
      const at = this.given.findIndex(order => isSame(order, entry.bytes))
      if (at >= 0) this.given.splice(0, at + 1)
    }
  }
}

/** A message to oneself comes behind all that is waiting. */
function behindAll(): (then: () => void) => void {
  const { port1, port2 } = new MessageChannel()
  let waiting = (): void => {}
  port1.onmessage = () => waiting()
  ;(port1 as { unref?(): void }).unref?.()
  return then => {
    waiting = then
    port2.postMessage(null)
  }
}
