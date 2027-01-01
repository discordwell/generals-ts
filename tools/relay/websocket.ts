// The server's end of a WebSocket (RFC 6455): binary messages, and no compression, since the packets are small and packed already.

import { createHash } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import type { Socket } from 'node:net'

const CONTINUATION = 0
const BINARY = 2
const CLOSE = 8
const PING = 9
const PONG = 10
const NORMAL = 1000
const UNFIT = 1002

/** Milliseconds. A line that is silent is asked, and given up when nothing comes. */
const FIRST_WORD = 10_000
const ASKED = 6000
const GIVEN_UP = 20_000
/** So much may wait for a line that takes nothing. A player gets some KB a second, and of what is large only a little at once. */
const WAITING = 1 << 20
/** Bytes that may come: at once, and for a long time in a second. Each piece of the stream and each frame costs something beside its bytes. */
const BURST = 1 << 19
const RATE = 200_000
const COST = 100
/** So many pieces of a message wait for the rest of it before they are put together. */
const PIECES = 64

export const isUpgrade = ({ method, headers }: IncomingMessage): boolean =>
  method === 'GET' && headers.upgrade?.toLowerCase() === 'websocket' && headers['sec-websocket-version'] === '13' && /^[\w+/]{22}==$/.test(headers['sec-websocket-key'] ?? '')

function frame(kind: number, bytes: Uint8Array): Buffer {
  const { length } = bytes
  const head = length < 126 ? 2 : length < 0x10000 ? 4 : 10
  const whole = Buffer.allocUnsafe(head + length)
  whole[0] = 0x80 | kind
  whole[1] = head === 2 ? length : head === 4 ? 126 : 127
  if (head === 4) whole.writeUInt16BE(length, 2)
  else if (head === 10) whole.writeBigUInt64BE(BigInt(length), 2)
  whole.set(bytes, head)
  return whole
}

export class WebSocketLine {
  /** Bytes that have come and gone, with the heads of the messages. */
  static readonly traffic = { up: 0, down: 0 }

  /** What came is only good during the call. */
  onMessage: (bytes: Uint8Array) => void = () => {}
  /** An answer to a question whether anybody is there. */
  onHeard: () => void = () => {}
  onGone: () => void = () => {}
  /** The other end is a program of ours, and may say as much as it likes. */
  isOurs = false
  /** So much may wait for a line that takes nothing. */
  waiting = WAITING
  private readonly socket: Socket
  private readonly most: number
  private isOpen = true
  private pieces: Buffer[] = []
  private size: number = 0
  /** So many bytes are needed before it makes sense to look again. */
  private needed: number = 2
  private parts: Buffer[] = []
  private partsSize: number = 0
  private readonly openedAt: number
  private heardAt: number
  /** So many bytes have gone into the network, and when the last ones did of which others wait behind. */
  private gone: number = 0
  private goneAt: number
  private hasSpoken = false
  private isAsked = false
  /** Only the last of several pings gets its answer. */
  private question: Buffer | null = null
  private burst: number = BURST
  private rate: number = RATE
  private budget: number = BURST
  private budgetAt: number

  /** Answers a request that `isUpgrade`. No message may be longer than `most`. */
  constructor(request: IncomingMessage, socket: Socket, head: Buffer, most: number, now: number) {
    this.socket = socket
    this.most = most
    this.openedAt = this.heardAt = this.goneAt = this.budgetAt = now
    socket.setTimeout(0)
    socket.setNoDelay(true)
    const accepted = createHash('sha1').update(`${request.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accepted}\r\n\r\n`)
    socket.on('error', () => {})
    socket.on('close', () => this.end())
    socket.on('end', () => socket.destroy())
    if (head.length > 0) socket.unshift(head)
    socket.on('data', (piece: Buffer) => this.take(piece))
  }

  /** So many bytes may come over it from now on: at once, and for a long time in a second. Without a number as many as of anybody. */
  bears(burst = BURST, rate = RATE): void {
    this.earn()
    this.budget = Math.min(burst, this.budget + Math.max(0, burst - this.burst))
    Object.assign(this, { burst, rate })
  }
  /** Bytes that wait for it here */
  get backlog(): number { return this.socket.writableLength }
  send(bytes: Uint8Array): void {
    if (this.isOpen) this.write(BINARY, bytes)
  }
  close(code = NORMAL): void {
    if (!this.isOpen) return
    this.write(CLOSE, Buffer.from([code >> 8, code & 255]))
    this.socket.end()
    setTimeout(() => this.socket.destroy(), 2000).unref()
    this.end()
  }
  /** Now and then: asks who is silent, and gives up who stays so or takes nothing. */
  look(now: number): void {
    const silence = now - this.heardAt, { writableLength, bytesWritten } = this.socket, gone = bytesWritten - writableLength
    if (writableLength === 0 || gone !== this.gone) this.goneAt = now
    this.gone = gone
    // One that answers and takes nothing is no better than a silent one.
    if (silence > GIVEN_UP || now - this.goneAt > GIVEN_UP || (!this.hasSpoken && now - this.openedAt > FIRST_WORD)) this.socket.destroy()
    else if (silence > ASKED && !this.isAsked) {
      this.isAsked = true
      this.write(PING, Buffer.alloc(0))
    }
  }

