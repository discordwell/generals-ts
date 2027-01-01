// The trial of a host that sends each player only what he can see (docs/seen-only.md), on a world that is invented here: what arrives, over a bad line, and that nothing hidden is in it. judge/seen.ts does the same with whole games.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { otherWorld, Numbers } from '../judge/seen/hidden.ts'
import { dice, Invented, PLAYERS, WIDE } from '../judge/seen/invented.ts'
import { freshGuesses, NUMBER, oneOf, Reader, signed, whole, Writer } from '../src/seen/bits.ts'
import { Guest } from '../src/seen/guest.ts'
import { FACT, KIND, NAMED, NOTE, textOf, wordsOf } from '../src/seen/kinds.ts'
import { Parted } from '../src/seen/letter.ts'
import { lot, lotOf, SETTINGS, type View, Viewer } from '../src/seen/host.ts'
import { ahead, F, FIELDS, PLACE, rowOf } from '../src/seen/row.ts'
import { takeWorld } from '../src/seen/words.ts'
import { add, FOR, has, M, mayRead, NOBODY, SET, World } from '../src/seen/world.ts'

test('The lists of kinds are the same in Rust', () => {
  const rust = readFileSync(new URL('../rust/seen/src/kinds.rs', import.meta.url), 'utf8')
  for (const [name, list] of Object.entries({ KIND, NOTE, FACT })) {
    const body = rust.match(new RegExp(`pub mod ${name} \\{([^}]*)\\}`))![1]!
    assert.deepEqual(Object.fromEntries([...body.matchAll(/const (\w+): \w+ = (\d+)/g)].map(([, key, value]) => [key, Number(value)])), { ...list })
  }
  const named = [...rust.match(/const NAMED[^=]*= \[([^\]]*)\]/)![1]!.matchAll(/KIND::(\w+)/g)].map(([, key]) => KIND[key as keyof typeof KIND])
  assert.deepEqual(new Set(named), NAMED)
  assert.equal(textOf(wordsOf('a name')), 'a name')
})

const VIEW: View = { x: 800, y: 800, across: 300, up: 200 }
const guestOf = (world: World, player: number): Guest => new Guest(world.across, WIDE * WIDE, player)

test('Numbers come back out of the bits as they went in', () => {
  const random = dice(1), sent = Array.from({ length: 20000 }, () => {
    const size = 2 ** Math.floor(random() * 28)
    return [Math.floor(random() * size), Math.floor((random() - 0.5) * size), Math.floor(random() * random() * 128), Math.floor(random() * 4096)] as const
  })
  const writer = new Writer(freshGuesses(2 * NUMBER + 128))
  for (const [a, b, c, d] of sent) {
    whole(writer, 0, a)
    signed(writer, NUMBER, b)
    oneOf(writer, 2 * NUMBER, 7, c)
    writer.plain(12, d)
  }
  const reader = new Reader(freshGuesses(2 * NUMBER + 128), writer.end())
  assert.throws(() => whole(new Writer(freshGuesses(NUMBER)), 0, -1), RangeError)
  for (const [a, b, c, d] of sent) assert.deepEqual([whole(reader, 0, 0), signed(reader, NUMBER, 0), oneOf(reader, 2 * NUMBER, 7, 0), reader.plain(12)], [a, b, c, d])
})

test('Who sees a thing is the same for all at once and one by one', () => {
  const invented = new Invented(2, 150)
  for (let n = 0; n < 200; n++) {
    const world = invented.frame()
    for (let i = 0; i < world.count; i++) for (let player = 0; player < PLAYERS; player++) assert.equal(has(world.seenBy, i, player), world.isSeen(i, player))
  }
})

