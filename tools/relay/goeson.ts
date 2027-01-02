// The line of a guest to a machine that plays, as the relay leads it. It outlives the machine: when that one is gone the guest keeps his line, hears that he has to say anew who he is, and is led to the other one. He would need five times the way
// there and back to open another line, and from far away that is two seconds.

import type { Socket } from 'node:net'
import { fromBytes, Malformed, toBytes } from '../../src/net/bytes.ts'
import { downHosted, upHosted } from '../../src/net/hosted.ts'

/** The relay's end of a line to a machine. What is given to it before the line is open waits. */
export interface Far {
  send(bytes: Buffer): void
  /** The guest takes nothing for the moment, or something again. */
  waits?(is: boolean): void
  close(): void
}
export interface FromFar {
  came(bytes: Buffer): void
  /** It is over, or has never come about. */
  gone(): void
}
/** Opens one and sends what is behind `first` before all else, for a machine of this name. */
export type Leads = (first: (host: string) => Buffer, from: FromFar) => Far

const BINARY = 2, CLOSE = 8
/** So much may wait for a guest whose line takes nothing, and for a line that is not open yet. */
const WAITING = 1 << 20
/** Milliseconds until it is known whether one line has broken off or the machine is gone: then all of them have. */
const SETTLES = 30
/** So often a guest is led on within so many milliseconds. Then he has to open his lines himself. */
const TIMES = 6, WITHIN = 10_000

const framed = (bytes: Uint8Array): Buffer => Buffer.concat([Buffer.from([0x80 | BINARY, bytes.length]), bytes])
const ANEW = framed(toBytes(downHosted, { anew: true }))

/** The pieces of a stream of WebSocket frames, put together so that each piece has only whole ones. */
export class Frames {
  /** The last one said that the line is over. */
  hasClosed = false
  private rest: Buffer = Buffer.alloc(0)

  /** All that are whole now, one by one */
  take(piece: Buffer): Buffer[] {
    const all = this.rest.length === 0 ? piece : Buffer.concat([this.rest, piece]), whole: Buffer[] = []
    let at = 0
    for (let length = lengthAt(all, at); length > 0 && at + length <= all.length; length = lengthAt(all, at)) {
      whole.push(all.subarray(at, at + length))
      this.hasClosed ||= (all[at]! & 15) === CLOSE
      at += length
    }
    // A copy, since the piece may be used again by whoever gave it.
    this.rest = Buffer.from(all.subarray(at))
    return whole
  }
  get waiting(): number { return this.rest.length }
}
/** 0: not enough has come to say it. */
function lengthAt(all: Buffer, at: number): number {
  if (all.length < at + 2) return 0
  const short = all[at + 1]! & 127, head = 2 + (all[at + 1]! & 128 ? 4 : 0)
  if (short < 126) return head + short
  if (short === 126) return all.length < at + 4 ? 0 : head + 2 + all.readUInt16BE(at + 2)
  return all.length < at + 10 ? 0 : head + 8 + Number(all.readBigUInt64BE(at + 2))
}
/** Whether the guest says in this one who he is. */
function saysWho(frame: Buffer): boolean {
  const short = frame[1]! & 127, at = 2 + (short === 126 ? 2 : short === 127 ? 8 : 0)
  if ((frame[0]! & 15) !== BINARY || (frame[1]! & 128) === 0) return false
  const mask = frame.subarray(at, at + 4), bytes = frame.subarray(at + 4).map((byte, i) => byte ^ mask[i & 3]!)
  try {
    return fromBytes(upHosted, bytes).hello !== undefined
  } catch (error) {
    if (error instanceof Malformed) return false
    throw error
  }
}

/**
 * `next`: to which machine now, and whether that is another one than the last time. Null: to none.
 * `first` is the request of the guest as a machine shall get it. Its answer goes to the guest once, and is the same everywhere.
 */
export function leadOn(guest: Socket, first: (host: string) => Buffer, next: () => { leads: Leads; isOther: boolean } | null): void {
  const up = new Frames()
  // `isNew`: this machine has said nothing to him yet, and may not let him in.
  let far: Far | null = null, isOver = false, isAnswered = false, isNew = false, hasToSay = false, waits: Buffer[] = [], turns: number[] = []
  const end = (): void => {
    isOver = true
    far?.close()
    guest.destroy()
  }
  const lead = (): void => {
    const to = isOver ? null : next()
    if (!to) return end()
    const down = new Frames()
    let head: Buffer | null = Buffer.alloc(0), isGone = false
    isNew ||= to.isOther
    if (isNew && isAnswered) {
      hasToSay = true
      waits = []
      guest.write(ANEW)
    }
    const line: Far = far = to.leads(first, {
      came(bytes) {
        if (isOver || far !== line) return
        if (head) {
          head = Buffer.concat([head, bytes])
          const at = head.indexOf('\r\n\r\n') + 4
          if (at < 4) return void (head.length > 4096 && end())
          if (!head.subarray(0, 12).equals(Buffer.from('HTTP/1.1 101'))) return end()
          if (!isAnswered) guest.write(head.subarray(0, at))
          isAnswered = true
          bytes = head.subarray(at)
          head = null
        }
        let isFull = false
        for (const frame of down.take(bytes)) {
          const kind = frame[0]! & 15
          if (isNew && kind === CLOSE) continue
          if (kind === BINARY) isNew = false
          isFull = !guest.write(frame)
        }
        if (isFull && line.waits) {
          line.waits(true)
          guest.once('drain', () => line.waits!(false))
        } else if (guest.writableLength > WAITING) end()
      },
      gone() {
        if (isGone || isOver || far !== line) return
        isGone = true
        far = null
        // It has sent him away itself, or he has never got through to it.
        if (down.hasClosed && !isNew || !isAnswered) return end()
        const now = performance.now()
        turns = [...turns.filter(at => now - at < WITHIN), now]
        if (turns.length > TIMES) return end()
        setTimeout(lead, SETTLES)
      },
    })
    for (const frame of waits.splice(0)) line.send(frame)
  }
  guest.on('error', end).on('close', end).on('data', (piece: Buffer) => {
    for (const frame of up.take(piece)) {
      if (hasToSay && !saysWho(frame)) continue
      hasToSay = false
      if (far) far.send(frame)
      else waits.push(Buffer.from(frame))
    }
    if (up.waiting > WAITING || waits.length > 1000) end()
  })
  lead()
}