  private end(): void {
    if (!this.isOpen) return
    this.isOpen = false
    this.pieces = this.parts = []
    this.onGone()
  }
  private write(kind: number, bytes: Uint8Array): void {
    const whole = frame(kind, bytes)
    WebSocketLine.traffic.down += whole.length
    this.socket.write(whole)
    if (this.socket.writableLength > this.waiting) this.socket.destroy()
  }
  private take(piece: Buffer): void {
    if (!this.isOpen) return
    WebSocketLine.traffic.up += piece.length
    this.pieces.push(piece)
    this.size += piece.length
    this.earn()
    if (!this.isOurs) this.budget -= piece.length + COST
    this.work()
  }
  private earn(): void {
    const now = performance.now()
    this.budget = Math.min(this.burst, this.budget + (now - this.budgetAt) * this.rate / 1000)
    this.budgetAt = now
  }
  /** Reads as much as the budget allows. The rest has to wait, and nothing more is taken from the network meanwhile. */
  private work(): void {
    if (this.size >= this.needed) {
      const bytes = this.pieces.length > 1 ? Buffer.concat(this.pieces) : this.pieces[0]!
      let at = 0
      while (this.isOpen && this.budget >= 0) {
        const size = this.read(bytes, at)
        if (size === 0) break
        at += size
      }
      this.pieces = at < bytes.length ? [bytes.subarray(at)] : []
      this.size = bytes.length - at
    } else if (this.pieces.length > PIECES) this.pieces = [Buffer.concat(this.pieces)]
    if (!this.isOpen) return
    if (this.question) this.write(PONG, this.question)
    this.question = null
    if (this.budget >= 0) return void this.socket.resume()
    this.socket.pause()
    setTimeout(() => {
      if (!this.isOpen) return
      this.earn()
      this.work()
    }, -this.budget * 1000 / this.rate + 50)
  }
  /** The length of the frame that begins at `at`, when it is whole. */
  private read(bytes: Buffer, at: number): number {
    const have = bytes.length - at
    if (have < 2) return this.wait(2)
    const first = bytes[at]!
    const short = bytes[at + 1]! & 0x7F
    const head = (short === 126 ? 4 : short === 127 ? 10 : 2) + 4
    if (have < head) return this.wait(head)
    const length = short === 126 ? bytes.readUInt16BE(at + 2) : short === 127 ? Number(bytes.readBigUInt64BE(at + 2)) : short
    const kind = first & 15
    const isLast = first >= 0x80
    const isMasked = bytes[at + 1]! >= 0x80
    if (first & 0x70 || !isMasked || length + this.partsSize > this.most || (kind >= CLOSE && (!isLast || length > 125))) return this.refuse()
    if (have < head + length) return this.wait(head + length)
    const content = bytes.subarray(at + head, at + head + length)
    for (let i = 0; i < length; ++i) content[i]! ^= bytes[at + head - 4 + (i & 3)]!
    this.heardAt = this.budgetAt
    this.isAsked = false
    this.needed = 2
    if (!this.isOurs) this.budget -= COST
    if (kind === CLOSE) this.close()
    else if (kind === PING) this.question = Buffer.from(content)
    else if (kind === BINARY || kind === CONTINUATION) {
      if ((kind === CONTINUATION) !== this.parts.length > 0) return this.refuse()
      if (isLast && kind === BINARY) this.tell(content)
      else {
        this.parts.push(Buffer.from(content))
        this.partsSize += length
        if (this.parts.length > PIECES) this.parts = [Buffer.concat(this.parts)]
        if (isLast) {
          const whole = Buffer.concat(this.parts)
          this.parts = []
          this.partsSize = 0
          this.tell(whole)
        }
      }
    } else if (kind === PONG) this.onHeard()
    else return this.refuse()
    return head + length
  }
  private tell(message: Uint8Array): void {
    this.hasSpoken = true
    this.onMessage(message)
  }
  private wait(needed: number): 0 {
    this.needed = needed
    return 0
  }
  private refuse(): 0 {
    this.close(UNFIT)
    return 0
  }
}
