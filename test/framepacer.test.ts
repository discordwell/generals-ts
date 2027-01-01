import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AnimTypes, AnimateWindowManager, BETWEEN, Clock, type Display, FilterTypes, FramePacer, G, GameEngine, type GameWindow, type GlobalData, type View, W3DDisplay, WW3D } from '../src/engine/all.ts'

// The original and the reference have no pictures between the frames of the logic, so no comparison sees this.
let filter: FilterTypes = FilterTypes.FT_VIEW_DEFAULT
G.TheTacticalView = { getTimeMultiplier: () => 1, isTimeFrozen: () => false, isCameraMovementFinished: () => true, getViewFilterType: () => filter } as unknown as View
G.TheDisplay = { isMoviePlaying: () => false } as unknown as Display
G.TheWritableGlobalData = { m_TiVOFastMode: false } as unknown as GlobalData

test('pictures come between the frames of the logic again when black and white has faded out', () => {
  const pacer = new FramePacer()
  pacer.m_between = true
  const isCoupled = (type: FilterTypes): boolean => {
    filter = type
    return pacer.isCoupled()
  }
  // ScreenBWFilter leaves FT_NULL_FILTER behind.
  assert.deepEqual([FilterTypes.FT_VIEW_DEFAULT, FilterTypes.FT_VIEW_BW_FILTER, FilterTypes.FT_NULL_FILTER].map(isCoupled), [false, true, false])
})

test('logic and picture take turns also when a script begins to fly the camera and when it is there', () => {
  const order: string[] = [], quiet = { UPDATE() {}, update() {}, propagateMessages() {} }, usual = { ...G }
  let time = 0, frame = 0
  Clock.QueryPerformanceCounter = () => time
  const pacer = new FramePacer()
  pacer.m_isElsewhere = true
  Object.assign(G, {
    TheFramePacer: pacer, TheRadar: quiet, TheAudio: quiet, TheMessageStream: quiet, TheParticleSystemManager: quiet, TheTerrainVisual: quiet, TheNetwork: null, TheInGameUI: { isCameraTrackingDrawable: () => false },
    TheTacticalView: { getTimeMultiplier: () => 1, isTimeFrozen: () => false, isCameraMovementFinished: () => frame < 5 || frame >= 12, getViewFilterType: () => FilterTypes.FT_VIEW_DEFAULT, getCameraLock: () => 0 },
    TheGameLogic: { isGamePaused: () => false, isInReplayGame: () => false, UPDATE: () => { frame++; order.push('logic') } },
    TheGameClient: { UPDATE: () => void order.push('picture'), moveCamera() {} },
  })
  const engine = new (GameEngine as unknown as new () => GameEngine)()
  for (let i = 0; i < 20; i++) {
    time += 1000 / 30
    pacer.update(1 / 30, 30)
    engine.update()
  }
  Object.assign(G, usual)
  // W3DDisplay.draw takes a frame that comes twice for frozen time, and goes on by itself until the camera is there.
  assert.deepEqual(order, Array.from({ length: 20 }, () => ['logic', 'picture']).flat())
})

test('no frame of the logic comes between a script that sends the camera somewhere and the picture that shows it there, however late the machine is', () => {
  const order: string[] = [], quiet = { UPDATE() {}, update() {}, propagateMessages() {} }, usual = { ...G }, clock = Clock.QueryPerformanceCounter
  let time = 0, frame = 0, isThere = true
  Clock.QueryPerformanceCounter = () => time
  const pacer = new FramePacer()
  pacer.m_isElsewhere = true
  Object.assign(G, {
    TheFramePacer: pacer, TheRadar: quiet, TheAudio: quiet, TheMessageStream: quiet, TheParticleSystemManager: quiet, TheTerrainVisual: quiet, TheNetwork: null, TheInGameUI: { isCameraTrackingDrawable: () => false },
    TheTacticalView: { getTimeMultiplier: () => 1, isTimeFrozen: () => false, isCameraMovementFinished: () => isThere, getViewFilterType: () => FilterTypes.FT_VIEW_DEFAULT, getCameraLock: () => 0 },
    TheGameLogic: { isGamePaused: () => false, isInReplayGame: () => false, UPDATE: () => { if (++frame === 5) isThere = false; order.push(`logic ${frame}`) } },
    TheGameClient: { UPDATE: () => { isThere = true; order.push('picture') }, moveCamera() {} },
  })
  const engine = new (GameEngine as unknown as new () => GameEngine)()
  for (let i = 0; i < 4; i++) {
    time += 100
    pacer.update(0.1, 30)
    engine.update()
  }
  Object.assign(G, usual)
  Clock.QueryPerformanceCounter = clock
  assert.deepEqual(order.slice(0, 7), ['logic 1', 'logic 2', 'logic 3', 'picture', 'logic 4', 'logic 5', 'picture'])
})