test('Over a line that loses and overtakes, a player has what he sees and nothing else', () => {
  const invented = new Invented(3, 150), random = dice(4), viewer = new Viewer(0)
  let guest: Guest | null = null, right = 0, late = 0
  const steady = new Viewer(0)
  let other: Guest | null = null
  let letters: { at: number; bytes: Uint8Array }[] = [], answers: { at: number; said: [number, boolean[]] }[] = []
  for (let n = 0; n < 1500; n++) {
    const world = invented.frame()
    guest ??= guestOf(world, 0)
    other ??= guestOf(world, 0)
    steady.look(world)
    other.read(steady.letter(world, VIEW))
    steady.confirm(...other.confirmation())
    // Somebody whose page was closed, or whose line was dead for too long, comes back.
    if (n === 700) {
      viewer.again()
      guest = guestOf(world, 0)
      letters = []
      answers = []
    }
    viewer.look(world)
    const bytes = viewer.letter(world, VIEW)
    assert.ok(bytes.length <= 2400)
    if (random() > 0.05) letters.push({ at: n + 1 + Math.floor(random() * 4), bytes })
    for (const letter of letters.filter(({ at }) => at === n)) {
      guest.read(letter.bytes)
      if (random() > 0.05) answers.push({ at: n + 2, said: guest.confirmation() })
    }
    for (const { said } of answers.filter(({ at }) => at === n)) viewer.confirm(...said)
    const own = new Int32Array(FIELDS), told = new Set([...guest.shown.values()].map(({ row }) => `${row[F.LOOK]} ${row[F.OWNER]}`))
    for (let i = 0; i < world.count; i++) if (world.isSeen(i, 0)) {
      rowOf(world, i, 0, 0, own)
      if (told.has(`${own[F.LOOK]} ${own[F.OWNER]}`)) right++
      else late++
    }
  }
  assert.ok(late < 0.035 * right, `${late} of ${right} were not there yet`)

  // The line gets well, and the world stands still.
  const world = invented.world
  world.events = []
  for (let n = 0; n < 60; n++) {
    world.frame++
    world.speed.fill(0)
    world.turned = []
    viewer.look(world)
    guest!.read(viewer.letter(world, VIEW))
    viewer.confirm(...guest!.confirmation())
  }
  const row = new Int32Array(FIELDS), left = new Set(guest!.shown.values())
  for (let i = 0; i < world.count; i++) if (world.isSeen(i, 0)) {
    rowOf(world, i, 0, 0, row)
    const shown = [...left].find(shown => shown.row[F.LOOK] === row[F.LOOK] && shown.row[F.OWNER] === row[F.OWNER] && Math.abs(ahead(shown.row, world.frame - shown.frame, 0) - row[F.X]!) <= 8 * PLACE && Math.abs(ahead(shown.row, world.frame - shown.frame, 1) - row[F.Y]!) <= 8 * PLACE && shown.row[F.C0] === row[F.C0])
    assert.ok(shown, `the thing in row ${i} is not there`)
    left.delete(shown)
  }
  const remembered = (guest: Guest): string[] => [...guest.shown.values()].filter(({ row }) => row[F.MARKS]! & M.BUILDING).map(({ row }) => `${row[F.LOOK]} ${row[F.X]} ${row[F.Y]}`).sort()
  assert.deepEqual(remembered(guest!), remembered(other!), 'whoever came back remembers something else')
  for (const { row } of left) assert.ok(row[F.MARKS]! & M.BUILDING, 'something is shown that is neither seen nor a building from before')
  for (let cell = 0; cell < WIDE * WIDE; cell++) assert.equal(guest!.cells[cell], has(world.clear, cell, 0) ? 2 : has(world.explored, cell, 0) ? 1 : 0)
  assert.deepEqual(guest!.facts, world.facts[0])
})

