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

// A click on one of a mob took that one alone, and the mob could not be sent anywhere by it: nobody here knew who had made him.
test('his own are told who has made them, also when that one comes later', () => {
  const made = new Map<number, number | null>(), things = new Map<number, Thing>()
  const thing = (id: number): Thing => {
    const it = things.get(id) ?? { getID: () => id, setProducer: (by: Thing | null) => made.set(id, by?.getID() ?? null), getAI: () => null, isKindOf: () => false, getControllingPlayer: () => null } as unknown as Thing
    things.set(id, it)
    return it
  }
  const player = { getPlayerIndex: () => 0, getDefaultTeam: () => ({ getID: () => 1, getPrototype: () => ({ getID: () => 1 }) }) }
  const template = { isKindOf: () => false, getBehaviorModuleInfo: () => null } as unknown as ThingTemplate
  Object.assign(G, {
    TheGameLogic: { getFrame: () => 0, m_objVector: [null], getFirstObject: () => null, findObjectByID: (id: number) => (id > 0 ? thing(id) : null) },
    ThePlayerList: { getLocalPlayer: () => player, getPlayerCount: () => 1, getNthPlayer: () => player, getNeutralPlayer: () => player },
    TheInGameUI: { getAllSelectedDrawables: () => [] }, TheTerrainLogic: { m_activeBoundary: 0, getGroundHeight: () => 0 }, TheTacticalView: null,
  })
  const world = new World(), viewer = new Viewer(0, SETTINGS), twins = new LetterTwins()
  Object.assign(world, { across: 400, cellsWide: 10, cellsHigh: 10, clear: new Uint32Array(SET * CELLS).fill(1), explored: new Uint32Array(SET * CELLS).fill(1), facts: [Int32Array.of(7)] })
  add(world.allies, 0, 0)
  world.room(3, 0)
  twins.lists = Object.assign(Object.create(Lists.prototype), { things: new Map([[LOOK, template]]), weapons: [], upgrades: [], weaponOf: new Map() })
  twins.letters = new Letters(0, { across: 400, cells: CELLS }, { confirm: (newest, before) => viewer.confirm(newest, before), again: () => assert.fail('a letter did not fit') })
  // Two of a mob, and from the tenth frame on the one who has made them.
  for (let n = 0; n < 20; n++) {
    world.frame = n + 1
    world.count = n < 10 ? 2 : 3
    for (let i = 0; i < world.count; i++) Object.assign(world.id, { [i]: i + 5 }), world.x[i] = world.y[i] = 50 + 40 * i, world.look[i] = world.seemsLook[i] = LOOK, world.holder[i] = -1, world.health[i] = 1
    world.notes = Array.from({ length: world.count }, (_, i) => ({ kind: NOTE.STATE, about: i, isOfThing: true, for: FOR.ONE, player: 0, words: new Int32Array(16), things: [i < 2 && world.count > 2 ? 2 : -1, -1], names: [] }))
    world.see()
    viewer.look(world)
    twins.letters.read({ bytes: viewer.letter(world, { x: 0, y: 0, across: 300, up: 200 }), at: n * 33, speed: 100, cameAt: n * 33, isFirst: n === 0 }, n * 33)
    ;(twins.program.exports as unknown as { play_frame(isTold: boolean): void }).play_frame(true)
    twins.ground()
    if (n === 9) assert.deepEqual([...made.values()], [null, null])
  }
  const [one, other, maker] = [...made.keys()]
  assert.deepEqual([made.get(one!), made.get(other!), made.get(maker!)], [maker, maker, null])
})
