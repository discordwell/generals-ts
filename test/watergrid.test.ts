import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FramePacer, G, GameEngine, type GameLogic, type GlobalData, WaterRenderObjClass, WaterRenderObjClass_WaterMeshData } from '../src/engine/all.ts'

/** The heights of a wave after these rounds of the engine, each with so many frames of the logic. */
function wave(rounds: readonly number[]): number[] {
  const water = new WaterRenderObjClass()
  water.m_meshDataSize = 1
  const mesh = (water.m_meshData = new WaterRenderObjClass_WaterMeshData(1))
  mesh.velocity[0] = 30
  mesh.preferredHeight[0] = 20
  mesh.status[0] = 1 // in motion
  water.m_doWaterGrid = water.m_meshInMotion = true
  WaterRenderObjClass.lastLogicFrame = 0

  let frame = 1
  const heights: number[] = []
  const quiet = { UPDATE() {}, update() {}, propagateMessages() {} }
  const visual = { UPDATE: () => water.update() }
  let due = 0
  const pacer = new FramePacer()
  pacer.takeLogicFrames = () => due
  pacer.isCoupled = () => false
  Object.assign(G, {
    TheWritableGlobalData: { m_gravity: -1 } as GlobalData, TheFramePacer: pacer, TheRadar: quiet, TheAudio: quiet, TheMessageStream: quiet, TheParticleSystemManager: quiet, TheTerrainVisual: visual,
    TheGameClient: { UPDATE: () => visual.UPDATE() },
    TheGameLogic: { getFrame: () => frame, isGamePaused: () => false, UPDATE: () => { heights.push(mesh.height[0]!); frame++ } } as unknown as GameLogic,
  })
  const engine = new (GameEngine as unknown as new () => GameEngine)()
  for (due of rounds) engine.update()
  return heights
}

// The original runs one frame of the logic with each picture, so no comparison sees this. The logic asks for these heights: who stands under water drowns.
test('the waves of the water grid are the same for the logic when it catches up behind slow pictures', () => {
  const heights = wave(Array<number>(12).fill(1))
  assert.ok(new Set(heights).size > 6)
  assert.deepEqual(wave([1, 3, 2, 4, 2]), heights)
})