test('Over a bad line notes come to be as they are, and what must not get lost comes once', () => {
  const invented = new Invented(8, 120), random = dice(9), viewer = new Viewer(1), heard: string[] = [], due: string[] = []
  let letters: { at: number; bytes: Uint8Array }[] = [], guest: Guest | null = null
  const steady = new Viewer(1), other = guestOf(invented.frame(), 1), sure = (guest: Guest, bytes: Uint8Array, to: string[]): void => {
    for (const { kind, number, serial, more } of guest.read(bytes)?.events ?? []) if (serial >= 0) to.push(`${serial} ${kind} ${NAMED.has(kind) ? guest.text(number) : number} ${more.join()}`)
  }
  for (let n = 0; n < 900; n++) {
    const isOver = n >= 800, world = isOver ? invented.world : invented.frame()
    if (isOver) {
      world.frame++
      world.turned = []
      world.events = []
    }
    guest ??= guestOf(world, 1)
    steady.look(world)
    sure(other, steady.letter(world, VIEW), due)
    steady.confirm(...other.confirmation())
    viewer.look(world)
    const bytes = viewer.letter(world, VIEW)
    if (isOver || random() > 0.15) letters.push({ at: n + 1 + (isOver ? 0 : Math.floor(random() * 6)), bytes })
    for (const letter of letters.filter(({ at }) => at === n)) sure(guest, letter.bytes, heard)
    letters = letters.filter(({ at }) => at > n)
    if (isOver || random() > 0.2) viewer.confirm(...guest.confirmation())
  }
  assert.ok(due.length > 100)
  assert.deepEqual(heard.sort(), due.sort())
  const { world } = invented, his = world.notes.filter(note => mayRead(world, note, 1)), key = (kind: number, words: ArrayLike<number>, count: number): string => `${kind}: ${Array.from(words).slice(0, count).join()}`
  const notesOf = ({ notes }: Guest): string[] => [...notes].flatMap(([at, { words }]) => words && at >> 17 !== NOTE.NAME ? [key(at >> 17, words, at >> 17 === 0 ? 4 : 99)] : []).sort()
  const has = notesOf(guest!), rest = has.filter(text => !text.startsWith('1:'))
  for (const note of his.filter(({ kind }) => kind !== 1).map(({ kind, words }) => key(kind, words, 99))) {
    assert.ok(rest.includes(note), `he has no ${note}`)
    rest.splice(rest.indexOf(note), 1)
  }
  // Left is what he remembers of buildings that he does not see now: as somebody has it over a line that loses nothing.
  assert.ok(rest.length > 0 && rest.every(text => text.startsWith(`${NOTE.BOXES}:`) || text.startsWith(`${NOTE.SEEMS}:`)), rest.join('; '))
  assert.deepEqual(has.filter(text => !text.startsWith('1:')), notesOf(other).filter(text => !text.startsWith('1:')))
})

test('What stood in a lost letter never counts as known, however much later', () => {
  const world = new World(), viewer = new Viewer(0), guest = new Guest(400, 100, 0)
  Object.assign(world, { count: 1, across: 400, cellsWide: 10, cellsHigh: 10, clear: new Uint32Array(400).fill(1), explored: new Uint32Array(400).fill(1), facts: [Int32Array.of(7)] })
  add(world.allies, 0, 0)
  world.room(1, 0)
  for (let n = 0; n < 150; n++) {
    world.frame++
    // It is hit, and healed again before the host knows that the letter about it is lost.
    world.health[0] = n >= 10 && n < 15 ? 0.5 : n < 100 ? 1 : 0.25
    world.see()
    viewer.look(world)
    const bytes = viewer.letter(world, { x: 0, y: 0, across: 300, up: 200 })
    if (n === 10) continue
    guest.read(bytes)
    viewer.confirm(...guest.confirmation())
  }
  assert.equal([...guest.shown.values()][0]!.row[F.HEALTH], Math.ceil(0.25 * 255))
})

/** One building and so many who walk about, in front of somebody who looks on. All of it is in sight as long as nobody says otherwise. */
function crowd(count: number): World {
  const world = new World()
  Object.assign(world, { count: count + 1, across: 4000, cellsWide: 10, cellsHigh: 10, clear: new Uint32Array(SET * 100), explored: new Uint32Array(SET * 100), facts: [Int32Array.of(7)] })
  add(world.allies, 0, 0)
  world.room(count + 1, count + 1)
  for (let i = 0; i <= count; i++) Object.assign(world, { count: count + 1 }), world.id[i] = i + 1, world.x[i] = 200 + i * 7 % 3600, world.y[i] = 200 + i * 13 % 3600, world.health[i] = 1, world.holder[i] = -1, world.owner[i] = world.seemsOwner[i] = 1, world.cellsFrom[i + 1] = i + 1, world.cells[i] = 11
  world.marks[0] = M.BUILDING
  world.x[0] = world.y[0] = 600
  for (let cell = 0; cell < 100; cell++) for (const cells of [world.clear, world.explored]) add(cells, cell, 0)
  return world
}
const NEAR: View = { x: 1800, y: 1800, across: 300, up: 200 }

