// What the crate is told of the roads of a map: src/browser/roads.ts

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Roads } from '../src/browser/roads.ts'
import { G, MAP_HEIGHT_SCALE, MAP_XY_FACTOR, RoadSegment, Vector2, W3DRoadBuffer } from '../src/engine/all.ts'

// On 1 January a map for 64 armies had more squares with a road than a function takes arguments, and the page died when its ground was drawn for the first time.
test('a map may be as large as it likes and full of roads', () => {
  const across = 600, far = across * MAP_XY_FACTOR
  G.TheTerrainRenderObject = { getMap: () => ({ getBorderSizeInline: () => 0, getXExtent: () => across, getYExtent: () => across }) } as unknown as typeof G.TheTerrainRenderObject
  // One road of two triangles that covers the whole map
  const road = { m_vb: { f32: Float32Array.of(0, 0, far, 0, far, far, 0, far) }, m_ib: Uint16Array.of(0, 1, 2, 0, 2, 3), m_numVertex: 4, m_uniqueID: 1 }
  const words = new Roads({ m_roads: [road], m_numRoads: 1, m_roadTypes: [] } as unknown as W3DRoadBuffer).words(9)
  assert.deepEqual([words[0], words[1], words.length], [9, across * across, 2 + 2 * across * across])
  assert.deepEqual([...words.slice(-2)], [across - 1 | across - 1 << 16, 0b1111_1111])
  // The ground is seen through one that is not paved.
  const dirt = new Roads({ m_roads: [road], m_numRoads: 1, m_roadTypes: [{ getUniqueID: () => 1, getPath: () => 'dirt.tga' }] } as unknown as W3DRoadBuffer).words(9)
  assert.equal(dirt.at(-1), 0b1111)
})

// Found with the editor: a road that goes straight over ground that falls by a step here and there had holes where the ground came through.
test('a road lies above the ground all along', () => {
  let dice = 3
  const roll = (most: number): number => (dice = (dice * 1103515245 + 12345) & 0x7fffffff) % most
  for (let n = 0; n < 200; n++) {
    const heights = [50]
    while (heights.length < 80) heights.push(Math.max(0, heights.at(-1)! + (roll(6) === 0 ? roll(3) - 1 : 0) - (roll(20) === 0 ? 1 : 0)))
    const ground = (x: number): number => heights[Math.min(79, Math.max(0, Math.round(x / MAP_XY_FACTOR)))]! * MAP_HEIGHT_SCALE
    G.TheTerrainRenderObject = { getMaxCellHeight: ground } as unknown as typeof G.TheTerrainRenderObject
    const road = new RoadSegment(), long = 700, corners = [new Vector2(0, -20), new Vector2(long, -20), new Vector2(0, 20), new Vector2(long, 20)]
    W3DRoadBuffer.prototype.loadFloat4PtSection.call(null, road, new Vector2(0, 0), new Vector2(0, 20), new Vector2(long, 0), corners, 0, 0, 40, 40)
    const { f32 } = road.m_vb!, points = Array.from({ length: road.m_numVertex }, (_, i) => [f32[i * 6]!, f32[i * 6 + 2]!] as const).sort((a, b) => a[0] - b[0])
    for (let x = 0; x <= long; x += MAP_XY_FACTOR) {
      const before = points.findLast(([at]) => at <= x + 0.01)!, behind = points.find(([at]) => at >= x - 0.01)!, part = behind[0] - before[0] < 0.01 ? 0 : (x - before[0]) / (behind[0] - before[0])
      assert.ok(before[1] + (behind[1] - before[1]) * part >= ground(x), `road ${n} goes through the ground at ${x}`)
    }
    assert.ok(points.length < 2 * 71, 'and has fewer pieces than columns')
  }
})
