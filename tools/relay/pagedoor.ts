// The guests of a match that the page of a player works out for all (pages.ts). Their lines end at the relay, and what they say goes on to somebody at home: so who has no ticket is not heard there, nobody fills that line, and nobody who plays a match for others learns with what they come.

import { createHash } from 'node:crypto'
import { fromBytes, Malformed, toBytes } from '../../src/net/bytes.ts'
import { downHosted, type HostedClosed, upHosted } from '../../src/net/hosted.ts'
import type { ToMachine } from '../../src/net/machines.ts'
import { LANES } from '../../src/net/pagehost.ts'
import type { WebSocketLine } from './websocket.ts'

/** What one guest may say: bytes at once, and for a long time in a second. Each message costs something beside its bytes. People say less than 3 KB a second. What is too much is lost, and his page says it again. */
const SAYS = { burst: 1 << 18, rate: 60_000, cost: 100 } as const
/** So many pages with one ticket. He has only one that plays, and the program tells the others so. */
const PAGES = 4

/**
 * What stands for a ticket in the page that plays the match, and in that which plays it along. With the ticket of somebody else one would sit in his place, and with this nobody gets in: at the door the relay asks for the ticket itself.
 * The one of nobody stays as it is.
 */
export const stampOf = (ticket: Uint8Array): Uint8Array => ticket.every(byte => byte === 0) ? ticket : new Uint8Array(createHash('sha256').update('ticket').update(ticket).digest().subarray(0, 16))

/** What only those know who have played the match for all, made of the tickets of everybody in it: by that a relay which has begun anew knows them again. Out of it nobody gets a ticket, also when he has all others. */
export function wordOf(tickets: Iterable<Uint8Array>): Uint8Array {
  const sum = createHash('sha256').update('word')
  for (const ticket of [...tickets].map(ticket => Buffer.from(ticket)).sort(Buffer.compare)) sum.update(ticket)
  return new Uint8Array(sum.digest().subarray(0, 16))
}

/** The same words to a machine without a ticket in them. */
export function stamped(what: ToMachine): ToMachine {
  switch (what.kind) {
    case 'begin':
    case 'leads': return { ...what, setup: { ...what.setup, host: stampOf(what.setup.host), seats: what.setup.seats.map(seat => ({ ...seat, ticket: stampOf(seat.ticket) })) } }
    case 'again': return { ...what, was: stampOf(what.was), ticket: stampOf(what.ticket) }
    case 'seat':
    case 'unseat':
    case 'host':
    case 'name':
    case 'sit': return { ...what, ticket: stampOf(what.ticket) }
    default: return what
  }
}

/** Up to three lines of one page. */
interface Bundle {
  name: string
  lines: Map<number, WebSocketLine>
  /** The stamp of his ticket, as soon as he has shown it */
  who: string
  /** Another program has the match since then, and he has not said to that one yet who he is. What he says before is for the last one. */
  isUnmet: boolean
}
const ANEW = toBytes(downHosted, { anew: true })
interface Said { may: number; at: number }

export class PageDoor {
  private readonly bundles = new Map<string, Bundle>()
  /** Who is at the other end of each line, by the number that the page knows */
  private readonly lines = new Map<number, Bundle>()
  /** By the stamps */
  private readonly said = new Map<string, Said>()
  private numbers = 1
  private readonly numberOf = new WeakMap<WebSocketLine, number>()
  private readonly opened: (number: number, name: string) => void
  private readonly message: (number: number, bytes: Uint8Array) => void
  private readonly closed: (number: number) => void
  private readonly isTicket: (ticket: Uint8Array) => boolean
  private readonly now: () => number

  /** The first three tell the page. The rest of a line's number behind LANES says over which of its own it goes. */
  constructor(opened: (number: number, name: string) => void, message: (number: number, bytes: Uint8Array) => void, closed: (number: number) => void, isTicket: (ticket: Uint8Array) => boolean, now: () => number) {
    this.opened = opened
    this.message = message
    this.closed = closed
    this.isTicket = isTicket
    this.now = now
  }
  /** So many people */
  get count(): number { return new Set([...this.bundles.values()].flatMap(({ who }) => who || [])).size }

