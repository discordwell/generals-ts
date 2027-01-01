// The trial of a host that sends each player only what he can see (docs/seen-only.md), on a world that is invented here: what arrives, over a bad line, and that nothing hidden is in it. judge/seen.ts does the same with whole games.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { otherWorld, Numbers } from '../judge/seen/hidden.ts'
import { freshGuesses, NUMBER, oneOf, Reader, signed, whole, Writer } from '../src/seen/bits.ts'
import { Guest } from '../src/seen/guest.ts'
import { Parted } from '../src/seen/letter.ts'
import { lot, SETTINGS, type View, Viewer } from '../src/seen/host.ts'
import { ahead, F, FIELDS, PLACE, rowOf } from '../src/seen/row.ts'
import { add, FOR, has, M, NOBODY, World } from '../src/seen/world.ts'

function dice(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = Math.imul(state ^ state >>> 15, 0x2c1b3c6d) + 0x9e3779b9 >>> 0
    return (Math.imul(state ^ state >>> 13, 0x297a2d39) >>> 0) / 0x100000000
  }
}

const CELL = 40, WIDE = 40, PLAYERS = 4

/** Four sides, the first two together, walk about, build, hide, get into each other and die. */
class Invented {
  readonly world = new World()
  private readonly random: () => number
  private readonly things: { id: number; x: number; y: number; angle: number; speed: number; owner: number; look: number; isBuilding: boolean; isHidden: boolean; isFront: boolean; health: number; holder: number; conditions: number }[] = []
  private next = 1

