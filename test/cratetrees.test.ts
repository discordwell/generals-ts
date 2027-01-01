// A tree that has fallen sinks into the ground. The crate took its foot down with it, and since a tree sways the more the higher it is above its foot, its leaves swung farther than in the original.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { footOf } from '../src/browser/trees.ts'
import { Vector3, W3DToppleState } from '../src/engine/all.ts'

test('the foot of a tree stays where it was while it sinks', () => {
  const { TOPPLE_UPRIGHT, TOPPLE_FALLING, TOPPLE_DOWN } = W3DToppleState, feet: number[] = []
  const at = (m_toppleState: W3DToppleState, z: number) => footOf(feet, 3, { m_toppleState, location: new Vector3(0, 0, z) })
  assert.deepEqual([at(TOPPLE_UPRIGHT, 20), at(TOPPLE_FALLING, 20), at(TOPPLE_DOWN, 19), at(TOPPLE_DOWN, 10)], [20, 20, 20, 20])
  // Another one in its place, and one that lay there already when it was told
  assert.equal(at(TOPPLE_UPRIGHT, 5), 5)
  assert.equal(footOf([], 0, { m_toppleState: TOPPLE_DOWN, location: new Vector3(0, 0, 7) }), 7)
})