test('whoever is a second behind in a room, on a machine that is quick enough, is back within a second', t => {
  const quiet = { UPDATE() {}, update() {}, propagateMessages() {} }, usual = { ...G }, clock = Clock.QueryPerformanceCounter, began = 1000
  t.after(() => {
    Object.assign(G, usual)
    Clock.QueryPerformanceCounter = clock
  })
  let time = began, ran = 0, pictures = 0
  Clock.QueryPerformanceCounter = () => time
  const pacer = new FramePacer(), due = (): number => 30 + Math.floor((time - began) * 30 / 1000) - ran
  pacer.m_isElsewhere = true
  Object.assign(G, {
    TheFramePacer: pacer, TheRadar: quiet, TheAudio: quiet, TheMessageStream: quiet, TheParticleSystemManager: quiet, TheTerrainVisual: quiet,
    TheNetwork: { ...quiet, isInGame: () => true, isCatchingUp: () => false, getLocalPlayerID: () => 0, getNumPlayers: () => 2, getWait: () => (due() > 0 ? 0 : 10), framesDue: due, isFrameDataReady: () => due() > 0, liteupdate() {}, getTime: () => 30 + (time - began) * 30 / 1000, getLastFrame: () => ran },
    TheTacticalView: { getTimeMultiplier: () => 1, isTimeFrozen: () => false, isCameraMovementFinished: () => true, getViewFilterType: () => FilterTypes.FT_VIEW_DEFAULT, getCameraLock: () => 0 },
    TheGameLogic: { isGamePaused: () => false, isInReplayGame: () => false, getFrame: () => ran, UPDATE: () => { ran++; time += 8 } },
    TheGameClient: { UPDATE: () => { pictures++; time += 10 }, updateBetween() {}, moveCamera() {} },
  })
  const engine = new (GameEngine as unknown as new () => GameEngine)()
  // As ownRound and isDue in src/browser/page/worker.ts.
  for (let last = began; time < began + 1000; time += 1000 / 60) {
    if (!pacer.isRoundDue(time - last)) continue
    pacer.update((time - last) / 1000, 30)
    last = time
    engine.update()
  }
  const behind = due()
  assert.ok(behind <= 2, `${behind} frames behind`)
  assert.ok(pictures >= 10, `${pictures} pictures`)
})

test('what moves takes even steps from picture to picture, however many pictures the screen shows', () => {
  for (const pictures of [30, 40, 50, 60, 72, 75, 90, 100, 120, 144, 165, 240]) {
    for (const wobble of [0, 1e-3]) {
      const pacer = new FramePacer()
      pacer.m_between = true
      const shown: number[] = []
      const times: number[] = []
      let time = 0
      // The frames that a unit has moved in the last whole picture, and in the logic.
      let drawn = 0
      let logic = 0
      for (let i = 0; i < 1000; i++) {
        const next = (i + 1 + wobble * Math.sin(i * i)) / pictures
        pacer.update(next - time, 30)
        time = next
        const frames = pacer.takeLogicFrames()
        shown.push(drawn + (logic - drawn) * pacer['m_phase'])
        times.push(time * 30)
        if (frames === BETWEEN) continue
        drawn = logic
        logic += frames
      }
      for (let i = 101; i < 1000; i++) {
        const [step, wanted] = [shown[i]! - shown[i - 1]!, times[i]! - times[i - 1]!]
        assert.ok(Math.abs(step - wanted) < 0.01, `${pictures} a second: a step of ${step} where ${wanted} have passed`)
      }
    }
  }
})

test('a window that slides in is there after the same time on a slow graphics card', () => {
  Object.assign(G.TheDisplay!, { getWidth: () => 1600, getHeight: () => 900 })
  Clock.timeGetTime = () => 1000
  /** Seconds until a window stands still that begins as the control bar does at the start of a game. */
  const slide = (rounds: number, isElsewhere = false): number => {
    const pacer = (G.TheFramePacer = new FramePacer()), manager = new AnimateWindowManager()
    pacer.m_between = true
    pacer.m_isElsewhere = isElsewhere
    let y = 624
    const window = {
      winGetPosition: (toX: { value: number }, toY: { value: number }) => { [toX.value, toY.value] = [0, y] },
      winSetPosition: (_: number, to: number) => { y = to },
      winGetSize: (width: { value: number }, height: { value: number }) => { [width.value, height.value] = [1600, 276] },
    } as unknown as GameWindow
    manager.registerGameWindow(window, AnimTypes.WIN_ANIMATION_SLIDE_BOTTOM, true)
    let last = 0
    for (let i = 1; i < 60 * rounds; i++) {
      pacer.update(1 / rounds, 30)
      if (pacer.takeLogicFrames() === BETWEEN) continue
      const before = y
      manager.update()
      if (y !== before) last = i / rounds
    }
    assert.equal(y, 624)
    return last
  }
  const usual = slide(60)
  for (const isElsewhere of [false, true]) {
    for (const rounds of [10, 15, 30]) assert.ok(Math.abs(slide(rounds, isElsewhere) - usual) < 0.35, `${slide(rounds, isElsewhere)} s with ${rounds} pictures a second, ${usual} s with 60`)
  }
})

test('movements go on by as many steps as the logic has gone between two pictures', () => {
  const usual = { ...G }, display = Object.create(W3DDisplay.prototype) as W3DDisplay
  Object.assign(display, { updateAverageFPS() {}, getFirstView: () => null, renderFrame() {} })
  let frame = 0
  const pacer = new FramePacer()
  pacer.m_isElsewhere = true
  Object.assign(G, {
    TheFramePacer: pacer, TheGameLODManager: { setDynamicLODLevel() {} }, TheWritableGlobalData: { m_loadScreenRender: true }, TheScriptEngine: { isTimeFrozenScript: () => false }, TheGameClient: { getFrame: () => frame },
    TheGameLogic: { isGamePaused: () => false, getFrame: () => frame }, TheTerrainRenderObject: null,
  })
  const passes = (seconds: number): number => {
    const before = WW3D.Get_Sync_Time()
    pacer.update(seconds, 30)
    pacer.takeLogicFrames()
    frame++
    display.draw()
    return WW3D.Get_Sync_Time() - before
  }
  try { assert.deepEqual([passes(1 / 30), passes(3 / 30), passes(1 / 30)], [33, 99, 33]) } finally { Object.assign(G, usual) }
})
