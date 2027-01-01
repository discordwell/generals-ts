// The map that somebody edits: what is done to it, and the way back.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Change, inOrder, MapDoc } from '../src/editor/doc.ts'
import { copy, paste, remove } from '../src/editor/deeds.ts'
import { isWayPoint, type MapData, type Thing } from '../src/editor/map.ts'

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
