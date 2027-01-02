import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fromBytes, toBytes } from '../src/net/bytes.ts'
import type { Connect, TransportEvents } from '../src/net/client.ts'
import { MOST as MOST_OF_SETS } from '../src/engine/changes.ts'
import { downHosted, HOSTED, HostedLine, newsBlock, upHosted, type DownHosted, type News } from '../src/net/hosted.ts'
import { GOES_OVER } from '../src/net/runs.ts'

const hex = (bytes: Uint8Array): string => Buffer.from(bytes).toString('hex')
const text = (word: string): Uint8Array => new TextEncoder().encode(word)

/** The Rust side reads the same lines and has to write the same bytes again: rust/host/src/form.rs. */
test('a page and the host write the same bytes', () => {
  const ticket = Uint8Array.from({ length: 16 }, (_, i) => i * 7)
  const before = Uint8Array.of(0xff, 1, 0, 0, 0, 0, 0, 0x80)
  const numbers = { unitsBuilt: 1, unitsLost: 2, unitsDestroyed: 3, buildingsBuilt: 4, buildingsLost: 5, buildingsDestroyed: 6, earned: 70000, seconds: 900 }
  const player = { slot: 1, index: 3, name: 'Ännë', isComputer: false, side: 4, color: 2, start: 0, team: 1 }
  const lines = [
    ['up', toBytes(upHosted, { hello: { protocol: HOSTED, ticket, life: 0x89abcdef, series: 2, news: 300 }, ping: 5 })],
    ['up', toBytes(upHosted, {
      letters: { series: 1, newest: 70000, before, held: 12 }, news: 4, view: { x: 2000, y: 3, across: 400, up: 300 }, again: 1,
      blocks: { first: 9, list: [{ kind: 'order', series: 1, letter: 69999, bytes: text('abc') }, { kind: 'chat', isForAllies: true, text: 'grüße' }, { kind: 'pause', is: true }, { kind: 'leave' }, { kind: 'without', slot: 3 }] },
    })],
    ['setup', toBytes(newsBlock, { kind: 'setup', match: 2, me: 1, steps: 60, letters: 30, settings: 'US=1;S=X:;', players: [player], across: 4000, wide: 100, high: 90 })],
    ['seat', toBytes(newsBlock, { kind: 'seat', slot: 3, is: 'computer' })],
    ['chat', toBytes(newsBlock, { kind: 'chat', slot: 255, name: 'Zoë', isForAllies: false, text: 'ok' })],
    ['pause', toBytes(newsBlock, { kind: 'pause', is: true, name: 'Ännë', seconds: 180 })],
    ['over', toBytes(newsBlock, { kind: 'over', seconds: 900, scores: [{ slot: 1, hasWon: true, ...numbers }] })],
    ['down', toBytes(downHosted, { letter: { series: 1, at: 123456, speed: 98, bytes: text('letter') }, heard: 7, news: { first: 2, list: [text('a'), text('bc')] }, pong: { id: 5, held: 3 } })],
    ['down', toBytes(downHosted, { closed: 'later' })],
    ['waits', toBytes(newsBlock, { kind: 'waits', why: 'loading', name: 'Ännë', more: 3, seconds: 72 })],
    ['name', toBytes(newsBlock, { kind: 'name', slot: 3, name: 'Player 4' })],
    ['score', toBytes(newsBlock, { kind: 'score', score: { slot: 1, hasWon: false, ...numbers } })],
    ['down', toBytes(downHosted, { anew: true })],
    ['away', toBytes(newsBlock, { kind: 'away', all: [{ slot: 3, isHere: true, seconds: 28, votes: 1 }, { slot: 63, isHere: false, seconds: 300, votes: 0 }], others: 5 })],
    ['seat', toBytes(newsBlock, { kind: 'seat', slot: 3, is: 'stands' })],
    ['seat', toBytes(newsBlock, { kind: 'seat', slot: 3, is: 'allies' })],
  ] as const
  assert.equal(lines.map(([kind, bytes]) => `${kind} ${hex(bytes)}\n`).join(''), readFileSync(new URL('../rust/host/src/forms.txt', import.meta.url), 'utf8'))
})

/** A line to an invented host: what goes there, and a way to answer. */
/** `count`: addresses at which there may be a machine: two with two relays, and one in the download. */
function trial(count = 2): { line: HostedLine; sent: () => ReturnType<typeof fromBytes<any>>[]; answer: (packet: DownHosted) => void; open: () => void; breakOff: () => void; ways: number[] } {
  const packets: Uint8Array[] = [], ways: number[] = []
  let events: TransportEvents
  const way = (number: number): Connect => now => {
    events = now
    ways.push(number)
    return { most: 0x4000, repeats: 2, send: bytes => packets.push(bytes), close() {} }
  }
  const line = new HostedLine([way(0), way(1)].slice(0, count), new Uint8Array(16))
  return { line, ways, sent: () => packets.splice(0).map(bytes => fromBytes(upHosted, bytes)), answer: packet => events.packet(toBytes(downHosted, packet)), open: () => events.opened(), breakOff: () => events.closed() }
}

