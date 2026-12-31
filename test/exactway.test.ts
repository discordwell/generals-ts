import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AIFollowWaypointPathExactState, G, StateExitType } from '../src/engine/all.ts'

// Both originals crash here, so that no comparison shows it: a script sends a unit along a way "exactly", the unit has no locomotor, and the next order ends that.
test('a unit without a locomotor can stop to follow a way exactly', () => {
  const said: unknown[] = []
  const ai = new Proxy({}, { get: (_, name) => (...args: unknown[]) => { said.push([name, ...args]); return null } })
  const state = Object.assign(Object.create(AIFollowWaypointPathExactState.prototype), { m_lastWaypoint: null, getMachineOwner: () => ({ getAI: () => ai, getTeam: () => null }) })
  G.TheAudio = { removeAudioEvent: () => {} } as never
  state.onExit(StateExitType.EXIT_NORMAL)
  assert.deepEqual(said.at(-2), ['setCanPathThroughUnits', false])
  assert.deepEqual(said.at(-1), ['getCurLocomotor'])
})
