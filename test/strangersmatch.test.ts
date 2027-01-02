// What a machine that plays the match for all could send to a page if somebody had changed it and meant ill, or by a fault of its own: the page goes on or asks for everything anew. It never stands still for ever and takes no memory without end.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dice, Invented, WIDE } from '../judge/seen/invented.ts'
import { G, type Player, ProductionEntry, ProductionID, ProductionUpdate } from '../src/engine/all.ts'
import { sayHeard, type Scene } from '../src/guest/heard.ts'
import { Letters } from '../src/guest/letters.ts'
import { GuestLine } from '../src/guest/line.ts'
import { Out } from '../src/guest/out.ts'
import { Own } from '../src/guest/own.ts'
import { toBytes } from '../src/net/bytes.ts'
import type { Transport } from '../src/net/client.ts'
import { downHosted, HostedLine, newsBlock } from '../src/net/hosted.ts'
import { freshGuesses, Writer } from '../src/seen/bits.ts'
import { Guest } from '../src/seen/guest.ts'
import { Viewer } from '../src/seen/host.ts'
import { KIND, NAMED, NOTE } from '../src/seen/kinds.ts'
import { GUESSES, type Heard, keyOf, type Letter, Memory, Parted, sayLetter, WINDOW } from '../src/seen/letter.ts'

const VIEW = { x: 800, y: 800, across: 300, up: 200 }
const empty = (): Letter => ({ number: 0, frame: 1, base: -1, confirmed: [], names: 0, listed: [], cells: new Int32Array(0), facts: new Int32Array(0), events: [], notes: [], took: [0, 0, 0, 0, 0] })
/** As no host writes it. */
function forged(letter: Letter): Uint8Array {
  const writer = new Writer(freshGuesses(GUESSES))
  sayLetter(writer, letter, new Memory(), 0, 12)
  return Uint8Array.of(letter.number & 255, letter.number >> 8, 0, ...writer.end())
}
G.TheTerrainLogic = { getGroundHeight: () => 0 } as never
const scene: Scene = { idOf: name => name, placeOf: () => null, text: number => `text${number}`, weaponOf: () => 0, onSuperweapon() {}, counted() {}, scriptOf: () => 0 }
const heard = (event: Partial<Heard>): Heard => ({ kind: 0, number: 0, things: [], x: 0, y: 0, high: 0, end: null, more: [], serial: -1, ...event })

test('a letter speaks only of cells that the map has', () => {
  const everywhere = Int32Array.from({ length: 2000 }, (_, i) => (i % 2 ? 2 : i / 2))
  new Guest(1000, 1000, 0).read(forged({ ...empty(), cells: everywhere }))
  assert.throws(() => new Guest(1000, 999, 0).read(forged({ ...empty(), cells: everywhere })), Parted)
  assert.throws(() => new Guest(1000, 1000, 0).read(forged({ ...empty(), cells: Int32Array.of(5, 2, 1000, 2) })), Parted)
})

test('what somebody is told of names ends where the words end', () => {
  for (const more of [[0, -4], [1, 1, 97, -4, 0], [0, 0, -4], [5, 0, 0x7fffffff], [-3, 2, 97]]) for (const kind of [KIND.SUB_OBJECTS, KIND.DEBRIS]) {
    const out = new Out()
    sayHeard(heard({ kind, things: [1], more }), out, scene)
    assert.ok(out.length < 1000)
  }
})

test('of his sciences a player has those that stand there, however many there should be', () => {
  G.TheNameKeyGenerator = { nameToKey: (name: string) => name } as never
  G.TheControlBar = { markUIDirty() {} } as never
  const guest = new Guest(1000, 1000, 0), player = { getPlayerIndex: () => 0, m_kindOfPercentProductionChangeList: [], m_sciences: [], m_sciencesDisabled: [], m_sciencesHidden: [], m_upgradesCompleted: {}, m_upgradesInProgress: {}, hasRadar: () => false } as unknown as Player
  for (const words of [[0x7fffffff, 1, 1], [-1, 0x7fffffff, 0], [1], [1, 0, 1, 7, 8]]) {
    guest.notes.set(keyOf({ kind: NOTE.SCIENCES, about: 0, isOfThing: false }), { words: Int32Array.from(words), letter: 0 })
    new Own().update(guest, player)
    assert.deepEqual([player.m_sciences, player.m_sciencesDisabled, player.m_sciencesHidden].map(list => list.length), words.length > 3 ? [1, 0, 1] : [0, 0, 0])
  }
})

