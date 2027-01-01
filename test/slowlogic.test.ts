import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Display, FilterTypes, FramePacer, G, GameEngine, type GameClient, type GameLogic, type GlobalData, type Network, type View } from '../src/engine/all.ts'
import { Clock } from '../src/engine/clock.ts'

/**
 * Twenty seconds of a machine that needs so many milliseconds for a picture and for a frame of the logic, on a screen with 60 pictures a second. In a room the frames come from the line, 30 a second, and between two rounds
 * worker.ts runs those that are due. `people`: so many play there.
 */
function play(picture: number, logic: number, isInRoom = false, people = 1, elsewhere: GameEngine['m_logicElsewhere'] = null): { frames: number; longest: number } {
  const TICK = 1000 / 60
  let now = 0, frames = 0, drawn = 0, longest = 0
  const quiet = { UPDATE() {}, update() {}, propagateMessages() {} }
  const framesDue = (): number => Math.floor(now * 30 / 1000) - frames
  const network = {
    ...quiet, liteupdate() {}, isInGame: () => true, isFrameDataReady: () => true, isCatchingUp: () => false, framesDue: () => Math.min(framesDue(), 30), getLastFrame: () => frames, getTime: () => now * 30 / 1000,
    getWait: () => (framesDue() > 0 ? 0 : 5), getLocalPlayerID: () => 0, getNumPlayers: () => people,
  } as unknown as Network
  const pacer = new FramePacer()
  pacer.m_between = true
  Clock.QueryPerformanceCounter = () => now
  Object.assign(G, {
    TheFramePacer: pacer, TheRadar: quiet, TheAudio: quiet, TheMessageStream: quiet, TheParticleSystemManager: quiet, TheTerrainVisual: quiet, TheNetwork: isInRoom ? network : null,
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
  engine.m_logicElsewhere = elsewhere && { ...elsewhere, UPDATE(isFollowed) {
    G.TheGameLogic!.UPDATE()
    elsewhere.UPDATE(isFollowed)
  } }
  for (let last = 0; now < 20_000; now = Math.ceil((now + 1e-6) / TICK) * TICK) {
    pacer.update((now - last) / 1000, 30)
    last = now
    engine.update()
    // What came meanwhile is heard before the next picture.
    for (let i = 0; isInRoom && i < 4 && framesDue() > 0; i++) engine.runDue()
  }
  return { frames, longest }
}

// The original draws one picture for each frame of the logic, so no comparison sees this. With 57 ms for what is only to be seen a battle of 2,000 went at 42 % of its speed, though its logic had time enough.
test('a second of the game takes a second as long as the logic alone has time for it, and the pictures get what is left, alone and in a room', () => {
  for (const isInRoom of [false, true]) {
    for (const [picture, logic] of [[8, 20], [15, 23], [15, 30], [57, 22], [75, 5], [150, 10]] as const) {
      const { frames, longest } = play(picture, logic, isInRoom), where = `${isInRoom ? 'in a room' : 'alone'}, ${picture} and ${logic}`
      assert.ok(frames >= 585, `${where}: only ${frames} frames of 600`)
      assert.ok(longest < 2 * Math.max(picture + logic, 125) + logic, `${where}: ${longest} ms without a picture`)
    }
  }
})

test('a machine whose logic alone is too slow still shows pictures, and does nothing else meanwhile', () => {
  for (const isInRoom of [false, true]) {
    for (const [picture, logic] of [[10, 40], [20, 45], [60, 90]] as const) {
      const { frames, longest } = play(picture, logic, isInRoom), where = `${isInRoom ? 'in a room' : 'alone'}, ${picture} and ${logic}`
      assert.ok(longest < 290, `${where}: ${longest} ms without a picture`)
      assert.ok(frames * logic > 20_000 * 0.7, `${where}: only ${frames} frames`)
    }
  }
})

test('where others play too the pictures give way before their clock does, and still come', () => {
  for (const [picture, logic] of [[15, 27], [15, 30], [23, 28]] as const) {
    const { frames, longest } = play(picture, logic, true, 2)
    assert.ok(frames >= 590, `${picture} and ${logic}: the others have ${frames} frames of 600`)
    assert.ok(longest < 290, `${picture} and ${logic}: ${longest} ms without a picture`)
  }
  // What no machine can do in the time is as fast as it can be: four whole frames and a picture in 183 ms, and 500 is the most without any picture.
  const { frames, longest } = play(10, 40, true, 2)
  assert.ok(frames >= 430 && longest < 290, `${frames} frames, ${longest} ms`)
  assert.ok(play(8, 20, true, 2).longest < 85, 'as ever when there is time for all')
})

test('only the last of several frames without a picture between them is told of', () => {
  const followed: boolean[] = []
  let caughtUp = 0
  play(57, 22, false, 1, { UPDATE: isFollowed => void followed.push(isFollowed === true), catchUp: () => caughtUp++ })
  const pictures = followed.filter(is => !is).length
  assert.ok(pictures > 50 && pictures < 200 && followed.length > 585, `${pictures} of ${followed.length}`)
  assert.ok(caughtUp > 0)
})

test('the time in which a map was loaded, or nobody saw the page, is none of the game', () => {
  const pacer = new FramePacer()
  play(8, 20)
  pacer.m_isElsewhere = true
  G.TheFramePacer = pacer
  const due = (seconds: number): number => (pacer.update(seconds, 30), pacer.takeLogicFrames())
  due(1 / 30)
  assert.equal(due(0.5), 15)
  pacer.forgive()
  assert.equal(due(12), 1)
  // What is late for longer than a second nobody sees in a hurry.
  assert.equal(due(12), 30)
})
