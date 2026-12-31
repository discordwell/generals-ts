// Several WebSockets side by side make one line. Each packet goes over the next one and repeats what the last ones carried. So a packet that the network loses holds up one of them, while the others bring what was in it.
// It is nearly as good as packets that may be lost (tools/loss.ts measures both), and needs nothing beside a web server.

import type { Connect, Transport } from './client.ts'
import type { Connection } from './member.ts'
import { LARGEST_MESSAGE, webSocket } from './websocket.ts'

export const LINES = 3
/** Each byte goes over all of them. */
const REPEATS = LINES - 1
/** The name of all lines of a player, and which of them it is. */
const NAME = /\/([0-9a-f]{32})([0-9])$/

/** Milliseconds until a line that has ended is opened again, and twice as many each time it does not come about. */
const AGAIN = 300
const LONGEST_AGAIN = 10_000
/** After so many packets over the others a line that has brought none is dead, though nobody has said so. */
const DEAD = 300

/** `address` is that of a single WebSocket. The lines of one player know each other by a name that he makes for them. */
export const abreast = (address: string): Connect => ({ opened, packet, closed }) => {
  const name = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
  const lines = Array.from({ length: LINES }, () => ({ line: null as Transport | null, isOpen: false, behind: 0, wait: AGAIN }))
  let hasBegun = false
  let isOver = false
  let turn = 0
  const close = (): void => {
    isOver = true
    for (const { line } of lines) line?.close()
  }
  /** A web server or tunnel on the way may cut a single line at any time. The others go on with what was on it, and it is opened again. */
  const end = (number: number): void => {
    const place = lines[number]!
    place.line?.close()
    place.line = null
    place.isOpen = false
    if (isOver) return
    if (!lines.some(({ line, isOpen }) => (hasBegun ? isOpen : line))) {
      close()
      return closed()
    }
    setTimeout(() => isOver || open(number), place.wait)
    place.wait = Math.min(place.wait * 2, LONGEST_AGAIN)
  }
  const open = (number: number): void => {
    const place = lines[number]!
    const line: Transport = place.line = webSocket(`${address}/${name}${number}`)({
      opened() {
        if (isOver || place.line !== line) return
        place.isOpen = true
        place.behind = 0
        if (hasBegun) return
        hasBegun = true
        opened()
      },
      packet(bytes) {
        if (isOver || place.line !== line) return
        lines.forEach((other, i) => {
          if (other.isOpen && ++other.behind > DEAD) end(i)
        })
        place.behind = 0
        place.wait = AGAIN
        packet(bytes)
      },
      closed: () => place.line === line && end(number),
    })
  }
  for (const number of lines.keys()) open(number)
  return {
    most: LARGEST_MESSAGE,
    repeats: REPEATS,
    send(bytes) {
      do turn = (turn + 1) % LINES
      while (!lines[turn]!.isOpen && lines.some(({ isOpen }) => isOpen))
      lines[turn]!.line?.send(bytes)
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
  readonly lines = new Map<string, Single>()
  private turn: number = 0
  private last: Uint8Array | null = null

  send(packet: Uint8Array): void {
    this.last = packet
    const lines = [...this.lines.values()]
    lines[++this.turn % lines.length]?.send(packet)
  }
  /** The last packet says why, and may be on a line that is held up. */
  close(): void {
    for (const line of [...this.lines.values()]) {
      if (this.last) line.send(this.last)
      line.close()
    }
  }
}

export class Bundles {
  private readonly bundles = new Map<string, Bundle>()

  /** The connection to which this line belongs, and whether it is the first of it. A line whose address has no name is a connection by itself. */
  join(line: Single, address: string): { connection: Connection; isFirst: boolean } {
    const [, name, number] = NAME.exec(address) ?? []
    if (name === undefined) return { connection: { most: LARGEST_MESSAGE, repeats: 0, send: packet => line.send(packet), close: () => line.close() }, isFirst: true }
    const bundle = this.bundles.get(name) ?? new Bundle()
    this.bundles.set(name, bundle)
    // The one before it is dead, though it has not said so.
    const old = bundle.lines.get(number!)
    bundle.lines.set(number!, line)
    old?.close()
    return { connection: bundle, isFirst: !old && bundle.lines.size === 1 }
  }
  /** Whether the connection has ended with this line. */
  leave(line: Single, address: string): boolean {
    const [, name, number] = NAME.exec(address) ?? []
    if (name === undefined) return true
    const bundle = this.bundles.get(name)
    if (bundle?.lines.get(number!) !== line) return false
    bundle.lines.delete(number!)
    if (bundle.lines.size > 0) return false
    this.bundles.delete(name)
    return true
  }
}