// A watcher of sixty-four was told of a superweapon that stood for two minutes that its building had just been begun.
test('That a building is finished is told within seconds, however many move', () => {
  const world = crowd(1500), viewer = new Viewer(0), guest = new Guest(world.across, 100, 0), random = dice(5)
  for (let n = 0; n < 650; n++) {
    world.frame++
    world.built[0] = n < 50 ? 0 : 101
    for (let i = 1; i < world.count; i++) world.x[i] = 200 + random() * 3600
    world.see()
    viewer.look(world)
    guest.read(viewer.letter(world, NEAR))
    viewer.confirm(...guest.confirmation())
  }
  assert.equal([...guest.shown.values()].find(({ row }) => row[F.MARKS]! & M.BUILDING)!.row[F.BUILT], 101)
})

// In a war of sixty-four more shells come and go than a letter has room for, and whoever watched saw the units before his eyes where they had been minutes ago.
test('Whoever is in his view is told of at once, however much that is new comes and goes elsewhere, and what stays there is told within seconds', () => {
  const MANY = 1200, world = crowd(MANY), viewer = new Viewer(0), guest = new Guest(world.across, 100, 0)
  Object.assign(world, { x: world.x.map((x, i) => (i === 1 ? 1800 : 2700 + x / 4)) })
  world.y[1] = 1800
  for (let n = 0; n < 400; n++) {
    world.frame++
    world.health[1] = n % 20 < 10 ? 1 : 0.5
    for (let i = 2; i < world.count; i++) {
      const isShot = i < 1000
      world.marks[i] = isShot ? M.SHOT : 0
      // A shell flies for a third of a second. The others come one after the other and stay.
      world.id[i] = isShot ? 10_000 + i + MANY * Math.floor((n + i % 10) / 10) : i
    }
    world.see()
    viewer.look(world)
    guest.read(viewer.letter(world, NEAR))
    viewer.confirm(...guest.confirmation())
    const his = [...guest.shown.values()].find(({ row }) => row[F.X] === 1800 * PLACE && row[F.Y] === 1800 * PLACE)
    if (n > 5) assert.equal(his!.row[F.HEALTH], Math.ceil(world.health[1]! * 32), `frame ${n}`)
  }
  assert.equal([...guest.shown.values()].filter(({ row }) => !(row[F.MARKS]! & M.SHOT)).length, world.count - 998)
})

// His page showed a pile of supplies empty as soon as he looked away, and full when he had loaded his page again.
test('What he has seen of a pile of supplies stays so when he looks away, also when no letter had room for it then, and when his letters begin anew', () => {
  for (const isCrowded of [false, true]) {
    const world = crowd(isCrowded ? 800 : 0), viewer = new Viewer(0)
    let guest = new Guest(world.across, 100, 0)
    const boxes = (): number | undefined => [...guest.notes].find(([key, { words }]) => Math.floor(key / 0x20000) === NOTE.BOXES && words)?.[1].words?.[0]
    for (let n = 0; n < 200; n++) {
      world.frame++
      // For two frames he sees it, with 40 and then 37 boxes. Then only others go on, where nobody of his is.
      const isSeen = n === 10 || n === 11, all = isSeen ? world.count : 1
      world.turned = [11]
      for (const cells of [world.clear]) cells[SET * 11] = isSeen ? 1 : 0
      if (!isSeen && n < 10) world.explored[SET * 11] = 0
      world.notes = Array.from({ length: all }, (_, i) => ({ kind: i === 0 ? NOTE.BOXES : NOTE.SEEMS, about: i, isOfThing: true, for: FOR.THING, player: NOBODY, words: i === 0 ? Int32Array.of(n < 11 ? 40 : n < 12 ? 37 : 3) : new Int32Array(11).fill(i * 7919), things: [], names: [] }))
      world.see()
      viewer.look(world)
      if (n === 150) {
        viewer.again()
        guest = new Guest(world.across, 100, 0)
      }
      guest.read(viewer.letter(world, NEAR))
      viewer.confirm(...guest.confirmation())
      if (n === 149 || n === 199) assert.equal(boxes(), 37, `frame ${n}, ${isCrowded ? 'many' : 'nobody'} beside it`)
    }
  }
})