test('news come once and in order, an order goes until it is heard, and letters of an older series are not read', () => {
  const { line, sent, answer, open } = trial()
  const pause = (is: boolean): Uint8Array => toBytes(newsBlock, { kind: 'pause', is, name: '', seconds: 0 } satisfies News)
  line.step(1000)
  open()
  assert.ok(sent()[0].hello)
  answer({ news: { first: 1, list: [pause(false)] } })
  assert.deepEqual(line.takeNews(), [])
  answer({ news: { first: 0, list: [pause(true), pause(false)] }, letter: { series: 1, at: 10, speed: 100, bytes: text('a') } })
  assert.deepEqual(line.takeNews().map(news => news.kind === 'pause' && news.is), [true, false])
  answer({ letter: { series: 1, at: 20, speed: 100, bytes: text('b') } })
  answer({ letter: { series: 0, at: 20, speed: 100, bytes: text('old') } })
  assert.deepEqual(line.letters().map(({ isFirst, at }) => [isFirst, at]), [[true, 10], [false, 20]])

  sent()
  assert.equal(line.order(5, text('go')), 0)
  assert.equal(sent().length, 2, 'over two of the three lines')
  line.step(1050)
  assert.ok(sent().every(({ blocks }) => !blocks))
  line.step(1400)
  assert.equal(sent()[0].blocks.list.length, 1, 'nobody has said that it is there')
  answer({ heard: 1 })
  line.step(2000)
  line.confirm(5, [true, false, true])
  line.step(2100)
  const last = sent().at(-1)
  assert.equal(last.blocks, undefined)
  assert.equal(line.heard, 1)
  assert.deepEqual([last.news, last.letters.newest, last.letters.before[0]], [2, 5, 0b101])
})

test('a page hears of a match with the largest balance set that there can be', () => {
  const { line, answer, open } = trial()
  line.step(1000)
  open()
  const settings = `US=1;S=X:B1*a*1|${'x'.repeat(MOST_OF_SETS.list)}:;`, players = Array.from({ length: 64 }, (_, slot) => ({ slot, index: slot, name: 'Ä'.repeat(60), isComputer: false, side: 4, color: 2, start: 0, team: 1 }))
  answer({ news: { first: 0, list: [toBytes(newsBlock, { kind: 'setup', match: 1, me: 0, steps: 60, letters: 30, settings, players, across: 4000, wide: 100, high: 90 })] } })
  assert.equal(line.setup?.settings, settings)
})

test('a page whose host is gone goes to the next one and says what it has', () => {
  const { line, sent, answer, open, breakOff, ways } = trial()
  line.step(1000)
  open()
  answer({ news: { first: 0, list: [toBytes(newsBlock, { kind: 'pause', is: true, name: '', seconds: 0 })] }, letter: { series: 3, at: 0, speed: 100, bytes: text('a') } })
  sent()
  breakOff()
  line.order(1, text('go'))
  line.step(1100)
  line.step(1300)
  open()
  const [first] = sent()
  assert.deepEqual(ways, [0, 1])
  assert.deepEqual([first.hello.series, first.hello.news, first.blocks.first], [4, 1, 0])
  // It waits for its turn, and the page comes again.
  answer({ closed: 'later' })
  for (let now = 1400; now < 2500; now += 30) line.step(now)
  assert.deepEqual(ways, [0, 1, 0])
  assert.equal(line.closed, null)
  // Silence counts as gone, too.
  open()
  answer({ heard: 1 })
  for (let now = 2500; now < 5600; now += 30) line.step(now)
  assert.equal(ways.length, 4)
  answer({ closed: 'elsewhere' })
  assert.equal(line.closed, 'elsewhere')
})

test('a page whose host is gone knows it, and one that was only busy itself does not think so', () => {
  const { line, answer, open } = trial()
  const pass = (from: number, to: number, each: number): void => { for (let now = from; now <= to; now += each) line.step(now) }
  line.step(1000)
  open()
  answer({ heard: 0 })
  pass(1030, 2000, 30)
  answer({ heard: 0 })
  assert.equal(line.isLost, false)
  line.step(4000)
  assert.equal(line.isLost, false)
  answer({ heard: 0 })
  pass(4030, 5400, 30)
  assert.equal(line.isLost, false)
  pass(5430, 5700, 30)
  assert.equal(line.isLost, true)
  answer({ heard: 0 })
  assert.equal(line.isLost, false)
})
test('a page whose match goes over to one machine does not give its line up while that one waits for the others', () => {
  for (const isUnderWay of [false, true]) {
    const { line, answer, open, breakOff } = trial(1), drops: string[] = []
    if (isUnderWay) line.waitsForFirst = 2 * GOES_OVER.opens
    // 300 ms there and back: the line itself takes a second and a half, the relay waits two at most for the lines of all, and then the first word is on its way.
    for (let now = 1000; now < 2500; now += 20) line.step(now)
    open()
    for (let now = 2500; now < 4300; now += 20) line.step(now)
    assert.equal(line['turn'], isUnderWay ? 1 : 2)
    if (!isUnderWay) continue
    answer({ news: { first: 0, list: [toBytes(newsBlock, { kind: 'setup', match: 1, me: 1, steps: 60, letters: 30, settings: '', players: [], across: 1, wide: 1, high: 1 })] } })
    line.onDrop = why => drops.push(why)
    for (let now = 4300; now < 7100; now += 20) line.step(now)
    assert.deepEqual(drops, ['nothing has come for too long'], 'once it has answered it is missed as soon as any other')
    breakOff()
  }
})
test('when another program has the match behind the same line the page says once more who it is, and gives again what nobody has confirmed', () => {
  const { line, sent, answer, open, ways } = trial()
  line.step(0)
  open()
  answer({ letter: { series: 4, at: 1, speed: 100, bytes: text('a') }, heard: 0 })
  line.order(3, text('go'))
  line.step(1000)
  sent()
  answer({ anew: true })
  const [packet] = sent()
  assert.deepEqual([packet.hello?.series, packet.blocks?.list.length, packet.blocks?.first], [5, 1, 0])
  answer({ letter: { series: 5, at: 2, speed: 100, bytes: text('b') }, heard: 1 })
  line.step(1100)
  assert.equal(sent().some(({ hello }) => hello), false)
  assert.equal(ways.length, 1, 'over the line that it has')
})
