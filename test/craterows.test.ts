// The models of the map that a player has chosen were read and told to the crate while he was still in the menu. At the click the crate began anew, and then came an animation for a model that it had under no number any more:
// it gave up, and the engine drew the whole game by itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { HAnimClass, RenderObjClass } from '../src/engine/all.ts'
import type { Recorder } from '../src/browser/d3d8record.ts'
import { TELL } from '../src/browser/d3d8tape.ts'
import { CrateRows } from '../src/browser/rows.ts'

test('a crate that has begun anew is told no animation of a model that it has learnt before', () => {
  const told: number[] = []
  const tape = { tellCrate: (what: number) => void told.push(what) } as unknown as Recorder
  const before = new CrateRows(tape), now = new CrateRows(tape)
  const model = { Crate_Model: { by: before.models, look: 0, tree: {}, animations: new Map() } } as unknown as RenderObjClass
  now.learnAnimation(model, {} as HAnimClass)
  assert.ok(!told.includes(TELL.ANIMATION))
})