test('a page keeps nothing of letters that are long past, also when many were lost', () => {
  const invented = new Invented(7, 60), random = dice(8), viewer = new Viewer(0)
  let guest: Guest | null = null
  for (let n = 0; n < 3000; n++) {
    const world = invented.frame()
    guest ??= new Guest(world.across, WIDE * WIDE, 0)
    viewer.look(world)
    const bytes = viewer.letter(world, VIEW)
    if (random() < 0.1) continue
    guest.read(bytes)
    if (random() < 0.5) viewer.confirm(...guest.confirmation())
  }
  const { memory, got } = guest as unknown as { memory: Memory; got: Set<number> }
  for (const { size } of [memory.guesses, memory.frames, got]) assert.ok(size <= 2 * WINDOW, `${size}`)
})

interface Wire { opened(): void; packet(bytes: Uint8Array): void }
/** A page whose host says what the test says. */
function page(): { hosted: HostedLine; lines: Wire[]; drops: string[]; say(packet: Parameters<typeof toBytes<unknown>>[1]): void } {
  const lines: Wire[] = [], drops: string[] = []
  const hosted = new HostedLine([events => {
    lines.push(events as unknown as Wire)
    return { send() {}, close() {}, repeats: 0 } as unknown as Transport
  }], new Uint8Array(16))
  hosted.onDrop = why => drops.push(why)
  hosted.step(1)
  lines[0]!.opened()
  return { hosted, lines, drops, say: packet => lines.at(-1)!.packet(toBytes(downHosted, packet as never)) }
}
const setup = { kind: 'setup' as const, match: 1, me: 0, steps: 60, letters: 30, settings: '', players: [], across: 4000, wide: 100, high: 100 }

test('who takes back the unit without a number takes back no upgrade', () => {
  const factory: ProductionUpdate = Object.create(ProductionUpdate.prototype), upgrade = Object.assign(new ProductionEntry(), { m_productionID: ProductionID.PRODUCTIONID_INVALID })
  Object.assign(factory, { getObject: () => ({ getControllingPlayer: () => ({ getMoney: () => ({ deposit: () => assert.fail('money for nothing') }) }) }), m_productionQueue: upgrade })
  factory.cancelUnitCreate(ProductionID.PRODUCTIONID_INVALID)
  assert.equal(factory.m_productionQueue, upgrade)
})

test('news that cannot be read, and a map that is larger than any, open the line again and nothing else', () => {
  for (const block of [Uint8Array.of(99), toBytes(newsBlock, { ...setup, wide: 1 << 30 }), toBytes(newsBlock, { ...setup, across: 2 ** 32 - 1 })]) {
    const { hosted, lines, drops, say } = page()
    say({ news: { first: 0, list: [block] } })
    assert.equal(drops.length, 1)
    assert.equal(hosted.setup === null, true)
    for (let now = 2; now < 1000; now += 20) hosted.step(now)
    lines.at(-1)!.opened()
    // It counts as heard, or the same would come for ever.
    say({ news: { first: 1, list: [toBytes(newsBlock, setup)] } })
    assert.equal(hosted.setup?.wide, 100)
  }
})

test('what others write in a match of the machine is as clean as in a room', () => {
  const { hosted, say } = page(), letters = new Letters(0, { across: 400, cells: 100 }, hosted), line = new GuestLine(0, hosted, letters, () => -1, new Map([[1, 'Fred']]))
  const chats = ['well \u202Eplayed', '\u200B \u2066', 'a\u0007b'].map(text => toBytes(newsBlock, { kind: 'chat', slot: 1, name: '', isForAllies: false, text }))
  say({ news: { first: 0, list: chats } })
  line.step(2)
  assert.deepEqual(line.events(), ['well played', 'a b'].map(text => ({ kind: 'chat', slot: 1, name: 'Fred', text })))
})

