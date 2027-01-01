// The relay's end of pages that work a match out for their room (tools/relay/pages.ts): who plays, what the next one gets, and where a guest's words go. The program itself is played by judge/pagehost.ts.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fromBytes, toBytes } from '../src/net/bytes.ts'
import { toMachine } from '../src/net/machines.ts'
import { type FromPage, fromPage, LANES, PAGE_HOST, PIECE, type ToPage, toPage } from '../src/net/pagehost.ts'
import { Pages, type PageMatch } from '../tools/relay/pages.ts'
import type { WebSocketLine } from '../tools/relay/websocket.ts'

const text = (bytes: Uint8Array): string => new TextDecoder().decode(bytes), bytes = (text: string): Uint8Array => new TextEncoder().encode(text)
const token = (number: number): Uint8Array => new Uint8Array(16).fill(number)

class FakePage {
  heard: ToPage[] = []
  lines: WebSocketLine[] = []
  private readonly number: number
  constructor(pages: Pages, number: number, threads = 2, code = 'room') {
    this.number = number
    for (let lane = 0; lane < LANES; ++lane) {
      const line = { onMessage() {}, onGone() {}, isOurs: false, waiting: 0, look() {}, close: () => line.onGone(), send: (bytes: Uint8Array) => this.heard.push(fromBytes(toPage, bytes.slice())) } as unknown as WebSocketLine
      this.lines.push(line)
      pages.comes(line)
      this.say({ kind: 'hello', protocol: PAGE_HOST, lane, code, token: token(number), life: number, threads }, lane)
    }
  }
  say(what: FromPage, lane = 0): void { this.lines[lane]!.onMessage(toBytes(fromPage, what)) }
  goes(): void { for (const line of this.lines) line.onGone() }
  /** What it has heard since the last time, without the word that somebody is there */
  take(): ToPage[] { return this.heard.splice(0).filter(({ kind }) => kind !== 'here') }
  get kinds(): string { return this.take().map(({ kind }) => kind).join(' ') }
  add(what: string): void { this.say({ kind: 'disk', does: 'add', name: 'match', bytes: bytes(what) }) }
  keep(name: string, size = 10): void { for (let at = 0; at < size; at += PIECE) this.say({ kind: 'piece', name, size, at, bytes: new Uint8Array(Math.min(PIECE, size - at)).fill(7) }) }
}
let clock = 0
/** So many milliseconds later. Whoever is there has said so meanwhile. */
function later(pages: Pages, milliseconds: number, ...here: FakePage[]): void {
  for (; milliseconds > 0; milliseconds -= 100) {
    clock += 100
    for (const page of here) page.say({ kind: 'here' })
    pages.look()
  }
}
function room(): { pages: Pages; match: PageMatch; said: string[]; begin(): void } {
  const said: string[] = [], pages = new Pages((code, by) => code === 'room' && by !== Buffer.from(token(9)).toString('hex'), () => clock), match = pages.match('room', [Buffer.from(token(1)).toString('hex')], { said: bytes => said.push(text(bytes)), gone: () => said.push('gone') })
  const setup = { name: 'room-1', number: 1, settings: 'US=1;M=07maps/meridian;S=X:;', steps: 60, patience: 20, strength: 1, watchDelay: 0, gathering: 60, seats: [], host: token(1), map: new Uint8Array(0) }
  return { pages, match, said, begin: () => match.say(toBytes(toMachine, { kind: 'begin', setup, absent: [] })) }
}

test('the wanted page plays, and nobody else before the relay has said what', () => {
  const { pages, match, said, begin } = room(), strong = new FakePage(pages, 2, 8), host = new FakePage(pages, 1)
  later(pages, 100, strong, host)
  assert.equal(strong.kinds + host.kinds, '')
  begin()
  const [begins, ...rest] = host.take()
  assert.deepEqual(begins, { kind: 'begins', match: 'room-1', map: 'maps/meridian', tries: 0, follows: false })
  assert.equal(rest.map(({ kind }) => kind).join(' '), 'starts said')
  assert.equal(strong.kinds, '')
  strong.say({ kind: 'said', bytes: bytes('I lead') })
  host.say({ kind: 'said', bytes: bytes('I do') })
  assert.deepEqual(said, ['I do'])
  pages.close()
  assert.equal(match.isOver, true)
})
test('whoever is not in the room or speaks another protocol is no page that plays', () => {
  const { pages } = room()
  new FakePage(pages, 9)
  new FakePage(pages, 1, 2, 'other')
  assert.equal(pages.of('room').length + pages.of('other').length, 0)
  assert.equal(pages.freeFor('room'), null)
  pages.close()
})
test('another page goes on with what the first one has written down, of which the two newest states', () => {
  const { pages, match, said, begin } = room(), host = new FakePage(pages, 1)
  begin()
  host.add('begin ')
  for (const name of ['state-10', 'state-20', 'state-30']) host.keep(name, PIECE * 2 + 5)
  host.add('thirty')
  host.take()
  host.goes()
  later(pages, 600)
  assert.ok(match.page, 'his line may come back')
  later(pages, 200)
  assert.deepEqual([match.page, said], [null, ['gone']])
  const next = new FakePage(pages, 2)
  later(pages, 100, next)
  const heard = next.take(), files = heard.flatMap(what => (what.kind === 'file' ? [what] : []))
  assert.equal(heard.map(({ kind }) => kind).join(' '), 'begins file file file starts')
  assert.deepEqual(files.map(({ name }) => name).sort(), ['match', 'state-20', 'state-30'])
  assert.equal(text(files.find(({ name }) => name === 'match')!.bytes), 'begin thirty')
  assert.equal(files.find(({ name }) => name === 'state-30')!.size, PIECE * 2 + 5)
  pages.close()
})
test('a page that plays along hears what the first one writes, gives the states, and leads at once when that one goes', () => {
  const { pages, match, begin } = room(), host = new FakePage(pages, 1), other = new FakePage(pages, 2)
  begin()
  host.add('begin ')
  later(pages, 6000, host, other)
  assert.equal(other.kinds, '', 'without a state it would play everything again')
  host.keep('state-10')
  host.take()
  later(pages, 100, host, other)
  assert.deepEqual(other.take().map(what => (what.kind === 'begins' ? what.follows : what.kind)), [true, 'file', 'file', 'starts'])
  assert.deepEqual(host.take(), [{ kind: 'followed', is: true }])
  host.add('ten')
  assert.deepEqual(other.take().map(what => what.kind === 'entries' && text(what.bytes)), ['ten'])
  other.keep('state-20')
  other.add('not his to write')
  other.take()
  host.say({ kind: 'ends', why: 'goes' })
  assert.equal(other.kinds, 'leads')
  other.add(' eleven')
  const third = new FakePage(pages, 3)
  later(pages, 6000, other, third)
  const files = third.take().flatMap(what => (what.kind === 'file' ? [[what.name, what.size]] : []))
  assert.deepEqual(files, [['match', 'begin ten eleven'.length], ['state-10', 10], ['state-20', 10]])
  assert.equal(match.page?.threads, 2)
  pages.close()
})
test('a page whose program has a fault plays on with one try more, and one that cannot is asked no more', () => {
  const { pages, match, begin } = room(), host = new FakePage(pages, 1)
  begin()
  host.add('begin')
  host.take()
  host.say({ kind: 'ends', why: 'fault' })
  const [, begins] = host.take()
  assert.equal(begins?.kind === 'begins' && begins.tries, 1)
  host.say({ kind: 'ends', why: 'slow' })
  assert.equal(match.page, null)
  later(pages, 1000, host)
  assert.equal(match.page, null)
  pages.close()
})
