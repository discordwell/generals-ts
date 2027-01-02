// The rooms of src/net/relay.ts on a web server: their lines are WebSockets at /line, or at /SIGN/line, whoever looks for a room has one at /rooms, and the window of a stream at /stream.

import { randomBytes } from 'node:crypto'
import type { IncomingMessage, Server } from 'node:http'
import type { Socket } from 'node:net'
import { performance } from 'node:perf_hooks'
import { Bundles } from '../../src/net/abreast.ts'
import { Listing, type Told } from '../../src/net/listing.ts'
import { closeWith } from '../../src/net/member.ts'
import type { Referees } from '../../src/net/referee.ts'
import { Relay } from '../../src/net/relay.ts'
import type { RoomSeen } from '../../src/net/room.ts'
import { Streaming } from '../../src/net/streaming.ts'
import { LARGEST_MESSAGE } from '../../src/net/websocket.ts'
import { ONE_RUNS } from '../../src/net/runs.ts'
import { PlayingMachines } from './machines.ts'
import { wordOf } from './pagedoor.ts'
import { MOST_OF_PAGE, Pages } from './pages.ts'
import { awakeClock } from './awake.ts'
import { Disk } from './shelf.ts'
import { Second, Twins } from './twin.ts'
import { isUpgrade, WebSocketLine } from './websocket.ts'

/** Milliseconds between two looks at all lines. */
const LOOK = 2000
/** With so much of the time at work there are no new rooms, for the sake of those that are there. */
const BUSY = 0.75
/** The longest that somebody says who only looks at the list. */
const QUESTION = 100
/** The longest message of a machine that plays, which hands on what its program has read at once. */
const OF_MACHINE = 1 << 20
/** Milliseconds from one look at the windows of streams to the next */
const STREAMS = 250

/** The switch of src/net/runs.ts, which our tools turn by the environment. */
export const doesOneRun = ({ ONE_RUNS: said } = process.env): boolean => (said ? said === '1' : ONE_RUNS)

export interface RoomsOptions {
  /** All codes begin with it, and all addresses. */
  sign?: string
  addressOf?: (request: IncomingMessage) => string
  isOwner?: (request: IncomingMessage) => boolean
  /** In the same house, so that the line to the outside does not matter. */
  isNear?: (request: IncomingMessage) => boolean
  /** Whether there is a list of the rooms whose hosts want to be found. */
  hasList?: boolean
  /** Pages of these addresses may come too, as https://... */
  pages?: readonly string[]
  /** Hears of the rooms in it, for other processes that hand out the same page. */
  tell?: ((rooms: Told[]) => void) | null
}

/** For whoever watches over an evening: tools/evening-side.ts. */
export interface RoomsSeen {
  rooms: RoomSeen[]
  /** In the order in which the relay was told of them. Null: that one is not there. */
  machines: PlayingMachines['stands']
  /** The other one of two relays hears this one. Null: this one has none. */
  hasSecond: boolean | null
}

function checkKey(key: string): void {
  if (key.length < 32) throw new Error('The key of two relays has 32 letters at least.')
}

function decoded(text: string): string {
  try {
    return decodeURIComponent(text).slice(0, 100)
  } catch {
    return ''
  }
}

export class Rooms {
  readonly relay: Relay
  /** Null when whoever runs it wants none. */
  readonly listing: Listing | null
  isShortOfMemory = false
  private readonly path: string
  private readonly addressOf: (request: IncomingMessage) => string
  private readonly isOwner: (request: IncomingMessage) => boolean
  private readonly isNear: (request: IncomingMessage) => boolean
  private readonly lines = new Set<WebSocketLine>()
  private readonly bundles = new Bundles()
  private machines: PlayingMachines | null = null
  private pagesThatPlay: Pages | null = null
  private readonly pages: readonly string[]
  /** Null as long as no machine plays matches here. */
  private streaming: Streaming | null = null
  private beside: Twins | null = null
  /** Of the relay. The lines have that of the machine: after a sleep those are dead on which nothing has come. */
  private readonly now = awakeClock()

