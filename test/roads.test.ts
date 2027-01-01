// What the crate is told of the roads of a map: src/browser/roads.ts

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Roads } from '../src/browser/roads.ts'
import { G, MAP_XY_FACTOR, type W3DRoadBuffer } from '../src/engine/all.ts'

// On 1 January a map for 64 armies had more squares with a road than a function takes arguments, and the page died when its ground was drawn for the first time.
test('a map may be as large as it likes and full of roads', () => {
  const across = 600, far = across * MAP_XY_FACTOR
  G.TheTerrainRenderObject = { getMap: () => ({ getBorderSizeInline: () => 0, getXExtent: () => across, getYExtent: () => across }) } as unknown as typeof G.TheTerrainRenderObject
  // One road of two triangles that covers the whole map
  const road = { m_vb: { f32: Float32Array.of(0, 0, far, 0, far, far, 0, far) }, m_ib: Uint16Array.of(0, 1, 2, 0, 2, 3), m_numVertex: 4, m_uniqueID: 1 }
  const words = new Roads({ m_roads: [road], m_numRoads: 1, m_roadTypes: [] } as unknown as W3DRoadBuffer).words(9)
  assert.deepEqual([words[0], words[1], words.length], [9, across * across, 2 + 2 * across * across])
  assert.deepEqual([...words.slice(-2)], [across - 1 | across - 1 << 16, 0b1111])
})
