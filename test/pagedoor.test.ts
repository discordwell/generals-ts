// What somebody can do who means ill in a room whose match the page of a player works out for all (tools/relay/{pages,pagedoor}.ts): with the link, with a ticket, or with a page that says it could play.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fromBytes, toBytes, type ValueOf } from '../src/net/bytes.ts'
import { HOSTED, upHosted } from '../src/net/hosted.ts'
import { fromMachine, type FromMachine, type ToMachine, toMachine } from '../src/net/machines.ts'
import { type FromPage, PIECE, type ToPage } from '../src/net/pagehost.ts'
import { PlayingMachines } from '../tools/relay/machines.ts'
import { stampOf, wordOf } from '../tools/relay/pagedoor.ts'
import { bytes, FakeGuest, FakePage, hexOf, later, pagesOf, ROOM, room, setupOf, token } from './fakepages.ts'

const ticket = (number: number): Uint8Array => token(100 + number), MEGABYTE = 1 << 20
const isOneOf = (all: readonly Uint8Array[]) => (_: string, ticket: Uint8Array): boolean => all.some(other => Buffer.compare(other, ticket) === 0)
/** The words of a guest as the page that plays hears them */
const packets = (heard: ToPage[]): ValueOf<typeof upHosted>[] => heard.flatMap(what => (what.kind === 'message' ? [fromBytes(upHosted, what.bytes)] : []))

test('a page whose player has left the room, or was sent away, neither plays the match nor plays it along', () => {
  const gone = new Set<string>(), { pages, match, begin } = room({ isIn: (_, token) => !gone.has(token) }), host = new FakePage(pages, 1), other = new FakePage(pages, 2), third = new FakePage(pages, 3, 1)
  begin()
  host.add('begin ')
  host.keep('state-10')
  later(pages, 6000, host, other, third)
  assert.equal(match.second?.token, hexOf(2))
  other.take()
  gone.add(hexOf(2))
  later(pages, 100, host, other, third)
  host.add('an order')
  assert.deepEqual([other.kinds, match.second?.token], ['ends', hexOf(3)])
  other.breaks(pages, 0)
  assert.equal(pages.of('room').length, 2, 'nor does he come again')
  third.take()
  gone.add(hexOf(1))
  later(pages, 100, host, third)
  assert.deepEqual([match.page?.token, third.kinds], [hexOf(3), 'leads'])
  pages.close()
})
test('whoever may not see the whole match has no page that plays it, nor one that plays it along', () => {
  const may = new Set([hexOf(1), hexOf(2)]), mayPlay = (_: string, token: string): boolean => may.has(token), { pages, match, begin } = room({ mayPlay, mayFollow: mayPlay }), strong = new FakePage(pages, 7, 64), host = new FakePage(pages, 1), other = new FakePage(pages, 2)
  begin()
  host.add('begin ')
  host.keep('state-10')
  later(pages, 6000, host, other, strong)
  assert.deepEqual([match.page?.token, match.second?.token], [hexOf(1), hexOf(2)])
  may.delete(hexOf(2))
  later(pages, 6000, host, other, strong)
  assert.equal(match.second, null)
  host.goes()
  later(pages, 2000, other, strong)
  assert.deepEqual([match.page, strong.kinds, pages.freeFor('room')], [null, '', null])
  pages.close()
})

test('the room knows who would play its match and who would stand by, and both stay when others are only a little nearer', () => {
  let named = { runs: '', standsBy: '' }
  const { pages, match, begin } = room({ hostOf: () => '', namedIn: () => named }), all = [1, 2, 3].map(number => new FakePage(pages, number)), take = (...took: number[]): void => {
    for (const [i, page] of all.entries()) page.took = took[i]!
    later(pages, 100, ...all)
  }
  take(20, 30, 40)
  assert.deepEqual(pages.freeFor('room'), { token: hexOf(1), standsBy: hexOf(2) })
  named = { runs: hexOf(1), standsBy: hexOf(2) }
  take(40, 30, 20)
  assert.deepEqual(pages.freeFor('room'), { token: hexOf(1), standsBy: hexOf(2) })
  begin()
  all[0]!.add('begin')
  all[0]!.keep('state-10')
  later(pages, 6000, ...all)
  assert.deepEqual(match.runsOn, { token: hexOf(1), standsBy: hexOf(2) })
  all[1]!.goes()
  later(pages, 1000, all[0]!, all[2]!)
  assert.deepEqual(match.runsOn, { token: hexOf(1), standsBy: hexOf(3) })
  pages.close()
})

