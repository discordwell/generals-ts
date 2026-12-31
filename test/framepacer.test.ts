import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Display, FilterTypes, FramePacer, G, type GlobalData, type ScriptEngine, type View } from '../src/engine/all.ts'

// The original and the reference have no pictures between the frames of the logic, so no comparison sees this.
test('pictures come between the frames of the logic again when black and white has faded out', () => {
  let filter: FilterTypes = FilterTypes.FT_VIEW_DEFAULT
  G.TheTacticalView = { getTimeMultiplier: () => 1, isTimeFrozen: () => false, isCameraMovementFinished: () => true, getViewFilterType: () => filter } as unknown as View
  G.TheScriptEngine = { isTimeFast: () => false } as unknown as ScriptEngine
  G.TheDisplay = { isMoviePlaying: () => false } as unknown as Display
  G.TheWritableGlobalData = { m_TiVOFastMode: false } as unknown as GlobalData
  const pacer = new FramePacer()
  pacer.m_between = true
  const isCoupled = (type: FilterTypes): boolean => {
    filter = type
    return pacer.isCoupled()
  }
  // ScreenBWFilter leaves FT_NULL_FILTER behind.
  assert.deepEqual([FilterTypes.FT_VIEW_DEFAULT, FilterTypes.FT_VIEW_BW_FILTER, FilterTypes.FT_NULL_FILTER].map(isCoupled), [false, true, false])
})
