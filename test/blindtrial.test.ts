import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G, GAME_SKIRMISH, Pro } from '../src/engine/all.ts'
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

// It began with 60 while the map was loading, and once more with 30 behind it: that took two seconds longer, and the console said so, in one of the two matches alone.
test('a match that is held at 30 steps is never begun with 60, neither while its map is loading nor behind it', async () => {
  Object.assign(globalThis, { location: { search: '?cores=8' } }) // With fewer processors nothing is begun early.
  const { RustLogic } = await import('../src/rust/logic.ts')
  const before = { ...G }, { repairs } = Pro, info = {}
  const begun = (most: number): number[] => {
    const steps: number[] = []
    const logic = { m_isWaitingForOthers: true, isInSkirmishGame: () => true, isInReplayGame: () => false, isInMultiplayerGame: () => false, isInSinglePlayerGame: () => false, isInShellGame: () => false, isInGame: () => true, isLoadingMap: () => true, getFrame: () => 0, getGameMode: () => GAME_SKIRMISH } as Partial<NonNullable<typeof G.TheGameLogic>>
    Object.assign(G, { TheGameLogic: logic, TheGameInfo: info, TheSkirmishGameInfo: info, TheCrew: null, TheNetwork: null, TheScriptEngine: {}, TheGameState: {} })
    const note = (): void => void steps.push(rust.steps)
    const rust = { most, steps: 0, isApart: true, hasGivenUp: false, mission: null, exports: { play_expect() {}, play_begun: () => 1 }, end() {}, put() {}, run: (work: () => void) => work(), orGiveUp: (work: () => void) => work(), handed: note, prepare: note }
    ;(RustLogic.prototype as unknown as { hook(this: object): void }).hook.call(rust)
    logic.onMapChosen!()
    logic.onMapLoaded!()
    return steps
  }
  try {
    Pro.repairs = 8
    assert.deepEqual([begun(30), begun(60)], [[30, 30], [60, 60]])
  } finally {
    Object.assign(G, before)
    Pro.repairs = repairs
  }
})