test('Letters that overtake many others, or wait for a page that loads its map, still fit to what both sides have', () => {
  for (const [seed, silent, late, answers] of [[1, 145, 20, 10], [2, 0, 20, 4], [3, 0, 30, 1]] as const) {
    const invented = new Invented(seed, 60), random = dice(seed + 7), viewer = new Viewer(0)
    let guest: Guest | null = null, coming: { at: number; bytes: Uint8Array }[] = [], said: { at: number; what: [number, boolean[]] }[] = []
    for (let n = 0; n < 900; n++) {
      const world = invented.frame()
      guest ??= guestOf(world, 0)
      viewer.look(world)
      coming.push({ at: Math.max(silent, n + 1 + Math.floor(random() * late)), bytes: viewer.letter(world, VIEW) })
      for (const { bytes } of coming.filter(({ at }) => at <= n)) {
        guest.read(bytes)
        said.push({ at: n + answers, what: guest.confirmation() })
      }
      coming = coming.filter(({ at }) => at > n)
      for (const { what } of said.filter(({ at }) => at <= n)) viewer.confirm(...what)
      said = said.filter(({ at }) => at > n)
    }
  }
})

test('More houses than a letter has room for are all told, though he sees them for one frame alone', () => {
  const count = 700, world = new World(), viewer = new Viewer(0), guest = new Guest(4000, 10000, 0)
  Object.assign(world, { count, across: 4000, cellsWide: 100, cellsHigh: 100, clear: new Uint32Array(SET * 10000), explored: new Uint32Array(SET * 10000), facts: [Int32Array.of(7)] })
  add(world.allies, 0, 0)
  world.room(count, count)
  for (let i = 0; i < count; i++) {
    world.id[i] = i + 1
    world.owner[i] = 1
    world.marks[i] = M.BUILDING | M.ALWAYS
    world.x[i] = i * 5
    world.y[i] = (i * 37) % 4000
    world.cells[i] = i
    world.cellsFrom[i + 1] = i + 1
  }
  for (let n = 0; n < 60; n++) {
    world.frame++
    if (n === 1) for (let i = 0; i < count; i++) world.marks[i] = M.BUILDING
    world.see()
    viewer.look(world)
    guest.read(viewer.letter(world, { x: 500, y: 500, across: 300, up: 200 }))
    viewer.confirm(...guest.confirmation())
  }
  assert.equal(guest.shown.size, count)
})

test('Spoilt letters end in an error and keep nobody busy', () => {
  const invented = new Invented(5, 100), random = dice(6), viewer = new Viewer(0), world = invented.frame()
  viewer.look(world)
  const bytes = viewer.letter(world, VIEW), from = performance.now()
  for (let n = 0; n < 2000; n++) {
    const spoilt = n % 2 ? bytes.map((byte, i) => i > 2 && random() < 0.02 ? random() * 256 : byte) : Uint8Array.from({ length: 200 }, (_, i) => i === 2 ? 0 : random() * 256)
    if (Buffer.compare(spoilt, bytes)) try { guestOf(world, 0).read(spoilt) } catch (error) { assert.ok(error instanceof Parted || error instanceof RangeError, String(error)) }
  }
  assert.ok(performance.now() - from < 20000)
})

test('The letters in rust/seen/tests/letters.bin, which the host in Rust writes too, are those of this host', () => {
  const bytes = readFileSync(new URL('../rust/seen/tests/letters.bin', import.meta.url)), long = bytes.readUInt32LE(0), words = new Int32Array(bytes.buffer.slice(bytes.byteOffset + 4, bytes.byteOffset + 4 + long))
  const world = new World(), viewers = [0, 2].map(player => new Viewer(player, { ...SETTINGS, lot: lotOf(12345) }))
  let at = 0, next = 4 + long
  while (at < words.length) {
    at = takeWorld(world, words, at)
    for (const viewer of viewers) {
      const newest = words[at]!, before = Array.from({ length: 64 }, (_, i) => (words[at + 1 + (i >> 5)]! >>> (i & 31) & 1) !== 0)
      at += 3
      viewer.confirm(newest, before)
      viewer.look(world)
      const length = bytes.readUInt32LE(next)
      assert.ok(Buffer.compare(viewer.letter(world, VIEW), bytes.subarray(next + 4, next + 4 + length)) === 0, `frame ${world.frame}: another letter. If it is meant so: node judge/seenrust.ts --things 12 --frames 40 --keep rust/seen/tests/letters.bin`)
      next += 4 + length
    }
  }
  assert.equal(next, bytes.length)
})

