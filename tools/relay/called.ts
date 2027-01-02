// A machine that plays matches (rust/host) and has no address: it calls this relay and opens nothing itself. A small program beside it (tools/machine/calls.mjs) keeps one line to here, and when a guest comes it is told so and opens one more line for him.
//
// This relay knows of it only the checksum of its secret. So there is nothing on the relay that would let anybody be a machine, and the key with which one steers a machine never leaves that one.

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import type { Far, FromFar } from './goeson.ts'
import type { WebSocketLine } from './websocket.ts'

/** What stands before each message on the first line: what the relay and the program that plays say to each other (src/net/machines.ts), that a guest waits under this number, only that the relay is there, and that the program has ended, so that its guests need not wait until its last word is old. */
export const SAID = 0, GUEST = 1, THERE = 2, GONE = 3
/** Milliseconds: so long a guest waits for the line to the machine, and so often the machine hears that the relay is there. */
const COMES = 5000, TELLS = 2000

/** How a relay reaches a machine, whoever of the two has called the other. */
export interface Way {
  /** It is this computer. */
  readonly isHere: boolean
  say(bytes: Uint8Array): void
  /** A line there for a guest. `first` makes what goes there before all that he says, for a machine of this name. */
  lead(first: (host: string) => Buffer, from: FromFar): Far
  close(): void
}
export interface Hears {
  said(bytes: Uint8Array): void
  gone(): void
  /** The match as it was at this second, packed: only from a page (pages.ts). */
  saved(seconds: number, bytes: Uint8Array): void
}

export class Called implements Way {
  readonly isHere = false
  private readonly checksum: Buffer
  private readonly place: number
  private readonly hears: Hears
  private line: WebSocketLine | null = null
  private readonly guests = new Map<string, (line: WebSocketLine) => void>()
  private readonly clock: NodeJS.Timeout

  /** `place`: of a machine that plays several matches each has a line of its own, and says which one it is. */
  constructor(checksum: string, place: number, hears: Hears) {
    if (!/^[0-9a-f]{64}$/.test(checksum)) throw new Error('call: needs the checksum of a machine, 64 letters, as tools/machine.ts says it')
    this.checksum = Buffer.from(checksum, 'hex')
    this.place = place
    this.hears = hears
    this.clock = setInterval(() => this.line?.send(Uint8Array.of(THERE)), TELLS).unref()
  }
  /** Whether this is the machine's secret. Then the line is its first one from now on, and an older one is over. */
  takes(line: WebSocketLine, secret: Uint8Array): boolean {
    const [, own = '', place = '0'] = /^([^/]*)(?:\/(\d{1,3}))?$/.exec(Buffer.from(secret).toString('latin1')) ?? []
    if (!timingSafeEqual(createHash('sha256').update(own, 'latin1').digest(), this.checksum) || Number(place) !== this.place) return false
    const old = this.line
    this.line = line
    old?.close()
    line.isOurs = true
    line.onMessage = bytes => {
      if (this.line !== line) return
      if (bytes[0] === SAID) this.hears.said(bytes.slice(1))
      else if (bytes[0] === GONE) this.hears.gone()
    }
    line.onGone = () => {
      if (this.line !== line) return
      this.line = null
      this.hears.gone()
    }
    line.send(Uint8Array.of(THERE))
    return true
  }
  /** Somebody waits for a line under this number. */
  awaits(number: string): boolean { return this.guests.has(number) }
  comes(number: string, line: WebSocketLine): void { this.guests.get(number)?.(line) }

  say(bytes: Uint8Array): void { this.line?.send(Buffer.concat([Uint8Array.of(SAID), bytes])) }
  lead(first: (host: string) => Buffer, from: FromFar): Far {
    const number = randomBytes(16), name = number.toString('hex')
    let near: WebSocketLine | null = null, isOver = false
    const waits: Buffer[] = []
    const over = (): void => {
      clearTimeout(late)
      this.guests.delete(name)
      if (isOver) return
      isOver = true
      near?.close()
      from.gone()
    }
    const late = setTimeout(over, this.line ? COMES : 0)
    this.guests.set(name, line => {
      clearTimeout(late)
      this.guests.delete(name)
      if (isOver) return line.close()
      near = line
      line.isOurs = true
      line.send(first('machine'))
      for (const bytes of waits.splice(0)) line.send(bytes)
      line.onGone = over
      line.onMessage = bytes => from.came(Buffer.from(bytes))
    })
    this.line?.send(Buffer.concat([Uint8Array.of(GUEST), number]))
    return {
      send: bytes => near ? near.send(bytes) : void waits.push(Buffer.from(bytes)),
      close() {
        isOver = true
        clearTimeout(late)
        near?.close()
      },
    }
  }
  close(): void {
    clearInterval(this.clock)
    this.line?.close()
  }
}
