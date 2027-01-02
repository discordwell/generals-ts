// The relay's end of the machines that play matches with Anti-maphack (rust/host). It says to one of them what to play, hears once a second how it stands, and leads the lines of the guests there without looking into them: so a guest needs no address
// but that of the relay, and when one of two machines dies he is with the other one as soon as his page has knocked again.

import { createHash, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import { connect as connectPlain, type Socket } from 'node:net'
import { connect as connectSecurely } from 'node:tls'
import { gunzip, gzip } from 'node:zlib'
import { fromBytes, toBytes } from '../../src/net/bytes.ts'
import type { Army } from '../../src/net/protocol.ts'
import { type Free, type FromMachine, fromMachine, type Machines, type Match, PIECE, type Purpose, type ToMachine, toMachine } from '../../src/net/machines.ts'
import type { Names, Streams } from '../../src/net/streaming.ts'
import { withoutSet } from '../../src/net/record.ts'
import { Called, type Hears, type Way } from './called.ts'
import { type Far, type FromFar, leadOn } from './goeson.ts'
import { PageMatch, type Pages } from './pages.ts'
import type { WebSocketLine } from './websocket.ts'

/** Milliseconds: after which what a machine has said last does not count any more, and until it is tried again. */
const OLD = 3500
/** It says something each second. When nothing has come for so long its guests knock at the other one, which lets nobody in as long as it hears the first one itself. */
const QUIET = 1700
/** When for so long nothing at all has come from it, no letter either, and something has from the other one, it is gone without a word, and its guests are led on. The other one takes it for dead after as long. */
const DUMB = 1500, LOOKS = 100
const AGAIN = 1000
/** So long a guest's line may take to a machine. */
const REACHED = 2000
/** So large may a match be that is saved, before it is packed. */
const MOST_SAVED = 1 << 28
/** What a page asks for: /play/MATCH/NAME, where the name is that of one of its three lines. */
const PLAY = /^(?:\/[a-z0-9]+)?\/play\/([a-z0-9-]{1,40})\/([0-9a-f]{33})$/

/** So far from each other are the ports of the programs on a machine that plays several matches. */
export const STEP = 10
/** So many records wait here for their rooms, which may be at another process of this relay or at another relay. No name is in them. */
const RECORDS = 200

type State = Extract<FromMachine, { kind: 'state' }>
type Recorded = NonNullable<ReturnType<Machines['recordOf']>>
/** What is no matter of one machine alone */
type Said = Extract<FromMachine, { kind: 'ground' | 'second' | 'record' | 'busy' | 'cannot' | 'state' }>
/** A machine at ws://ADDRESS or wss://ADDRESS, which this relay calls. */
class Addressed implements Way {
  private readonly url: URL
  private readonly key: string
  private readonly hears: Hears
  private socket: WebSocket | null = null
  private isClosed = false

  /** `place`: the how manieth of its programs, from 0 on */
  constructor(address: string, place: number, key: string, hears: Hears) {
    this.url = new URL(address)
    if (place > 0) this.url.port = String(Number(this.url.port || (this.url.protocol === 'wss:' ? 443 : 80)) + STEP * place)
    this.key = key
    this.hears = hears
    this.open()
  }
  private open(): void {
    const socket = this.socket = new WebSocket(new URL('/steer', this.url))
    socket.binaryType = 'arraybuffer'
    socket.onopen = () => socket.send(new TextEncoder().encode(this.key))
    socket.onmessage = ({ data }) => {
      try {
        this.hears.said(new Uint8Array(data as ArrayBuffer))
      } catch {
        socket.close()
      }
    }
    socket.onclose = () => {
      this.hears.gone()
      setTimeout(() => this.isClosed || this.open(), AGAIN).unref()
    }
    socket.onerror = () => {}
  }
  get isHere(): boolean { return /^(localhost|127\.[\d.]+|\[::1\])$/.test(this.url.hostname) }
  say(bytes: Uint8Array): void { if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(bytes as Uint8Array<ArrayBuffer>) }
  lead(first: (host: string) => Buffer, from: FromFar): Far {
    const { hostname, port, protocol, host } = this.url
    const isSecure = protocol === 'wss:'
    const to = { host: hostname, port: Number(port) || (isSecure ? 443 : 80), timeout: REACHED }
    const line = isSecure ? connectSecurely({ ...to, servername: hostname }) : connectPlain(to)
    line.write(first(host))
    line.setNoDelay(true)
    line.on('error', () => line.destroy()).on('close', () => from.gone()).on('data', (piece: Buffer) => from.came(piece)).once('timeout', () => line.destroy())
    line.once(isSecure ? 'secureConnect' : 'connect', () => line.setTimeout(0))
    return { send: bytes => void line.write(bytes), waits: is => void (is ? line.pause() : line.resume()), close: () => void line.destroy() }
  }
  close(): void {
    this.isClosed = true
    this.socket?.close()
  }
}

/** For a machine that has no address at all: the page of a player. */
type MakesWay = (hears: Hears) => Way

/** One program on a machine at ws://ADDRESS or wss://ADDRESS, or call:CHECKSUM: that one has no address and calls itself (called.ts). It plays one match at a time. */
class Machine {
  readonly way: Way
  /** The same for all programs on this machine */
  readonly address: string
  private last: { said: State; at: number } | null = null
  /** The last match that it has led. Another relay may have begun it, and when all is silent it is still known where it was. */
  led = ''
  /** And when it said so last */
  ledAt = 0
  /** The match that it cannot begin */
  refuses = ''
  /** When anything at all has come from it, and what to do for each of its guests when it is gone */
  heardAt = 0
  private readonly guests = new Set<() => void>()
  /** What the computers of the match have that it leads */
  armies: Extract<FromMachine, { kind: 'armies' }> | null = null
  /** How far it has played a match along, and what it has come to since somebody has asked. Null: it does not, or no more. */
  came: { match: string; frame: number; words: { frame: number; sum: number }[] } | null = null
  /** What comes of a match for another day, and what has come, packed. */
  private coming: { match: string; have: number; pieces: Uint8Array[] } | null = null
  saved: { match: string; seconds: number; bytes: Uint8Array } | null = null

  private readonly tells: (said: Said) => void

  constructor(address: string | MakesWay, place: number, key: string, tells: (said: Said) => void) {
    this.tells = tells
    this.address = typeof address === 'string' ? address : ''
    const hears: Hears = { said: bytes => this.hear(bytes), gone: () => { this.last = null }, saved: (seconds, bytes) => { this.saved = { match: this.led, seconds, bytes } } }
    this.way = typeof address !== 'string' ? address(hears) : address.startsWith('call:') ? new Called(address.slice(5), place, hears) : new Addressed(address, place, key, hears)
  }
  /** The line of a guest there */
  lead(first: (host: string) => Buffer, from: FromFar): Far {
    const gone = (): void => {
      if (!this.guests.delete(gone)) return
      far.close()
      from.gone()
    }
    this.guests.add(gone)
    const far = this.way.lead(first, {
      came: bytes => {
        this.heardAt = performance.now()
        if (this.guests.has(gone)) from.came(bytes)
      }, gone,
    })
    return {
      ...far,
      close: () => {
        this.guests.delete(gone)
        far.close()
      },
    }
  }
  get isDumb(): boolean { return performance.now() - this.heardAt > DUMB }
  /** All of its guests are led on. Perhaps it only sleeps: when it wakes their lines are closed, and it sees that nobody is there any more. */
  isGone(): void { for (const gone of [...this.guests]) gone() }
  get guestsHere(): number { return this.guests.size }
  private hear(bytes: Uint8Array): void {
    this.heardAt = performance.now()
    const said = fromBytes(fromMachine, bytes)
    if (said.kind === 'armies') return void (this.armies = said)
    if (said.kind === 'saved') return this.take(said)
    if (said.kind === 'ground' || said.kind === 'second' || said.kind === 'record') return this.tells(said)
    if (said.kind === 'along') {
      if (this.came?.match !== said.match) return
      this.came.frame = said.frame
      this.came.words.push(...said.words)
      return
    }
    if (said.kind === 'cannot' && this.came?.match === said.match) return void (this.came = null)
    // It goes on with what it plays, and says so within a second.
    if (said.kind === 'busy') {
      if (this.came?.match === said.match) this.came = null
      if (this.last?.said.match === said.match) this.last = null
      return this.tells(said)
    }
    if (said.kind === 'cannot') this.refuses = said.match
    this.last = said.kind === 'state' ? { said, at: performance.now() } : null
    if (said.kind === 'state' && said.match !== '') [this.led, this.ledAt] = [said.match, performance.now()]
    this.tells(said)
  }
  private take({ match, seconds, size, at, bytes }: Extract<FromMachine, { kind: 'saved' }>): void {
    if (at === 0) this.coming = { match, have: 0, pieces: [] }
    const { coming } = this
    if (!coming || coming.match !== match || coming.have !== at || size > MOST_SAVED) return void (this.coming = null)
    coming.pieces.push(bytes.slice())
    coming.have += bytes.length
    if (coming.have < size) return
    this.coming = null
    gzip(Buffer.concat(coming.pieces), { level: 5 }, (error, bytes) => { if (!error) this.saved = { match, seconds, bytes } })
  }
  along(match: string, settings: string, map: Uint8Array, state: Uint8Array | null): void {
    this.came = { match, frame: 0, words: [] }
    for (let at = 0; state && at < state.length; at += PIECE) this.tell({ kind: 'saved', match, at, bytes: state.subarray(at, at + PIECE) })
    this.tell({ kind: 'along', match, settings, map })
  }
  /** What a machine has given of a match goes there before it begins. */
  begin(setup: Match, { bytes, absent }: { bytes: Uint8Array; absent: number[] }): void {
    if (this.way instanceof PageMatch) {
      this.way.brings(bytes)
      return this.tell({ kind: 'begin', setup, absent })
    }
    gunzip(bytes, { maxOutputLength: MOST_SAVED }, (error, whole) => {
      if (error) this.refuses = setup.name
      else {
        for (let at = 0; at < whole.length; at += PIECE) this.tell({ kind: 'saved', match: setup.name, at, bytes: whole.subarray(at, at + PIECE) })
        this.tell({ kind: 'begin', setup, absent })
      }
    })
  }
  /** Null: it is not there. */
  get state(): State | null {
    return this.last && performance.now() - this.last.at < OLD ? this.last.said : null
  }
  get isQuiet(): boolean { return !this.last || performance.now() - this.last.at > QUIET }
  tell(what: ToMachine): void { this.way.say(toBytes(toMachine, what)) }
  begins(match: string): void {
    this.last = { said: { kind: 'state', match, seconds: 0, here: 0, isOver: false, back: 0 }, at: performance.now() + 30_000 }
  }
}

/** What may stand before the addresses of a pair: it is for matches beside a large one alone. */
const BESIDE = 'beside='

/** Programs on two machines that stand by for each other, or one alone. They play one match at a time. */
class Pair {
  readonly machines: readonly Machine[]
  private turn = 0
  /** The match that was begun here last, and is not over. */
  match = ''

  /** For matches beside a large one alone: it has what another machine, which plays or stands by, has left over. */
  readonly isBeside: boolean
  /** The page of a player has it, and for this match alone. */
  own = ''
  /** Each of its machines has so many programs. Where they are several none of them has room for more than eight players. */
  readonly places: number

  constructor(addresses: readonly (string | MakesWay)[], key: string, tells: (said: Said, pair: Pair) => void, { isBeside = false, place = 0, places = 1 } = {}) {
    this.isBeside = isBeside
    this.places = places
    this.machines = addresses.map(address => new Machine(address, place, key, said => tells(said, this)))
  }
  /** `hasShared`: some machines here have several programs. */
  isFor({ isBeside, isMany, isLent }: Purpose, hasShared: boolean): boolean { return isLent && this.isBeside === isBeside && (isBeside || (isMany ? this.places === 1 : this.places > 1 || !hasShared)) }
  /** On this computer. */
  get isHere(): boolean { return this.machines.some(({ way }) => way.isHere) }
  get isThere(): boolean { return this.machines.some(({ state }) => state) }
  sharesWith(other: Pair): boolean { return this.machines.some(({ address }) => other.machines.some(machine => machine.address === address)) }
  get isFree(): boolean {
    const states = this.machines.map(({ state }) => state)
    return states.some(state => state) && states.every(state => !state || state.match === '' || state.isOver) && !this.machines.some(({ came, state }) => came && state)
  }
  /** When both say so the one with the people is right: the other one has had no line, and has not heard yet that they have gone on without it. */
  leads(match: string): Machine | undefined {
    return this.machines.filter(({ state }) => state?.match === match).sort((a, b) => b.guestsHere - a.guestsHere || b.state!.here - a.state!.here)[0]
  }
  /** As long as a machine is there something comes from it many times a second, or each second where it has no guests. */
  look(): void {
    for (const machine of this.machines) if (machine.guestsHere > 0 && machine.isDumb && this.machines.some(other => !other.isDumb)) machine.isGone()
  }
  /** Where a guest of this match goes on whose line to this one has broken off. It says itself when it is gone, and then the other one leads in a moment. Or it lets nobody in, since the first one has only slept and leads still. */
  behind(match: string, last: Machine): Machine {
    const lead = this.leads(match)
    if (lead && !lead.isDumb) return lead
    return last.state && !last.isDumb ? last : this.machines.find(machine => machine !== last && !machine.isQuiet) ?? last
  }
  /**
   * Where a guest of this match shall knock. As long as nobody knows who leads, at one after the other. A machine may be gone without a word, and then it takes long until a line to it is given up: whoever speaks comes first. And one that has just led it and no longer does has begun anew,
   * so that the other one goes on with it: two of three knock there. */
  next(match: string): Machine {
    const lead = this.leads(match)
    if (lead && !lead.isQuiet) return lead
    const last = lead ?? this.machines.filter(({ led }) => led === match).sort((a, b) => b.ledAt - a.ledAt)[0]
    const others = this.machines.filter(machine => machine !== last && !machine.isQuiet), all = this.machines.filter(machine => !machine.isQuiet), turn = this.turn++
    const from = others.length > 0 && turn % 3 < 2 ? others : all.length > 0 ? all : this.machines
    return from[turn % from.length]!
  }
}

/** The room of a match */
const codeOf = (match: string): string => match.slice(0, match.lastIndexOf('-'))

/** `ws://A:8100*8`: on A stand eight programs, each STEP ports behind the one before. Those of two machines that stand by for each other do so one by one. */
function pairsOf(named: string, key: string, tells: (said: Said, pair: Pair) => void): Pair[] {
  const all = named.replace(BESIDE, '').split('+').map(word => /^(.*?)(?:\*(\d{1,2}))?$/.exec(word)!).map(([, address = '', places = '1']) => ({ address, places: Number(places) })), { places } = all[0]!
  if (places < 1 || all.some(other => other.places !== places)) throw new Error(`${named}: machines that stand by for each other have to have as many places`)
  return Array.from({ length: places }, (_, place) => new Pair(all.map(({ address }) => address), key, tells, { isBeside: named.startsWith(BESIDE), place, places }))
}
/** A match that has been given to a pair, until that one has it */
interface Beginning {
  match: Match
  purpose: Purpose
  saved: { bytes: Uint8Array; absent: number[] } | undefined
  tried: Set<Pair>
}

export class PlayingMachines implements Machines, Streams {
  private readonly pairs: readonly Pair[]
  private readonly clock: NodeJS.Timeout
  /** The pages that can play the match of their own room. Null: here none does. */
  private pages: Pages | null = null
  /** Of each match that a page plays, as long as it lasts: to everything here it is a machine alone. By the name that the relay has given the match, and never by what the page says that it plays. */
  private readonly own = new Map<string, Pair>()
  private readonly beginning = new Map<string, Beginning>()
  /** For these every place was taken by others. */
  private readonly unplaced = new Set<string>()
  /** Who has opened a line to a match that is played along */
  private readonly come = new Map<string, Set<string>>()
  private readonly records = new Map<string, Recorded>()

  readonly takesPass: Machines['takesPass']

  /** `addresses` as ws://A+ws://B,ws://C: with a plus between those that stand by for each other. ws://C*8 has room for eight matches (pairsOf). `beside=ws://B:8102`: see Pair. `pass`: the word for which a room has one, and '' where each has. */
  constructor(addresses: string, key: string, pass = '') {
    const sumOf = (word: string): Buffer => createHash('sha256').update(word).digest()
    if (pass) this.takesPass = word => timingSafeEqual(sumOf(word), sumOf(pass))
    this.pairs = addresses.split(',').filter(Boolean).flatMap(named => pairsOf(named, key, (said, pair) => this.hear(said, pair)))
    this.clock = setInterval(() => { for (const pair of this.pairs) pair.look() }, LOOKS).unref()
  }
  private hear(said: Said, pair: Pair): void {
    // A page may say anything, but of its own match alone.
    if (pair.own !== '' && pair.own !== said.match) return
    if (said.kind === 'ground' || said.kind === 'second') return this.onStreamed?.(said.match, said.kind === 'ground' ? { ground: said.bytes } : { names: said.names, second: said.bytes })
    if (said.kind === 'record') {
      // It is said several times, and to all relays.
      this.records.delete(said.match)
      this.records.set(said.match, { ...said, settings: withoutSet(said.settings), isOfPage: pair.own !== '' })
      if (this.records.size > RECORDS) this.records.delete(this.records.keys().next().value!)
      return
    }
    const one = this.beginning.get(said.match)
    if (!one) return
    this.beginning.delete(said.match)
    if (said.kind !== 'busy') return
    // Another process of this relay, or another relay, was quicker by a moment.
    if (pair.match === said.match) pair.match = ''
    one.tried.add(pair)
    // The room has read that a server plays it. To a player's own computer it goes only when they have read that.
    if (this.give(one, false)) return
    // Several ask for it, and the room is the last of them to do something about it.
    this.unplaced.add(said.match)
    if (this.unplaced.size > RECORDS) this.unplaced.delete(this.unplaced.values().next().value!)
  }
  /** What a machine says of a match for the window of a stream */
  onStreamed: ((match: string, what: { ground: Uint8Array } | { names: Names; second: Uint8Array }) => void) | null = null
  /** One of them is this computer. */
  get isHere(): boolean { return this.pairs.some(pair => pair.isHere) }
  close(): void {
    clearInterval(this.clock)
    for (const { machines } of [...this.pairs, ...this.own.values()]) for (const { way } of machines) way.close()
    this.pages?.close()
  }
  /** How each of them stands, in the order of their addresses. Null: it is not there. */
  get stands(): (Omit<State, 'kind' | 'back'> | null)[] {
    return this.pairs.flatMap(({ machines }) => machines.map(({ state }) => state && { match: state.match, seconds: state.seconds, here: state.here, isOver: state.isOver }))
  }
  get canPlayBeside(): boolean { return this.pairs.some(pair => pair.isBeside && pair.isFree) }
  get areThere(): boolean { return this.pairs.some(pair => !pair.isBeside && pair.isThere) }
  /** For how many matches at once there is room, and for how many more now */
  get places(): { all: number; free: number } {
    const there = this.pairs.filter(pair => !pair.isBeside && pair.isThere)
    return { all: there.length, free: there.filter(({ isFree }) => isFree).length }
  }
  /** So many matches run on the machines of this one. Those that stand by work them out too. */
  private loadOf(pair: Pair): number { return this.pairs.filter(other => other.isThere && !other.isFree && other.sharesWith(pair)).length }
  /**
   * The machine on which the fewest run, and of several like that any: other processes of this relay see the same, and may begin one in the same moment.
   * Where some machines are shared the others are kept for large matches.
   */
  private pairFor(purpose: Purpose, tried?: ReadonlySet<Pair>): Pair | undefined {
    const hasShared = this.pairs.some(({ places, isBeside }) => places > 1 && !isBeside), free = this.pairs.filter(pair => pair.isFor(purpose, hasShared) && pair.isFree && !tried?.has(pair))
    const loads = free.map(pair => this.loadOf(pair)), best = free.filter((_, i) => loads[i] === Math.min(...loads))
    return best[Math.floor(Math.random() * best.length)]
  }
  freeFor(room: string, purpose: Purpose): Free | null {
    const pair = this.pairFor(purpose), page = pair ? null : this.pages?.freeFor(room) ?? null
    return pair ? (pair.isHere ? 'here' : 'server') : page && this.pages!.isOwn(page.token) ? 'here' : page
  }
  begin(match: Match, purpose: Purpose, saved?: { bytes: Uint8Array; absent: number[] }): boolean { return this.give({ match, purpose, saved, tried: new Set() }) }
  private give(one: Beginning, mayBePage = true): boolean {
    const { match, purpose, saved, tried } = one, pair = this.pairFor(purpose, tried) ?? (mayBePage ? this.ownFor(match.name) : undefined)
    // The one that still shows the end of the match before plays the next one too.
    const machine = pair?.machines.find(({ state }) => state?.isOver) ?? pair?.machines.find(({ state, way }) => state || way instanceof PageMatch)
    if (!pair || !machine) return false
    this.beginning.set(match.name, one)
    pair.match = match.name
    if (saved) machine.begin(match, saved)
    else machine.tell({ kind: 'begin', setup: match, absent: [] })
    machine.begins(match.name)
    return true
  }
  letPagesPlay(pages: Pages): void {
    this.pages = pages
    pages.finds = match => this.ownOf(match, pages).machines[0]!.way as PageMatch
  }
  private ownOf(match: string, pages: Pages): Pair {
    const own = new Pair([hears => pages.match(codeOf(match), hears)], '', (said, pair) => this.hear(said, pair))
    own.match = own.own = match
    this.own.set(match, own)
    ;(own.machines[0]!.way as PageMatch).onClosed = () => this.own.delete(match)
    return own
  }
  private ownFor(match: string): Pair | undefined {
    // The page that still shows the end of the match before plays the next one too.
    for (const [name, { machines }] of [...this.own]) if (codeOf(name) === codeOf(match) && (machines[0]!.way as PageMatch).isDone) machines[0]!.way.close()
    return this.pages && this.pages.freeFor(codeOf(match)) !== null ? this.ownOf(match, this.pages) : undefined
  }
  along(match: string, purpose: Purpose, settings: string, map: Uint8Array, state: Uint8Array | null): boolean {
    const machine = this.pairFor(purpose)?.machines.find(({ state }) => state), page = machine ? undefined : this.ownFor(match)?.machines[0]
    ;(machine ?? page)?.along(match, settings, map, state)
    // Its program begins only now, and says nothing until then.
    page?.begins('')
    return (machine ?? page) !== undefined
  }
  private playsAlong(match: string): Machine | undefined { return [...this.pairs, ...this.own.values()].flatMap(({ machines }) => machines).find(({ came }) => came?.match === match) }
  frames(match: string, bytes: Uint8Array): void { this.playsAlong(match)?.tell({ kind: 'frames', match, bytes }) }
  cameOf(match: string): { frame: number; words: { frame: number; sum: number }[] } | null {
    const machine = this.playsAlong(match), came = machine?.state ? machine.came : null
    return came && { frame: came.frame, words: came.words.splice(0) }
  }
  leads(setup: Match): void {
    const machine = this.playsAlong(setup.name), pair = [...this.pairs, ...this.own.values()].find(({ machines }) => machine && machines.includes(machine))
    if (!machine || !pair) return
    machine.tell({ kind: 'leads', setup })
    machine.came = null
    this.come.delete(setup.name)
    machine.begins(setup.name)
    pair.match = setup.name
  }
  comeTo(match: string): number { return this.come.get(match)?.size ?? 0 }
  order(match: string, slot: number, bytes: Uint8Array): void {
    const pair = this.pairOf(match)
    ;(pair?.leads(match) ?? pair?.machines[0])?.tell({ kind: 'order', match, slot, bytes })
  }
  private pairOf(match: string): Pair | undefined {
    return this.own.get(match) ?? this.pairs.find(pair => pair.leads(match)) ?? this.pairs.find(pair => pair.match === match) ?? this.pairs.find(pair => pair.machines.some(({ led }) => led === match))
  }
  /** To the one that leads this match. Between two pages that is nobody, and the next one hears it (PageMatch.say). */
  private tell(match: string, what: ToMachine): void { (this.own.get(match)?.machines[0] ?? this.pairOf(match)?.leads(match))?.tell(what) }
  seat(match: string, ticket: Uint8Array, name: string, slot?: number): void { this.tell(match, slot === undefined ? { kind: 'seat', match, ticket, name } : { kind: 'sit', match, ticket, name, slot }) }
  armiesOf(match: string): readonly Army[] {
    const armies = this.pairOf(match)?.leads(match)?.armies
    return armies?.match === match ? armies.armies : []
  }
  unseat(match: string, ticket: Uint8Array): void { this.tell(match, { kind: 'unseat', match, ticket }) }
  over(match: string): void { this.tell(match, { kind: 'over', match }) }
  back(match: string, seconds: number): void { this.tell(match, { kind: 'back', match, seconds }) }
  host(match: string, ticket: Uint8Array): void { this.tell(match, { kind: 'host', match, ticket }) }
  name(match: string, ticket: Uint8Array, name: string): void { this.tell(match, { kind: 'name', match, ticket, name }) }
  again(match: string, was: Uint8Array, ticket: Uint8Array): void { this.tell(match, { kind: 'again', match, was, ticket }) }
  save(match: string): void { this.tell(match, { kind: 'save', match }) }
  savedOf(match: string): { seconds: number; bytes: Uint8Array } | null {
    const machine = this.pairOf(match)?.machines.find(({ saved }) => saved?.match === match), saved = machine?.saved ?? null
    if (machine) machine.saved = null
    return saved
  }
  recordOf(match: string): Recorded | null {
    const record = this.records.get(match) ?? null
    this.records.delete(match)
    return record
  }
  runsOn(match: string): Free | null {
    const way = this.own.get(match)?.machines[0]!.way
    return way instanceof PageMatch ? way.runsOn : null
  }
  sizeOf(match: string): number { return (this.own.get(match)?.machines ?? []).reduce((sum, { way }) => sum + (way instanceof PageMatch ? way.weight : 0), 0) }
  stream(match: string, wantsGround: boolean): void { this.tell(match, { kind: 'stream', match, wantsGround }) }
  end(match: string): void {
    const pair = this.pairOf(match), along = this.playsAlong(match)
    along?.tell({ kind: 'end', match })
    if (along) along.came = null
    this.come.delete(match)
    for (const machine of pair?.machines ?? []) machine.tell({ kind: 'end', match })
    if (pair) pair.match = ''
    this.own.delete(match)
    this.beginning.delete(match)
    this.unplaced.delete(match)
  }
  stateOf(match: string): ReturnType<Machines['stateOf']> {
    if (this.unplaced.has(match)) return { seconds: 0, isOver: true, back: 0, isRefused: true, isFull: true }
    const pair = this.pairOf(match)
    if (pair?.machines.some(({ refuses }) => refuses === match)) return { seconds: 0, isOver: true, back: 0, isRefused: true }
    return pair?.leads(match)?.state ?? null
  }

  /** Whether this is the line of a guest. `head` is what has come behind the request, and `address` whose it is. */
  take(request: IncomingMessage, socket: Socket, head: Buffer, address: string): boolean {
    const { url = '', headers, httpVersion } = request, [, match, name] = PLAY.exec(url) ?? []
    const along = match === undefined ? undefined : this.playsAlong(match), machine = along ?? (match === undefined ? undefined : this.pairOf(match)?.next(match))
    if (!machine) return false
    // All lines of one page have the name that it has made for them, with the number of each behind it.
    if (along) (this.come.get(match!) ?? this.come.set(match!, new Set()).get(match!)!).add(name!.slice(0, -1))
    if (machine.way instanceof PageMatch) {
      machine.way.take(request, socket, head, name!)
      return true
    }
    const kept = ['upgrade', 'connection', 'sec-websocket-key', 'sec-websocket-version'].map(name => `${name}: ${String(headers[name] ?? '').slice(0, 200)}\r\n`)
    socket.setNoDelay(true)
    socket.setTimeout(0)
    const first = (host: string): Buffer => Buffer.concat([Buffer.from(`GET /play/${name} HTTP/${httpVersion}\r\nhost: ${host}\r\n${kept.join('')}x-forwarded-for: ${address}\r\n\r\n`), head])
    let last: Machine | null = null
    leadOn(socket, first, () => {
      const to = last ? this.pairOf(match!)?.behind(match!, last) : machine, isOther = last !== null && to !== last
      last = to ?? null
      return to ? { leads: (first, from) => to.lead(first, from), isOther } : null
    })
    return true
  }

  private get called(): Called[] { return this.pairs.flatMap(({ machines }) => machines.flatMap(({ way }) => way instanceof Called ? [way] : [])) }
  /** Whether a machine may come to this path: /machine when one is expected to call, and /machine/NUMBER when a guest waits under it. */
  expects(number: string | undefined): boolean { return this.called.some(way => number === undefined || way.awaits(number)) }
  /** A machine has come. Nothing that it says counts before it has said its secret. */
  comes(number: string | undefined, line: WebSocketLine): void {
    if (number !== undefined) return this.called.find(way => way.awaits(number))?.comes(number, line)
    line.onMessage = secret => { if (!this.called.some(way => way.takes(line, secret))) line.close() }
  }
}

/** Those that MACHINES names in the environment, with the key that MACHINES_KEY has, for rooms that have the word of MACHINES_PASS. Null: none. */
export function namedMachines({ MACHINES, MACHINES_KEY = '', MACHINES_PASS = '' } = process.env): PlayingMachines | null {
  return MACHINES ? new PlayingMachines(MACHINES, MACHINES_KEY, MACHINES_PASS) : null
}
