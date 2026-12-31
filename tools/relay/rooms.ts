// The rooms of src/net/relay.ts on a web server: their lines are WebSockets at /line, or at /SIGN/line.

import { randomBytes } from 'node:crypto'
import type { IncomingMessage, Server } from 'node:http'
import type { Socket } from 'node:net'
import { performance } from 'node:perf_hooks'
import { Bundles } from '../../src/net/abreast.ts'
import { closeWith } from '../../src/net/member.ts'
import { Relay } from '../../src/net/relay.ts'
import { LARGEST_MESSAGE } from '../../src/net/websocket.ts'
import { isUpgrade, WebSocketLine } from './websocket.ts'

/** Milliseconds between two looks at all lines. */
const LOOK = 2000
/** With so much of the time at work there are no new rooms, for the sake of those that are there. */
const BUSY = 0.75

export class Rooms {
  readonly relay: Relay
  isShortOfMemory = false
  private readonly path: string
  private readonly addressOf: (request: IncomingMessage) => string
  private readonly isOwner: (request: IncomingMessage) => boolean
  private readonly lines = new Set<WebSocketLine>()
  private readonly bundles = new Bundles()

  constructor(sign = '', addressOf = ({ socket }: IncomingMessage): string => socket.remoteAddress ?? '', isOwner: (request: IncomingMessage) => boolean = () => false) {
    this.relay = new Relay(randomBytes, {}, sign)
    this.path = sign && `/${sign}`
    this.addressOf = addressOf
    this.isOwner = isOwner
    this.step()
    let before = performance.eventLoopUtilization()
    setInterval(() => {
      const now = performance.now()
      for (const line of this.lines) line.look(now)
      const { utilization } = performance.eventLoopUtilization(before)
      before = performance.eventLoopUtilization()
      this.relay.isFull = this.isShortOfMemory || utilization > BUSY
    }, LOOK).unref()
  }
  private step(): void {
    const now = performance.now()
    setTimeout(() => this.step(), Math.max(1, this.relay.step(now) - performance.now())).unref()
  }

  /** `comes` may refuse a line. */
  take(server: Server, comes: (request: IncomingMessage) => boolean = () => true): void {
    server.on('upgrade', (request: IncomingMessage, socket: Socket, head: Buffer) => {
      const { origin, host } = request.headers
      // Only the page of this server: others could send their visitors here.
      const isOurs = origin === undefined || origin.replace(/^https?:\/\//, '') === host
      const status = !isUpgrade(request) || !/^(\/[a-z0-9]+)?\/line(\/[0-9a-f]{33})?$/.test(request.url!) ? '400 Bad Request' : !isOurs ? '403 Forbidden' : comes(request) ? null : '429 Too Many Requests'
      if (status === null) return this.open(request, socket, head)
      socket.on('error', () => {})
      socket.end(`HTTP/1.1 ${status}\r\nconnection: close\r\ncontent-length: 0\r\n\r\n`, () => socket.destroy())
    })
  }
  private open(request: IncomingMessage, socket: Socket, head: Buffer): void {
    const { relay, lines } = this
    const now = (): number => performance.now()
    const line = new WebSocketLine(request, socket, head, LARGEST_MESSAGE + 1000, now())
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
    if (request.url!.startsWith(`${this.path}/line`)) relay.open(connection, this.addressOf(request), now(), this.isOwner(request))
    // The page is of a version that has ended.
    else closeWith(connection, 'version')
  }
}
