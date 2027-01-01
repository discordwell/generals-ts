import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Even, everyOf, isUnseen, LEVELS, Sparing, TELLS } from '../src/browser/sparing.ts'
import { StepDown, stepsOf } from '../src/browser/stepdown.ts'

/** Some seconds of a game of 30 frames each on a machine where a frame takes as long as `tookAt` says at a level, and begins later the longer that is too long. What was at which second */
function play(seconds: number, tookAt: (level: number, second: number) => number, sparing = new Sparing()): { level: number[]; changes: number; most: number } {
  const level: number[] = []
  let behind = 0, changes = 0, most = 0
  for (let frame = 0; frame < seconds * 30; frame++) {
    const now = frame * 1000 / 30, took = tookAt(sparing.level, now / 1000)
    behind = Math.max(0, behind + took - 1000 / 30)
    if (sparing.saw(behind, took, 1000 / 30, now)) changes++
    most = Math.max(most, behind)
    if (frame % 30 === 0) level.push(sparing.level)
  }
  return { level, changes, most }
}

test('a machine with time for all gives up nothing, nor one that stumbles', () => {
  assert.equal(play(60, () => 12).changes, 0)
  assert.equal(play(600, (_, second) => second % 20 < 0.03 ? 150 : 15).changes, 0)
})

test('so much goes as is needed, before the game is half a second late, and it stays so', () => {
  // With fewer pictures the rules have a processor again.
  const { level, changes, most } = play(60, at => at < 3 ? 40 : 30)
  assert.deepEqual([level.at(-1), changes], [3, 3])
  assert.ok(most < 500, `${most} ms late`)
})

test('what went comes back some seconds after the battle, one thing after the other', () => {
  const { level, changes } = play(120, (_, second) => second < 20 ? 36 : 10)
  assert.equal(Math.max(...level), LEVELS.length - 1)
  assert.equal(level.at(-1), 0)
  assert.ok(level[26]! === LEVELS.length - 1 && level[32]! < LEVELS.length - 1)
  assert.equal(changes, 2 * (LEVELS.length - 1))
})

test('nothing goes to and fro where one thing more is always too much', () => {
  assert.ok(play(1800, at => at < 4 ? 40 : 15).changes < 30)
})

test('pictures stand equally long on any screen, and no more come than are left', () => {
  const on = (rate: number, wanted: number, spared: number): number => Math.round(rate / everyOf(1000 / rate, wanted, spared))
  assert.deepEqual([on(60, 60, Infinity), on(60, 60, 45), on(60, 60, 30), on(60, 60, 20)], [60, 30, 30, 20])
  assert.deepEqual([on(144, 60, Infinity), on(144, 60, 45), on(144, 60, 30), on(144, 60, 20)], [72, 48, 29, 21])
  assert.deepEqual([on(60, 30, Infinity), on(60, 30, 20)], [30, 20])
})

test('what the processors have no time for does not come back because the card has', () => {
  const down = new StepDown(0x324, 0x324), all = stepsOf(0x324)
  const run = (from: number, to: number): number => {
    let enhance = 0
    for (let now = from; now < to; now += 50) {
      ;({ enhance } = down.next(now))
      down.took(2, 16, 16.7, now)
    }
    return enhance
  }
  assert.equal(run(0, 2000), 0x324)
  down.spare('no light')
  assert.equal(run(2000, 60_000), all.find(step => (step & 15) === 0))
  down.spare('least')
  assert.equal(run(60_000, 120_000), all.at(-1))
  down.spare('all')
  assert.equal(run(120_000, 900_000), 0x324)
})

test('pictures that take longer than a turn of the screen come evenly after two, and sooner again when there is room', () => {
  const even = new Even(), STEP = 1000 / 60, turns: number[] = []
  let now = 0
  for (const [seconds, took] of [[20, 9], [20, 20], [20, 40], [60, 8]] as const) {
    for (const end = now + 1000 * seconds; now < end; now += even.turns * STEP) even.took(now % 7000 < 20 ? 200 : took, STEP, now)
    turns.push(even.turns)
  }
  assert.deepEqual(turns, [1, 2, 3, 1])
  // Nothing under 20 a second, and on a faster screen more steps between.
  const slow = new Even(), fast = new Even()
  for (let now = 0; now < 30_000; now += 50) (slow.took(90, STEP, now), fast.took(90, 1000 / 144, now))
  assert.deepEqual([slow.turns, fast.turns], [3, 7])
})

test('pictures do not come sooner and later all the time where two turns are too much room and one is too little', () => {
  const even = new Even(), STEP = 1000 / 60
  let changes = 0, before = 1
  for (let now = 0; now < 1_800_000; now += even.turns * STEP) {
    even.took(even.turns === 1 ? 16 : 11, STEP, now) // With more time between two the processor does other things first.
    if (even.turns !== before) changes++
    before = even.turns
  }
  assert.ok(changes < 40, `${changes}`)
})

test('where there are processors enough the page only hears of every second frame, when the rules need the time, and nothing that is seen goes', () => {
  const sparing = new Sparing(TELLS), { level, changes } = play(60, (at, second) => second < 30 ? (at === 0 ? 35 : 32) : 15, sparing)
  assert.deepEqual([level[20], level.at(-1), changes], [1, 0, 2])
  assert.ok(TELLS.every(({ pictures, graphics, isFew }) => pictures === Infinity && graphics === 'all' && !isFew))
})

// At two pictures a second the page took itself for hidden between each two, and somebody who played alone had 45 % of full speed.
test('a screen that seldom asks for a picture stops no game, and a hidden page stops it at once', () => {
  assert.deepEqual([20, 100, 250, 500, 1000].map(unasked => isUnseen(false, unasked)), [false, false, false, false, false])
  assert.equal(isUnseen(true, 0), true)
  assert.equal(isUnseen(false, 10_000), true)
})
