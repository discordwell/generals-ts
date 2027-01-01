import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Bearing } from '../src/rust/steps.ts'

/** What it says, and after how many frames, while a step takes so many milliseconds and the game does what it says. */
function said(frames: number, msOfStep: (frame: number) => number): [frame: number, isFull: boolean][] {
  const bearing = new Bearing(), all: [number, boolean][] = []
  let steps = 60
  for (let frame = 1; frame <= frames; frame++) {
    const bears = bearing.saw(msOfStep(frame) * steps / 30, steps)
    if (bears === null) continue
    steps = bears ? 60 : 30
    all.push([frame, bears])
  }
  return all
}

test('a machine that is too slow for 60 steps a second says so within a few seconds of the start', () => {
  const [first] = said(300, () => 14)
  assert.ok(first![0] <= 4 * 30 && !first![1], String(first))
})
test('in the middle of a battle it says so within three seconds, and again that it can when that is over', () => {
  const all = said(9000, frame => frame > 3000 && frame < 5000 ? 13 : 3)
  assert.deepEqual(all.map(([, isFull]) => isFull), [false, true])
  assert.ok(all[0]![0] - 3000 < 90, String(all))
})
test('a quick machine says nothing, nor does one that only stumbles', () => {
  assert.deepEqual(said(9000, frame => frame < 60 ? 40 : frame % 400 === 0 ? 120 : 6), [])
})
test('a machine that has other things to do and falls behind says so earlier', () => {
  const late = (ms: number): (boolean | null)[] => {
    const bearing = new Bearing()
    return Array.from({ length: 300 }, () => bearing.saw(ms, 60, true))
  }
  assert.ok(late(12).includes(false))
  assert.ok(!late(4).includes(false), 'half of that is no help')
})
test('who is at the edge does not change all the time', () => {
  // With 30 steps it looks as if 60 would go, and they never do.
  let isTooMuch = false
  const bearing = new Bearing()
  let steps = 60, changes = 0
  for (let frame = 0; frame < 30 * 60 * 30; frame++) {
    const bears = bearing.saw(steps === 60 ? 25 : 6, steps)
    if (bears === null) continue
    steps = bears ? 60 : 30
    isTooMuch ||= !bears
    changes++
  }
  assert.ok(isTooMuch && changes < 16, `${changes} changes in half an hour`)
})
