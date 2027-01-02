// The first map of a page is read before the ground has it, and the loading screen is drawn between the two: whoever asks for a height beside the map then gets one. A mod whose menu has a map with a narrow border stopped the page there.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G, HeightMapRenderObjClass, MAP_HEIGHT_SCALE, MAP_XY_FACTOR, type TerrainVisual, WorldHeightMap } from '../src/engine/all.ts'

test('beside a map that the ground does not have yet the height is that of its edge', () => {
  const size = 10, map: WorldHeightMap = Object.assign(Object.create(WorldHeightMap.prototype), { m_width: size, m_height: size, m_borderSize: 0, m_dataSize: size * size, m_data: Uint8Array.from({ length: size * size }, (_, i) => i) })
  const ground: HeightMapRenderObjClass = Object.assign(Object.create(HeightMapRenderObjClass.prototype), { m_map: null }), before = G.TheTerrainVisual
  G.TheTerrainVisual = { getLogicHeightMap: () => map } as TerrainVisual
  try {
    assert.equal(ground.getHeightMapHeight(-5 * MAP_XY_FACTOR, 3 * MAP_XY_FACTOR, null), 30 * MAP_HEIGHT_SCALE)
    assert.equal(ground.getHeightMapHeight(20 * MAP_XY_FACTOR, 20 * MAP_XY_FACTOR, null), 99 * MAP_HEIGHT_SCALE)
  } finally {
    G.TheTerrainVisual = before
  }
})