  constructor({ sign = '', addressOf = ({ socket }) => socket.remoteAddress ?? '', isOwner = () => false, isNear = isOwner, hasList = true, pages = [], tell = null }: RoomsOptions = {}) {
    const relay = this.relay = new Relay(randomBytes, {}, sign)
    relay.oneRuns = doesOneRun()
    this.listing = hasList ? new Listing(() => relay.listed, tell) : null
    this.path = sign && `/${sign}`
    this.addressOf = addressOf
    this.isOwner = isOwner
    this.isNear = isNear
    this.pages = pages
    this.step()
    let before = performance.eventLoopUtilization()
    setInterval(() => {
      const now = performance.now()
      for (const line of this.lines) line.look(now)
      const { utilization } = performance.eventLoopUtilization(before)
      before = performance.eventLoopUtilization()
      this.relay.isFull = this.isShortOfMemory || utilization > BUSY
    }, LOOK).unref()
    setInterval(() => this.listing?.step(performance.now()), 200).unref()
  }
  private step(): void {
    const now = this.now()
    setTimeout(() => this.step(), Math.max(1, this.relay.step(now) - this.now())).unref()
  }

  get seen(): RoomsSeen {
    return { rooms: this.relay.seen(this.now()), machines: this.machines?.stands ?? [], hasSecond: this.beside?.first.isSure ?? null }
  }