  constructor(seed: number, count: number) {
    this.random = dice(seed)
    const { world } = this
    world.cellsWide = world.cellsHigh = WIDE
    world.across = WIDE * CELL
    world.clear = new Uint32Array(2 * WIDE * WIDE)
    world.explored = new Uint32Array(2 * WIDE * WIDE)
    for (let a = 0; a < PLAYERS; a++) for (let b = 0; b < PLAYERS; b++) if (a >> 1 === b >> 1 && (a < 2 || a === b)) add(world.allies, a, b)
    for (let i = 0; i < count; i++) this.make()
  }
  private make(): void {
    const { random } = this, isBuilding = random() < 0.2
    this.things.push({ id: this.next++, x: random() * WIDE * CELL, y: random() * WIDE * CELL, angle: random() * 6.28, speed: isBuilding ? 0 : random() * 2, owner: random() < 0.1 ? NOBODY : Math.floor(random() * PLAYERS), look: Math.floor(random() * 200), isBuilding, isHidden: random() < 0.15, isFront: random() < 0.1, health: 1, holder: 0, conditions: 0 })
    // Two that nobody can tell apart when they come.
    if (random() < 0.1) this.things.push({ ...this.things.at(-1)!, id: this.next++ })
  }
  frame(): World {
    const { world, random } = this
    if (random() < 0.2) this.make()
    for (const thing of this.things) {
      if (random() < 0.03 && !thing.isBuilding) thing.angle += random() - 0.5
      if (random() < 0.02 && !thing.isBuilding) thing.speed = random() < 0.3 ? 0 : random() * 2
      const way = thing.angle + (thing.id % 7 === 0 ? 0.4 : 0)
      thing.x += Math.cos(way) * thing.speed
      thing.y += Math.sin(way) * thing.speed
      if (thing.x < 0 || thing.y < 0 || thing.x >= WIDE * CELL || thing.y >= WIDE * CELL) thing.angle += 2
      if (random() < 0.05) thing.conditions ^= 1 << Math.floor(random() * 30)
      if (random() < 0.05) thing.health -= random() * 0.2
      if (random() < 0.01) thing.isHidden = !thing.isHidden
      if (random() < 0.01 && !thing.isBuilding) thing.holder = thing.holder ? 0 : this.things.find(other => other !== thing && other.owner === thing.owner && !other.holder && !this.things.some(third => third.holder === thing.id))?.id ?? 0
    }
    for (let i = this.things.length - 1; i >= 0; i--) if (this.things[i]!.health <= 0) this.things.splice(i, 1)
    const { things } = this
    for (const thing of things) if (thing.holder && !things.some(({ id }) => id === thing.holder)) thing.holder = 0

    world.frame++
    world.count = things.length
    world.room(things.length, 4 * things.length)
    const clear = world.clear.slice(), explored = world.explored.slice()
    world.clear.fill(0)
    let cells = 0
    things.forEach((thing, i) => {
      const isInside = thing.holder !== 0 && thing.id % 2 === 0
      world.id[i] = thing.id
      world.owner[i] = thing.owner
      world.look[i] = thing.look
      world.seemsLook[i] = thing.isFront ? 201 : thing.look
      world.seemsOwner[i] = thing.isFront ? 3 : thing.owner
      world.marks[i] = (thing.isBuilding ? M.BUILDING : 0) | (thing.isHidden ? M.HIDDEN : 0) | (thing.holder ? isInside ? M.INSIDE : M.RIDES : 0)
      // Planes come from outside the map.
      world.x[i] = thing.x + (thing.id % 11 === 0 ? 0.4 * WIDE * CELL : 0)
      world.y[i] = thing.y - (thing.id % 13 === 0 ? 0.4 * WIDE * CELL : 0)
      world.angle[i] = thing.angle
      world.speed[i] = thing.speed
      world.health[i] = thing.health
      world.task[i] = thing.id
      world.conditions[4 * i] = thing.conditions
      world.seemsConditions[4 * i] = thing.conditions & 0xfffff
      world.drift[i] = thing.id % 7 === 0 ? 0.4 : 0
      world.holder[i] = thing.holder ? things.findIndex(({ id }) => id === thing.holder) : -1
      world.cellsFrom[i] = cells
      const cell = world.cellOf(thing.x, thing.y, CELL)
      if (cell >= 0 && !thing.holder) {
        world.cells[cells++] = cell
        if (thing.isBuilding && cell % WIDE < WIDE - 1) world.cells[cells++] = cell + 1
      }
      if (cell >= 0 && thing.owner !== NOBODY) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const x = cell % WIDE + dx, y = Math.floor(cell / WIDE) + dy
        if (x < 0 || y < 0 || x >= WIDE || y >= WIDE) continue
        for (let player = 0; player < PLAYERS; player++) if (world.isAlly(player, thing.owner)) {
          add(world.clear, y * WIDE + x, player)
          add(world.explored, y * WIDE + x, player)
        }
      }
    })
    world.cellsFrom[things.length] = cells
    world.turned = []
    for (let cell = 0; cell < WIDE * WIDE; cell++) if ([0, 1].some(n => clear[2 * cell + n] !== world.clear[2 * cell + n] || explored[2 * cell + n] !== world.explored[2 * cell + n])) world.turned.push(cell)
    world.facts = Array.from({ length: PLAYERS }, (_, player) => Int32Array.of(1000 + world.frame * (player + 1), player, Math.floor(random() * 3)))
    world.events = Array.from({ length: Math.floor(random() * 4) }, () => {
      const thing = random() < 0.5 ? Math.floor(random() * things.length) : -1, x = random() * WIDE * CELL, y = random() * WIDE * CELL
      return { kind: Math.floor(random() * 3), number: Math.floor(random() * 500), x, y, cell: world.cellOf(x, y, CELL), thing, for: [FOR.PLACE, FOR.THING, FOR.SIDE, FOR.ONE, FOR.ALL][Math.floor(random() * 5)]!, player: Math.floor(random() * PLAYERS) }
    })
    world.see()
    return world
  }
}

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
  assert.ok(late < 0.03 * right, `${late} of ${right} were not there yet`)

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

test('What stood in a lost letter never counts as known, however much later', () => {
  const world = new World(), viewer = new Viewer(0), guest = new Guest(400, 100, 0)
  Object.assign(world, { count: 1, across: 400, cellsWide: 10, cellsHigh: 10, clear: new Uint32Array(200).fill(1), explored: new Uint32Array(200).fill(1), facts: [Int32Array.of(7)] })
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
    'the length of a letter': class extends Viewer {
      override letter(world: World, view: View): Uint8Array {
        const bytes = super.letter(world, view)
        return new Uint8Array(bytes.length + (world.count >> 4))
      }
    },
  }
  for (const [what, Host] of Object.entries(leaks)) assert.ok(partsAt(20, 0, Host) < 600, `${what}: nobody has noticed`)
})
