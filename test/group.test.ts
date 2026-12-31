import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AIGroup, CommandSourceType, Coord3D, G, KindOfType, type Object as GameObject, Path, PathfindLayerEnum, PlayerType, type Region3D } from '../src/engine/all.ts'

test('a unit that leaves its group with the order to go does not keep the others from going', () => {
  const { TheAI, TheTerrainLogic } = G
  const pathfinder = { removeGoal() {}, adjustDestination() {}, updateGoal() {} }
  G.TheAI = { getNextGroupID: () => 1, pathfinder: () => pathfinder, getAiData: () => ({ m_minVehiclesForGroup: 3 }) } as never
  G.TheTerrainLogic = {
    getLayerForDestination: () => PathfindLayerEnum.LAYER_GROUND, getLayerHeight: () => 0,
    getExtent: ({ lo, hi }: Region3D) => { lo.set_Real_Real_Real(0, 0, 0); hi.set_Real_Real_Real(2000, 2000, 0) },
  } as never
  const group = new AIGroup(), sent: number[] = []
  group.m_groundPath = new Path()
  group.m_groundPath.m_isOptimized = true
  for (let x = 0; x <= 1000; x += 10) group.m_groundPath.appendNode(new Coord3D(x, 500, 0), PathfindLayerEnum.LAYER_GROUND)
  const members = Array.from({ length: 5 }, (_, id) => {
    let kept = 0
    const ai = {
      isDoingGroundMovement: () => true, getLocomotorSet: () => null, setTmpValue: (value: number) => void (kept = value), getTmpValue: () => kept,
      aiFollowPath: () => {
        sent.push(id)
        if (id === 2) group.recompute()
      },
    }
    return {
      isDisabledByType: () => false, isKindOf: (kind: KindOfType) => kind === KindOfType.KINDOF_VEHICLE || kind === KindOfType.KINDOF_IMMOBILE, getAI: () => ai, getAIUpdateInterface: () => ai, getPosition: () => new Coord3D(10, 480 + id * 10, 0),
      getControllingPlayer: () => ({ getPlayerType: () => PlayerType.PLAYER_HUMAN }),
    } as unknown as GameObject
  })
  let next = null as { obj: GameObject; next: unknown } | null
  for (const obj of members.toReversed()) next = { obj, next }
  Object.assign(group.m_memberList, { first: next })
  assert.equal(group.friend_moveVehicleToPos(new Coord3D(1000, 500, 0), CommandSourceType.CMD_FROM_PLAYER), true)
  assert.deepEqual(sent.toSorted(), [0, 1, 2, 3, 4])
  Object.assign(G, { TheAI, TheTerrainLogic })
})
