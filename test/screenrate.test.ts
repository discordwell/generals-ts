import assert from 'node:assert/strict'
import { test } from 'node:test'
import { rateOf, watchScreen } from '../src/browser/page/clock.ts'

/** What is said after so many pictures of a screen, of which one in `late` comes a turn later, and where the browser says whole milliseconds. */
function look(stepOf: (time: number) => number, rate: number, count: number, { late = Infinity, isWhole = false, from = 0 } = {}): { step: number; until: number } {
  let step = 0, turn = 0
  const at = (): number => from + turn * 1000 / rate
  for (let i = 1; i <= count; i++) {
    turn += i % late === 0 ? 2 : 1
    step = stepOf(isWhole ? Math.round(at()) : at())
  }
  return { step, until: at() }
}
const near = (step: number, rate: number): boolean => Math.abs(1000 / step / rate - 1) < 0.02

test('what a screen shows a second is measured, also when most of its pictures come late', () => {
  for (const rate of [60, 90, 120, 144, 240]) {
    assert.ok(near(look(watchScreen(), rate, 60).step, rate), `${rate}`)
    assert.ok(near(look(watchScreen(), rate, 180, { late: 2 }).step, rate), `${rate}, every second one late`)
    assert.ok(near(look(watchScreen(), rate, 180, { isWhole: true }).step, rate), `${rate} in whole milliseconds`)
  }
})

test('a machine that shows three pictures a second is not taken for a screen with 60', () => {
  assert.ok(near(look(watchScreen(), 3, 5).step, 3))
})

test('on another screen it is known within a second', () => {
  const stepOf = watchScreen()
  let { step, until } = look(stepOf, 120, 400)
  assert.ok(near(step, 120))
  ;({ step, until } = look(stepOf, 60, 50, { from: until }))
  assert.ok(near(step, 60), `${1000 / step}`)
  assert.ok(near(look(stepOf, 120, 60, { from: until }).step, 120))
})

test('the highest frame rate is said as the screen has it', () => {
  assert.deepEqual([59.94, 119.88, 143.86, 89.9, 164.8, 360, 480].map(rate => rateOf(1000 / rate, 240)), [60, 120, 144, 90, 165, 360, 240])
})
