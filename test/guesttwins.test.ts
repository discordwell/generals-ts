// What a guest's page makes of the letters for its twins (src/guest/twins.ts), without the game's files.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G, type Object as Thing, type ThingTemplate } from '../src/engine/all.ts'
import { Letters } from '../src/guest/letters.ts'
import { Lists } from '../src/guest/lists.ts'
import { LetterTwins } from '../src/guest/twins.ts'
import { NOTE } from '../src/seen/kinds.ts'
import { SETTINGS, Viewer } from '../src/seen/host.ts'
import { add, FOR, SET, World } from '../src/seen/world.ts'

const CELLS = 100, LOOK = 3

/** A page's twins over the letters of a host, and a game of which there are only numbers. `frame` runs once for each letter. */
function stage(count: number): { world: World; twins: LetterTwins; thing(id: number): Thing & { madeBy: number | null }; frame(): void } {
  const things = new Map<number, Thing & { madeBy: number | null }>()
  const thing = (id: number): Thing & { madeBy: number | null } => {
    const it = things.get(id) ?? { madeBy: null, getID: () => id, setProducer(this: { madeBy: number | null }, by: Thing | null) { this.madeBy = by?.getID() ?? null }, getAI: () => null, isKindOf: () => false, getControllingPlayer: () => null } as unknown as Thing & { madeBy: number | null }
    things.set(id, it)
    return it
  }
  const player = { getPlayerIndex: () => 0, getDefaultTeam: () => ({ getID: () => 1, getPrototype: () => ({ getID: () => 1 }) }) }
  const template = { isKindOf: () => false, getBehaviorModuleInfo: () => null } as unknown as ThingTemplate
  Object.assign(G, {
    TheGameLogic: { getFrame: () => 0, m_objVector: [null], getFirstObject: () => null, findObjectByID: (id: number) => (id > 0 ? thing(id) : null) },
    ThePlayerList: { getLocalPlayer: () => player, getPlayerCount: () => 1, getNthPlayer: () => player, getNeutralPlayer: () => player },
    TheInGameUI: { getAllSelectedDrawables: () => [] }, TheTerrainLogic: { m_activeBoundary: 0, getGroundHeight: () => 0 }, TheTacticalView: null, ThePartitionManager: { m_cellSize: 40, m_cellCountX: 10 },
  })
  const world = new World(), viewer = new Viewer(0, SETTINGS), twins = new LetterTwins()
  Object.assign(world, { across: 400, cellsWide: 10, cellsHigh: 10, clear: new Uint32Array(SET * CELLS).fill(1), explored: new Uint32Array(SET * CELLS).fill(1), facts: [Int32Array.of(7)] })
  add(world.allies, 0, 0)
  world.room(count, 0)
  for (let i = 0; i < count; i++) Object.assign(world.id, { [i]: i + 5 }), world.x[i] = world.y[i] = 50 + 40 * i, world.look[i] = world.seemsLook[i] = LOOK, world.holder[i] = -1, world.health[i] = 1
  twins.lists = Object.assign(Object.create(Lists.prototype), { things: new Map([[LOOK, template]]), weapons: [], upgrades: [], weaponOf: new Map() })
  twins.letters = new Letters(0, { across: 400, cells: CELLS }, { confirm: (newest, before) => viewer.confirm(newest, before), again: () => assert.fail('a letter did not fit') })
  let at = 0
  return { world, twins, thing, frame() {
    world.frame++
    world.see()
    viewer.look(world)
    twins.letters.read({ bytes: viewer.letter(world, { x: 0, y: 0, across: 300, up: 200 }), at, speed: 100, cameAt: at, isFirst: at === 0 }, at)
    at += 33
    ;(twins.program.exports as unknown as { play_frame(isTold: boolean): void }).play_frame(true)
    twins.ground()
  } }
}
const noteOf = (kind: number, about: number, words: Int32Array, things: number[]): World['notes'][number] => ({ kind, about, isOfThing: true, for: FOR.ONE, player: 0, words, things, names: [] })

// A click on one of a mob took that one alone, and the mob could not be sent anywhere by it: nobody here knew who had made him.
test('his own are told who has made them, also when that one comes later', () => {
  const { world, twins, thing, frame } = stage(3), madeBy = (): (number | null)[] => [0, 1, 2].map(name => (twins.nameOf(1 + name) < 0 ? null : thing(1 + name).madeBy))
  // Two of a mob, and from the tenth frame on the one who has made them.
  for (let n = 0; n < 20; n++) {
    world.count = n < 10 ? 2 : 3
    world.notes = Array.from({ length: world.count }, (_, i) => noteOf(NOTE.STATE, i, new Int32Array(16), [i < 2 && world.count > 2 ? 2 : -1, -1]))
    frame()
    if (n === 9) assert.deepEqual(madeBy(), [null, null, null])
  }
  assert.deepEqual(madeBy(), [3, 3, null])
})

