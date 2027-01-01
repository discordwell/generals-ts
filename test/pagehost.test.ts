// The relay's end of pages that work a match out for their room (tools/relay/pages.ts): who plays, what the next one gets, and where a guest's words go. The program itself is played by judge/pagehost.ts.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fromBytes, toBytes } from '../src/net/bytes.ts'
import { fromMachine, type Purpose, toMachine } from '../src/net/machines.ts'
import { type FromPage, fromPage, LANES, PAGE_HOST, PIECE, type ToPage, toPage } from '../src/net/pagehost.ts'
import { PlayingMachines } from '../tools/relay/machines.ts'
import { Pages, type PageMatch } from '../tools/relay/pages.ts'
import type { WebSocketLine } from '../tools/relay/websocket.ts'

const ROOM: Purpose = { isBeside: false, isMany: false, isLent: true }

const text = (bytes: Uint8Array): string => new TextDecoder().decode(bytes), bytes = (text: string): Uint8Array => new TextEncoder().encode(text)
const token = (number: number): Uint8Array => new Uint8Array(16).fill(number)

/** What a page says at its door that has no match yet */
const NOTHING = { plays: '', map: '', follows: false, word: new Uint8Array(16) }
class FakePage {
  heard: ToPage[] = []
  lines: WebSocketLine[] = []
  took = 20
  private readonly hello: (lane: number) => FromPage
  constructor(pages: Pages, number: number, threads = 2, code = 'room', loads = 0, plays: Partial<typeof NOTHING> = {}) {
    this.hello = lane => ({ kind: 'hello', protocol: PAGE_HOST, lane, code, token: token(number), life: number, threads, loads, ...NOTHING, ...plays })
    for (let lane = 0; lane < LANES; ++lane) {
      const line = { onMessage() {}, onGone() {}, isOurs: false, waiting: 0, look() {}, close: () => line.onGone(), send: (bytes: Uint8Array) => this.heard.push(fromBytes(toPage, bytes.slice())) } as unknown as WebSocketLine
      this.lines.push(line)
      pages.comes(line)
      this.say(this.hello(lane), lane)
    }
  }
  /** One of its lines breaks off and is back. */
  breaks(pages: Pages, lane: number): void {
    const line = this.lines[lane]!
    line.onGone()
    pages.comes(line)
    this.say(this.hello(lane), lane)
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
    for (const page of here) page.say({ kind: 'here', took: page.took })
    pages.look()
  }
}
const setupOf = (name: string): Parameters<PlayingMachines['begin']>[0] =>
  ({ name, number: 1, settings: 'US=1;M=07maps/meridian;S=X:;', steps: 60, patience: 20, strength: 1, watchDelay: 0, gathering: 60, seats: [], host: token(1), map: new Uint8Array(0) })
