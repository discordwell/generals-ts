// How far out the camera may go (src/engine/reach.ts): who sees farther knows more, so it has to be the same for all who sit in a room.

import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import {
  cameraHeightFactor, Comfort, enforceReach, G, GameInfoToAsciiString, MOST_REACH, Money, ParseAsciiStringToGameInfo, RULES_LARGE_BATTLES, RULES_ORIGINAL, SkirmishGameInfo, USUAL_REACH, usualHeightFactor, W3DView,
} from '../src/engine/all.ts'

/** What each player chooses for himself: src/browser/page/comfort.ts */
const CHOICES = { original: [false, 1], high: [true, 1], highest: [true, 1.5] } as const
function heightsOf(choice: keyof typeof CHOICES, width = 1440): { usual: number; most: number } {
  Object.assign(G, { TheDisplay: { getWidth: () => width, getHeight: () => 900 } })
  ;[Comfort.m_fitWideScreens, Comfort.m_cameraHeight] = CHOICES[choice]
  return { usual: usualHeightFactor(), most: cameraHeightFactor() }
}
afterEach(() => {
  enforceReach(RULES_ORIGINAL, '', USUAL_REACH, false)
  ;[Comfort.m_fitWideScreens, Comfort.m_cameraHeight] = [false, 1]
  Object.assign(G, { TheDisplay: null })
})
const wide = Math.fround(1.2) // 1440 by 900 beside 4:3

test('in a room all see as far as its host lets them, whatever each has chosen for himself', () => {
  for (const asked of [125, 150]) {
    enforceReach(RULES_LARGE_BATTLES, '', asked, true)
    for (const choice of ['original', 'high', 'highest'] as const) assert.equal(heightsOf(choice).most, Math.fround((1440 / 900 / (4 / 3)) * (asked / 100)), `${choice} at ${asked}`)
  }
  // The usual is the height of today, and nobody goes beyond it.
  enforceReach(RULES_LARGE_BATTLES, '', USUAL_REACH, true)
  assert.deepEqual(heightsOf('high'), { usual: wide, most: wide })
  assert.deepEqual(heightsOf('highest'), { usual: wide, most: wide })
  // Nor with pro rules, whatever the room said before.
  enforceReach(RULES_LARGE_BATTLES, 'noAuroras', MOST_REACH, true)
  assert.deepEqual(heightsOf('highest'), { usual: wide, most: wide })
})

test('a game begins at the usual height, and the original, missions and a game alone keep the heights that they had', () => {
  enforceReach(RULES_LARGE_BATTLES, '', MOST_REACH, false)
  assert.deepEqual(heightsOf('high'), { usual: wide, most: Math.fround(1.8) })
  for (const isRoom of [false, true]) {
    enforceReach(RULES_ORIGINAL, '', MOST_REACH, isRoom)
    assert.deepEqual(heightsOf('original'), { usual: 1, most: 1 })
    assert.deepEqual(heightsOf('highest'), { usual: Math.fround(1.8), most: Math.fround(1.8) })
  }
})

test('the camera stands at the usual height first, and the wheel takes it out from there to the end and no farther', () => {
  heightsOf('high')
  Object.assign(G, { TheWritableGlobalData: { m_maxCameraHeight: 300, m_minCameraHeight: 100 }, TheTerrainLogic: { getGroundHeight: () => 0 } })
  Comfort.m_wheelSteps = 6
  const begin = (asked: number): W3DView => {
    enforceReach(RULES_LARGE_BATTLES, '', asked, true)
    const view: W3DView = Object.assign(Object.create(W3DView.prototype), { m_heightScale: 1, m_minHeightAboveGround: 100, m_zoomLimited: true, m_pos: { x: 0, y: 0 }, m_cameraOffset: { z: 300 }, stopCameraMovements() {}, setCameraTransform() {} })
    view.limitHeight()
    view.setZoomToDefault()
    return view
  }
  try {
    const usual = begin(USUAL_REACH), far = begin(MOST_REACH)
    assert.equal(far.m_heightAboveGround, usual.m_heightAboveGround)
    assert.equal(far.getWheelStep(), usual.getWheelStep())
    for (const view of [usual, far]) for (let i = 0; i < 20; i++) view.zoomBy(view.getWheelStep())
    assert.equal(usual.m_heightAboveGround, 360)
    assert.equal(far.m_heightAboveGround, 540)
  } finally {
    Comfort.m_wheelSteps = 0
  }
})

test('the settings of a game say how far out its camera goes, and only if that is not the usual', () => {
  Object.assign(G, {
    TheGameText: { fetch: (label: string) => label },
    TheGameState: { realMapPathToPortableMapPath: (path: string) => path, portableMapPathToRealMapPath: (path: string) => path },
    TheWritableGlobalData: { m_defaultStartingCash: new Money() }, TheMapCache: { getMapExtension: () => 'map', findMap: () => null },
  })
  const game = new SkirmishGameInfo()
  game.setMap('maps\\small\\small.map')
  const before = GameInfoToAsciiString(game)
  game.setReach(MOST_REACH)
  const settings = GameInfoToAsciiString(game)
  assert.equal(settings, before.replace(/;$/, 'Z150:;'))
  for (const [said, is] of [['Z150:', 150], ['Z125:', 125], ['Z9000:', MOST_REACH], ['Z1:', USUAL_REACH], ['Z-3:', USUAL_REACH], ['Zx:', USUAL_REACH], ['', USUAL_REACH]] as const) {
    const read = new SkirmishGameInfo()
    assert.ok(ParseAsciiStringToGameInfo(read, settings.replace('Z150:', said)), said)
    assert.equal(read.getReach(), is, said)
  }
})
