// The models of the map that a player has chosen were read and told to the crate while he was still in the menu. At the click the crate began anew, and then came an animation for a model that it had under no number any more:
// it gave up, and the engine drew the whole game by itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type CameraClass, type HAnimClass, Outside, type RenderObjClass, W3DProjectedShadow, W3DVolumetricShadow } from '../src/engine/all.ts'
import type { Recorder } from '../src/browser/d3d8record.ts'
import { TELL } from '../src/browser/d3d8tape.ts'
import { fits } from '../src/browser/cratemodels.ts'
import { CrateRows, movesOn } from '../src/browser/rows.ts'

test('a crate that has begun anew is told no animation of a model that it has learnt before', () => {
  const told: number[] = []
  const tape = { tellCrate: (what: number) => void told.push(what) } as unknown as Recorder
  const before = new CrateRows(tape), now = new CrateRows(tape)
  const model = { Crate_Model: { by: before.models, look: 0, tree: {}, animations: new Map() } } as unknown as RenderObjClass
  now.learnAnimation(model, {} as HAnimClass)
  assert.ok(!told.includes(TELL.ANIMATION))
})

// The rebel on a combat bike has the model of the one on foot. Ours took its place, and ran on the saddle, since his thing moved.
test('a rider is none of our men, and our vehicles ask for no soldier', () => {
  const own = { address: 'rebel.glb', men: 'men.glb', treads: [] }, soldier = { isKindOf: () => true }, bike = { isKindOf: () => false }
  assert.ok(fits(own, soldier) && !fits(own, bike) && !fits(own, null))
  assert.ok(fits({ address: 'tank.glb', men: null, treads: [] }, bike))
})

// The crate is told of whoever stands up to 80 steps beside the picture. All of them walked on there, and asked chance for their next movement at other times than in the original: a minute later dust and smoke were others.
test('who is beside the picture does not walk on, unless his shadow may reach into it', () => {
  const beside = (shadow: object | null, isSeen = false) => movesOn({ Is_Really_Visible: () => isSeen, Own_Shadow: shadow } as unknown as RenderObjClass)
  const [spot, volume] = [W3DProjectedShadow, W3DVolumetricShadow].map(kind => Object.create(kind.prototype) as object) as [object, object]
  assert.deepEqual([beside(null), beside(spot), beside(volume), beside(spot, true)], [false, false, true, true])
})

// A soldier who stood just beside the picture was within his reach of it, which is larger than he is. With the crate he walked on for 165 frames, in the original he stood still.
test('whether somebody at the edge of the picture is seen is not said by his reach alone', () => {
  const outside = new Outside({ Get_Frustum: () => ({ Planes: [{ D: 100, N: { X: 1, Y: 0, Z: 0 } }] }) } as unknown as CameraClass)
  assert.deepEqual([50, 95, 108, 112].map(x => outside.sees(x, 0, 0, 10)), [true, null, null, false])
  assert.equal(outside.sees(0, 0, 0, Infinity), null)
})