  /** The answer to ENTRY of server.ts. */
  entryFor(request: IncomingMessage): string {
    const { relay } = this, { seat, name, pass } = request.headers, code = request.url!.split('/')[3]!, token = /^[0-9a-f]{32}$/.test(String(seat)) ? String(seat) : ''
    if (token !== '' && name !== undefined) return relay.claim(code, token, decoded(String(name)), this.addressOf(request), this.now())
    if (pass !== undefined) return relay.givePass(code, token, String(pass)) ? 'yes' : 'no'
    // Whoever sits at this machine hosts, and comes into his own rooms always.
    const entry = relay.entryOf(code)
    const said = `${entry !== 'none' && this.isOwner(request) ? 'open' : entry} ${relay.slotsOf(code)}`, missing = relay.missingFor(code, token), host = entry === 'locked' ? '' : relay.hostsNameIn(code)
    return [said, ...host === '' ? missing === '' ? [] : [missing] : [missing || '-', encodeURIComponent(host)]].join(' ')
  }
  /** There running games are kept from now on, and those that are there already stand again: so many. Nobody may have come yet. `played`: the folder for the matches that the program beside this relay plays. */
  keepIn(disk: Disk, played = ''): number {
    this.relay.shelf = disk
    const count = disk.bringBack(this.relay, this.now())
    if (played !== '') this.pagesThatPlay?.keepIn(played)
    return count
  }
  /** The same for one of two relays that stand by for each other: twin.ts. `address` is that of the other one, and `key` the one that both have. Who comes before that one has answered has to wait. */
  async keepBoth(disk: Disk, address: string, key: string): Promise<number> {
    checkKey(key)
    const { first } = this.relay.beside = this.beside = new Twins(disk, this.relay, new URL(`${this.path}/twin`, address.replace(/^http/, 'ws')), key, this.now)
    await first.begins
    this.relay.shelf = first
    const count = disk.bringBack(this.relay, this.now())
    first.stands()
    return count
  }
  /** Nothing of it goes on to the other relay any more. */
  end(): void { this.beside?.first.close() }
  /** They play the matches of rooms with Anti-maphack, and the lines of guests are led on to them. */
  letPlay(machines: PlayingMachines): void {
    this.relay.machines = this.machines = machines
    const { relay, now } = this, streaming = this.streaming = new Streaming(machines, () => relay.streamed, (code, key) => relay.isStreamOf(code, key))
    machines.onStreamed = (match, what) => streaming.hear(match, what)
    setInterval(() => streaming.step(now()), STREAMS).unref()
  }
  /** The page of a player can play the match of his own room: pages.ts. `own`: and a program beside this relay that of any. `isAlone`: that one and no page. */
  letPagesPlay(own = '', isAlone = false): void {
    const { relay } = this, machines = this.machines ?? new PlayingMachines('', '')
    this.pagesThatPlay = new Pages({ codeOf: code => relay.codeOf(code), isIn: (code, token) => relay.isIn(code, token), mayPlay: (code, token) => !isAlone && relay.mayPlay(code, token), mayFollow: (code, token) => !isAlone && relay.mayFollow(code, token), hostOf: code => relay.hostOf(code), namedIn: code => relay.namedIn(code), hasTicket: (match, ticket) => relay.hasTicket(match, ticket), own, wordOf(match) {
      const tickets = relay.ticketsOf(match)
      return tickets && wordOf(tickets)
    } })
    machines.letPagesPlay(this.pagesThatPlay)
    if (!this.machines) this.letPlay(machines)
  }
  /** They play along where each machine works the game out for itself. */
  letJudge(referees: Referees): void {
    this.relay.referees = referees
  }
  /** `comes` may refuse a line. */
  take(server: Server, comes: (request: IncomingMessage) => boolean = () => true): void {
    server.on('upgrade', (request: IncomingMessage, socket: Socket, head: Buffer) => {
      const { origin, host } = request.headers
      // Only the page of this server: others could send their visitors here.
      const isOurs = origin === undefined || origin.replace(/^https?:\/\//, '') === host || this.pages.includes(origin)
      const [path, isLook, isStream, isTwin, isMachine, own, isPage] = /^(?:\/[a-z0-9]+)?\/(?:line(?:\/[0-9a-f]{33})?|play\/.*|(rooms)|(stream)|(twin)|(machine)(?:\/([0-9a-f]{32}))?|(host)\/[0-9a-f]{33})$/.exec(request.url!) ?? [null], isMatch = path?.includes('/play/')
      const number = own ?? undefined
      const status = !isUpgrade(request) || path === null ? '400 Bad Request' : (isLook && !this.listing) || (isStream && !this.streaming) || (isTwin && !this.beside) || (isMachine && !this.machines?.expects(number)) || (isPage && !this.pagesThatPlay) ? '404 Not Found' : !isOurs ? '403 Forbidden' : number || comes(request) ? null : '429 Too Many Requests'
      // As long as nobody knows which machine plays the match, the page tries again.
      if (status === null && isMatch && this.machines?.take(request, socket, head, this.addressOf(request))) return
      if (status === null && isPage) return this.pagesThatPlay!.comes(new WebSocketLine(request, socket, head, MOST_OF_PAGE, performance.now()))
      if (status === null && isMachine) return this.letCome(number, request, socket, head)
      if (status === null && isTwin) return this.hear(this.beside!.second, request, socket, head)
      if (status === null && isStream) return this.show(this.streaming!, request, socket, head)
      if (status === null && !isMatch) return isLook ? this.look(this.listing!, request, socket, head) : this.open(request, socket, head)
      socket.on('error', () => {})
      socket.end(`HTTP/1.1 ${status ?? '503 Service Unavailable'}\r\nconnection: close\r\ncontent-length: 0\r\n\r\n`, () => socket.destroy())
    })
  }
  private look(listing: Listing, request: IncomingMessage, socket: Socket, head: Buffer): void {
    const line = new WebSocketLine(request, socket, head, QUESTION, performance.now())
    this.lines.add(line)
    line.onGone = () => {
      this.lines.delete(line)
      listing.close(line)
    }
    line.onMessage = bytes => listing.receive(line, bytes, performance.now())
    listing.open(line, this.addressOf(request))
  }
  /** The window of a stream */
  private show(streaming: Streaming, request: IncomingMessage, socket: Socket, head: Buffer): void {
    const line = new WebSocketLine(request, socket, head, QUESTION, performance.now())
    this.lines.add(line)
    line.onGone = () => {
      this.lines.delete(line)
      streaming.closed(line)
    }
    line.onMessage = bytes => streaming.receive(line, bytes)
    streaming.open(line, this.now())
  }
  /** One of the machines that play calls, or opens the line for a guest of whom it was told. */
  private letCome(number: string | undefined, request: IncomingMessage, socket: Socket, head: Buffer): void {
    const line = new WebSocketLine(request, socket, head, OF_MACHINE, performance.now())
    this.lines.add(line)
    socket.on('close', () => this.lines.delete(line))
    this.machines!.comes(number, line)
  }
  private hear(second: Second, request: IncomingMessage, socket: Socket, head: Buffer): void {
    const line = new WebSocketLine(request, socket, head, Second.LARGEST, performance.now())
    this.lines.add(line)
    line.onGone = () => this.lines.delete(line)
    second.take(line)
  }
  private open(request: IncomingMessage, socket: Socket, head: Buffer): void {
    const { relay, lines, now } = this
    const line = new WebSocketLine(request, socket, head, LARGEST_MESSAGE + 1000, performance.now())
    const { connection, isFirst } = this.bundles.join(line, request.url!)
    lines.add(line)
    line.onGone = () => {
      lines.delete(line)
      if (this.bundles.leave(line, request.url!)) relay.closed(connection, now())
    }
    line.onHeard = () => relay.heard(connection, now())
    line.onMessage = bytes => {
      try {
        relay.receive(connection, bytes, now())
      } catch (error) {
        // A fault with one player must not end the games of the others.
        console.error(error)
        line.close()
      }
    }
    if (!isFirst) return
    if (request.url!.startsWith(`${this.path}/line`)) relay.open(connection, this.addressOf(request), now(), this.isOwner(request), this.isNear(request))
    // The page is of a version that has ended.
    else closeWith(connection, 'version')
  }
}
