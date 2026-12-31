import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AIAttackMoveToState, AIUpdateInterface, Coord3D, G, GeometryInfo, GeometryType, Large, LargeCrowd, type Object as GameObject } from '../src/engine/all.ts'

function unitAt(x: number, y: number, id: number, long = 12, looksWest = false): GameObject {
  const shape = new GeometryInfo(GeometryType.GEOMETRY_BOX, false, 10, long, 8)
  return {
    getPosition: () => new Coord3D(x, y, 0), getUnitDirectionVector2D: () => ({ x: looksWest ? -1 : 1, y: 0 }), getGeometryInfo: () => shape, getID: () => id, isKindOf: () => false, isEffectivelyDead: () => false,
    getCrusherLevel: () => 1, getLayer: () => 1, getAIUpdateInterface: () => ({ isIdle: () => false }), getCrushableLevel: () => 1, canCrushOrSquish: () => false, m_interfaces: { m_collide: [] }, getBehaviorModules: () => [],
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

test('a unit in a large battle sees one that is longer than a square of the grid is wide', () => {
  const crowd = new LargeCrowd(0, 0, 1000, 1000)
  crowd.add(unitAt(500, 500, 1), 0)
  crowd.add(unitAt(600, 500, 2, 60), 0)
  crowd.settle()
  const near = crowd.nearby(0, 541, 500, 0, 1, true)
  assert.equal(near.next(Infinity), 1)
})

test('nobody turns aside or slows down for somebody who stands behind the place where he stops', () => {
  const crowd = new LargeCrowd(0, 0, 1000, 1000)
  const driver = crowd.add(unitAt(500, 500, 1), 0)
  crowd.add(unitAt(560, 500, 2), 0)
  crowd.settle()
  const ai = { getIgnoredObstacleID: () => 0, getObject: () => null } as unknown as AIUpdateInterface
  const goal = new Coord3D(530, 500, 0)
  assert.equal(crowd.steer(driver, ai, goal, 30, 2), 2)
  assert.deepEqual([goal.x, goal.y], [530, 500])
})

test('units in a large battle see each other also in the frame in which so many come that the arrays grow', () => {
  const crowd = new LargeCrowd(0, 0, 1000, 1000)
  crowd.add(unitAt(500, 500, 1), 0)
  crowd.add(unitAt(530, 500, 2), 0)
  crowd.settle()
  for (let id = 3; id < 300; id++) crowd.add(unitAt(900, 900, id), 1)
  const near = crowd.nearby(0, 530, 500, 10, 1, true)
  assert.deepEqual([near.next(Infinity), near.next(Infinity)], [1, 0])
  assert.equal(near.next(Infinity), -1)
})

test('who attacks on his way is awake in the frame in which he may look for a target again', () => {
  const state = Object.assign(Object.create(AIAttackMoveToState.prototype) as AIAttackMoveToState, { getMachineOwner: () => ({ getAI: () => ({ getNextMoodCheckTime: () => 160 }) }) })
  const at = (frame: number): boolean => {
    G.TheGameLogic = { getFrame: () => frame } as unknown as typeof G.TheGameLogic
    return state.canRest()
  }
  assert.deepEqual([at(100), at(153), at(155), at(160), at(200)], [true, true, false, false, false])
})

test('two units in a large battle that touch while one of them leaves the map do not end the game', () => {
  G.TheGameLogic = { getFrame: () => 1 } as unknown as typeof G.TheGameLogic
  Large.on = true
  const touches = (AIUpdateInterface.prototype.processCollision as (this: object, ...rest: unknown[]) => boolean).call({ isAiInDeadState: () => false, m_ignoreCollisionsUntil: 2 }, null, { friend_getPartitionData: () => null })
  Large.on = false
  assert.equal(touches, false)
})

test('of two units in a large battle that lock each other the one with less way to go is let through', () => {
  const before = G.TheAI
  G.TheAI = { pathfinder: () => ({ validMovementPosition_Bool_PathfindLayerEnum_LocomotorSet_Int_Int: () => false }) } as unknown as typeof G.TheAI
  try {
    const crowd = new LargeCrowd(0, 0, 1000, 1000)
    const west = crowd.add(unitAt(500, 500, 1), 0), east = crowd.add(unitAt(526, 500, 2, 12, true), 0)
    const ai = { getIgnoredObstacleID: () => 0, getLocomotorSet: () => null, m_isAttackPath: false } as unknown as AIUpdateInterface
    let went = 0, waited = 0
    for (let frame = 0; frame < 200; frame++) {
      crowd.settle()
      if (crowd.steer(west, ai, new Coord3D(900, 500, 0), 400, 2) > 1) went++
      if (crowd.steer(east, ai, new Coord3D(20, 500, 0), 500, 2) < 1) waited++
    }
    assert.ok(went > 90)
    assert.equal(waited, 200)
  } finally {
    G.TheAI = before
  }
})
