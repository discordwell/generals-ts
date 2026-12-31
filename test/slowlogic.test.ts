import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Display, FilterTypes, FramePacer, G, GameEngine, type GameClient, type GameLogic, type GlobalData, type View } from '../src/engine/all.ts'
import { Clock } from '../src/engine/clock.ts'

/** Twenty seconds of a machine that needs so many milliseconds for a picture and for a frame of the logic, on a screen with 60 pictures a second. */
function play(picture: number, logic: number): { frames: number; longest: number } {
  const TICK = 1000 / 60
  let now = 0, frames = 0, drawn = 0, longest = 0
  const quiet = { UPDATE() {}, update() {}, propagateMessages() {} }
  const pacer = new FramePacer()
  pacer.m_between = true
  Clock.QueryPerformanceCounter = () => now
  Object.assign(G, {
    TheFramePacer: pacer, TheRadar: quiet, TheAudio: quiet, TheMessageStream: quiet, TheParticleSystemManager: quiet, TheTerrainVisual: quiet, TheNetwork: null,
    TheTacticalView: { getTimeMultiplier: () => 1, isTimeFrozen: () => false, isCameraMovementFinished: () => true, getViewFilterType: () => FilterTypes.FT_VIEW_DEFAULT } as unknown as View,
    TheDisplay: { isMoviePlaying: () => false } as unknown as Display,
    TheWritableGlobalData: { m_TiVOFastMode: false } as unknown as GlobalData,
    TheGameLogic: { isGamePaused: () => false, isInReplayGame: () => false, UPDATE: () => { now += logic; frames++ } } as unknown as GameLogic,
  })
  const draw = (): void => {
    now += picture
    if (drawn > 0) longest = Math.max(longest, now - drawn)
    drawn = now
  }
  G.TheGameClient = { UPDATE: draw, updateBetween: draw } as unknown as GameClient
  const engine = new (GameEngine as unknown as new () => GameEngine)()
  for (let last = 0; now < 20_000; now = Math.ceil((now + 1e-6) / TICK) * TICK) {
    pacer.update((now - last) / 1000, 30)
    last = now
    engine.update()
  }
  return { frames, longest }
}

// The original draws one picture for each frame of the logic, so no comparison sees this.
test('when the logic takes longer than its frames last the game slows down and pictures still come', () => {
  assert.ok(play(8, 20).frames >= 598, 'as fast as ever when there is time for all')
  for (const [picture, logic] of [[15, 23], [15, 30], [10, 40], [20, 45]] as const) {
    const { frames, longest } = play(picture, logic)
    assert.ok(longest < 85, `${picture} and ${logic}: ${longest} ms without a picture`)
    assert.ok(frames * logic > 20_000 * 0.5, `${picture} and ${logic}: only ${frames} frames`)
  }
})
