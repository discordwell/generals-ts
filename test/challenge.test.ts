import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { ChallengeLoadScreen, Clock, type Coord3D, FilterModes, FilterTypes, type FramePacer, G, GameEngine, ScreenMotionBlurFilter, W3DDisplay, W3DShaderManager, W3DView } from '../src/engine/all.ts'

const { timeGetTime } = Clock, { canRenderToTexture } = W3DShaderManager
afterEach(() => {
  Clock.timeGetTime = timeGetTime
  W3DShaderManager.canRenderToTexture = canRenderToTexture
})

// The opening of a battle of the challenge blurs the camera from one place to the next, and a second later the script lets it glide to the player's base. Where the card was behind the jump came after that and ended the glide.
test('a blur takes as many frames when the card is too slow for pictures, and the camera has jumped before the script moves it on', () => {
  W3DShaderManager.canRenderToTexture = () => true
  new ScreenMotionBlurFilter().init()
  let frame = 0
  const jumps: number[] = [], there = { x: 5, y: 6, z: 7 } as Coord3D
  const view = Object.assign(Object.create(W3DView.prototype) as W3DView, { m_viewFilter: FilterTypes.FT_VIEW_MOTION_BLUR_FILTER, lookAt: () => void jumps.push(frame) })
  Object.assign(G, { TheTacticalView: view, TheWritableGlobalData: {}, TheGameLogic: { getFrame: () => frame, isLoadingMap: () => false }, TheFramePacer: { m_drawsNothing: true, m_drawsBetween: false } as FramePacer })
  view.setViewFilterPos(there)
  view.setViewFilterMode(FilterModes.FM_VIEW_MB_IN_AND_OUT_SATURATE)
  const display = Object.assign(Object.create(W3DDisplay.prototype) as { renderFrame(now: number): void }, { m_viewList: view })
  const ends = (): boolean => view.getViewFilterType() === FilterTypes.FT_VIEW_DEFAULT
  while (!ends() && frame < 100) {
    frame++
    display.renderFrame(0)
  }
  assert.deepEqual([jumps, frame], [[12], 24])
})

test('the last words on the screen before a battle are heard, less half the time in which a map is loaded', () => {
  const engine = new (GameEngine as unknown as new () => GameEngine)(), nothing = { update() {}, draw() {} }
  let now = 0, isPlaying = true
  Clock.timeGetTime = () => now
  Object.assign(G, { TheGameEngine: engine, TheKeyboard: null, TheWindowManager: nothing, TheDisplay: nothing, TheGameLogic: { m_mapLoadedIn: 3000 }, TheAudio: { ...nothing, isCurrentlyPlaying: () => isPlaying } })
  const screen = Object.create(ChallengeLoadScreen.prototype) as { letSpeak(voice: number, length: number): void }
  const takes = (length: number): number => {
    const begun = now
    for (screen.letSpeak(1, length); engine.isWaiting() && now < begun + 10_000; now += 100) engine.update()
    return now - begun
  }
  assert.ok(Math.abs(takes(5500) - 4000) <= 100)
  assert.ok(takes(1400) <= 100)
  isPlaying = false // The player has switched voices off.
  assert.ok(takes(5500) <= 100)
})
