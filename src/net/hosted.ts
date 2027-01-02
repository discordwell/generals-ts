// The line between a page and the program that plays the match for all (rust/host): letters that say what this player sees, and his orders. docs/hosted.md says how such a match works.
//
// A packet has up to eight parts. Letters go out once and are never repeated: what one of them had is in a later one when it is lost. Whatever must not get lost is numbered, goes again until the other side has said that it is here, and counts
// once. rust/host/src/form.rs is the other end, and test/hosted.test.ts holds the two against each other.

import { abreast } from './abreast.ts'
import { blob, exactly, type Field, flag, fromBytes, list, Malformed, message, oneOf, parts, record, text, toBytes, uint, upTo, type ValueOf, word } from './bytes.ts'
import type { Connect, Transport } from './client.ts'
import { reached } from './reach.ts'

/** Both sides have to have the same. It goes up with each change of a form in this file, and of the letters (src/seen). */
export const HOSTED = 6
/** So many letters before the newest one a confirmation names. */
export const WINDOW = 64

/** Nobody's map is larger: its longer side in units, and its cells of the fog each way. */
const LARGEST = { across: 1 << 18, cells: 1 << 11 } as const
/** So many blocks of news may be here before one that is missing. */
const EARLY = 1024
/** `blockBytes`: the longest one is the setup, in whose settings a balance set stands as a whole (docs/balance.md). */
const MOST = { letter: 0x3000, order: 0x7FFF, chat: 200, name: 60, settings: 0x50000, blocks: 64, players: 64, blockBytes: 0x60000 } as const

const protocol: Field<number> = { write: uint.write, read(from) {
  if (uint.read(from) !== HOSTED) throw new Malformed('version')
  return HOSTED
} }

/** What a page says, numbered from 0. */
export const upBlock = message({
  /** `letter` and `series`: the newest letter that he had when he gave it. By it the host knows whom the names in it mean. */
  order: { series: uint, letter: uint, bytes: blob(MOST.order) },
  /** To all, or to his side. */
  chat: { isForAllies: flag, text: text(MOST.chat) },
  pause: { is: flag },
  /** He goes for good: nobody waits, and his army goes the way that the room has said. */
  leave: {},
  /** The others shall go on without whoever sits there, for whom the clock stands still, before his time is up: src/net/game.ts has the same rule. */
  without: { slot: upTo(255) },
})
/** From a page to the host. */
export const upHosted = parts({
  /**
   * Stands in each packet until something has come back over this connection. `life` is another number each time the page is loaded. `series` is one more than that of the last letter, and `news` counts the blocks that are here:
   * a second machine that has taken over goes on from there.
   */
  hello: record({ protocol, ticket: exactly(16), life: word, series: uint, news: uint }),
  /** The newest letter that is here, of the WINDOW before it which ones (the lowest bit of the first byte is the one just before it), and for how many milliseconds it has waited. */
  letters: record({ series: uint, newest: uint, before: exactly(WINDOW / 8), held: uint }),
  /** So many blocks of news are here. */
  news: uint,
  /** What his screen shows: its middle, and half of it each way, in units of the map. */
  view: record({ x: uint, y: uint, across: uint, up: uint }),
  blocks: record({ first: uint, list: list(upBlock, MOST.blocks) }),
  /** Everything anew, for the so manieth time: his page has lost what the letters go on from. */
  again: uint,
  ping: word,
})

