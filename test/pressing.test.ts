import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pressedEvening } from '../judge/pressing.ts'

// Ten faults were found so, among them a room that heard nobody any more, one that was gone for all, seats of people who were not there, and orders that never left their page.
test('whatever people press in a room, and in whatever order, nobody is thrown out, the clock goes, and the next match begins', () => {
  const first = Number(process.env.SEED ?? 1), last = first + Number(process.env.SEEDS ?? 8)
  for (let seed = first; seed < last; ++seed) assert.equal(pressedEvening(seed), null)
})
