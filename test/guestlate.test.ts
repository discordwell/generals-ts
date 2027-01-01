// What somebody reads in a match of another machine when the room has said that those who watch see it some minutes later.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G } from '../src/engine/all.ts'
import { GuestMatch } from '../src/guest/match.ts'

test('whoever watches late is told why it has not begun yet, and whoever has lost that what he sees from then on is the past', () => {
  G.TheGameLogic = null
  const said: string[] = [], setup = { match: 1, me: 2, players: [{ slot: 2, index: 5 }] }, letters = { ran: 0 }, room = { late: () => 180, lost() {} }
  const match = Object.assign(Object.create(GuestMatch.prototype), { begun: 1, me: -1, line: null, letters, room, times: {}, hosted: { setup, isLost: false, step() {} }, look() {}, say: (word: string) => void said.push(word) }) as GuestMatch
  match.update(0)
  assert.equal(match.waits(0), null)
  // He has lost, and the host says anew who he is.
  setup.me = 255
  match.update(1)
  match.update(2)
  assert.deepEqual(said, ['You have lost. You see the rest 3 min late.'])
  assert.deepEqual(match.waits(3), ['You see this match 3 min late. It has not begun for you yet.', '', ''])
  letters.ran = 1
  assert.equal(match.waits(4), null)
  // Where they see it as it happens there is nothing to say.
  Object.assign(room, { late: () => 0 })
  letters.ran = 0
  assert.equal(match.waits(5), null)
})