/** 'stands': he is gone, and his army stands still until he is back. 'allies': he was gone for too long, and they have what he had. */
export const IS = ['here', 'gone', 'computer', 'out', 'stands', 'allies'] as const
const player = record({
  slot: upTo(255),
  /** His number in the engine: what rows call an owner. */
  index: upTo(255),
  name: text(MOST.name),
  isComputer: flag,
  /** One more than the number in the files. 0: by chance, and not for this page to know before it is seen. */
  side: uint, color: uint, start: uint,
  /** One more than the number, 0: none. */
  team: uint,
})
export type HostedPlayer = ValueOf<typeof player>
const score = record({
  slot: upTo(255), hasWon: flag, unitsBuilt: uint, unitsLost: uint, unitsDestroyed: uint, buildingsBuilt: uint, buildingsLost: uint, buildingsDestroyed: uint, earned: uint,
  /** Seconds until he was out, or until the end. */
  seconds: uint,
})
export type HostedScore = ValueOf<typeof score>
/** For whom the clock of a match waits. */
export const WAITS = ['nobody', 'loading', 'most'] as const
/** What the host says, numbered from 0. */
export const newsBlock = message({
  /**
   * Comes first, and anew with each match. `me`: his slot, or 255 for somebody who watches. `settings` is the line in the head of a recording, with a 0 for its seed, which is nobody's business. `across` is the longer side of the map,
   * and `wide` and `high` are its cells of the fog: with them letters can be read before the map is loaded.
   */
  setup: { match: uint, me: upTo(255), steps: upTo(240), letters: upTo(60), settings: text(MOST.settings), players: list(player, MOST.players), across: upTo(LARGEST.across), wide: upTo(LARGEST.cells), high: upTo(LARGEST.cells) },
  /** What has become of whoever sits there. */
  seat: { slot: upTo(255), is: oneOf(...IS) },
  /** `name`: of somebody who has no slot, or ''. */
  chat: { slot: upTo(255), name: text(MOST.name), isForAllies: flag, text: text(MOST.chat) },
  /** The clock stands still, or goes on. `name`: who alone has asked for it, or '' when all have; `seconds`: so long it lasts at most, 0 when nobody knows. */
  pause: { is: flag, name: text(MOST.name), seconds: uint },
  over: { seconds: uint, scores: list(score, MOST.players) },
  /**
   * The clock waits for somebody: at the beginning for `name` and `more` others who are not there yet, for so many `seconds` at most, or, when more than half are gone at once, for most of them. 'nobody': it goes on. Said again when it has changed.
   */
  waits: { why: oneOf(...WAITS), name: text(MOST.name), more: uint, seconds: uint },
  /** Whoever sits there is called so from now on. */
  name: { slot: upTo(255), name: text(MOST.name) },
  /** To whoever is out: what his own army has done. */
  score: { score },
  /**
   * For whom the clock stands still now, with the seconds that he still has, and how many of the `others` want to go on without him. `isHere`: his page is there, and has not come as far as the match yet. An empty list: it goes again. Said again
   * when it has changed. Only where no more than eight play.
   */
  away: { all: list(record({ slot: upTo(255), isHere: flag, seconds: uint, votes: uint }), MOST.players), others: uint },
})
export type News = ValueOf<typeof newsBlock>

/** Why the host ends a line. Only after 'later' it makes sense to come again. */
export const HOSTED_CLOSED = ['ticket', 'version', 'malformed', 'elsewhere', 'over', 'later'] as const
export type HostedClosed = (typeof HOSTED_CLOSED)[number]
/** From the host to a page. */
export const downHosted = parts({
  closed: oneOf(...HOSTED_CLOSED),
  /**
   * With another series the letters begin anew: whatever the page knew is no longer so. `at`: when it was due, in milliseconds of the match, which stand still when its clock does; `speed`: how fast that clock goes, in percent.
   */
  letter: record({ series: uint, at: uint, speed: upTo(100), bytes: blob(MOST.letter) }),
  /** So many blocks of his are here. */
  heard: uint,
  news: record({ first: uint, list: list(blob(MOST.blockBytes), MOST.blocks) }),
  pong: record({ id: word, held: uint }),
  /** Another program has the match now, behind the same lines, and has to hear once more who this is. The relay says it (tools/relay/pages.ts). */
  anew: flag,
})
export type UpHosted = ValueOf<typeof upHosted>
export type DownHosted = ValueOf<typeof downHosted>
export type UpBlock = ValueOf<typeof upBlock>

export interface View { x: number; y: number; across: number; up: number }
export interface Letter {
  /** It begins anew with this one: a new Guest (src/seen/guest.ts). */
  isFirst: boolean
  /** When it was due by the clock of the match, in milliseconds, and how fast that clock goes, in percent. */
  at: number
  speed: number
  /** When it came, by the clock of `step`. */
  cameAt: number
  bytes: Uint8Array
}

/** Milliseconds: between two packets that only confirm, without a word from the host until another connection is tried, until the player is told, and from one try to the next. */
const CONFIRMS = 25, SILENT = 2500, LOST = 1500, RETRY = 200, LONGEST_RETRY = 2000
/** So long a new connection may take until the first answer, where there are several ways: five times there and back, from the other side of the world. A way that is dead has said so before (reach.ts). */
const KNOCKS = 3500
const PINGS = 1000
/** A round of the page that takes longer was one in which it heard nothing. */
const ROUND = 200
/** What is not confirmed goes again after the way there and back and so much more. */
const AGAIN = 200
/** Blocks with no more bytes go over two of the three lines at once. */
const SMALL = 400

