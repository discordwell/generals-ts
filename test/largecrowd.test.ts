import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AIAttackMoveToState, AIStateType, AIUpdateInterface, Coord3D, G, GeometryInfo, GeometryType, Large, LargeCrowd, type Object as GameObject } from '../src/engine/all.ts'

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
  const ai = { getIgnoredObstacleID: () => 3, goesThroughOthers: () => false, getObject: () => null } as unknown as AIUpdateInterface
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
  const ai = { getIgnoredObstacleID: () => 0, goesThroughOthers: () => false, getObject: () => null } as unknown as AIUpdateInterface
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
    const ai = { getIgnoredObstacleID: () => 0, goesThroughOthers: () => false, getLocomotorSet: () => null, m_isAttackPath: false } as unknown as AIUpdateInterface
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

test('a page that shows a large battle for hours keeps no list of all who have ever moved', () => {
  const crowd = new LargeCrowd(0, 0, 1000, 1000)
  const places = Array.from({ length: 20 }, (_, i) => crowd.add(unitAt(40 * i, 500, i + 1), 0))
  const plays = (frames: number): number => {
    for (let frame = 0; frame < frames; frame++) {
      for (const place of places) crowd.moved(place)
      crowd.settle()
    }
    return Object.values(crowd).reduce<number>((sum, it) => sum + (Array.isArray(it) ? it.length : 0), 0)
  }
  assert.equal(plays(1000), plays(10))
})

test('whoever comes out of a factory in a large battle goes through those who stand before the door', () => {
  const before = G.TheAI
  G.TheAI = { pathfinder: () => ({ validMovementPosition_Bool_PathfindLayerEnum_LocomotorSet_Int_Int: () => false }) } as unknown as typeof G.TheAI
  try {
    const pace = (goesThrough: boolean): number => {
      const crowd = new LargeCrowd(0, 0, 1000, 1000)
      const driver = crowd.add(unitAt(500, 500, 1), 0)
      crowd.add(unitAt(526, 500, 2), 0)
      crowd.settle()
      return crowd.steer(driver, { getIgnoredObstacleID: () => 0, goesThroughOthers: () => goesThrough, getLocomotorSet: () => null } as unknown as AIUpdateInterface, new Coord3D(560, 500, 0), 60, 2)
    }
    assert.ok(pace(false) < 1)
    assert.equal(pace(true), 2)
  } finally {
    G.TheAI = before
  }
})

test('a unit does not stop before the door of its factory, with a rally point or without, but near the rally point it may', () => {
  const door = new Coord3D(10, 20, 0)
  const isComingOut = (index: number, end: Coord3D | null, state: AIStateType = AIStateType.AI_FOLLOW_EXITPRODUCTION_PATH): boolean => AIUpdateInterface.prototype.isComingOut.call({
    getAIStateType: () => state, friend_getCurrentGoalPathIndex: () => index, friend_getGoalPathPosition: (i: number) => i === 0 ? door : end,
  } as unknown as AIUpdateInterface)
  assert.deepEqual([isComingOut(0, null), isComingOut(1, door.clone()), isComingOut(1, new Coord3D(300, 20, 0)), isComingOut(0, door, AIStateType.AI_FOLLOW_PATH)], [true, true, false, false])
})
