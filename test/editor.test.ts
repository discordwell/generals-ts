// The map that somebody edits: what is done to it, and the way back.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Change, inOrder, MapDoc } from '../src/editor/doc.ts'
import type { MapData, Thing } from '../src/editor/map.ts'

const level = (): MapData => {
  const [width, height] = [8, 6], size = width * height, none = { tile: 0, horiz: 0, vert: 0, right: 0, left: 0, inverted: 0, long: 0, edge: -1 }
  return {
    ground: {
      width, height, border: 1, edges: [[6, 4]], heights: new Uint8Array(size).fill(20), tiles: new Int16Array(size), blends: new Int16Array(size), thirds: new Int16Array(size), cliffs: new Uint16Array(size), closed: new Uint8Array(height),
      textures: [], edgeTextures: [], blendKinds: [none], cliffKinds: [{ tile: 0, corners: [0, 0, 0, 0, 0, 0, 0, 0], flip: 0, bent: 0 }],
    },
    world: {}, lights: { time: 2, all: [], shadow: null }, rest: null,
    things: new Map(), areas: new Map(), links: new Map(), sides: new Map(), teams: new Map(), folders: new Map(), scripts: new Map(),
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
