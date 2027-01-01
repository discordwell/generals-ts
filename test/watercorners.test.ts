import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { CameraClass, G, ICoord3D, isWaterSeen, PolygonTrigger, type TerrainLogic } from '../src/engine/all.ts'
import { waterAtCorners } from '../src/engine/watercorners.ts'

afterEach(() => PolygonTrigger.deleteTriggers())

function water(...points: [x: number, y: number, z: number][]): void {
  const area = new PolygonTrigger(points.length)
  area.setWaterArea(true)
  for (const [x, y, z] of points) area.addPoint(Object.assign(new ICoord3D(), { x, y, z }))
  PolygonTrigger.addPolygonTrigger(area)
}

test('a map with an area of water that has no corner loads, and its other water is there', () => {
  water()
  water([5, 5, 7], [25, 5, 7], [25, 25, 7], [5, 25, 7])
  const heightsOf = (y: number): number[] => {
    const { heights, corners } = waterAtCorners(0, y, 4, 1, 10)
    return Array.from(corners, corner => heights[corner]!)
  }
  assert.deepEqual(heightsOf(0), [0, 0, 0, 0])
  assert.deepEqual(heightsOf(1), [0, 7, 7, 0])
})

test('such an area is not looked for in the picture: with Upscaled two missions of the first game stopped at their first picture', () => {
  const before = G.TheTerrainLogic
  G.TheTerrainLogic = { getGroundHeight: () => 0 } as unknown as TerrainLogic
  try {
    water()
    assert.equal(isWaterSeen(new CameraClass()), false)
  } finally {
    G.TheTerrainLogic = before
  }
})
