import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { type GameMap, type Script, type Sentence, Kind, property, readMap, textOf, unpacked, withProperty, writeMap } from '../src/formats/map.ts'

const file = readFileSync(new URL('../maps/Reedwater/Reedwater.map', import.meta.url))

const sentence = (name: string, number: number, ...blanks: Sentence['blanks']): Sentence => ({ name, number, blanks })
const script = (name: string, more: Partial<Script> = {}): Script => ({
  name, comment: '', commentWhen: '', commentThen: '', isActive: true, isOnce: true, easy: true, medium: true, hard: false, isSubroutine: false, every: 2, when: [], then: [], otherwise: [], ...more,
})

/** One of our maps with a little of everything that it does not have. */
function mission(): GameMap {
  const map = readMap(file), text = (kind: number, text: string) => ({ kind, int: 0, real: 0, text })
  const inside = sentence('NAMED_INSIDE_AREA', 20, text(14, 'Ines'), text(9, 'market')), always = sentence('CONDITION_TRUE', 3)
  const wolves = script('wolves', { when: [[inside, always], [always]], then: [sentence('MOVE_CAMERA_TO', 6, { kind: 16, at: { x: 1.5, y: -2, z: 0 } })], otherwise: [sentence('VICTORY', 3)] })
  const building = { name: 'mill', template: 'Mill', x: 10, y: 20, z: 0, angle: 0.5, isThere: true, rebuilds: 2, script: 'wolves', health: 75, whines: false, isUnsellable: true, isRepairable: true }
  return {
    ...map,
    sides: map.sides.map((side, n) => n !== 1 ? side : { ...side, buildings: [building], scripts: [script('first'), { name: 'ambush', isActive: false, isSubroutine: true, scripts: [wolves] }] }),
    teams: [...map.teams, [{ name: 'teamName', kind: Kind.ascii, value: 'the wolves' }, { name: 'teamPriority', kind: Kind.int, value: -7 }, { name: 'teamIsSingleton', kind: Kind.bool, value: false }]],
    areas: [...map.areas, { name: 'market', layer: '', number: 99, isWater: false, isRiver: true, riverStart: 3, points: [{ x: 1, y: 2, z: 3 }, { x: -4, y: 5, z: 6 }, { x: 7, y: 8, z: 9 }] }],
    world: withProperty(map.world, 'mapName', Kind.unicode, 'Zwei Wölfe 狼'),
    links: [...map.links, { from: 3, to: 4 }],
  }
}

test('a map that is read and written again is the same to the byte', () => {
  for (const name of ['Reedwater', 'Lantern City']) {
    const packed = readFileSync(new URL(`../maps/${name}/${name}.map`, import.meta.url))
    assert.ok(Buffer.compare(writeMap(readMap(packed)), unpacked(packed)) === 0, name)
  }
})

test('sides, groups, scripts, sentences, areas and ways come back as they were written', () => {
  const made = mission(), back = readMap(writeMap(made))
  for (const part of ['world', 'sides', 'teams', 'areas', 'links', 'things', 'ground', 'tiles', 'lights'] as const) assert.deepEqual(back[part], made[part], part)
  assert.ok(Buffer.compare(writeMap(back), writeMap(made)) === 0)
})

test('a part that the file did not have is written when it is needed', () => {
  const made = mission(), without = { ...made, file: { ...made.file, parts: made.file.parts.filter(({ name }) => name !== 'PolygonTriggers' && name !== 'WaypointsList') } }
  const back = readMap(writeMap(without))
  assert.deepEqual([back.areas, back.links], [made.areas, made.links])
  assert.deepEqual(back.file.parts.map(({ name }) => name), made.file.parts.map(({ name }) => name))
})

test('what somebody changes leaves the map that he had as it was, and shares the rest with it', () => {
  const before = readMap(file), after: GameMap = { ...before, things: before.things.map((thing, n) => n === 2 ? { ...thing, x: thing.x + 10 } : thing) }
  assert.equal(after.things[3], before.things[3])
  assert.ok(Buffer.compare(writeMap(before), unpacked(file)) === 0)
  assert.equal(readMap(writeMap(after)).things[2]!.x, before.things[2]!.x + 10)
})

test('a broken map ends with a sentence and not with a page that stands still', () => {
  const plain = writeMap(mission())
  for (let n = 0; n < 60; n++) {
    const cut = plain.slice(0, Math.floor(plain.length * n / 60)), wrong = plain.slice()
    assert.throws(() => readMap(cut), Error)
    for (let k = 0; k < 4; k++) wrong[(n * 7919 + k * 104729) % 4000 + (k & 1 ? plain.length - 4000 : 0)]! ^= 0x80 | n & 0x7f
    try { readMap(wrong) } catch (error) { assert.match((error as Error).message, /map/) }
  }
  assert.throws(() => readMap(new TextEncoder().encode('a letter and not a map')), /no map/)
})

test('a property takes the place of the old one, and goes', () => {
  const one = withProperty([], 'teamName', Kind.ascii, 'a'), two = withProperty(one, 'teamOwner', Kind.ascii, 'b')
  assert.deepEqual(withProperty(two, 'teamName', Kind.ascii, 'c').map(({ value }) => value), ['c', 'b'])
  assert.equal(textOf(two, 'teamOwner'), 'b')
  assert.equal(property(withProperty(two, 'teamOwner', Kind.ascii, undefined), 'teamOwner'), undefined)
})