/** The line of a page. Nothing here waits: somebody calls `step` with each picture, and at least each 30 ms. */
export class HostedLine {
  /** The match and who is in it, null until the host has answered. Another object with each match. */
  setup: Extract<News, { kind: 'setup' }> | null = null
  /** Not null: it is over for good. */
  closed: HostedClosed | null = null
  /** Milliseconds there and back. */
  roundTrip = 0
  private readonly connects: readonly Connect[]
  private readonly ticket: Uint8Array
  private readonly life = crypto.getRandomValues(new Uint32Array(1))[0]!
  private line: Transport | null = null
  private isOpen = false
  private isAnswered = false
  private turn = 0
  private triesAt = 0
  private retry = RETRY
  private now = 0
  /** Milliseconds without a word from the host. The time in which this page was busy itself does not count. */
  private lostFor = 0
  /**
   * So many milliseconds more it may say nothing until its first word. A match goes over to a machine while it runs (goesover.ts), and that one keeps what the guests say until all are there and it leads. For somebody far away the line itself takes
   * five ways there and back: who gave it up just then would begin anew with all of that.
   */
  waitsForFirst = 0
  private sentAt = -Infinity
  private pingAt = -Infinity
  private readonly pings = new Map<number, number>()
  private pingId = 0

  private series = -1
  private isFirst = false
  private waiting: Letter[] = []
  private confirmation: { newest: number; before: Uint8Array; at: number } | null = null
  private view: View | null = null
  private againCount = 0
  private owes = false

  private readonly news = new Map<number, Uint8Array>()
  private newsHere = 0
  private told: News[] = []
  /** Those from `first` on, each with when it was sent. */
  private blocks: { block: UpBlock; size: number; at: number }[] = []
  private first = 0

  /** `connects`: the ways to the host, the next one each time the last did not answer. */
  constructor(connects: readonly Connect[], ticket: Uint8Array) {
    this.connects = connects
    this.ticket = ticket
  }

  /** So long nothing has come that the player should be told. */
  get isLost(): boolean { return this.closed === null && this.lostFor > LOST }

  /** Those that have come since the last call, in the order in which they came. */
  letters(): Letter[] {
    const all = this.waiting
    this.waiting = []
    return all
  }
  /** What has to be known beside the letters, each once and in order. */
  takeNews(): News[] {
    const all = this.told
    this.told = []
    return all
  }
  /** The line has ended and is opened again, for this reason. All letters begin anew then. */
  onDrop: (why: string) => void = () => {}
  /** What is here of the letters, as Guest.confirmation says it. */
  confirm(newest: number, before: readonly boolean[], cameAt = this.now): void {
    if (newest < 0) return
    const bits = new Uint8Array(WINDOW / 8)
    before.forEach((is, i) => { if (is) bits[i >> 3]! |= 1 << (i & 7) })
    this.confirmation = { newest, before: bits, at: cameAt }
    this.owes = true
  }
  look(view: View): void { this.view = view }
  /** So many of his blocks have been taken by the host: an order with a lower number has counted before the next letter. */
  get heard(): number { return this.first }
  /** `letter`: the newest one that was read when he gave it. Gives the number of the block. */
  order(letter: number, bytes: Uint8Array): number { return this.say({ kind: 'order', series: Math.max(0, this.series), letter: Math.max(0, letter), bytes }) }
  say(block: UpBlock): number {
    this.blocks.push({ block, size: toBytes(upBlock, block).length, at: -Infinity })
    this.send()
    return this.first + this.blocks.length - 1
  }
  /** What is here does not fit together any more: everything anew. */
  again(): void {
    ++this.againCount
    this.confirmation = null
    this.waiting = []
    this.owes = true
  }

  step(now: number): void {
    if (this.now > 0) this.lostFor += Math.min(now - this.now, ROUND)
    this.now = now
    if (this.closed) return
    const more = this.setup ? 0 : this.waitsForFirst
    if (this.line && this.lostFor > SILENT + more && now - this.triesAt > (this.connects.length > 1 ? KNOCKS : SILENT) + more) this.drop('nothing has come for too long')
    if (!this.line && now >= this.triesAt) this.open()
    if (!this.isOpen) return
    const isDue = this.blocks.some(({ at }) => now - at > this.roundTrip + AGAIN)
    if (isDue || (this.owes && now - this.sentAt >= CONFIRMS) || now - this.pingAt >= PINGS || (!this.isAnswered && now - this.sentAt > AGAIN)) this.send()
  }
  close(): void {
    this.closed ??= 'over'
    this.line?.close()
    this.line = null
  }

  private open(): void {
    const connect = this.connects[this.turn++ % this.connects.length]!
    this.triesAt = this.now
    const line: Transport = this.line = connect({
      opened: () => {
        if (this.line !== line) return
        this.isOpen = true
        this.send()
      },
      packet: (bytes, cameAt) => { if (this.line === line) this.receive(bytes, cameAt) },
      closed: () => { if (this.line === line) this.drop('it was closed') },
    })
  }
  private drop(why: string): void {
    if (this.isAnswered) this.onDrop(why)
    const { line } = this
    this.line = null
    this.isOpen = this.isAnswered = false
    line?.close()
    this.triesAt = Math.max(this.now, this.triesAt + this.retry) // Counted from when it was opened: whoever has waited for an answer need not rest besides.
    this.retry = Math.min(this.retry * 2, LONGEST_RETRY)
    for (const each of this.blocks) each.at = -Infinity
  }

