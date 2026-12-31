// Several WebSockets side by side make one line. Each packet goes over the next one and repeats what the last ones carried. So a packet that the network loses holds up one of them, while the others bring what was in it.
// It is nearly as good as packets that may be lost (tools/loss.ts measures both), and needs nothing beside a web server.

import type { Connect } from './client.ts'
import type { Connection } from './member.ts'
import { LARGEST_MESSAGE, webSocket } from './websocket.ts'

export const LINES = 3
/** Each byte goes over all of them. */
const REPEATS = LINES - 1
const NAME = /\/([0-9a-f]{32})$/

/** `address` is that of a single WebSocket. The lines of one player know each other by a name that he makes for them. */
export const abreast = (address: string): Connect => ({ opened, packet, closed }) => {
  const name = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
  let isOver = false
  let turn = 0
  const close = (): void => {
    isOver = true
    for (const line of lines) line.close()
  }
  const open = new Set<number>()
  const lines = Array.from({ length: LINES }, (_, i) => webSocket(`${address}/${name}`)({
    opened() {
      open.add(i)
      if (open.size === 1 && !isOver) opened()
    },
    packet: bytes => void (isOver || packet(bytes)),
    // One alone does not end while the others live, unless the network does something odd. Then all come anew.
    closed() {
      if (isOver) return
      close()
      closed()
    },
  }))
  return {
    most: LARGEST_MESSAGE,
    repeats: REPEATS,
    send(bytes) {
      do turn = (turn + 1) % LINES
      while (!open.has(turn) && open.size > 0)
      lines[turn]!.send(bytes)
    },
    close,
  }
}

/** One line of the relay. */
export interface Single {
  send(packet: Uint8Array): void
  close(): void
}
/** The relay's end of all lines of one player. */
class Bundle implements Connection {
  readonly most = LARGEST_MESSAGE
  readonly repeats = REPEATS
  readonly lines: Single[] = []
  private turn: number = 0
  private last: Uint8Array | null = null

  send(packet: Uint8Array): void {
    this.last = packet
    if (this.lines.length > 0) this.lines[++this.turn % this.lines.length]!.send(packet)
  }
  /** The last packet says why. It goes over each line, since the player hears no more when the first of them has ended. */
  close(): void {
    for (const line of this.lines.slice()) {
      if (this.last) line.send(this.last)
      line.close()
    }
  }
}

export class Bundles {
  private readonly bundles = new Map<string, Bundle>()

  /** The connection to which this line belongs, and whether it is the first of it. Null when there are too many. A line whose address has no name is a connection by itself. */
  join(line: Single, address: string): { connection: Connection; isFirst: boolean } | null {
    const [, name] = NAME.exec(address) ?? []
    if (name === undefined) return { connection: { most: LARGEST_MESSAGE, repeats: 0, send: packet => line.send(packet), close: () => line.close() }, isFirst: true }
    const bundle = this.bundles.get(name) ?? new Bundle()
    this.bundles.set(name, bundle)
    if (bundle.lines.length === LINES) return null
    return { connection: bundle, isFirst: bundle.lines.push(line) === 1 }
  }
  /** Whether the connection has ended with this line: the player comes anew when one of them has. */
  leave(line: Single, address: string): boolean {
    const [, name] = NAME.exec(address) ?? []
    const bundle = name === undefined ? undefined : this.bundles.get(name)
    if (!bundle) return true
    const at = bundle.lines.indexOf(line)
    if (at < 0) return false
    bundle.lines.splice(at, 1)
    if (bundle.lines.length > 0) return false
    this.bundles.delete(name!)
    return true
  }
}
