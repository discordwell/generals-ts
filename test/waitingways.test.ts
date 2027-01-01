// With the engine in Rust the page keeps of its path finder what is asked of the ground (Pathfinder.letUnitsGo).
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { G, Large, type ObjectID, Pathfinder } from '../src/engine/all.ts'

const { TheGameLogic, TheTerrainLogic, TheAI } = G
afterEach(() => {
  Object.assign(G, { TheGameLogic, TheTerrainLogic, TheAI })
  Large.on = false
})

test('who asked for a way in the first frame, before the engine in Rust had the units, is not looked for at the page: a rally point in a mission made the page search there without an end', () => {
  for (const isLarge of [false, true]) {
    Large.on = isLarge
    let searches = 0
    const unit = { getAIUpdateInterface: () => ({ doPathfind: () => void searches++ }) }
    Object.assign(G, {
      TheGameLogic: { findObjectByID: () => unit, getFrame: () => 1 },
      TheTerrainLogic: { getExtent: (extent: { lo: object; hi: object }) => void [Object.assign(extent.lo, { x: 0, y: 0 }), Object.assign(extent.hi, { x: 100, y: 100 })] },
    })
    const ask = (): Pathfinder => {
      const pathfinder = new Pathfinder()
      Object.assign(pathfinder, { m_isMapReady: true, m_zoneManager: { needToCalculateZones: () => false } })
      pathfinder.queueForPath(5 as ObjectID)
      pathfinder.queueForPath(6 as ObjectID)
      return pathfinder
    }
    ask().processPathfindQueue()
    assert.equal(searches, 2)
    const pathfinder = ask()
    pathfinder.letUnitsGo()
    pathfinder.processPathfindQueue()
    assert.equal(searches, 2)
  }
})
