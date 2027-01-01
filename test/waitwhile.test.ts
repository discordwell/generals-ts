import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type FramePacer, G, GameEngine, type GameLogic } from '../src/engine/all.ts'

// Without a screen there are no films, so no comparison sees this.
test('a frame of the logic in which a film begins is the last one until the film is over, also when the logic has some to make up for', () => {
  const engine = new (GameEngine as unknown as new () => GameEngine)()
  const nothing = { UPDATE() {}, update() {}, propagateMessages() {} }
  G.TheRadar = G.TheAudio = G.TheGameClient = G.TheMessageStream = G.TheParticleSystemManager = G.TheTerrainVisual = nothing as never
  G.TheFramePacer = { takeLogicFrames: () => 3, isLogicFirst: () => false, isCoupled: () => false } as FramePacer
  let frames = 0
  let pictures = 2
  G.TheGameLogic = { isGamePaused: () => false, UPDATE: () => void (frames++ === 0 && engine.waitWhile(() => --pictures > 0)) } as unknown as GameLogic
  const after = (): number[] => {
    engine.update()
    return [frames, pictures]
  }
  assert.deepEqual([after(), after(), after(), after()], [[1, 2], [1, 1], [1, 0], [4, 0]])
})