  /** `name`: 32 digits that his page has made for all of its lines, and which of them it is. What it gives has to be called when the line has ended. */
  take(line: WebSocketLine, name: string): () => void {
    const of = name.slice(0, -1), own = Number.parseInt(name.slice(-1), 16) % LANES, number = this.numbers++ * LANES + own
    const bundle = this.bundles.get(of) ?? { name: of, lines: new Map(), who: '', isUnmet: false }
    const old = [...bundle.lines].filter(([other]) => other % LANES === own)
    this.bundles.set(of, bundle)
    bundle.lines.set(number, line)
    this.lines.set(number, bundle)
    this.numberOf.set(line, number)
    line.onMessage = bytes => this.hear(this.numberOf.get(line)!, line, bytes)
    if (bundle.who) this.opened(number, name)
    // There is one of each: whoever opens it again has lost the one before.
    for (const [other, line] of old) {
      this.gone(other)
      line.close()
    }
    return () => this.gone(this.numberOf.get(line)!)
  }
  private gone(number: number): void {
    const bundle = this.lines.get(number)
    if (!bundle) return
    this.lines.delete(number)
    bundle.lines.delete(number)
    if (bundle.lines.size === 0) this.bundles.delete(bundle.name)
    if (bundle.who) this.closed(number)
  }
  private hear(number: number, line: WebSocketLine, bytes: Uint8Array): void {
    const bundle = this.lines.get(number)
    // Before anything of it is read: what is too much costs nobody anything.
    if (!bundle || (bundle.who && !this.may(bundle.who, bytes.length))) return
    let what = bytes
    // The first part of a packet, if it is there, says who he is.
    if (bytes[0]! & 1) {
      let up
      try {
        up = fromBytes(upHosted, bytes)
      } catch (error) {
        if (!(error instanceof Malformed)) throw error
        return this.refuse(number, line, 'malformed')
      }
      const ticket = up.hello!.ticket, stamp = stampOf(ticket), who = Buffer.from(stamp).toString('hex')
      if (!this.isTicket(ticket) || (bundle.who && bundle.who !== who)) return this.refuse(number, line, 'ticket')
      if (!bundle.who) this.knows(bundle, who)
      bundle.isUnmet = false
      what = toBytes(upHosted, { ...up, hello: { ...up.hello!, ticket: stamp } })
    }
    // One of three lines that was opened again after the others had gone: he notices, and comes anew.
    if (!bundle.who) return line.close()
    if (!bundle.isUnmet) this.message(number, what)
  }
  private knows(bundle: Bundle, who: string): void {
    const others = [...this.bundles.values()].filter(other => other.who === who)
    for (const other of others.slice(0, Math.max(0, others.length + 1 - PAGES))) this.shut(other)
    bundle.who = who
    for (const number of bundle.lines.keys()) this.opened(number, `${bundle.name}${number % LANES}`)
  }
  private may(who: string, size: number): boolean {
    const now = this.now(), { may, at } = this.said.get(who) ?? { may: SAYS.burst, at: now }, has = Math.min(SAYS.burst, may + (now - at) * SAYS.rate / 1000), is = has >= size + SAYS.cost
    this.said.set(who, { may: is ? has - size - SAYS.cost : has, at: now })
    return is
  }
  private refuse(number: number, line: WebSocketLine, why?: HostedClosed): void {
    if (why) line.send(toBytes(downHosted, { closed: why }))
    this.gone(number)
    line.close()
  }
  private shut(bundle: Bundle, why?: HostedClosed): void { for (const [number, line] of [...bundle.lines]) this.refuse(number, line, why) }

  /** Lines from now on have this number or a higher one. */
  get next(): number { return this.numbers * LANES }
  /** Another page plays now, or the same one has lost everybody. The lines stay open, and each page says once more over them who it is: so nobody has to open a new one, which takes several ways there and back. */
  meetAnew(): void {
    for (const bundle of this.bundles.values()) {
      const all = [...bundle.lines]
      bundle.lines.clear()
      bundle.isUnmet = bundle.who !== ''
      for (const [old, line] of all) {
        const own = old % LANES, number = this.numbers++ * LANES + own
        this.lines.delete(old)
        this.lines.set(number, bundle)
        this.numberOf.set(line, number)
        bundle.lines.set(number, line)
        if (!bundle.who) continue
        this.opened(number, `${bundle.name}${own}`)
        // Over each of the three, and the quickest counts.
        line.send(ANEW)
      }
    }
  }
  send(number: number, bytes: Uint8Array): void { this.lines.get(number)?.lines.get(number)?.send(bytes) }
  /** The page has done with this line. */
  end(number: number): void {
    const bundle = this.lines.get(number), line = bundle?.lines.get(number)
    this.lines.delete(number)
    bundle?.lines.delete(number)
    if (bundle?.lines.size === 0) this.bundles.delete(bundle.name)
    line?.close()
  }
  /** The ticket with this stamp is good for nothing any more, and his page hears why. */
  forget(stamp: Uint8Array, why: HostedClosed): void {
    const who = Buffer.from(stamp).toString('hex')
    for (const bundle of [...this.bundles.values()]) if (bundle.who === who) this.shut(bundle, why)
    this.said.delete(who)
  }
  close(): void { for (const bundle of [...this.bundles.values()]) this.shut(bundle) }
}