test('no ticket reaches the page that plays, and with what it has instead nobody gets in', () => {
  const { pages, match } = room({ hasTicket: isOneOf([ticket(1), ticket(2), ticket(3)]) }), host = new FakePage(pages, 1), setup = { ...setupOf('room-1'), host: ticket(1), seats: [1, 2].map(number => ({ ticket: ticket(number), slot: number, name: `P${number}`, away: 0 })) }, of = 'room-1'
  const all: ToMachine[] = [
    { kind: 'begin', setup, absent: [] }, { kind: 'seat', match: of, ticket: ticket(3), name: 'Zoë' }, { kind: 'host', match: of, ticket: ticket(2) }, { kind: 'name', match: of, ticket: ticket(2), name: 'Fred' }, { kind: 'sit', match: of, ticket: ticket(3), name: 'Zoë', slot: 4 },
    { kind: 'again', match: of, was: ticket(2), ticket: ticket(3) }, { kind: 'unseat', match: of, ticket: ticket(1) }, { kind: 'leads', setup },
  ]
  for (const what of all) match.say(toBytes(toMachine, what))
  const heard = host.take().flatMap(what => (what.kind === 'said' ? [what.bytes] : []))
  assert.equal(heard.length, all.length)
  for (const number of [1, 2, 3]) for (const [i, bytes] of heard.entries()) assert.ok(!Buffer.from(bytes).includes(Buffer.from(ticket(number))), all[i]!.kind)
  const [begin] = heard.map(bytes => fromBytes(toMachine, bytes))
  assert.deepEqual(begin?.kind === 'begin' && [begin.setup.host, ...begin.setup.seats.map(({ ticket }) => ticket)], [1, 1, 2].map(number => stampOf(ticket(number))))

  const thief = new FakeGuest(match).hello(stampOf(ticket(2)))
  assert.deepEqual([thief.closed, thief.isOver, host.kinds], ['ticket', true, ''])
  const guest = new FakeGuest(match, 'b'.repeat(32)).hello(ticket(2), { ping: 5 }).say({ ping: 6 }), [opened, ...rest] = host.take()
  assert.deepEqual([opened?.kind, guest.isOver], ['opened', false])
  assert.deepEqual(packets(rest), [{ hello: { protocol: HOSTED, ticket: stampOf(ticket(2)), life: 1, series: 0, news: 0 }, ping: 5 }, { ping: 6 }])
  pages.close()
})
test('only the page that leads knows the word by which a relay that has begun anew lets it go on', () => {
  const { pages, begin } = room({ wordOf: () => token(42) }), host = new FakePage(pages, 1), other = new FakePage(pages, 2), words = (page: FakePage): number => page.take().filter(({ kind }) => kind === 'word').length
  begin()
  host.add('begin')
  host.keep('state-10')
  later(pages, 6000, host, other)
  assert.deepEqual([words(host), words(other)], [1, 0])
  host.say({ kind: 'ends', why: 'goes' })
  later(pages, 200, other)
  assert.equal(words(other), 1)
  pages.close()
})
test('whoever was in a match with others knows none of their tickets by the word of the match', () => {
  const all = [1, 2].map(ticket), word = wordOf(all)
  assert.deepEqual(wordOf([...all].reverse()), word)
  assert.notDeepEqual(wordOf([ticket(1)]), word)
  assert.notDeepEqual(word.map((byte, i) => byte ^ ticket(2)[i]!), ticket(1))
})