// The pointer over an enemy asks the people of a mob whether they can shoot at him, and a guest's mob had none: it could not be told to attack.
test('a mob knows its people, and they know whose they are, also when all come with one letter', () => {
  const MORE = 1 << 31, SPAWNED = 2, SLAVER = 4, { world, twins, frame } = stage(3), told = new Map<number, number[]>()
  world.count = 3
  world.notes = [noteOf(NOTE.MORE, 0, Int32Array.of(SPAWNED, 0, 0, 0, 0, 0, 0, 0, 0, 0), [-1, -1, -1, 1, 2]), ...[1, 2].map(i => noteOf(NOTE.MORE, i, Int32Array.of(SLAVER, 0, 0, 0, 0, 0, 0, 0, 0, 0), [-1, 0, -1]))]
  const out = (twins as unknown as { out: { buffer: ArrayBuffer; length: number } }).out, { tell } = twins as unknown as { tell(...all: unknown[]): boolean }
  // What the page is told of each: behind his number and what stands there, the last words are those of MORE.
  Object.assign(twins, { tell(this: LetterTwins, puppet: { id: number }, ...rest: unknown[]) {
    const from = out.length, is = tell.call(this, puppet, ...rest), words = new Int32Array(out.buffer).slice(from, out.length)
    if (is && words[1]! & MORE) told.set(puppet.id, [...words.slice(puppet.id === 1 ? -4 : -2)])
    return is
  } })
  for (let n = 0; n < 5; n++) frame()
  assert.deepEqual([...told].sort(([a], [b]) => a - b), [[1, [SPAWNED, 2, 2, 3]], [2, [SLAVER, 1]], [3, [SLAVER, 1]]])
})

// With a match that a machine plays the bar of a drop zone counted from no number, and there were no lines while Alt was held.
test('a guest is told when the next supplies come, in which formation somebody goes and where to', () => {
  const MORE = 1 << 31, TIMER = 1024, FORMATION = 2048, WAY = 256, SPAWNED = 2, { world, twins, frame } = stage(2)
  let told: number[] = []
  world.count = 2
  world.notes = [noteOf(NOTE.MORE, 0, Int32Array.of(SPAWNED | WAY | TIMER | FORMATION, 0, 0, 0, 0, 0, 900, 300, 7, 4, 50, 60, 70, 80), [-1, -1, -1, 1])]
  const out = (twins as unknown as { out: { buffer: ArrayBuffer; length: number } }).out, { tell } = twins as unknown as { tell(...all: unknown[]): boolean }
  G.TheTerrainLogic = Object.assign(Object.create(G.TheTerrainLogic ?? {}), { getGroundHeight: () => 5 })
  Object.assign(twins, { tell(this: LetterTwins, puppet: { id: number }, ...rest: unknown[]) {
    const from = out.length, is = tell.call(this, puppet, ...rest), words = new Int32Array(out.buffer).slice(from, out.length)
    if (is && puppet.id === 1 && words[1]! & MORE) told = [...words.slice(-14)]
    return is
  } })
  for (let n = 0; n < 5; n++) frame()
  const reals = [50, 60, 5, 70, 80, 5].map(it => new Int32Array(Float32Array.of(it).buffer)[0]!)
  assert.deepEqual(told, [SPAWNED | WAY | TIMER | FORMATION, 1, 2, 900, 300, 7, 1, 2, ...reals])
})

// The heads of our men went by a number that each page gives itself: one man was another one on each computer.
test('each has the outfit that the letters say, until his twin goes', () => {
  const { world, twins, frame } = stage(2)
  world.count = 2
  world.outfit.set([7, 250])
  frame()
  const ids = [1, 2]
  assert.deepEqual(ids.map(id => twins.outfitOf(id)).sort(), [250, 7])
  world.count = 0
  for (let n = 0; n < 100; n++) frame()
  assert.deepEqual(ids.map(id => twins.outfitOf(id)), [undefined, undefined])
})

// Behind a line that was lost each twin goes to whoever stands nearest and looks like him. Of two men side by side each then had on the things of the other.
test('whoever gets the twin of another one has his own outfit, and so has who pretends to be another one of his kind', () => {
  const { world, twins, frame } = stage(1)
  world.count = 1
  const wears = (outfit: number): number | undefined => {
    world.outfit[0] = outfit
    for (let n = 0; n < 5; n++) frame()
    return twins.outfitOf(1)
  }
  assert.deepEqual([wears(7), wears(250)], [7, 250])
})
