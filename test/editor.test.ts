// The map that somebody edits: what is done to it, and the way back.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Change, inOrder, MapDoc } from '../src/editor/doc.ts'
import { copy, paste, remove } from '../src/editor/deeds.ts'
import { GroundWork } from '../src/editor/ground.ts'
import { type Ground, isWayPoint, type MapData, type Thing } from '../src/editor/map.ts'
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
