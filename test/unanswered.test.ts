// Two settings that the host changes one right after the other (src/browser/page/unanswered.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Unanswered } from '../src/browser/page/unanswered.ts'
import { isSameWaiting, type Waiting } from '../src/net/protocol.ts'

const before: Waiting = { each: 30, inAll: 180, then: 'computer' }

test('of two choices of the host in the same moment both stay, though the room still says what was before', () => {
  const fields = new Unanswered(isSameWaiting), first = { ...before, each: 10 }
  fields.choose(first, 1000)
  // The distance to the relay has changed, or somebody has come: the page hears of the room, and the relay has not answered.
  const shown = fields.shown(before, 1100)
  assert.deepEqual(shown, first)
  const second = { ...shown, then: 'lost' } as const
  fields.choose(second, 1200)
  assert.deepEqual(fields.shown(first, 1300), second, 'this is the answer to the first one')
  assert.deepEqual(fields.shown(second, 1400), second)
  assert.deepEqual(fields.shown(before, 1500), before, 'somebody else hosts now, and has chosen otherwise')
})
test('what the relay does not take is not shown for ever', () => {
  const fields = new Unanswered(isSameWaiting)
  fields.choose({ ...before, each: 10 }, 1000)
  assert.deepEqual(fields.shown(before, 5000), before)
})
