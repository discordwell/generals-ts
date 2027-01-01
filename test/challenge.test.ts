import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import {
  aimBeam, canWait, ChallengeLoadScreen, Clock, Comfort, Coord3D, type Drawable, FilterModes, FilterTypes, type FramePacer, G, GameLogic, NameKeyGenerator, type Outside, ScreenMotionBlurFilter, W3DDisplay, W3DLaserDraw,
  W3DModelDraw, W3DProjectileStreamDraw, W3DRopeDraw, W3DShaderManager, W3DTracerDraw, W3DView,
} from '../src/engine/all.ts'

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

test('a battle whose map is loaded begins when the other general has ended his sentence on the screen before it, and nobody waits for a sound that never ends', () => {
  let now = 0, isPlaying = (): boolean => false
  Clock.timeGetTime = () => now
  Object.assign(G, { TheGameEngine: { getQuitting: () => false }, TheKeyboard: null, TheAudio: { update() {}, isCurrentlyPlaying: () => isPlaying() } })
  const waits = (plays: () => boolean): number => {
    const begun = now, screen = Object.assign(Object.create(ChallengeLoadScreen.prototype) as object, { m_taunt: { voice: 1, length: 3000, ends: null }, update_Int() {} })
    const logic = Object.assign(Object.create(GameLogic.prototype) as { isReady(): boolean }, { m_loadScreen: screen, m_rehearsal: () => 1, m_rehearsedAt: now, m_beginsElsewhere: null })
    isPlaying = plays
    while (!logic.isReady() && now < begun + 10_000) now += 100
    assert.ok(logic.isReady())
    return now - begun
  }
  assert.equal(waits(() => now < 2500), 2500)
  assert.equal(waits(() => true), 3000)
  assert.equal(waits(() => false), 0) // The player has switched voices off.
})

// The beam of a particle cannon stands halfway up to where it begins. Seen from near that is above the picture, and the beam was not drawn there, while the ground burned.
test('a beam is drawn also when its middle is out of the picture, and nobody else is', () => {
  const nowhere = { has: () => true } as unknown as Outside, here = { has: () => false } as unknown as Outside
  const draw = (m_isLong: boolean): Drawable => ({ m_isLong, isKindOf: () => false, getPosition: () => null, getDrawableGeometryInfo: () => ({ getBoundingSphereRadius: () => 10 }) }) as unknown as Drawable
  assert.deepEqual([canWait(draw(true), nowhere), canWait(draw(false), nowhere), canWait(draw(false), here)], [false, true, false])
  assert.ok([W3DLaserDraw, W3DProjectileStreamDraw, W3DRopeDraw, W3DTracerDraw].every(kind => kind.prototype.isLong()) && !W3DModelDraw.prototype.isLong())
})
test('the beam of a particle cannon is heard from as low as in the original, however high the camera may stand', () => {
  let height = 0, top = 0
  const update = { initLaser: (_parent: null, _target: null, from: Coord3D, to: Coord3D) => void (top = from.z, height = (from.z + to.z) / 2) }
  const beam = { findClientUpdateModule: () => update, setPosition: (pos: Coord3D) => void (height = pos.z) } as unknown as Drawable
  Comfort.m_fitWideScreens = true
  Object.assign(G, { TheDisplay: { getWidth: () => 1920, getHeight: () => 1080 }, TheNameKeyGenerator: new NameKeyGenerator() })
  aimBeam(beam, new Coord3D(1, 2, 10))
  Comfort.m_fitWideScreens = false
  assert.ok(top > 600)
  assert.equal(height, 260)
})
