import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type AIUpdateInterface, Coord3D, GeometryInfo, GeometryType, LargeCrowd, type Object as GameObject } from '../src/engine/all.ts'

function unitAt(x: number, y: number, id: number): GameObject {
  const shape = new GeometryInfo(GeometryType.GEOMETRY_BOX, false, 10, 12, 8)
  return {
    getPosition: () => new Coord3D(x, y, 0), getUnitDirectionVector2D: () => ({ x: 1, y: 0 }), getGeometryInfo: () => shape, getID: () => id, isKindOf: () => false, isEffectivelyDead: () => false,
    getCrusherLevel: () => 1, getCrushableLevel: () => 1, canCrushOrSquish: () => false, m_interfaces: { m_collide: [] }, getBehaviorModules: () => [],
  } as unknown as GameObject
}

test('a unit in a large battle steers on when somebody beside it is gone since the last frame', () => {
  const crowd = new LargeCrowd(0, 0, 1000, 1000)
  const driver = crowd.add(unitAt(500, 500, 1), 0), other = crowd.add(unitAt(530, 500, 2), 0)
  crowd.settle()
  // It heads for somebody, so that each one near it is asked whether it is him.
  const ai = { getIgnoredObstacleID: () => 3, getObject: () => null } as unknown as AIUpdateInterface
  crowd.remove(other)
  assert.equal(crowd.steer(driver, ai, new Coord3D(700, 500, 0), 200, 2), 2)
})
