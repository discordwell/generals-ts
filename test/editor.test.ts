// The map that somebody edits: what is done to it, and the way back.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Change, inOrder, MapDoc } from '../src/editor/doc.ts'
import { copy, freeName, paste, remove } from '../src/editor/deeds.ts'
import { nameOf, newSide, playerOf } from '../src/editor/people.ts'
import { GroundWork } from '../src/editor/ground.ts'
import { COUNTRIES } from '../src/editor/countries.ts'
import { FLAG, type Ground, isRoadEnd, isWayPoint, type MapData, type Thing } from '../src/editor/map.ts'
import { readMap, writeMap } from '../src/editor/mapfile.ts'
import { missing } from '../src/editor/missing.ts'
import { newMap } from '../src/editor/newmap.ts'
import { type OfGame, type Start, startMap } from '../src/editor/start.ts'
import { river, road, type Stroke, Taken, village, waterAt, wood } from '../src/editor/strokes.ts'
import { Chance } from '../tools/maps/shape.ts'
import { isCliff } from '../tools/maps/cliffs.ts'
import { layTiles, settle } from '../tools/maps/tiles.ts'

const level = (): MapData => {
  const [width, height] = [8, 6], size = width * height
  return {
    ground: {
      width, height, border: 1, sizes: [{ x: 6, y: 4 }], heights: new Uint8Array(size).fill(20), tiles: new Int16Array(size), blends: new Int16Array(size), thirds: new Int16Array(size), cliffs: new Uint16Array(size), closed: new Uint8Array(height),
      textures: [], edgeTextures: [], blendKinds: [], cliffKinds: [],
    },
    world: {}, lights: { hour: 2, lights: [], shadow: null }, rest: null,
    things: new Map(), areas: new Map(), links: new Map(), sides: new Map(), teams: new Map(), folders: new Map(), scripts: new Map(), texts: new Map(),
  }
}
const thing = (id: number, x: number): Thing => ({ id, name: 'A', x, y: 0, z: 0, angle: 0, flags: 0, props: {} })
/** All that the map says, to compare */
const said = (map: MapData): unknown => structuredClone({ ...map, ...Object.fromEntries(Object.entries(map).filter(([, list]) => list instanceof Map).map(([name, list]) => [name, inOrder(list as Map<number, { id: number }>)])) })

test('each deed can be taken back and done again, as often as one likes', () => {
  const map = level(), doc = new MapDoc(map), states = [said(map)]
  /** The same numbers by a simple way that cannot be wrong */
  let dice = 7
  const roll = (most: number): number => (dice = (dice * 1103515245 + 12345) & 0x7fffffff) % most
  for (let n = 0; n < 300; n++) {
    const all = inOrder(map.things), one = all[roll(all.length + 1)], changes: Change[] = []
    if (roll(3) === 0) {
      const wide = 1 + roll(3), rows = 1 + roll(3), at = roll(5) + map.ground.width * roll(3), was = new Uint8Array(wide * rows)
      for (let row = 0; row < rows; row++) was.set(map.ground.heights.subarray(at + row * map.ground.width, at + row * map.ground.width + wide), row * wide)
      changes.push({ in: 'cells', of: 'heights', at, wide, was, is: was.map(() => roll(256)) })
    } else if (!one) changes.push({ in: 'things', was: null, is: thing(doc.newId(), roll(100)) })
    else changes.push({ in: 'things', was: one, is: roll(4) === 0 ? null : { ...one, x: roll(100) } })
    doc.do('something', changes)
    states.push(said(map))
  }
  for (let n = 300; n-- > 0;) {
    assert.equal(doc.undo(), 'something')
    assert.deepEqual(said(map), states[n])
  }
  assert.equal(doc.undo(), null)
  for (let n = 1; n <= 300; n++) {
    doc.redo()
    assert.deepEqual(said(map), states[n])
  }
  assert.equal(doc.redo(), null)
  // Kept and read again, in the middle of it
  for (let n = 0; n < 100; n++) doc.undo()
  const again = new MapDoc(level(), structuredClone(doc.deeds), doc.at)
  assert.deepEqual(said(again.map), states[200])
  again.redo()
  assert.deepEqual(said(again.map), states[201])
  assert.ok(again.newId() > Math.max(...doc.deeds.flatMap(({ changes }) => changes.map(one => (one.in === 'things' ? one.is?.id ?? 0 : 0)))), 'no number is given twice')
})