test('when the machine has died in a pause, or the match has gone back out of one, the page no longer says that it is paused', () => {
  const { hosted, say } = page(), letters = new Letters(0, { across: 400, cells: 100 }, hosted), line = new GuestLine(0, hosted, letters, () => -1, new Map())
  say({ news: { first: 0, list: [toBytes(newsBlock, setup), toBytes(newsBlock, { kind: 'pause', is: true, name: 'Fred', seconds: 180 })] } })
  line.step(2)
  assert.equal(line.stands?.why, 'pause')
  say({ news: { first: 2, list: [toBytes(newsBlock, setup)] } })
  line.step(3)
  assert.equal(line.stands, null)
  assert.deepEqual(line.events().map(({ kind }) => kind), ['held', 'goes on'])
})

// On 1 January 2027 three of 32 players looked at the first frame of a match for 3.3 seconds, and then at the second for as long: they had loaded sooner than others, for whom the machine still waited.
test('whoever has loaded sooner than others keeps the loading screen until the clock of the match goes', () => {
  const { hosted, say } = page(), letters = Object.defineProperty(new Letters(0, { across: 400, cells: 100 }, hosted), 'isReady', { value: true }), line = new GuestLine(0, hosted, letters, () => -1, new Map())
  const waits = (why: 'loading' | 'nobody', first: number): void => {
    say({ news: { first, list: [toBytes(newsBlock, { kind: 'waits', why, name: 'Fred', more: 3, seconds: 100 })] } })
    line.step(first + 2)
  }
  waits('loading', 0)
  assert.equal(line.take(1), null)
  waits('nobody', 1)
  assert.deepEqual(line.take(1), [])
})

test('news from far ahead are not kept', () => {
  const { hosted, say } = page(), list = Array.from({ length: 64 }, () => new Uint8Array(1000))
  for (let n = 1; n < 1000; n++) say({ news: { first: 64 * n, list } })
  assert.ok((hosted as unknown as { news: Map<number, Uint8Array> }).news.size <= 1024)
})

/** Letters as they come over a line, with bits that have turned and pieces that are missing: the page asks for everything anew each time, and is never busy for long. */
test('whatever comes in the place of letters a page goes on', () => {
  const random = dice(Number(process.env['SEED'] ?? 9)), until = performance.now() + 1000 * Number(process.env['SECONDS'] ?? 2), invented = new Invented(5, 100)
  let viewer = new Viewer(0), isFirst = true, longest = 0, anew = 0, read = 0
  const letters = new Letters(0, { across: 1600, cells: WIDE * WIDE }, { confirm: (newest, before) => viewer.confirm(newest, before), again() { anew++; viewer = new Viewer(0); isFirst = true } })
  for (let n = 1; performance.now() < until; n++) {
    const world = invented.frame()
    viewer.look(world)
    let bytes = viewer.letter(world, VIEW)
    const what = random()
    if (what < 0.03) bytes = bytes.map(byte => (random() < 0.01 ? byte ^ 1 << random() * 8 : byte))
    else if (what < 0.04) bytes = bytes.slice(0, random() * bytes.length)
    else if (what < 0.05) bytes = Uint8Array.of(...bytes.subarray(0, random() * bytes.length), ...bytes.subarray(random() * bytes.length))
    else if (what < 0.06) bytes = Uint8Array.from({ length: random() * 1200 }, (_, i) => (i === 2 && random() < 0.5 ? 0 : random() * 256))
    const from = performance.now(), before = isFirst
    isFirst = false
    letters.read({ bytes, at: n * 33, speed: 100, cameAt: n * 33, isFirst: before }, n * 33)
    for (let left = letters.isReady ? letters.due(n * 33, 100) : 0; left > 0; left--) letters.next()
    for (const event of letters.takeEvents()) if (!NAMED.has(event.kind) || letters.guest) sayHeard(event, new Out(), scene)
    for (const cell of letters.takeCells()) assert.ok(cell >= 0 && cell < WIDE * WIDE)
    letters.takeEnded()
    letters.takeTold()
    longest = Math.max(longest, performance.now() - from)
    read++
  }
  assert.ok(anew > 0 && anew < read / 5, `${anew} of ${read}`)
  assert.ok(longest < 1000, `${longest} ms`)
})
