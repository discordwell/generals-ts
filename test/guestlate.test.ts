// What somebody reads in a match of another machine when the room has said that those who watch see it some minutes later.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G, type GameLogic, LANRoom, type Network } from '../src/engine/all.ts'
import { GuestMatch } from '../src/guest/match.ts'

test('whoever watches late is told why it has not begun yet, and whoever has lost that what he sees from then on is the past', () => {
  G.TheGameLogic = null
  G.TheVictoryConditions = { goBack() {} } as unknown as typeof G.TheVictoryConditions
  const said: string[] = [], setup = { match: 1, me: 2, players: [{ slot: 2, index: 5 }] }, letters = { ran: 0, backTo: null as number | null }, room = { late: () => 180, lost() {} }
  const match = Object.assign(Object.create(GuestMatch.prototype), { begun: 1, me: -1, line: null, letters, room, times: {}, hosted: { setup, isLost: false, step() {} }, look() {}, say: (word: string) => void said.push(word) }) as GuestMatch
  match.update(0)
  assert.equal(match.waits(0), null)
  // He has lost, and the host says anew who he is.
  setup.me = 255
  match.update(1)
  match.update(2)
  const past = ['You have lost. You see the rest 3 min late.', '', '']
  assert.deepEqual(match.waits(90_000), past) // Nothing is old enough for him yet.
  // That he is led back is no news for him then. When the host goes back in the match it is.
  letters.backTo = 1
  match.update(100_000)
  assert.deepEqual([said, match.waits(100_001)], [[], past])
  assert.deepEqual(match.waits(200_000), ['You see this match 3 min late. It has not begun for you yet.', '', ''])
  letters.ran = 1
  assert.equal(match.waits(200_000), null)
  letters.backTo = 900
  match.update(200_001)
  assert.deepEqual(said, ['Back to 0:30'])
  // Where they see it as it happens there is nothing to say.
  Object.assign(room, { late: () => 0 })
  letters.ran = 0
  assert.equal(match.waits(200_002), null)
})

test('how late somebody sees a match is what the host wants: also when he has lost, where a machine plays', () => {
  const least = (me: number, watch: number | null, isHosted: boolean): number => LANRoom.prototype.getLeastLate.call(Object.assign(Object.create(LANRoom.prototype), { m_room: { me, watch }, isHosted: () => isHosted }))
  const PLAYER = 2, WATCHER = 64
  assert.deepEqual([least(WATCHER, 180, false), least(WATCHER, 180, true), least(PLAYER, 180, true)], [180, 180, 180])
  assert.deepEqual([least(PLAYER, 180, false), least(WATCHER, 0, true), least(PLAYER, null, true)], [0, 0, 0])
})

/** A match that has begun here, and what of the engine it looks at. `goes` lets so many milliseconds pass in rounds of `each`. */
function begun() {
  const now = { isInGame: true, isInShell: false, isLoadingMap: false, network: 'INGAME', due: 0 }, line = { over: null as object | null, step() {} }, letters = { ran: 0, backTo: null, due: () => now.due }, hosted = { setup: { match: 1, me: 64, players: [] }, isLost: false, closed: null as string | null }
  let at = 0, ends = 0, endings = 0
  G.TheGameLogic = { isInGame: () => now.isInGame, isInShellGame: () => now.isInShell, isLoadingMap: () => now.isLoadingMap } as GameLogic
  G.TheNetwork = { m_line: line, hasGame: () => now.network !== 'LEFT', isInGame: () => now.network === 'INGAME' } as unknown as Network
  const match = Object.assign(Object.create(GuestMatch.prototype), {
    begun: 1, me: 64, line, letters, starts: null, outFor: 0, lastRound: 0, ranThen: 0, room: { late: () => 180, lost() {}, ended: () => void endings++ }, times: {}, hosted, look() {}, compare() {}, score() {}, end: () => void ends++,
  }) as GuestMatch
  const goes = (ms: number, seen: Partial<typeof now> = {}, each = 50, runs = 0): boolean => {
    Object.assign(now, seen)
    for (const until = at + ms; at < until;) {
      letters.ran += runs
      match.update(at += each)
    }
    return match.isOut
  }
  return { goes, line, hosted, letters, ends: () => ends, endings: () => endings }
}

test('whoever is in a match is in it until its line is left, whatever else stands on his page for a moment', () => {
  const { goes, ends } = begun()
  goes(100, { network: 'PREGAME', isLoadingMap: true })
  goes(100, { isInShell: true }) // The battle behind the menu
  goes(100, { isInGame: false, isInShell: false })
  goes(100, { isInGame: true, isLoadingMap: false, network: 'INGAME' })
  assert.equal(ends(), 0)
  goes(100, { network: 'LEFT' })
  assert.equal(ends(), 0, 'the game he has left is cleared away in its next frame')
  goes(50, { isInGame: false })
  assert.equal(ends(), 1)
  G.TheGameLogic = G.TheNetwork = null
})

test('a page that has no part in its match any more says so after some seconds, and only then', () => {
  // Who sees the match three minutes late waits for it, and no frame is due.
  assert.equal(begun().goes(180_000), false)
  // A map takes its time.
  assert.equal(begun().goes(60_000, { network: 'PREGAME', isLoadingMap: true }), false)
  // A machine that is far too slow still gets on.
  assert.equal(begun().goes(60_000, { due: 7 }, 3000, 1), false)
  // Frames are due and somebody else runs them: this was the dead picture of a whole evening.
  const late = begun()
  assert.equal(late.goes(4000, { due: 7 }), false)
  assert.equal(late.goes(2000), true)
  assert.equal(late.goes(50, {}, 50, 1), false, 'it goes on after all')
  for (const why of ['ticket', 'version', 'malformed', 'elsewhere', 'over']) {
    const closed = begun()
    closed.goes(1000, {}, 50, 1)
    assert.equal(closed.endings(), 0)
    closed.hosted.closed = why
    closed.goes(50)
    assert.equal(closed.endings(), 1, 'the room hears it at once, and may have another match for him')
    assert.equal(closed.goes(6000), true, why)
  }
  // It is over, and he looks at the end of it.
  const over = begun()
  over.line.over = { scores: [] }
  over.hosted.closed = 'over'
  assert.equal(over.goes(60_000, { due: 1 }), false)
  assert.equal(over.endings(), 0)
  G.TheGameLogic = G.TheNetwork = null
})