/** Two hosts, two worlds, the same for this player: when do their letters part? */
function partsAt(seed: number, player: number, Host: typeof Viewer, frames = 600): number {
  const invented = new Invented(seed, 150), random = dice(seed + 100), numbers = new Numbers(random)
  const one = new Host(player), two = new Host(player, { ...SETTINGS, lot: id => lot(numbers.original(id)) })
  for (let n = 0; n < frames; n++) {
    const world = invented.frame(), other = otherWorld(world, player, i => world.isSeen(i, player), numbers, random)
    one.look(world)
    two.look(other)
    const a = one.letter(world, VIEW), b = two.letter(other, VIEW)
    if (Buffer.compare(a, b) !== 0) return n
    if (n % 3 === 0) for (const host of [one, two]) host.confirm(n - 2, new Array<boolean>(64).fill(true))
  }
  return Infinity
}

test('The letters are the same to the last bit, whatever happens where a player sees nothing', () => {
  for (const player of [0, 2]) for (let seed = 10; seed < 14; seed++) assert.equal(partsAt(seed, player, Viewer), Infinity)
})

test('Each way to let something out is found', () => {
  const tamper = (change: (world: World, player: number) => void): typeof Viewer => class extends Viewer {
    override look(world: World): void {
      change(world, this.player)
      super.look(world)
    }
  }
  const leaks: Record<string, typeof Viewer> = {
    'numbers of things': tamper(world => { for (let i = 0; i < world.count; i++) world.seemsLook[i] = world.id[i]! & 0xfff }),
    'how many there are': tamper((world, player) => { world.facts = world.facts.map((facts, i) => i === player ? Int32Array.of(...facts, world.count) : facts) }),
    'what hides': tamper((world, player) => { for (let i = 0; i < world.count; i++) if (world.marks[i]! & M.HIDDEN && world.isLit(i, player)) add(world.seenBy, i, player) }),
    'what is inside': tamper((world, player) => { for (let i = 0; i < world.count; i++) if (world.marks[i]! & M.INSIDE && world.isSeen(world.holder[i]!, player)) add(world.seenBy, i, player) }),
    'who hides in a house': tamper(world => { world.seemsConditions = world.conditions }),
    'what stands behind a front': tamper(world => { world.seemsLook = world.look }),
    'the order of the rows': tamper((world, player) => { for (let i = 0, n = 0; i < world.count; i++) if (world.isSeen(i, player)) world.level[i] = n++ & 3 }),
    'what is heard in the dark': tamper(world => { for (const event of world.events) event.for = FOR.ALL }),
    'the exact health of an enemy': tamper((world, player) => { for (let i = 0; i < world.count; i++) if (!world.isAlly(player, world.owner[i]!)) world.built[i] = world.health[i]! * 255 }),
    'what an ally is doing': tamper((world, player) => { for (let i = 0; i < world.count; i++) if (world.isAlly(player, world.owner[i]!)) world.built[i] = world.task[i]! & 0xff }),
    'the notes of others': tamper(world => { for (const note of world.notes) if (note.for === FOR.ONE) note.for = FOR.THING }),
    'notes about what he does not see': tamper((world, player) => { for (const note of world.notes) if (note.for === FOR.THING && !has(world.seenBy, note.about, player)) Object.assign(note, { isOfThing: false, kind: 15 }) }),
    'where a shot ends in the dark': tamper(world => { for (const event of world.events) if (event.end) event.more = event.end.map(Math.round) }),
    'the length of a letter': class extends Viewer {
      override letter(world: World, view: View): Uint8Array {
        const bytes = super.letter(world, view)
        return new Uint8Array(bytes.length + (world.count >> 4))
      }
    },
  }
  for (const [what, Host] of Object.entries(leaks)) assert.ok(partsAt(20, 0, Host) < 600, `${what}: nobody has noticed`)
})
