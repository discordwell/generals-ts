// The server's side of WebSockets (RFC 6455) over node:http, as far as the relay needs it: whole messages of bytes, no extensions.

import { createHash } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import type { Duplex } from 'node:stream'
import type { Socket } from 'node:net'

const CONTINUED = 0
const BYTES = 2
const CLOSE = 8
const PING = 9
const PONG = 10

export interface WebSocketEvents {
  message(bytes: Buffer): void
  /** An answer to `ping`: the browser gives it by itself, also while the page is busy. */
  pong(): void
  closed(): void
}

export class ServerSocket {
  private readonly socket: Duplex
  private readonly largest: number
  private readonly events: WebSocketEvents
  private waiting: Buffer = Buffer.alloc(0)
  private parts: Buffer[] | null = null
  private isClosing = false

  /** Null when the request is none for a WebSocket. */
  static accept(request: IncomingMessage, socket: Duplex, head: Buffer, largest: number, events: WebSocketEvents): ServerSocket | null {
    const key = request.headers['sec-websocket-key']
    if (request.method !== 'GET' || request.headers.upgrade?.toLowerCase() !== 'websocket' || request.headers['sec-websocket-version'] !== '13' || !key) {
      socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n')
      return null
    }
    const accept = createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`)
    return new ServerSocket(socket, head, largest, events)
  }
  private constructor(socket: Duplex, head: Buffer, largest: number, events: WebSocketEvents) {
    this.socket = socket
    this.largest = largest
    this.events = events
    ;(socket as Socket).setNoDelay?.(true)
    ;(socket as Socket).setTimeout?.(0)
    if (head.length > 0) socket.unshift(head)
    socket.on('data', (bytes: Buffer) => this.read(bytes))
    socket.on('error', () => socket.destroy())
    socket.on('close', () => events.closed())
  }

  send(bytes: Uint8Array): void {
    this.write(BYTES, bytes)
  }
  ping(): void {
    this.write(PING, Buffer.alloc(0))
  }
  close(): void {
    if (this.isClosing) return
    this.write(CLOSE, Buffer.alloc(0))
    this.isClosing = true
    this.socket.end()
    setTimeout(() => this.socket.destroy(), 2000).unref()
  }

  private write(kind: number, bytes: Uint8Array): void {
    if (this.isClosing || this.socket.destroyed) return
    const { length } = bytes
    const head = length < 126 ? Buffer.from([0x80 | kind, length]) : Buffer.from(length < 0x10000 ? [0x80 | kind, 126, 0, 0] : [0x80 | kind, 127, 0, 0, 0, 0, 0, 0, 0, 0])
    if (head.length === 4) head.writeUInt16BE(length, 2)
    if (head.length === 10) head.writeUInt32BE(length, 6)
    this.socket.write(Buffer.concat([head, bytes]))
  }
  private read(bytes: Buffer): void {
    this.waiting = this.waiting.length > 0 ? Buffer.concat([this.waiting, bytes]) : bytes
    while (!this.isClosing && this.waiting.length >= 2) {
      const { waiting } = this
      const first = waiting[0]!
      const short = waiting[1]! & 127
      const head = short < 126 ? 2 : short === 126 ? 4 : 10
      if (waiting.length < head + 4) return
      const length = short < 126 ? short : short === 126 ? waiting.readUInt16BE(2) : waiting.readUInt32BE(2) * 0x100000000 + waiting.readUInt32BE(6)
      // A client has to mask. No extension has been agreed on, so the three bits behind the first have no meaning.
      if (!(waiting[1]! & 128) || first & 0x70 || length > this.largest) return this.close()
      if (waiting.length < head + 4 + length) return
      const mask = waiting.subarray(head, head + 4)
      const content = Buffer.from(waiting.subarray(head + 4, head + 4 + length))
      for (let i = 0; i < length; ++i) content[i]! ^= mask[i & 3]!
      this.waiting = waiting.subarray(head + 4 + length)
      this.frame(first & 15, (first & 128) !== 0, content)
    }
  }
  private frame(kind: number, isLast: boolean, content: Buffer): void {
    if (kind === PING) return this.write(PONG, content)
    if (kind === PONG) return this.events.pong()
    if (kind !== (this.parts ? CONTINUED : BYTES)) return this.close()
    if (isLast && !this.parts) return this.events.message(content)
    this.parts ??= []
    this.parts.push(content)
    if (this.parts.reduce((sum, part) => sum + part.length, 0) > this.largest) return this.close()
    if (!isLast) return
    const whole = Buffer.concat(this.parts)
    this.parts = null
    this.events.message(whole)
  }
}
