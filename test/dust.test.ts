// A mission began with a crowd of riders, and then the camera went elsewhere. They came to a stand beside the picture, where nobody draws them any more, and went on raising dust: more than a thousand puffs, and for the
// cloud and the smoke in the picture there was hardly room among the puffs that may fly at a time.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Coord3D, Drawable, type DrawModule, G, type Object as Thing, type PhysicsBehavior, W3DTankDraw, W3DTankTruckDraw, W3DTruckDraw } from '../src/engine/all.ts'

/** The particle systems of one vehicle, by their numbers, and which of them bring forth anything */
const running = new Map<number, boolean>()
G.TheParticleSystemManager = {
  findParticleSystem: (id: number) => (running.has(id) ? { start: () => running.set(id, true), stop: () => running.set(id, false), setSizeMultiplier() {}, setVelocityMultiplier() {}, setBurstCountMultiplier() {} } : null),
} as unknown as typeof G.TheParticleSystemManager

const moving = { isMotive: () => true, getVelocity: () => new Coord3D(3, 0, 0), getAcceleration: () => new Coord3D(1, 0, 0), getTurning: () => 1 } as unknown as PhysicsBehavior
const thing = { isSignificantlyAboveTerrain: () => false, getID: () => 1 } as unknown as Thing

function draws(module: DrawModule, parts: object): Drawable {
  const draw: Drawable = Object.assign(Object.create(Drawable.prototype), { getDrawModules: () => [module], isDrawableEffectivelyHidden: () => false })
  Object.assign(module, { getDrawable: () => draw, getFullyObscuredByShroud: () => false, createEmitters() {}, createTreadEmitters() {} }, parts)
  return draw
}
G.TheAudio = { addAudioEvent() {} } as unknown as typeof G.TheAudio
const sound = { setObjectID() {}, setPlayingHandle() {}, getPlayingHandle: () => 0, isCurrentlyPlaying: () => false }
const howMany = (): number => [...running.values()].filter(Boolean).length

for (const kind of [W3DTruckDraw, W3DTankTruckDraw]) test(`who waits beside the picture raises no dust until he is in it again: ${kind.name}`, () => {
  const module = Object.create(kind.prototype) as W3DTruckDraw, draw = draws(module, { m_truckEffectIDs: [1, 2, 3], m_areEmittersOn: null, m_powerslideSound: sound, m_landingSound: sound })
  running.clear()
  for (const id of [1, 2, 3]) running.set(id, false)
  module.raiseDust(thing, moving, 2, 0)
  assert.equal(howMany(), 3)
  draw.calm()
  assert.equal(howMany(), 0)
  module.raiseDust(thing, moving, 2, 0)
  assert.equal(howMany(), 3)
  // What was under the shroud has new ones, and they run from the beginning.
  Object.assign(module, { m_areEmittersOn: null })
  draw.calm()
  assert.equal(howMany(), 0)
})

test('who waits beside the picture raises no dust until he is in it again: W3DTankDraw', () => {
  const module = Object.create(W3DTankDraw.prototype) as W3DTankDraw, draw = draws(module, { m_treadDebrisIDs: [4, 5], m_throwsDebris: false })
  running.clear()
  for (const id of [4, 5]) running.set(id, false)
  module.raiseDust(moving)
  assert.equal(howMany(), 2)
  draw.calm()
  assert.equal(howMany(), 0)
  module.raiseDust(moving)
  assert.equal(howMany(), 2)
})
