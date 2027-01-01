import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { ICoord3D, PolygonTrigger } from '../src/engine/all.ts'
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
  assert.deepEqual([...waterAtCorners(0, 0, 4, 1, 10)], [0, 0, 0, 0])
  assert.deepEqual([...waterAtCorners(0, 1, 4, 1, 10)], [0, 7, 7, 0])
})