test('whoever has no ticket is not heard by the page that plays, and a ticket that is taken back ends his lines', () => {
  const good = [ticket(1), ticket(2)], { pages, match, begin } = room({ hasTicket: (match, ticket) => isOneOf(good)(match, ticket) }), host = new FakePage(pages, 1)
  begin()
  host.take()
  const silent = new FakeGuest(match, '0'.repeat(32)).say({ ping: 1 }), stranger = new FakeGuest(match, '1'.repeat(32)).hello(ticket(9)), nonsense = new FakeGuest(match, '2'.repeat(32))
  nonsense.line.onMessage(new Uint8Array(1000).fill(255))
  assert.deepEqual([silent, stranger, nonsense].map(({ isOver }) => isOver), [true, true, true])
  assert.equal(host.kinds, '')
  const [first, second] = [0, 1].map(lane => new FakeGuest(match, 'a'.repeat(32), lane))
  first!.hello(ticket(1))
  second!.say({ ping: 1 })
  assert.equal(host.kinds, 'opened opened message message', 'of three lines one says it for all')
  const other = new FakeGuest(match, 'b'.repeat(32)).hello(ticket(2))
  second!.hello(ticket(2))
  assert.deepEqual([second!.closed, other.isOver], ['ticket', false], 'nobody is two')
  good.shift()
  match.say(toBytes(toMachine, { kind: 'unseat', match: 'room-1', ticket: ticket(1) }))
  assert.deepEqual([first!.isOver, first!.closed, other.isOver], [true, 'over', false])
  match.say(toBytes(toMachine, { kind: 'again', match: 'room-1', was: ticket(2), ticket: ticket(3) }))
  assert.deepEqual([other.isOver, other.closed], [true, 'elsewhere'])
  pages.close()
})
test('one guest cannot fill the line of whoever plays, however many pages he opens, and is heard again later', () => {
  const { pages, match, begin } = room(), host = new FakePage(pages, 1), many = Array.from({ length: 20 }, (_, i) => new FakeGuest(match, i.toString(16).padStart(32, '0')))
  begin()
  for (const guest of many) guest.hello(ticket(1))
  assert.equal(many.filter(({ isOver }) => !isOver).length, 4)
  host.take()
  const loud = many.at(-1)!, quiet = new FakeGuest(match, 'f'.repeat(32)).hello(ticket(2)), order = { blocks: { first: 0, list: [{ kind: 'order' as const, series: 0, letter: 0, bytes: new Uint8Array(20_000) }] } }
  const brings = (): number => host.take().reduce((sum, what) => sum + (what.kind === 'message' ? what.bytes.length : 0), 0)
  brings()
  for (let times = 0; times < 200; ++times) loud.say(order)
  const atOnce = brings()
  quiet.say({ ping: 1 })
  assert.deepEqual([atOnce > 100_000, atOnce < 300_000, host.kinds], [true, true, 'message'])
  later(pages, 1000, host)
  host.take()
  for (let times = 0; times < 200; ++times) loud.say(order)
  const aSecondLater = brings()
  assert.ok(aSecondLater > 20_000 && aSecondLater <= 80_000, `${aSecondLater}`)
  pages.close()
})

