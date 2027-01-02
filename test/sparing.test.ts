import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Even, everyOf, isUnseen, LEVELS, shownOf, sixtyOf, Sparing, TELLS } from '../src/browser/sparing.ts'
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
  const { level, changes, most } = play(60, at => at < 4 ? 40 : 30)
  assert.deepEqual([level.at(-1), changes], [4, 3])
  assert.ok(most < 500, `${most} ms late`)
})

test('what went comes back some seconds after the battle, one thing after the other', () => {
  const { level, changes } = play(120, (_, second) => second < 20 ? 36 : 10)
  assert.equal(Math.max(...level), LEVELS.length - 1)
  assert.equal(level.at(-1), 0)
  assert.ok(level[26]! === LEVELS.length - 1 && level[32]! < LEVELS.length - 1)
  assert.equal(changes, 2 * (LEVELS.length - 2)) // That of 60 pictures is none on a screen with 60.
})

test('nothing goes to and fro where one thing more is always too much', () => {
  assert.ok(play(1800, at => at < 5 ? 40 : 15).changes < 30)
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

const COST = { worker: 2, card: 2, late: 1 }

test('pictures that take longer than a turn of the screen come evenly after two, and sooner again when there is room', () => {
  const even = new Even(), STEP = 1000 / 60, turns: number[] = []
  let now = 0
  for (const [seconds, took] of [[20, 9], [20, 20], [20, 40], [60, 8]] as const) {
    for (const end = now + 1000 * seconds; now < end; now += even.turns * STEP) even.took({ ...COST, worker: now % 7000 < 20 ? 200 : took }, STEP, now)
    turns.push(even.turns)
  }
  assert.deepEqual(turns, [1, 2, 3, 1])
  // Nothing under 20 a second, and on a faster screen more steps between.
  const slow = new Even(), fast = new Even()
  for (let now = 0; now < 30_000; now += 50) (slow.took({ ...COST, worker: 90 }, STEP, now), fast.took({ ...COST, worker: 90 }, 1000 / 144, now))
  assert.deepEqual([slow.turns, fast.turns], [3, 7])
})

test('pictures do not come sooner and later all the time where two turns are too much room and one is too little', () => {
  const even = new Even(), STEP = 1000 / 60
  let changes = 0, before = 1
  for (let now = 0; now < 1_800_000; now += even.turns * STEP) {
    even.took({ ...COST, worker: even.turns === 1 ? 16 : 11 }, STEP, now) // With more time between two the processor does other things first.
    if (even.turns !== before) changes++
    before = even.turns
  }
  assert.ok(changes < 40, `${changes}`)
})

test('where there are processors enough the page only hears of every second frame, when the rules need the time, and nothing that is seen goes', () => {
  const sparing = new Sparing(TELLS), { level, changes } = play(60, (at, second) => second < 30 ? (at === 0 ? 35 : 32) : 15, sparing)
  assert.deepEqual([level[20], level.at(-1), changes], [2, 0, 2])
  assert.ok(TELLS.every(({ pictures, graphics, isFew }) => pictures >= 60 && graphics === 'all' && !isFew))
})

// At two pictures a second the page took itself for hidden between each two, and somebody who played alone had 45 % of full speed.
test('a screen that seldom asks for a picture stops no game, and a hidden page stops it at once', () => {
  assert.deepEqual([20, 100, 250, 500, 1000].map(unasked => isUnseen(false, unasked)), [false, false, false, false, false])
  assert.equal(isUnseen(true, 0), true)
  assert.equal(isUnseen(false, 10_000), true)
})

/** Some seconds on a screen with so many pictures a second, by what the card takes with what is on: how many turns each picture stood, and what was on */
function onScreen(rate: number, seconds: number, cardAt: (enhance: number, second: number) => number, most = 0x324): { turns: number[]; enhance: number[]; changes: number } {
  const even = new Even(), steps = new StepDown(most, most), step = 1000 / rate, seen = { turns: [] as number[], enhance: [] as number[], changes: 0 }
  let waits = 0
  for (let now = 0; now < 1000 * seconds;) {
    const { enhance } = steps.next(now), takes = cardAt(enhance, now / 1000), turns = even.turns, stands = (waits < 50 ? turns : Math.max(turns, Math.ceil(takes / step))) * step
    now += stands
    // A card that is not done with the last pictures begins later with this one, and nobody knows that of it.
    const card = takes + waits
    waits = Math.max(0, card - stands)
    steps.took(card, stands, Math.max(turns, sixtyOf(step)) * step, now, turns < sixtyOf(step))
    even.took({ worker: 2, card, late: stands / (turns * step) }, step, now)
    if (even.turns !== turns) seen.changes++
    seen.turns.push(turns)
    seen.enhance.push(enhance)
  }
  return seen
}
const hasLight = (enhance: number): boolean => (enhance & 15) > 0

// On a screen of 120 the graphics went by what 60 pictures need, and the pictures came after one turn and after two as they happened to be ready.
test('on a quick screen pictures go to some 60 first, evenly, and the graphics stay; below that the graphics go', () => {
  for (const [rate, sixty] of [[120, 2], [144, 2], [240, 4]] as const) {
    const room = onScreen(rate, 30, () => 2.5)
    assert.ok(room.turns.every(turns => turns === 1) && room.enhance.every(enhance => enhance === 0x324), `${rate}: nothing goes`)
    const tight = onScreen(rate, 60, () => 0.78 * sixty * 1000 / rate)
    assert.deepEqual([tight.turns.at(-1), tight.changes < 3, tight.enhance.every(enhance => enhance === 0x324)], [sixty, true, true], `${rate}`)
    assert.ok(tight.turns.findLastIndex(turns => turns < sixty) * 1000 / rate < 1500, `${rate}: soon`)
    const slow = onScreen(rate, 60, enhance => hasLight(enhance) ? 20 : 10)
    assert.ok(!hasLight(slow.enhance.at(-1)!) && slow.turns.at(-1) === sixty, `${rate}: the light goes, and some 60 stay`)
  }
  // Every second picture of a screen of 90 would be 45, so there the graphics go by what 90 need.
  const ninety = onScreen(90, 60, enhance => hasLight(enhance) ? 10 : 6)
  assert.ok(ninety.turns.at(-1) === 1 && !hasLight(ninety.enhance.at(-1)!))
})

test('120 come back when there has been room for a while, and do not come and go', () => {
  const after = onScreen(120, 120, (_, second) => second < 20 ? 9 : 4)
  assert.deepEqual([after.turns[1500], after.turns.at(-1), after.changes], [1, 1, 2])
  // A card that says it has room, and pictures that come late all the same: the browser wants something for each of them too.
  const even = new Even(), step = 1000 / 120
  let changes = 0, at120 = 0
  for (let now = 0; now < 1_200_000;) {
    const { turns } = even
    now += turns === 1 ? 1.4 * step : 2 * step
    if (turns === 1) at120 += 1.4 * step
    even.took({ worker: 3, card: 4, late: turns === 1 ? 1.4 : 1 }, step, now)
    if (even.turns !== turns) changes++
  }
  assert.ok(changes < 40 && at120 < 60_000, `${changes} changes, ${Math.round(at120 / 1000)} s of 1,200 uneven`)
})

test('on another screen pictures come as often as before, and more when there is room', () => {
  const even = new Even(), say = (rate: number, seconds: number, from: number): number => {
    for (let now = from; now < from + 1000 * seconds; now += 1000 / rate) even.took({ worker: 3, card: 3, late: 1 }, 1000 / rate, now)
    return even.turns
  }
  assert.deepEqual([say(60, 3, 0), say(120, 1, 3000), say(120, 10, 4000), say(60, 1, 14_000)], [1, 2, 1, 1])
})

test('where the processors have no time 60 pictures come before 45, on a screen that has more', () => {
  const quick = new Sparing(), rules = new Sparing(TELLS)
  quick.shown = rules.shown = shownOf(1000 / 120, 240)
  const first = play(0.9, () => 40, quick)
  assert.deepEqual([first.changes, quick.now.pictures, quick.now.graphics], [1, 60, 'all'])
  play(0.9, () => 40, rules)
  assert.deepEqual([rules.now.pictures, rules.now.rounds], [60, 0])
})

// "No more than 60" left 38 of a screen of 75 and 45 of one of 90, also where the rules have a processor for themselves and win nothing by it.
test('where 60 pictures are left none goes on a screen that has hardly more', () => {
  for (const rate of [60, 75, 90]) {
    const rules = new Sparing(TELLS)
    assert.ok(TELLS.every(({ pictures }) => everyOf(1000 / rate, 240, pictures) === 1), `${rate}`)
    rules.shown = shownOf(1000 / rate, 240)
    play(0.9, () => 40, rules)
    assert.equal(rules.now.rounds, 50, `${rate}: what helps comes at once`)
  }
  assert.deepEqual([120, 144, 240].map(rate => Math.round(rate / everyOf(1000 / rate, 240, 60))), [60, 72, 60])
})
