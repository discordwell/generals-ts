// The models of the map that a player has chosen were read and told to the crate while he was still in the menu. At the click the crate began anew, and then came an animation for a model that it had under no number any more:
// it gave up, and the engine drew the whole game by itself.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Animatable3DObjClass, type CameraClass, D3DTS_VIEW, DX8Wrapper, type HAnimClass, Matrix4x4, Outside, type RenderObjClass, RenderObjClass_AnimMode, Stage, W3DProjectedShadow, W3DVolumetricShadow, WW3D } from '../src/engine/all.ts'
import type { Recorder } from '../src/browser/d3d8record.ts'
import { TELL } from '../src/browser/d3d8tape.ts'
import { fits, ownFor } from '../src/browser/cratemodels.ts'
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
  // In the first game a tree is a thing like all others, and our file has all of its leaves twice, for near by and for afar.
  assert.ok(!fits({ address: 'fir.glb', men: null, treads: [], isTree: true }, bike))
})
test('a rider has a file of his own, and nobody on foot gets it', () => {
  const file = (address: string, men: string | null) => ({ address, men, treads: [] }), kind = (isSoldier: boolean) => ({ isKindOf: () => isSoldier, getName: () => '' })
  const ours = new Map([['rebel', file('rebel.glb', 'men.glb')], ['rebel rider', file('rides.glb', null)], ['worker rider', file('worker.glb', null)]])
  assert.deepEqual([kind(true), kind(false), null].map(one => ownFor(ours, 'rebel', one)?.address), ['rebel.glb', 'rides.glb', undefined])
  assert.equal(ownFor(ours, 'worker', kind(true)), undefined)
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

// The flames of a rocket hang on a bone that goes up while the rocket itself stands on its pad: they stayed on the pad.
test('the bones of what the crate draws go on with its animation, also when it stands still', () => {
  const was = WW3D.Get_Sync_Time(), heights: number[] = []
  const rocket = Object.assign(Object.create(Animatable3DObjClass.prototype) as Animatable3DObjClass, {
    CurMotionMode: 2, IsTreeValid: true, HTree: { Get_Transform: () => null }, Validate_Transform() {},
    ModeAnim: { Motion: { Get_Frame_Rate: () => 30, Get_Num_Frames: () => 900 }, Frame: 0, AnimMode: RenderObjClass_AnimMode.ANIM_MODE_ONCE, LastSyncTime: 0, animDirection: 1, frameRateMultiplier: 1 },
    Update_Sub_Object_Transforms(this: { ModeAnim: { Frame: number }; IsTreeValid: boolean }) { heights.push(this.ModeAnim.Frame); this.IsTreeValid = true },
  })
  for (const time of [1000, 2000, 3000]) {
    WW3D.Sync(time)
    rocket.Progress_Drawn_Elsewhere()
    rocket.Get_Bone_Transform_int(1)
  }
  WW3D.Sync(was)
  assert.deepEqual(heights.map(Math.round), [30, 60, 90])
})

// Windows are drawn without a view, and the card hears of the camera with the engine's own next draw. Where the crate came first, as over the docks of the USA's second mission, it took nothing for the camera: no unit was in sight.
test('the crate has the camera again behind somebody who draws without one', () => {
  const was = DX8Wrapper.D3DDevice, heard: string[] = []
  DX8Wrapper.D3DDevice = { SetTransform: (_: number, { 12: x }: { 12: number }) => void heard.push(`view ${x}`) } as unknown as typeof DX8Wrapper.D3DDevice
  const rows = new CrateRows({ tellCrate() {}, turn: () => void heard.push('turn') } as unknown as Recorder), camera = new Matrix4x4(true)
  Object.assign(rows, { hasRows: true })
  camera.Row[3] = 7
  DX8Wrapper.Set_Transform(D3DTS_VIEW, camera)
  rows.turn(Stage.SOLID)
  rows.turn(Stage.SOLID)
  DX8Wrapper.D3DDevice = was
  assert.deepEqual(heard, ['view 7', 'turn', 'turn'])
})

// On a map of grass alone the lamps of all vehicles went out while the smoke of a tank that had started hung in the air: what one sees through waits for the effects then, and nobody had asked for them.
test('the effects have their turn also when the game has none, since only the crate knows what else hangs in the air', () => {
  const turns: number[] = [], rows = new CrateRows({ tellCrate() {}, turn: (stage: number) => void turns.push(stage) } as unknown as Recorder)
  Object.assign(rows, { effects: { isEmpty: true } })
  rows.turn(Stage.EFFECTS)
  assert.deepEqual(turns, [Stage.EFFECTS])
})