test('a page lays down at the relay what belongs to its match, and no more than that', () => {
  const { pages, match, said, begin } = room(), host = new FakePage(pages, 1)
  begin()
  const piece = (name: string, size: number, pieces = 1): void => { for (let i = 0; i < pieces; ++i) host.say({ kind: 'piece', name, size, at: i * PIECE, bytes: new Uint8Array(PIECE) }) }
  for (let i = 0; i < 50; ++i) {
    piece(`saved-${i}`, 64 * MEGABYTE, 10)
    piece(`any-${i}`, PIECE)
    piece(`state-${i}`, 64 * MEGABYTE, 10)
    host.say({ kind: 'disk', does: 'write', name: `any ${i}`, bytes: new Uint8Array(1000) })
  }
  assert.equal(match.size, 0)
  match.say(toBytes(toMachine, { kind: 'save', match: 'room-1' }))
  for (let i = 0; i < 50; ++i) {
    piece(`saved-${i}`, 8 * MEGABYTE, 10)
    piece(`state-${i}`, 8 * MEGABYTE, 10)
    host.say({ kind: 'disk', does: 'write', name: `state-${100 + i}`, bytes: new Uint8Array(10) })
  }
  assert.ok(match.size <= 20 * PIECE + 80, `${match.size}`)
  assert.equal(match.weight, match.size)
  host.add('begin')
  host.keep('saved-7')
  assert.deepEqual(said, ['7 10'])
  for (let i = 0; i < 12 && !match.isOver; ++i) host.say({ kind: 'disk', does: 'add', name: 'match', bytes: new Uint8Array(8 * MEGABYTE) })
  assert.equal(match.isOver, true)
  pages.close()
})
test('whoever begins to play along again and again does not get all of it each time, and the one that plays can have it sent no oftener either', () => {
  const { pages, match, begin } = room(), host = new FakePage(pages, 1), other = new FakePage(pages, 2, 4)
  begin()
  host.add('begin')
  host.keep('state-10')
  const begins = (seconds: number, does: () => void): number => {
    let count = 0
    for (let i = 0; i < seconds * 10; ++i) {
      later(pages, 100, host, other)
      const begun = other.take().filter(({ kind }) => kind === 'begins').length
      count += begun
      if (begun > 0) does()
    }
    return count
  }
  const ofGuest = begins(60, () => other.say({ kind: 'ends', why: 'fault' }))
  assert.ok(ofGuest >= 3 && ofGuest <= 8, `${ofGuest}`)
  const ofHost = begins(60, () => host.say({ kind: 'disk', does: 'write', name: 'match', bytes: bytes('anew') }))
  assert.ok(ofHost <= 3, `${ofHost}`)
  assert.equal(begins(300, () => {}), 1, 'and when he stays all is well')
  assert.equal(match.second?.token, hexOf(2))
  const honest = new FakePage(pages, 3, 1)
  other.say({ kind: 'ends', why: 'fault' })
  later(pages, 60_000, host, other, honest)
  assert.equal(match.second?.token, hexOf(3), 'somebody else has his turn')
  pages.close()
})
test('a program that ends by a fault again and again begins a little later each time', () => {
  const { pages, begin } = room(), host = new FakePage(pages, 1)
  begin()
  host.add('begin')
  let count = 0
  for (let i = 0; i < 300; ++i) {
    if (host.take().some(({ kind }) => kind === 'starts')) {
      ++count
      host.say({ kind: 'ends', why: 'fault' })
    }
    later(pages, 100, host)
  }
  assert.ok(count >= 6 && count <= 12, `${count}`)
  pages.close()
})

const state = (match: string): FromMachine => ({ kind: 'state', match, seconds: 5, here: 1, isOver: false, back: 0 })
const says = (what: FromMachine): FromPage => ({ kind: 'said', bytes: toBytes(fromMachine, what) })
test('the page that plays one match says nothing into the window of the stream of another one', () => {
  const pages = pagesOf(), machines = new PlayingMachines('', ''), streamed: string[] = []
  machines.onStreamed = match => streamed.push(match)
  machines.letPagesPlay(pages)
  const page = new FakePage(pages, 1)
  machines.begin(setupOf('room-1'), ROOM)
  for (const match of ['other-1', 'room-1']) {
    page.say(says(state(match)))
    page.say(says({ kind: 'ground', match, bytes: bytes('a ground') }))
    page.say(says({ kind: 'second', match, names: [], bytes: bytes('a second') }))
  }
  assert.deepEqual(streamed, ['room-1', 'room-1'])
  machines.close()
})
test('a match that a server should play, and that finds it busy, goes to the computer of no player unasked', () => {
  const pages = pagesOf(), machines = new PlayingMachines('ws://a.invalid', 'key'), page = new FakePage(pages, 1)
  machines.letPagesPlay(pages)
  const [pair] = machines['pairs'], hear = (what: FromMachine): void => pair!.machines[0]!['hear'](toBytes(fromMachine, what))
  hear({ ...state(''), seconds: 0 } as FromMachine)
  assert.equal(machines.freeFor('room', ROOM), 'server')
  assert.equal(machines.begin(setupOf('room-1'), ROOM), true)
  hear({ kind: 'busy', match: 'room-1' })
  assert.deepEqual([page.kinds, machines.stateOf('room-1')?.isFull], ['', true])
  assert.deepEqual(machines.freeFor('room', ROOM), { token: hexOf(1), standsBy: null }, 'the room reads this first')
  machines.close()
})
