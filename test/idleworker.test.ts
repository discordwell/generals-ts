import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G, type InGameUI, Object as GameObject, W3DInGameUI } from '../src/engine/all.ts'

test('a worker that vanishes at work after a saved game was loaded does not stay on the list of the idle ones', () => {
  const ui = G.TheInGameUI = Object.create(W3DInGameUI.prototype) as InGameUI
  ui.m_idleWorkers = Array.from({ length: 16 }, () => [])
  const worker = Object.create(GameObject.prototype) as GameObject
  Object.assign(worker, {
    m_behaviors: [], m_containedBy: null, isKindOf: () => true, handlePartitionCellMaintenance() {}, getControllingPlayer: () => ({ getPlayerIndex: () => 3 }),
  })
  ui.addIdleWorker(worker)
  assert.deepEqual(ui.m_idleWorkers[3], [worker])

  worker.onDestroy()
  assert.deepEqual(ui.m_idleWorkers[3], [])
})
