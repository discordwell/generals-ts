// The rooms of src/net/relay.ts on a web server: their lines are WebSockets at /line, or at /SIGN/line, and whoever looks for a room has one at /rooms.

import { randomBytes } from 'node:crypto'
import type { IncomingMessage, Server } from 'node:http'
import type { Socket } from 'node:net'
import { performance } from 'node:perf_hooks'
import { Bundles } from '../../src/net/abreast.ts'
import { Listing, type Told } from '../../src/net/listing.ts'
import { closeWith } from '../../src/net/member.ts'
import type { Referees } from '../../src/net/referee.ts'
import { Relay } from '../../src/net/relay.ts'
import { LARGEST_MESSAGE } from '../../src/net/websocket.ts'
import type { PlayingMachines } from './machines.ts'
import { awakeClock } from './awake.ts'
import type { Disk } from './shelf.ts'
import { isUpgrade, WebSocketLine } from './websocket.ts'

/** Milliseconds between two looks at all lines. */
const LOOK = 2000
/** With so much of the time at work there are no new rooms, for the sake of those that are there. */
const BUSY = 0.75
/** The longest that somebody says who only looks at the list. */
const QUESTION = 100

export interface RoomsOptions {
  /** All codes begin with it, and all addresses. */
  sign?: string
  addressOf?: (request: IncomingMessage) => string
  isOwner?: (request: IncomingMessage) => boolean
  /** In the same house, so that the line to the outside does not matter. */
  isNear?: (request: IncomingMessage) => boolean
  /** Whether there is a list of the rooms whose hosts want to be found. */
  hasList?: boolean
  /** Hears of the rooms in it, for other processes that hand out the same page. */
  tell?: ((rooms: Told[]) => void) | null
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
  /** Of the relay. The lines have that of the machine: after a sleep those are dead on which nothing has come. */
  private readonly now = awakeClock()

  constructor({ sign = '', addressOf = ({ socket }) => socket.remoteAddress ?? '', isOwner = () => false, isNear = isOwner, hasList = true, tell = null }: RoomsOptions = {}) {
    const relay = this.relay = new Relay(randomBytes, {}, sign)
    this.listing = hasList ? new Listing(() => relay.listed, tell) : null
    this.path = sign && `/${sign}`
    this.addressOf = addressOf
    this.isOwner = isOwner
    this.isNear = isNear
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

  /** There running games are kept from now on, and those that are there already stand again: so many. Nobody may have come yet. */
  keepIn(disk: Disk): number {
    this.relay.shelf = disk
    return disk.bringBack(this.relay, this.now())
  }
  /** They play the matches of rooms with Anti-maphack, and the lines of guests are led on to them. */
  letPlay(machines: PlayingMachines): void {
    this.relay.machines = this.machines = machines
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
      const isOurs = origin === undefined || origin.replace(/^https?:\/\//, '') === host
      const [path, isLook] = /^(?:\/[a-z0-9]+)?\/(?:line(?:\/[0-9a-f]{33})?|play\/.*|(rooms))$/.exec(request.url!) ?? [null], isMatch = path?.includes('/play/')
      const status = !isUpgrade(request) || path === null ? '400 Bad Request' : isLook && !this.listing ? '404 Not Found' : !isOurs ? '403 Forbidden' : comes(request) ? null : '429 Too Many Requests'
      // As long as nobody knows which machine plays the match, the page tries again.
      if (status === null && isMatch && this.machines?.take(request, socket, head, this.addressOf(request))) return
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
