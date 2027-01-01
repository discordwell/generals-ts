import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Still } from '../src/browser/page/still.ts'

test('a fast game waits between its rounds while it stands still, and not any more as soon as it goes on', () => {
  const still = new Still(), rounds = (count: number, frame: (i: number) => number): number => Array.from({ length: count }, (_, i) => still.behind(frame(i))).filter(Boolean).length
  assert.equal(rounds(2000, i => i), 0, 'a game that goes on was held up')
  // A frame of the logic may take its rounds: pictures between two frames, a map that is read.
  assert.equal(rounds(2000, i => Math.floor(i / 20)), 0, 'a game with pictures between its frames was held up')
  assert.ok(rounds(10_000, () => 777) > 9_900, 'a game that stands still goes round without end, and its page grows until the machine is full')
  assert.ok(!still.behind(778))
})
