// Pages that could play the match of their room for all, without a program behind them, and the relay's end of such a room (tools/relay/pages.ts).

import { fromBytes, toBytes } from '../src/net/bytes.ts'
import { type HostedClosed, downHosted, HOSTED, type UpHosted, upHosted } from '../src/net/hosted.ts'
import { fromMachine, type Purpose, toMachine } from '../src/net/machines.ts'
import { type FromPage, fromPage, LANES, PAGE_HOST, PIECE, type ToPage, toPage } from '../src/net/pagehost.ts'
import type { PlayingMachines } from '../tools/relay/machines.ts'
import { Pages, type PageMatch, type RoomsOfPages } from '../tools/relay/pages.ts'
import type { WebSocketLine } from '../tools/relay/websocket.ts'

export const ROOM: Purpose = { isBeside: false, isMany: false, isLent: true }
export const text = (bytes: Uint8Array): string => new TextDecoder().decode(bytes), bytes = (text: string): Uint8Array => new TextEncoder().encode(text)
export const token = (number: number): Uint8Array => new Uint8Array(16).fill(number), hexOf = (number: number): string => Buffer.from(token(number)).toString('hex')

function fakeLine(send: (bytes: Uint8Array) => void): WebSocketLine {
  let isOpen = true
  const line = { onMessage() {}, onGone() {}, waiting: 0, backlog: 0, look() {}, bears() {}, send: (bytes: Uint8Array) => { if (isOpen) send(bytes.slice()) }, close() {
    if (!isOpen) return
    isOpen = false
    line.onMessage = () => {}
    line.onGone()
  } }
  return line as unknown as WebSocketLine
}
/** What a page says at its door that has no match yet */
const NOTHING = { plays: '', map: '', follows: false, word: new Uint8Array(16) }
export class FakePage {
  heard: ToPage[] = []
  lines: WebSocketLine[] = []
  took = 20
  private readonly hello: (lane: number) => FromPage
  constructor(pages: Pages, number: number, threads = 2, code = 'room', loads = 0, plays: Partial<typeof NOTHING> = {}) {
    this.hello = lane => ({ kind: 'hello', protocol: PAGE_HOST, lane, code, token: token(number), life: number, threads, loads, ...NOTHING, ...plays })
    for (let lane = 0; lane < LANES; ++lane) this.opens(pages, lane)
  }
  private opens(pages: Pages, lane: number): void {
    const line = this.lines[lane] = fakeLine(bytes => this.heard.push(fromBytes(toPage, bytes)))
    pages.comes(line)
    this.say(this.hello(lane), lane)
  }
  /** One of its lines breaks off and is back. */
  breaks(pages: Pages, lane: number): void {
    this.lines[lane]!.close()
    this.opens(pages, lane)
  }
  say(what: FromPage, lane = 0): void { this.lines[lane]!.onMessage(toBytes(fromPage, what)) }
  goes(): void { for (const line of this.lines) line.close() }
  /** What it has heard since the last time, without the word that somebody is there */
  take(): ToPage[] { return this.heard.splice(0).filter(({ kind }) => kind !== 'here') }
  get kinds(): string { return this.take().map(({ kind }) => kind).join(' ') }
  add(what: string): void { this.say({ kind: 'disk', does: 'add', name: 'match', bytes: bytes(what) }) }
  keep(name: string, size = 10): void { for (let at = 0; at < size; at += PIECE) this.say({ kind: 'piece', name, size, at, bytes: new Uint8Array(Math.min(PIECE, size - at)).fill(7) }) }
}
/** The page of a guest, over one of its three lines. */
export class FakeGuest {
  closed: HostedClosed | null = null
  isOver = false
  readonly line: WebSocketLine
  constructor(match: PageMatch, name = 'a'.repeat(32), lane = 0) {
    this.line = fakeLine(bytes => { this.closed = fromBytes(downHosted, bytes).closed ?? null })
    match.comes(this.line, `${name}${lane}`)
    const { onGone } = this.line
    this.line.onGone = () => {
      this.isOver = true
      onGone()
    }
  }
  hello(ticket: Uint8Array, more: UpHosted = {}): this { return this.say({ hello: { protocol: HOSTED, ticket, life: 1, series: 0, news: 0 }, ...more }) }
  say(what: UpHosted): this {
    this.line.onMessage(toBytes(upHosted, what))
    return this
  }
}
export const clock = { now: 0 }
/** So many milliseconds later. Whoever is there has said so meanwhile. */
export function later(pages: Pages, milliseconds: number, ...here: FakePage[]): void {
  for (; milliseconds > 0; milliseconds -= 100) {
    clock.now += 100
    for (const page of here) page.say({ kind: 'here', took: page.took })
    pages.look()
  }
}
export const setupOf = (name: string): Parameters<PlayingMachines['begin']>[0] =>
  ({ name, number: 1, settings: 'US=1;M=07maps/meridian;S=X:;', steps: 60, wait: { each: 20, inAll: 1800, then: 'computer' }, strength: 1, watchDelay: 0, gathering: 60, seats: [], host: token(1), map: new Uint8Array(0) })
/** Rooms in which everybody is and may do everything. */
export const pagesOf = (rooms: Partial<RoomsOfPages> = {}): Pages => new Pages({ codeOf: code => code, isIn: () => true, mayPlay: () => true, mayFollow: () => true, hostOf: () => '', namedIn: () => ({ runs: '', standsBy: '' }), wordOf: () => null, hasTicket: () => true, ...rooms }, () => clock.now)
/** That of the first page is the host's. */
export function room(rooms: Partial<RoomsOfPages> = {}): { pages: Pages; match: PageMatch; said: string[]; begin(): void } {
  const said: string[] = [], pages = pagesOf({ codeOf: code => (code === 'old' ? 'room' : code), isIn: (code, by) => code !== 'other' && by !== hexOf(9), hostOf: () => hexOf(1), ...rooms })
  const match = pages.match('room', { said: bytes => said.push(fromBytes(fromMachine, bytes).match), gone: () => said.push('gone'), saved: (seconds, bytes) => said.push(`${seconds} ${bytes.length}`) })
  return { pages, match, said, begin: () => match.say(toBytes(toMachine, { kind: 'begin', setup: setupOf('room-1'), absent: [] })) }
}
