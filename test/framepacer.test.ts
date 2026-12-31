import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Display, FilterTypes, FramePacer, G, type GlobalData, type ScriptEngine, type View } from '../src/engine/all.ts'

// The original and the reference have no pictures between the frames of the logic, so no comparison sees this.
let filter: FilterTypes = FilterTypes.FT_VIEW_DEFAULT
G.TheTacticalView = { getTimeMultiplier: () => 1, isTimeFrozen: () => false, isCameraMovementFinished: () => true, getViewFilterType: () => filter } as unknown as View
G.TheScriptEngine = { isTimeFast: () => false } as unknown as ScriptEngine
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
        if (frames > 0) drawn = logic
        logic += frames
      }
      for (let i = 101; i < 1000; i++) {
        const [step, wanted] = [shown[i]! - shown[i - 1]!, times[i]! - times[i - 1]!]
        assert.ok(Math.abs(step - wanted) < 0.01, `${pictures} a second: a step of ${step} where ${wanted} have passed`)
      }
    }
  }
})
