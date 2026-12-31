import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { G, Large, Object as GameObject } from '../src/engine/all.ts'

const before = { players: G.ThePlayerList }
afterEach(() => {
  G.ThePlayerList = before.players
  Large.on = false
})

// Only computer players ask what lies where, and in a large battle one can come and go in the middle of the game (takeover.ts).
test('what a large battle has counted for a computer player is taken back also when he is gone', () => {
  Large.on = true
  let hasComputer = true, counted = 0
  G.ThePlayerList = { hasComputer: () => hasComputer } as unknown as typeof G.ThePlayerList
  const building = Object.assign(Object.create(GameObject.prototype) as GameObject, { addValue: () => { counted++ }, removeValue: () => { counted = 0 } })
  building.handleValueMap()
  assert.equal(counted, 1)
  hasComputer = false
  building.handleValueMap()
  assert.equal(counted, 0)
})