function room(): { pages: Pages; match: PageMatch; said: string[]; begin(): void } {
  const said: string[] = [], hex = (number: number): string => Buffer.from(token(number)).toString('hex')
  const pages = new Pages({ codeOf: code => (code === 'old' ? 'room' : code), isIn: (code, by) => code !== 'other' && by !== hex(9), hostOf: () => hex(1), wordOf: () => null }, () => clock), match = pages.match('room', { said: bytes => said.push(fromBytes(fromMachine, bytes).match), gone: () => said.push('gone'), saved: (seconds, bytes) => said.push(`${seconds} ${bytes.length}`) })
  return { pages, match, said, begin: () => match.say(toBytes(toMachine, { kind: 'begin', setup: setupOf('room-1'), absent: [] })) }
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
  const word = (match: string): Uint8Array => toBytes(fromMachine, { kind: 'cannot', match })
  strong.say({ kind: 'said', bytes: word('another') })
  host.say({ kind: 'said', bytes: word('room-1') })
  host.say({ kind: 'said', bytes: toBytes(fromMachine, { kind: 'saved', match: 'not asked for', seconds: 1, size: 1, at: 0, bytes: new Uint8Array(1) }) })
  assert.deepEqual(said, ['room-1'])
  pages.close()
  assert.equal(match.isOver, true)
})
test('whoever has a good line goes before the host, and among the others the strongest', () => {
  const { pages, match, begin } = room(), host = new FakePage(pages, 1, 8, 'room', 512), far = new FakePage(pages, 2, 8), weak = new FakePage(pages, 3, 1, 'room', 50_000), strong = new FakePage(pages, 4, 4)
  far.took = 300
  later(pages, 100, host, far, weak, strong)
  begin()
  assert.deepEqual([match.page?.token, pages.freeFor('room')], [token(4), token(3)].map(token => Buffer.from(token).toString('hex')))
  strong.goes()
  weak.goes()
  later(pages, 1000, host, far)
  assert.equal(match.page?.token, Buffer.from(token(1)).toString('hex'), 'nobody is left with a good one')
  pages.close()
})
test('a room that has got another code is still the same one', () => {
  const { pages, match, begin } = room(), host = new FakePage(pages, 1, 2, 'old')
  begin()
  assert.ok(match.page)
  assert.equal(host.kinds, 'begins starts said')
  pages.close()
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
  host.say({ kind: 'ends', why: 'cannot' })
  assert.equal(match.page, null)
  later(pages, 1000, host)
  assert.equal(match.page, null)
  pages.close()
})
test('a page that is too slow gives the match to one that has played it along, and that one does not give it back', () => {
  const { pages, match, begin } = room(), host = new FakePage(pages, 1), other = new FakePage(pages, 2, 4)
  begin()
  host.add('begin')
  host.keep('state-10')
  host.say({ kind: 'slow' })
  assert.equal(match.page?.threads, 2, 'nobody is ready')
  later(pages, 6000, host, other)
  host.say({ kind: 'slow' })
  assert.equal(match.page?.threads, 2, 'the other one has still much to play')
  other.say({ kind: 'ready' })
  host.say({ kind: 'slow' })
  assert.equal(match.page?.threads, 4)
  later(pages, 6000, host, other)
  assert.equal(match.second?.threads, 2)
  host.say({ kind: 'ready' })
  other.say({ kind: 'slow' })
  assert.equal(match.page?.threads, 4)
  pages.close()
})
test('the match for another day comes when the host has asked for it, once', () => {
  const { pages, match, said, begin } = room(), host = new FakePage(pages, 1)
  begin()
  host.keep('saved-99')
  match.say(toBytes(toMachine, { kind: 'save', match: 'room-1' }))
  host.keep('saved-100', PIECE + 1)
  host.keep('saved-101')
  assert.deepEqual(said, [`100 ${PIECE + 1}`])
  assert.equal(match.size, 0)
  pages.close()
})
test('a state overtakes what the host wants for another day, and both come to their end', () => {
  const { pages, match, said, begin } = room(), host = new FakePage(pages, 1)
  begin()
  match.say(toBytes(toMachine, { kind: 'save', match: 'room-1' }))
  const piece = (name: string, at: number, size = PIECE * 2): void => host.say({ kind: 'piece', name, size, at, bytes: new Uint8Array(PIECE) })
  piece('saved-7', 0)
  piece('state-10', 0)
  piece('state-20', 0)
  piece('state-20', PIECE)
  piece('state-10', PIECE)
  piece('saved-7', PIECE)
  assert.deepEqual(said, [`7 ${PIECE * 2}`])
  host.add('begin')
  const next = new FakePage(pages, 2)
  host.goes()
  later(pages, 1000, next)
  assert.deepEqual(next.take().flatMap(what => (what.kind === 'file' && what.at === 0 ? [what.name] : [])).sort(), ['match', 'state-20'])
  pages.close()
})
test('a match that goes on from another day is brought to the page packed, and nobody gets that once it has begun', () => {
  const { pages, match, begin } = room(), host = new FakePage(pages, 1)
  match.brings(bytes('packed'))
  begin()
  assert.deepEqual(host.take().map(what => (what.kind === 'file' ? [what.name, what.isPacked, text(what.bytes)] : what.kind)), ['begins', ['brought', true, 'packed'], 'starts', 'said'])
  host.add('begin')
  const next = new FakePage(pages, 2)
  host.goes()
  later(pages, 1000, next)
  assert.deepEqual(next.take().map(what => (what.kind === 'file' ? what.name : what.kind)), ['begins', 'match', 'starts'])
  pages.close()
})
test('when a line of the page that plays breaks off everything is told anew, since nobody knows what was lost', () => {
  const { pages, match, begin } = room(), host = new FakePage(pages, 1), other = new FakePage(pages, 2)
  begin()
  host.add('begin ')
  host.keep('state-10')
  later(pages, 6000, host, other)
  assert.equal(match.second?.threads, 2)
  host.take()
  host.breaks(pages, 1)
  assert.equal(host.kinds, 'again')
  host.say({ kind: 'disk', does: 'write', name: 'match', bytes: bytes('all of it') })
  assert.equal(match.second, null, 'he has missed something')
  assert.equal(other.take().at(-1)?.kind, 'ends')
  later(pages, 100, host, other)
  assert.deepEqual(other.take().flatMap(what => (what.kind === 'file' ? [text(what.bytes)] : [])).includes('all of it'), true)
  pages.close()
})
test('a relay without machines has the page of a room play its match, and believes it nothing about the match of another one', () => {
  const pages = new Pages({ codeOf: code => code, isIn: () => true, hostOf: () => '', wordOf: () => null }, () => clock), machines = new PlayingMachines('', '')
  assert.equal(machines.begin(setupOf('room-1'), ROOM), false)
  machines.letPagesPlay(pages)
  assert.equal(machines.begin(setupOf('room-1'), ROOM), false, 'no page has come')
  const own = new FakePage(pages, 1), other = new FakePage(pages, 2, 2, 'two')
  assert.equal(machines.begin(setupOf('room-1'), ROOM) && machines.begin(setupOf('two-1'), ROOM), true)
  assert.equal(own.kinds + other.kinds, 'begins starts saidbegins starts said')
  const leads = (match: string, seconds: number): FromPage => ({ kind: 'said', bytes: toBytes(fromMachine, { kind: 'state', match, seconds, here: 1, isOver: false, back: 0 }) })
  own.say(leads('room-1', 5))
  other.say(leads('room-1', 99))
  assert.equal(machines.stateOf('room-1')?.seconds, 5)
  machines.over('room-1')
  assert.deepEqual(own.take().map(what => what.kind === 'said' && fromBytes(toMachine, what.bytes)), [{ kind: 'over', match: 'room-1' }])
  machines.end('room-1')
  assert.equal(own.kinds, 'ends')
  assert.equal(machines.stateOf('room-1'), null)
  machines.close()
})
test('the page that still shows the end of a match plays the next one too, and is free when nobody begins one', () => {
  const pages = new Pages({ codeOf: code => code, isIn: () => true, hostOf: () => '', wordOf: () => null }, () => clock), machines = new PlayingMachines('', '')
  machines.letPagesPlay(pages)
  const own = new FakePage(pages, 1)
  const stands = (match: string, isOver: boolean): void => own.say({ kind: 'said', bytes: toBytes(fromMachine, { kind: 'state', match, seconds: 9, here: 1, isOver, back: 0 }) })
  assert.equal(machines.begin(setupOf('room-1'), ROOM), true)
  stands('room-1', false)
  assert.equal(machines.begin(setupOf('room-2'), ROOM), false, 'it is at work')
  stands('room-1', true)
  own.take()
  assert.equal(machines.begin(setupOf('room-2'), ROOM), true)
  assert.equal(own.kinds, 'ends begins starts said')
  stands('room-2', true)
  stands('', false)
  assert.equal(own.kinds, 'ends')
  assert.equal(pages.freeFor('room'), Buffer.from(token(1)).toString('hex'))
  assert.equal(machines.stateOf('room-2'), null)
  machines.close()
})
test('a relay that has begun anew lets the page go on that has had the match, and nobody who only says so', () => {
  const rooms = { codeOf: (code: string) => code, isIn: () => true, hostOf: () => '', wordOf: (match: string) => (match === 'room-3' ? token(42) : null) }
  const first = new Pages(rooms, () => clock), before = new PlayingMachines('', '')
  before.letPagesPlay(first)
  const own = new FakePage(first, 1)
  before.begin(setupOf('room-3'), ROOM)
  later(first, 100, own)
  const word = own.take().flatMap(what => (what.kind === 'word' ? [what.word] : []))
  assert.deepEqual(word, [token(42)])
  before.close()

  const pages = new Pages(rooms, () => clock), machines = new PlayingMachines('', ''), plays = { plays: 'room-3', map: 'maps/meridian' }
  machines.letPagesPlay(pages)
  const liar = new FakePage(pages, 7, 2, 'room', 0, { ...plays, word: token(41) }), follower = new FakePage(pages, 2, 2, 'room', 0, { ...plays, word: token(42), follows: true })
  assert.deepEqual([liar.kinds, follower.kinds], ['ends ends ends', 'ends ends ends'])
  const again = new FakePage(pages, 1, 2, 'room', 0, { ...plays, word: token(42) }), late = new FakePage(pages, 3, 2, 'room', 0, { ...plays, word: token(42) })
  assert.deepEqual([again.kinds, late.kinds], ['again', 'ends ends ends'])
  again.say({ kind: 'disk', does: 'write', name: 'match', bytes: bytes('all of it') })
  again.say({ kind: 'said', bytes: toBytes(fromMachine, { kind: 'state', match: 'room-3', seconds: 70, here: 1, isOver: false, back: 0 }) })
  assert.equal(machines.stateOf('room-3')?.seconds, 70)
  machines.close()
})
test('a match that goes over to one machine while it runs is played along by a page, and led from there on', () => {
  const pages = new Pages({ codeOf: code => code, isIn: () => true, hostOf: () => '', wordOf: () => null }, () => clock), machines = new PlayingMachines('', '')
  machines.letPagesPlay(pages)
  const own = new FakePage(pages, 1), other = new FakePage(pages, 2), settings = setupOf('').settings
  const said = (page: FakePage): string => page.take().map(what => (what.kind === 'said' ? fromBytes(toMachine, what.bytes).kind : what.kind)).join(' ')
  assert.equal(machines.along('room-4', ROOM, settings, new Uint8Array(9)), true)
  assert.equal(said(own), 'begins starts saved along')
  assert.ok(machines.cameOf('room-4'), 'its program may take a while')
  machines.frames('room-4', bytes('frames'))
  own.say({ kind: 'said', bytes: toBytes(fromMachine, { kind: 'state', match: '', seconds: 0, here: 0, isOver: false, back: 0 }) })
  own.say({ kind: 'said', bytes: toBytes(fromMachine, { kind: 'along', match: 'room-4', frame: 30, words: [{ frame: 30, sum: 7 }] }) })
  assert.deepEqual(machines.cameOf('room-4'), { frame: 30, words: [{ frame: 30, sum: 7 }] })
  machines.leads(setupOf('room-4'))
  assert.equal(said(own), 'frames leads')
  own.add('all of it')
  own.goes()
  later(pages, 1000, other)
  assert.equal(said(other), 'begins file starts', 'from here on it is a match like any other')

  // As long as the pages of the room work it out themselves nobody has to take it over.
  const third = new FakePage(pages, 3)
  assert.equal(machines.along('room-5', ROOM, settings, null), true)
  third.goes()
  later(pages, 1000, other)
  assert.equal(machines.cameOf('room-5'), null)
  machines.close()
})
