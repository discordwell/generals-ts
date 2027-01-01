import assert from 'node:assert/strict'
import { test } from 'node:test'
import { freeMatch } from '../judge/freepages.ts'

// A page was held up between two calls and counted a frame less than its rules from then on. The relay sent whoever had healed back to the same moment again and again, and told the others for ever that they differ from somebody who had left.
test('wherever a page is held up, and whatever breaks, all in a room come to the same, and each order counts in one frame', () => {
  const first = Number(process.env.SEED ?? 1), last = first + Number(process.env.SEEDS ?? 12)
  for (let seed = first; seed < last; ++seed) assert.equal(freeMatch(seed), null)
  for (let seed = first; seed < last; seed += 3) assert.equal(freeMatch(seed, { isOne: true }), null)
})