test('what was undone is gone when something else is done, and a second map hears the same', () => {
  const doc = new MapDoc(level()), other = new MapDoc(level())
  const stop = doc.hear(deed => other.do(deed.name, deed.changes))
  doc.do('one', [{ in: 'things', was: null, is: thing(doc.newId(), 1) }])
  doc.do('two', [{ in: 'things', was: null, is: thing(doc.newId(), 2) }])
  doc.undo()
  doc.do('three', [{ in: 'world', was: doc.map.world, is: { mapName: { text: 'Ürün' } } }])
  assert.equal(doc.redo(), null)
  assert.deepEqual(said(other.map), said(doc.map))
  stop()
  doc.undo()
  assert.deepEqual(other.map.world, { mapName: { text: 'Ürün' } })
})

// ---- What one does to a map (src/editor/deeds.ts)

const point = (id: number, number: number, name: string, x: number): Thing => ({ ...thing(id, x), name: '*Waypoints/Waypoint', props: { waypointID: number, waypointName: name } })
const withWay = (): MapDoc => {
  const map = level()
  for (const one of [{ ...thing(1, 10), flags: 2, name: 'Road' }, { ...thing(2, 50), flags: 4, name: 'Road' }, point(3, 1, 'Point 1', 20), point(4, 2, 'Point 2', 40), { ...thing(5, 30), props: { objectName: 'Truck' } }]) map.things.set(one.id, one)
  map.links.set(6, { id: 6, from: 1, to: 2 })
  map.areas.set(7, { id: 7, name: 'Hill', layer: '', number: 1, isWater: false, isRiver: false, riverStart: 0, points: [{ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, { x: 0, y: 10, z: 0 }] })
  return new MapDoc(map)
}

test('what is made out of an older thing changes what it says, and the rest stays as it has become', () => {
  const doc = new MapDoc(level()), thing = (more: Partial<Thing>): Thing => ({ id: 1, name: 'House', x: 5, y: 5, z: 0, angle: 0, flags: 0, props: { objectName: 'Mill', objectPowered: true }, ...more }), old = thing({})
  doc.do('Put', [{ in: 'things', was: null, is: old }])
  doc.do('Name', [{ in: 'things', was: old, is: thing({ props: { objectName: 'Old mill', objectPowered: true } }) }])
  // A button of a panel that was drawn before the name was there, and a tool on the map that has the thing out of a message
  doc.do('Power', [{ in: 'things', was: old, is: thing({ props: { objectName: 'Mill', objectPowered: false } }) }])
  doc.do('Move', [{ in: 'things', was: structuredClone(old), is: structuredClone(thing({ x: 9 })) }], 'stage')
  assert.deepEqual(doc.map.things.get(1), thing({ x: 9, props: { objectName: 'Old mill', objectPowered: false } }))
  doc.undo()
  doc.undo()
  assert.deepEqual(doc.map.things.get(1), thing({ props: { objectName: 'Old mill', objectPowered: true } }))
  doc.do('Nothing in its name', [{ in: 'things', was: old, is: thing({ props: { objectPowered: true } }) }])
  assert.deepEqual(doc.map.things.get(1)!.props, { objectPowered: true })
  // Who is gone does not come back by it.
  doc.do('Delete', [{ in: 'things', was: old, is: null }])
  const { at } = doc
  doc.do('Name', [{ in: 'things', was: old, is: thing({ x: 1 }) }])
  assert.deepEqual([doc.map.things.size, doc.at], [0, at])
})

test('a road goes with both its ends, and a way point with its ways', () => {
  const doc = withWay(), before = said(doc.map)
  doc.do('Delete', remove(doc.map, { things: [2, 3], areas: [] }))
  assert.deepEqual(inOrder(doc.map.things).map(({ id }) => id), [4, 5])
  assert.equal(doc.map.links.size, 0)
  doc.undo()
  assert.deepEqual(said(doc.map), before)
})

test('what is pasted has names and numbers of its own, and its ways lead to its own points', () => {
  const doc = withWay(), clip = copy(doc.map, { things: [3, 4, 5], areas: [7] })!
  for (const at of [[120, 105], [220, 205]] as const) doc.do('Paste', paste(doc.map, () => doc.newId(), clip, at).changes)
  const points = inOrder(doc.map.things).filter(isWayPoint)
  assert.deepEqual(points.map(({ props }) => [props.waypointID, props.waypointName]), [[1, 'Point 1'], [2, 'Point 2'], [3, 'Point 3'], [4, 'Point 4'], [5, 'Point 5'], [6, 'Point 6']])
  assert.deepEqual(inOrder(doc.map.links).map(({ from, to }) => [from, to]), [[1, 2], [3, 4], [5, 6]])
  assert.deepEqual(inOrder(doc.map.areas).map(({ name, number, points }) => [name, number, points[0]!.x]), [['Hill', 1, 0], ['Hill 2', 2, 100], ['Hill 3', 3, 200]])
  assert.deepEqual(inOrder(doc.map.things).flatMap(({ props }) => props.objectName ?? []), ['Truck', 'Truck 2', 'Truck 3'])
  assert.equal(points[2]!.x, 120, 'its middle is where the mouse was')
})

// ---- The ground (src/editor/ground.ts)

const TEXTURES = [{ name: 'Mud', tiles: 2 }, { name: 'Sand', tiles: 1 }, { name: 'Grass', tiles: 2 }, { name: 'Stone', tiles: 1 }]
/** A field of these textures by their numbers for each corner, as our map maker lays it */
function field(width: number, height: number, kinds: Uint8Array): Ground {
  settle(kinds, width, height)
  const { tiles, blendOf, extraOf, blends, first } = layTiles(kinds, width, height, TEXTURES)
  return {
    ...level().ground, width, height, sizes: [{ x: width - 2, y: height - 2 }], heights: new Uint8Array(width * height).fill(40), tiles, blends: blendOf, thirds: extraOf, cliffs: new Uint16Array(width * height), closed: new Uint8Array(height * ((width + 7) >> 3)),
    textures: TEXTURES.map(({ name, tiles }, n) => ({ name, first: first[n]!, count: tiles * tiles, width: tiles, old: 0 })),
    blendKinds: blends.slice(1).map(({ tile, shape: s }) => ({ tile, sides: Uint8Array.of(s.horiz, s.vert, s.right, s.left, s.inverted, s.long), edge: -1, mark: 0x7ada0000 })),
  }
}
/** What one sees on each cell, whatever numbers the kinds of edges have */
const seen = ({ width, height, tiles, blends, thirds, blendKinds }: Pick<Ground, 'width' | 'height' | 'tiles' | 'blends' | 'thirds' | 'blendKinds'>): string[] => {
  const edge = (at: number): string => (at > 0 ? `${blendKinds[at - 1]!.tile}:${blendKinds[at - 1]!.sides.join('')}` : '-'), all: string[] = []
  for (let j = 0; j < height - 1; j++) for (let i = 0; i < width - 1; i++) all.push(`${tiles[j * width + i]} ${edge(blends[j * width + i]!)} ${edge(thirds[j * width + i]!)}`)
  return all
}

test('paint changes the cells under the brush as the map maker would have laid them, and no others', () => {
  const [width, height] = [40, 32], kinds = Uint8Array.from({ length: width * height }, (_, k) => (k % width < 13 ? 0 : Math.floor(k / width) < 11 ? 1 : 2)), ground = field(width, height, kinds.slice())
  const map = { ...level(), ground }, doc = new MapDoc(map), before = seen(ground)
  const work = new GroundWork(ground)
  work.paint([[120, 90], [200, 160]], 4, 3)
  assert.deepEqual(seen(ground), before, 'nothing is done to the map itself')
  doc.do('Paint', work.changes())
  const after = seen(map.ground), corners = (new GroundWork(map.ground) as unknown as { kindsOf(): Uint8Array }).kindsOf()
  assert.deepEqual(after, seen({ ...field(width, height, corners.slice()), blendKinds: field(width, height, corners.slice()).blendKinds }), 'the same as a map that was made so')
  const changed = after.flatMap((cell, n) => (cell === before[n] ? [] : [n]))
  assert.ok(changed.length > 60, `${changed.length} cells are new`)
  for (const n of changed) {
    const x = n % (width - 1) - 1, y = Math.floor(n / (width - 1)) - 1, t = Math.min(1, Math.max(0, ((x - 12) * 8 + (y - 9) * 7) / 113))
    assert.ok(Math.hypot(x - 12 - 8 * t, y - 9 - 7 * t) < 8, `the cell ${x}, ${y} lies far from the brush`)
  }
  doc.undo()
  assert.deepEqual(seen(map.ground), before)
})

test('whoever makes the ground steep closes it, and who makes it soft opens it again', () => {
  const [width, height] = [40, 32], ground = field(width, height, new Uint8Array(width * height)), map = { ...level(), ground }, doc = new MapDoc(map)
  // Somebody has closed a cell by hand, far away.
  ground.closed[30 * 5 + 4]! |= 0x80
  const closed = (): number => map.ground.closed.reduce((sum, byte) => sum + byte.toString(2).replaceAll('0', '').length, 0)
  const steep = (): number => { let sum = 0; for (let j = 0; j < height - 1; j++) for (let i = 0; i < width - 1; i++) if (isCliff(map.ground.heights, width, j * width + i)) sum++; return sum }
  const up = new GroundWork(map.ground)
  for (let n = 0; n < 12; n++) up.raise([150, 120], 5, 20)
  doc.do('Raise', up.changes())
  assert.ok(steep() > 20)
  assert.equal(closed(), steep() + 1)
  assert.ok(map.ground.cliffs.some(cliff => cliff > 0), 'the texture hangs on the wall')
  const down = new GroundWork(map.ground)
  for (let n = 0; n < 60; n++) down.flatten([150, 120], 12, 40, 1)
  doc.do('Flatten', down.changes())
  assert.equal(steep(), 0)
  assert.equal(closed(), 1, 'what was closed by hand is so still')
  assert.ok(map.ground.cliffs.every(cliff => cliff === 0))
  doc.undo()
  doc.undo()
  assert.deepEqual([...map.ground.heights], new Array(width * height).fill(40))
})

// ---- New maps (src/editor/newmap.ts) and strokes (src/editor/strokes.ts)

const fresh = (hills = 0, seed = 5): MapDoc => new MapDoc(newMap({ size: 120, country: 'green', hills, hour: 2, you: 'FactionAmerica', enemy: 'FactionGLA', seed }))
/** Does a stroke as the editor does: the ground first, and what stands on it */
function stroke(doc: MapDoc, draw: (stroke: Stroke) => Change[]): void {
  const work = new GroundWork(doc.map.ground), all = draw({ map: doc.map, work, newId: () => doc.newId() })
  doc.do('Stroke', [...work.changes(), ...all])
}
const heightAt = (doc: MapDoc, x: number, y: number): number => new GroundWork(doc.map.ground).heightAt([x, y])

test('a new map is a file that comes back as it went in, with you, an enemy and civilians on it', () => {
  const doc = fresh(0.8), bytes = writeMap(doc.map), again = readMap(bytes)
  assert.deepEqual(writeMap(again), bytes)
  assert.equal(again.ground.textures.length, 8)
  assert.ok(new Set(again.ground.heights).size > 10, 'there are hills')
  const you = inOrder(again.sides).find(({ props }) => props.playerIsHuman === true)!, enemy = inOrder(again.sides).at(-1)!
  assert.deepEqual([you.props.playerName, you.props.playerEnemies, enemy.props.playerName, enemy.props.playerEnemies], ['You', 'Enemy', 'Enemy', 'You'])
  assert.equal(again.lights.lights.length, 24)
  assert.deepEqual([...new Set(newMap({ size: 60, country: 'desert', hills: 0, hour: 3, you: 'FactionGLA', enemy: 'FactionChina', seed: 1 }).ground.closed)], [0])
})

test('a start has on it what was asked for, and the same wish gives the same map', () => {
  const wish: Start = { size: 120, country: 'desert', hills: 0.5, hour: 3, you: 'FactionAmerica', enemy: 'FactionGLA', seed: 11, river: true, road: true, village: 2, woods: 0.5, ambushes: 3 }
  const game: OfGame = { knows: () => true, soldierOf: () => 'Soldier', roomOf: ({ name }) => (/Tree|Bush|Shrub/.test(name) ? 5 : 22), widthOf: () => 40 }
  for (const seed of [11, 12, 13, 14, 15, 16]) {
    const map = startMap({ ...wish, seed }, game), things = inOrder(map.things)
    assert.equal(things.filter(({ flags }) => flags & FLAG.bridgeFrom).length, 1, `one bridge, seed ${seed}`)
    assert.equal(things.filter(({ props }) => props.originalOwner === 'teamYou').length, 8)
    assert.ok([...map.scripts.values()].some(({ then }) => then.some(({ name }) => name === 'RADAR_FORCE_ENABLE')), 'without a base there is no radar, so a script gives one')
    assert.ok(map.scripts.size >= 4, `${map.scripts.size - 2} ambushes, seed ${seed}`)
    assert.ok(things.filter(({ name }) => /House|Shop|Garage/.test(name)).length >= 4, 'a village')
    assert.deepEqual(writeMap(startMap({ ...wish, seed }, game)), writeMap(map))
    assert.deepEqual(missing(map).map(({ says }) => says), [], 'nothing is missing: it can be won and lost')
  }
})

test('a village has only houses that this game knows', () => {
  const late = COUNTRIES.winter.houses[0]!.name, map = startMap({ size: 120, country: 'winter', hills: 0, hour: 2, you: 'A', enemy: 'B', seed: 3, river: false, road: true, village: 5, woods: 1, ambushes: 0 }, { knows: name => name !== late, soldierOf: () => 'Soldier', roomOf: () => 20, widthOf: () => 40 })
  const names = new Set([...map.things.values()].map(({ name }) => name))
  assert.ok(!names.has(late) && COUNTRIES.winter.houses.some(({ name }) => names.has(name)))
})

test('a second enemy is an enemy too', () => {
  const { map } = fresh(), doc = new MapDoc(map)
  doc.do('Add an enemy', newSide(map, () => doc.newId(), freeName(new Set(inOrder(map.sides).map(nameOf)), 'Enemy'), 'The others', 'FactionGLA', false))
  const you = playerOf(map)!, other = inOrder(map.sides).at(-1)!
  assert.deepEqual(String(you.props.playerEnemies).split(' '), ['Enemy', nameOf(other)])
  assert.equal(other.props.playerEnemies, 'You')
})

test('a river lies below its banks, and a road goes over it on a bridge', () => {
  const doc = fresh(0.6), before = writeMap(doc.map)
  stroke(doc, all => river(all, [[600, -200], [560, 400], [640, 800], [600, 1400]], 12))
  const [water] = [...doc.map.areas.values()], level = water!.points[0]!.z
  assert.ok(water!.isWater && water!.isRiver)
  for (const y of [100, 400, 700, 1000]) assert.ok(heightAt(doc, water!.points[0]!.x, y) >= 0)
  const middle = new GroundWork(doc.map.ground)
  assert.ok(waterAt(doc.map, middle, [560, 400]) !== null, 'it is wet in the middle')
  // What the water's outline goes along is higher than the water, all the way: nobody sees it end in the air.
  for (const { x, y } of water!.points) if (x > -250 && y > -250 && x < 1450 && y < 1450) assert.ok(middle.heightAt([x, y]) * 0.625 >= level, `at ${x}, ${y} the bank is ${middle.heightAt([x, y]) * 0.625} high and the water ${level}`)
  stroke(doc, all => road(all, [[100, 500], [600, 560], [1100, 500]], 'Dirt', 'Bridge', 40))
  const ends = inOrder(doc.map.things).filter(isRoadEnd), bridge = ends.filter(({ flags }) => flags & (FLAG.bridgeFrom | FLAG.bridgeTo))
  assert.equal(bridge.length, 2)
  const work = new GroundWork(doc.map.ground)
  for (const { x, y } of bridge) assert.equal(waterAt(doc.map, work, [x, y]), null, 'it begins and ends on land')
  assert.ok(Math.abs(work.heightAt([bridge[0]!.x, bridge[0]!.y]) - work.heightAt([bridge[1]!.x, bridge[1]!.y])) < 3, 'both ends are as high')
  // Each first end has its second right behind it, and the pieces follow each other.
  for (let i = 0; i < ends.length; i += 2) {
    assert.ok(ends[i]!.flags & (FLAG.roadFrom | FLAG.bridgeFrom) && ends[i + 1]!.flags & (FLAG.roadTo | FLAG.bridgeTo))
    if (i > 0) assert.deepEqual([ends[i]!.x, ends[i]!.y], [ends[i - 1]!.x, ends[i - 1]!.y])
  }
  // One can drive on it from end to end: no piece of the way is steeper than what is closed.
  for (let i = 0; i < ends.length; i += 2) {
    const [a, b] = [ends[i]!, ends[i + 1]!]
    if (a.flags & FLAG.bridgeFrom) continue
    for (let t = 0; t <= 1; t += 0.05) {
      const column = Math.floor((a.x + (b.x - a.x) * t) / 10) + 30, row = Math.floor((a.y + (b.y - a.y) * t) / 10) + 30
      assert.ok(!isCliff(doc.map.ground.heights, doc.map.ground.width, row * doc.map.ground.width + column))
    }
  }
  doc.undo()
  doc.undo()
  assert.deepEqual(writeMap(doc.map), before, 'all of it can be taken back')
})

test('behind the bank of a wide river no puddles stand', () => {
  for (const seed of [1, 2, 3]) {
    const doc = fresh(1, seed)
    stroke(doc, all => river(all, [[600, -200], [560, 400], [640, 800], [600, 1400]], 26))
    const work = new GroundWork(doc.map.ground)
    for (let y = 20; y < 1180; y += 10) {
      const wet = Array.from({ length: 120 }, (_, n) => waterAt(doc.map, work, [n * 10 + 5, y]) !== null)
      assert.equal(wet.filter((is, n) => is && !wet[n - 1]).length, 1, `one river at ${y}, and nothing beside it (seed ${seed})`)
    }
  }
})

test('a village beside a river leaves the river where it is', () => {
  const doc = fresh(0.4)
  stroke(doc, all => river(all, [[500, -200], [480, 400], [520, 800], [500, 1400]], 12))
  const wet = (): number => { const work = new GroundWork(doc.map.ground); let sum = 0; for (let y = 5; y < 1200; y += 10) for (let x = 5; x < 1200; x += 10) if (waterAt(doc.map, work, [x, y]) !== null) sum++; return sum }
  const before = wet()
  stroke(doc, all => village(all, [620, 600], 0, 3, COUNTRIES.green, 'teamPlyrCivilian', new Taken(doc.map, () => 20), new Chance(3)))
  assert.ok(before > 500)
  assert.equal(wet(), before)
  const work = new GroundWork(doc.map.ground), ends = [...doc.map.things.values()].filter(({ name }) => name === COUNTRIES.green.street)
  assert.ok(ends.length > 8)
  for (const { x, y } of ends) assert.equal(waterAt(doc.map, work, [x, y]), null, `a street ends in the river at ${x}, ${y}`)
})

test('a village stands on level ground beside its streets, and a wood stands in nobody\'s way', () => {
  const doc = fresh(0.5), room = (one: Thing): number => (/Tree|Bush/.test(one.name) ? 5 : 20)
  stroke(doc, all => village(all, [600, 600], 0.4, 3, COUNTRIES.green, 'teamPlyrCivilian', new Taken(doc.map, room), new Chance(3)))
  const houses = inOrder(doc.map.things).filter(one => !isRoadEnd(one) && !isWayPoint(one) && !/Tree|Bush/.test(one.name)), work = new GroundWork(doc.map.ground)
  assert.ok(houses.length > 10, `${houses.length} houses`)
  for (const house of houses) assert.ok(Math.abs(work.heightAt([house.x, house.y]) - work.heightAt([600, 600])) < 6, 'the ground below a house is level')
  for (const [i, a] of houses.entries()) for (const b of houses.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 25, 'no house stands in another one')
  const taken = new Taken(doc.map, room)
  stroke(doc, all => wood(all, [[400, 400], [800, 800]], 20, 0.6, COUNTRIES.green.trees, 'teamPlyrCivilian', taken, new Chance(4)))
  const trees = inOrder(doc.map.things).slice(-200).filter(one => /Tree|Bush/.test(one.name))
  assert.ok(trees.length > 60, `${trees.length} trees`)
  const streets = inOrder(doc.map.things).filter(isRoadEnd)
  for (const tree of trees) for (let i = 0; i < streets.length; i += 2) {
    const [a, b] = [streets[i]!, streets[i + 1]!], t = Math.min(1, Math.max(0, ((tree.x - a.x) * (b.x - a.x) + (tree.y - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2)))
    assert.ok(Math.hypot(tree.x - a.x - t * (b.x - a.x), tree.y - a.y - t * (b.y - a.y)) > 15, 'no tree stands on a street')
  }
})

/** Whether one comes on the ground from where a mission begins to the end of its road. As in the game nobody goes on a cliff or on the two cells beside it (Pathfinder::classifyMap), and a bridge leads from the cells at its one end to those at the other. */
function crosses(map: MapData): boolean {
  const { width, border, heights, sizes: [played] } = map.ground, work = new GroundWork(map.ground), all = inOrder(map.things), free = new Map<number, boolean>(), jumps = new Map<number, number[]>()
  const isFree = (k: number): boolean => {
    let is = free.get(k)
    if (is === undefined) {
      const x = k % width - border, y = Math.floor(k / width) - border
      is = x >= 0 && y >= 0 && x < played!.x && y < played!.y && waterAt(map, work, [x * 10 + 5, y * 10 + 5]) === null
      for (let dy = -2; is && dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (isCliff(heights, width, k + dy * width + dx)) is = false
      free.set(k, is)
    }
    return is
  }
  const around = ({ x, y }: Thing): number[] => [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => (Math.floor(y / 10) + border + dy) * width + Math.floor(x / 10) + border + dx)).filter(isFree)
  all.forEach((one, n) => {
    if (!(one.flags & FLAG.bridgeFrom)) return
    const ends = [around(one), around(all[n + 1]!)]
    for (const [from, to] of [ends, ends.toReversed()]) for (const k of from!) jumps.set(k, [...jumps.get(k) ?? [], ...to!])
  })
  const begin = all.find(({ props }) => props.waypointName === 'InitialCameraPosition')!, goal = all.filter(one => one.flags & FLAG.roadTo && one.name !== 'Cobblestone' && one.x < played!.x * 10 - 30).reduce((best, one) => (one.x > best.x ? one : best))
  const queue = around(begin), seen = new Set(queue), there = new Set(around(goal))
  for (const k of queue) {
    if (there.has(k)) return true
    for (const to of [k + 1, k - 1, k + width, k - width, ...jumps.get(k) ?? []]) if (!seen.has(to) && isFree(to)) {
      seen.add(to)
      queue.push(to)
    }
  }
  return false
}
test('over the river of a new map one comes to the other bank, however high it is', () => {
  // Before its bridges began further from the water, nobody came across on these.
  for (const [hills, size, seed] of [[1, 100, 1], [1, 100, 21], [1, 160, 2], [1, 160, 38], [1, 240, 12], [1, 240, 20], [0.5, 160, 17], [0.5, 240, 15]] as const) {
    const map = startMap({ size, country: (['green', 'desert', 'winter', 'autumn'] as const)[seed % 4]!, hills, hour: 2, you: 'A', enemy: 'B', seed, river: true, road: true, village: 2, woods: 0, ambushes: 0 }, { knows: () => true, soldierOf: () => 'Soldier', roomOf: () => 10, widthOf: () => 40 })
    assert.ok(crosses(map), `hills ${hills}, size ${size}, seed ${seed}`)
  }
})
