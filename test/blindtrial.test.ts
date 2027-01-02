import assert from 'node:assert/strict'
import { test } from 'node:test'
import { byChance, type Count, counted, isTooSmall, sayCount, sayRound, throwDice } from '../src/browser/page/dice.ts'

test('the dice give each letter half of the rounds, and no round says anything of the next one', () => {
  const rounds = Array.from({ length: 20_000 }, throwDice), share = (list: boolean[]): number => list.filter(Boolean).length / list.length
  const isNear = (part: number): void => assert.ok(Math.abs(part - 0.5) < 0.02, String(part)) // 5.6 times as far off as one of them usually is
  isNear(share(rounds.map(letter => letter === 'A')))
  for (const far of [1, 2, 3]) isNear(share(rounds.slice(far).map((letter, i) => letter === rounds[i])))
})

test('a round counts for the steps that the match had which he liked, whatever its letter was', () => {
  let count: Count = { sixty: 0, thirty: 0, neither: 0 }
  for (const [sixty, answer] of [['A', 'A'], ['B', 'B'], ['B', 'A'], ['A', null], ['A', 'A']] as const) count = counted(count, sixty, answer)
  assert.deepEqual(count, { sixty: 3, thirty: 1, neither: 1 })
})

test('the count says how much of it is luck', () => {
  assert.equal(byChance(5, 5), 2 / 32)
  assert.equal(byChance(5, 6), 14 / 64)
  assert.equal(byChance(3, 6), 1) // One of both comes up at least so often in any case.
  assert.equal(sayCount({ sixty: 0, thirty: 0, neither: 0 }), '')
  assert.match(sayCount({ sixty: 1, thirty: 0, neither: 0 }), /^You preferred 60 in 1 of 1\. That can be luck: play 5 rounds or more\.$/)
  assert.match(sayCount({ sixty: 5, thirty: 1, neither: 2 }), /^You preferred 60 in 5 of 6\. 2 times you could not tell\. .* 22 of 100/)
  assert.match(sayCount({ sixty: 1, thirty: 9, neither: 0 }), /^You preferred 30 in 9 of 10\. That is hardly luck\.$/)
})

test('whoever could not tell three times has answered, but not when he plainly prefers one', () => {
  assert.ok(!isTooSmall({ sixty: 0, thirty: 0, neither: 2 }))
  assert.equal(sayCount({ sixty: 0, thirty: 0, neither: 3 }), "3 times you could not tell. Then the difference is too small for you to feel, and that's good to know.")
  assert.match(sayCount({ sixty: 2, thirty: 1, neither: 3 }), /^You preferred 60 in 2 of 3\. 3 times you could not tell\. Then the difference is too small/)
  assert.ok(!isTooSmall({ sixty: 9, thirty: 0, neither: 3 }))
})

test('a round in which a match did not have its steps does not count', () => {
  const ran = (thirty: number, sixty: number): Record<30 | 60, number> => ({ 30: thirty, 60: sixty })
  const good = sayRound('B', { A: ran(900, 0), B: ran(3, 900) })
  assert.ok(good.isGood)
  assert.match(good.words, /^In B the game thought 60 times a second, and in A 30 times\. With/)
  const slow = sayRound('B', { A: ran(900, 0), B: ran(400, 500) })
  assert.ok(!slow.isGood)
  assert.match(slow.words, /But not all the time, so this round does not count/)
})