  private send(): void {
    const { now, line } = this
    if (!line || !this.isOpen) return
    const isDue = (at: number): boolean => now - at > this.roundTrip + AGAIN
    let from = this.blocks.findIndex(({ at }) => isDue(at)), size = 0
    if (from < 0) from = this.blocks.length
    let to = from
    while (to < this.blocks.length && to - from < MOST.blocks && (to === from || size + this.blocks[to]!.size < SMALL * 8)) size += this.blocks[to++]!.size
    const due = this.blocks.slice(from, to)
    for (const each of due) each.at = now
    const isPing = now - this.pingAt >= PINGS
    if (isPing) {
      this.pings.set(++this.pingId, now)
      this.pings.delete(this.pingId - 10)
      this.pingAt = now
    }
    const { confirmation, view } = this
    const packet: UpHosted = {
      ...(!this.isAnswered && { hello: { protocol: HOSTED, ticket: this.ticket, life: this.life, series: this.series + 1, news: this.newsHere } }),
      ...(confirmation && { letters: { series: this.series, newest: confirmation.newest, before: confirmation.before, held: Math.round(now - confirmation.at) } }),
      ...(this.newsHere > 0 && { news: this.newsHere }),
      ...(view && { view: { x: whole(view.x), y: whole(view.y), across: whole(view.across), up: whole(view.up) } }),
      ...(due.length > 0 && { blocks: { first: this.first + from, list: due.map(({ block }) => block) } }),
      ...(this.againCount > 0 && { again: this.againCount }),
      ...(isPing && { ping: this.pingId }),
    }
    const bytes = toBytes(upHosted, packet)
    line.send(bytes)
    // A line that is held up by something lost does not hold up an order.
    if (due.length > 0 && size <= SMALL && line.repeats > 0) line.send(bytes)
    this.sentAt = now
    this.owes = false
  }

  /** `cameAt`: on the clock of `step`. */
  private receive(bytes: Uint8Array, cameAt = this.now): void {
    try {
      this.hear(fromBytes(downHosted, bytes), cameAt)
    } catch (error) {
      if (!(error instanceof Malformed)) throw error
      this.drop(`a packet cannot be read: ${error.message}`)
    }
  }
  private hear(packet: DownHosted, cameAt: number): void {
    const { closed, letter, heard, news, pong, anew } = packet
    this.lostFor = 0
    this.retry = RETRY
    if (closed === 'later') return this.drop('the host is not ready')
    if (closed) {
      this.closed = closed
      this.line?.close()
      this.line = null
      return
    }
    if (anew) {
      this.isAnswered = false
      for (const each of this.blocks) each.at = -Infinity
      return this.send()
    }
    this.isAnswered = true
    if (heard !== undefined) while (this.first < heard && this.blocks.length > 0) {
      this.blocks.shift()
      ++this.first
    }
    if (pong && this.pings.has(pong.id)) {
      const took = Math.max(1, cameAt - this.pings.get(pong.id)! - pong.held)
      this.roundTrip = this.roundTrip === 0 ? took : this.roundTrip + (took - this.roundTrip) / 4
      this.pings.delete(pong.id)
    }
    if (news) this.takeBlocks(news.first, news.list)
    // One of an older series is still on its way over another of the three lines.
    if (letter && letter.series >= this.series) {
      if (letter.series > this.series) {
        this.series = letter.series
        this.confirmation = null
        this.waiting = []
        this.isFirst = true
      }
      this.waiting.push({ isFirst: this.isFirst, at: letter.at, speed: letter.speed, cameAt, bytes: letter.bytes.slice() })
      this.isFirst = false
    }
  }
  private takeBlocks(first: number, list: Uint8Array[]): void {
    list.forEach((bytes, i) => { if (first + i >= this.newsHere && first + i < this.newsHere + EARLY) this.news.set(first + i, bytes.slice()) })
    for (let bytes = this.news.get(this.newsHere); bytes; bytes = this.news.get(this.newsHere)) {
      this.news.delete(this.newsHere++)
      const block = fromBytes(newsBlock, bytes)
      if (block.kind === 'setup') this.setup = block
      this.told.push(block)
    }
    this.owes = true
  }
}

const whole = (value: number): number => Math.max(0, Math.min(0xFFFFFF, Math.round(value)))

/** The line over three WebSockets each to the first of these addresses that answers. They begin with ws: or wss: and end without a stroke. */
export const hostedLine = (addresses: readonly string[], ticket: Uint8Array): HostedLine => new HostedLine(addresses.map(reached(abreast)), ticket)
