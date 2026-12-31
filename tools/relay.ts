// Hands out the page and lets its players play against each other. docs/multiplayer.md says how.
//
//   node tools/relay.ts [PORT] [FOLDER]    on this machine alone: http://localhost:8000/. With a folder in which both games lie the page has them already, as in tools/page.ts serve
//     --host 0.0.0.0                        for others too
//     --proxy                               behind a web server that passes everything on (https is its work) and writes x-forwarded-for
//
// It keeps nothing on the disk and writes down nobody's address.

import { randomBytes } from 'node:crypto'
import type { IncomingMessage, Server } from 'node:http'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import type { Connection } from '../src/net/member.ts'
import { MOST } from '../src/net/protocol.ts'
import { Relay } from '../src/net/relay.ts'
import { LARGEST_MESSAGE } from '../src/net/websocket.ts'
import { serve } from './page.ts'
import { ServerSocket } from './websocket.ts'

/** Browsers answer by themselves, so whoever does not is gone. */
const PINGS = 5000

/** Lets a relay run on this server, at /relay. */
export function addRelay(server: Server, isBehindProxy = false): Relay {
  const relay = new Relay(randomBytes)
  const now = (): number => performance.now()
  const guarded = (connection: ServerSocket | null, work: () => void): void => {
    try {
      work()
    } catch (error) {
      // One player's fault must not end the games of the others.
      console.error(error)
      connection?.close()
    }
  }
  const addressOf = (request: IncomingMessage): string => (isBehindProxy && String(request.headers['x-forwarded-for'] ?? '').split(',').at(-1)!.trim()) || (request.socket.remoteAddress ?? '')
  server.on('upgrade', (request, stream, head) => {
    if (request.url !== '/relay') return void stream.destroy()
    let connection: Connection | null = null
    const socket: ServerSocket | null = ServerSocket.accept(request, stream, head, MOST.packet, {
      message: bytes => guarded(socket, () => connection && relay.receive(connection, bytes, now())),
      pong: () => connection && relay.heard(connection, now()),
      closed() {
        clearInterval(pings)
        if (connection) relay.closed(connection, now())
      },
    })
    if (!socket) return
    const pings = setInterval(() => socket.ping(), PINGS)
    connection = { most: LARGEST_MESSAGE, isReliable: true, send: packet => socket.send(packet), close: () => socket.close() }
    relay.open(connection, addressOf(request), now())
  })
  const step = (): void => {
    let next = 1000
    guarded(null, () => next = relay.step(now()) - now())
    setTimeout(step, Math.max(1, next)).unref()
  }
  step()
  return relay
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values, positionals: [port = '8000', games] } = parseArgs({ allowPositionals: true, options: { host: { type: 'string', default: '127.0.0.1' }, proxy: { type: 'boolean', default: false } } })
  const { address, server } = await serve(Number(port), games, { host: values.host, isDevelopment: games !== undefined })
  addRelay(server, values.proxy)
  console.log(address)
}
