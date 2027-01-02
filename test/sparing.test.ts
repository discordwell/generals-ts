import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Even, everyOf, isPictureDue, isUnseen, LEVELS, shownOf, sixtyOf, Sparing, TELLS } from '../src/browser/sparing.ts'
import { StepDown } from '../src/browser/stepdown.ts'
import { WITHOUT } from '../src/rust/enhance.ts'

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
  assert.ok(level[28]! === LEVELS.length - 1 && level[34]! < LEVELS.length - 1)
  assert.equal(changes, 2 * (LEVELS.length - 2)) // That of 60 pictures is none on a screen with 60.
})

// Seen on a slow laptop in a war of eight: for twenty minutes all that had gone stayed away, though the rules needed a seventh of their time, since one long frame in some seconds began the waiting anew.
test('it comes back in a war too, where some frames take long and most are short', () => {
  let frame = 0
  const war = (): number => ++frame % 400 === 0 ? 150 : frame % 20 === 0 ? 30 : 7
  const { level } = play(300, (_, second) => second < 30 ? 36 : war())
  assert.deepEqual([level[30], level.at(-1)], [LEVELS.length - 1, 0])
  assert.ok(level.findLastIndex(it => it > 0) < 130, String(level.findLastIndex(it => it > 0)))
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
  const down = new StepDown(0x324, 0x324)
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
  assert.equal(run(2000, 60_000), 0x320)
  down.spare('least')
  assert.equal(run(60_000, 120_000), 0x100)
  down.spare('all')
  assert.equal(run(120_000, 900_000), 0x324)
})

const COST = { worker: 2, card: 2, isLate: false }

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

// The page tells of a turn of the screen only when the worker has answered the last one. Counted by turns a picture of 40 ms came each 83 ms, 12 a second and not 20.
test('whoever needs several turns of the screen for a picture shows the next one as soon as that one has stood for them', () => {
  const STEP = 1000 / 60
  const inASecond = (took: number): number => {
    const even = new Even()
    let drawnAt = -Infinity, pictures = 0
    for (let now = 0; now < 30_000;) {
      let work = 0.1
      if (isPictureDue(now, drawnAt, even.turns, STEP)) {
        drawnAt = now
        work = took
        even.took({ ...COST, worker: took }, STEP, now)
        if (now >= 20_000) pictures++
      }
      now = (Math.floor((now + work) / STEP + 1e-6) + 1) * STEP // The next turn behind the answer
    }
    return Math.round(pictures / 10)
  }
  assert.deepEqual([5, 20, 40, 70].map(inASecond), [60, 30, 20, 12])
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
  assert.deepEqual([level[20], level.at(-1), changes], [1, 0, 2])
  assert.ok(TELLS.every(({ pictures, graphics, isFew }) => pictures >= 60 && graphics === 'all' && !isFew))
})

// At two pictures a second the page took itself for hidden between each two, and somebody who played alone had 45 % of full speed.
test('a screen that seldom asks for a picture stops no game, and a hidden page stops it at once', () => {
  assert.deepEqual([20, 100, 250, 500, 1000].map(unasked => isUnseen(false, unasked)), [false, false, false, false, false])
  assert.equal(isUnseen(true, 0), true)
  assert.equal(isUnseen(false, 10_000), true)
})

interface Machine {
  /** Milliseconds of the card for a picture with what is on */
  card(enhance: number, second: number): number
  /** So many milliseconds the page, or whatever it is, holds up a picture, which then waits for the next turn of the screen */
  holds?(second: number): number
  /** Larger pictures are being made. */
  isMaking?(second: number): boolean
  /** So many times as long takes a card for a picture that has less to do, since it goes slower */
  slower?: number
}
/** Some seconds on a screen with so many pictures a second, as the worker that draws would decide (page/picture.ts): how many turns each picture stood, what was on, when, and how often pictures became more or fewer */
function onScreen(rate: number, seconds: number, { card: cardAt, holds = () => 0, isMaking = () => false, slower = 1 }: Machine, most = 0x324, first = most): { turns: number[]; enhance: number[]; at: number[]; changes: number; share(enhance: number): number } {
  const even = new Even(), steps = new StepDown(most, first), step = 1000 / rate, sixty = sixtyOf(step), turned: number[] = [], on: number[] = [], at: number[] = []
  let waits = 0, changes = 0
  for (let now = 0; now < 1000 * seconds;) {
    const second = now / 1000, { enhance } = steps.next(now), { turns } = even, takes = cardAt(enhance, second) * (turns < sixty ? 1 : slower)
    const stands = Math.max((waits < 50 ? turns : Math.max(turns, Math.ceil(takes / step))) * step, Math.ceil((holds(second) + turns * step) / step - 0.01) * step)
    turned.push(turns)
    on.push(enhance)
    at.push(second)
    now += stands
    // A card that is not done with the last pictures begins later with this one, and nobody knows that of it.
    const card = takes + waits
    waits = Math.max(0, card - stands)
    steps.took(card, stands, Math.max(turns, sixty) * step, now, turns < sixty, isMaking(second))
    even.took({ worker: 0.5, card, isLate: stands > (turns + 0.5) * step }, step, now, isMaking(second))
    if (even.turns !== turns) changes++
  }
  return { turns: turned, enhance: on, at, changes, share: enhance => on.filter(one => one === enhance).length / on.length }
}
const hasLight = (enhance: number): boolean => (enhance & 15) > 0

// On a screen of 120 the graphics went by what 60 pictures need, and the pictures came after one turn and after two as they happened to be ready.
test('on a quick screen pictures go to some 60 first, evenly, and the graphics stay; below that the graphics go', () => {
  for (const [rate, sixty] of [[120, 2], [144, 2], [240, 4]] as const) {
    const room = onScreen(rate, 30, { card: () => 2.5 })
    assert.ok(room.turns.every(turns => turns === 1) && room.enhance.every(enhance => enhance === 0x324), `${rate}: nothing goes`)
    const tight = onScreen(rate, 60, { card: () => 0.78 * sixty * 1000 / rate })
    assert.deepEqual([tight.turns.at(-1), tight.changes < 3, tight.enhance.every(enhance => enhance === 0x324)], [sixty, true, true], `${rate}`)
    assert.ok(tight.turns.findLastIndex(turns => turns < sixty) * 1000 / rate < 1500, `${rate}: soon`)
    const slow = onScreen(rate, 60, { card: enhance => hasLight(enhance) ? 20 : 10 })
    assert.ok(!hasLight(slow.enhance.at(-1)!) && slow.turns.at(-1) === sixty, `${rate}: the light goes, and some 60 stay`)
  }
  // Every second picture of a screen of 90 would be 45, so there the graphics go by what 90 need.
  const ninety = onScreen(90, 60, { card: enhance => hasLight(enhance) ? 10 : 6 })
  assert.ok(ninety.turns.at(-1) === 1 && !hasLight(ninety.enhance.at(-1)!))
})

test('120 come back when there has been room for a while, and do not come and go', () => {
  const after = onScreen(120, 120, { card: (_, second) => second < 20 ? 9 : 4 })
  assert.deepEqual([after.turns[1200], after.turns.at(-1), after.changes], [2, 1, 2])
  // A card that says it has room, and pictures that come late all the same: the browser wants something for each of them too.
  const even = new Even(), step = 1000 / 120
  let changes = 0, at120 = 0, pictures = 0
  for (let now = 0; now < 1_200_000;) {
    const { turns } = even
    now += turns === 1 ? 1.4 * step : 2 * step
    if (turns === 1) at120 += 1.4 * step
    even.took({ worker: 3, card: 4, isLate: turns === 1 && ++pictures % 5 < 2 }, step, now)
    if (even.turns !== turns) changes++
  }
  assert.ok(changes < 40 && at120 < 60_000, `${changes} changes, ${Math.round(at120 / 1000)} s of 1,200 uneven`)
})

/** A card that is made up, in milliseconds: the picture of the game, the better light, our own ground, and the shapes with our models */
const costs = (game: number, light: number, ground: number, shapes: number) => (enhance: number): number =>
  game + light * (enhance & 15) / 4 + ((enhance >> 8 & 15) >= 2 ? ground / (enhance & WITHOUT.rich ? 3 : 1) : 0) + (enhance & 0xf0 ? shapes : 0)

// On an M4 Max 120 pictures became 60 for eight seconds after a stumble, with a card that took 2.7 ms. Fewer pictures are no help against that.
test('a stumble changes nothing, however long it is', () => {
  for (const holds of [(second: number) => second > 8.4 && second < 8.72 ? 25 : 0, (second: number) => second > 8.4 && second < 9 ? 50 : 0, (second: number) => second % 7 < 0.008 ? 250 : 0]) {
    const { changes, share } = onScreen(120, 60, { card: costs(1, 0.7, 0.6, 0.4), holds })
    assert.deepEqual([changes, share(0x324)], [0, 1])
  }
})

test('pictures that come late and come as late when they are fewer are as many as before, and that is tried once', () => {
  let picture = 0
  const late = onScreen(120, 120, { card: () => 2, holds: () => ++picture % 5 < 2 ? 9 : 0 })
  assert.deepEqual([late.changes, late.turns.at(-1), late.share(0x324)], [2, 1, 1])
})

// In a battle of 1,000 against 1,000 they became 60 and 120 by turns, five times in 36 seconds.
test('in a battle that is sometimes too much for 120 pictures they stay 60, and come back when it is over, or in a new game', () => {
  const battle = (second: number): number => 6 + 1.5 * Math.sin(second * 2 * Math.PI / 7)
  assert.equal(onScreen(120, 36, { card: (_, second) => battle(second) }).changes, 1)
  assert.ok(onScreen(120, 1800, { card: (_, second) => battle(second) }).changes < 15)
  // Each time that it was too much they wait longer, but not once there is half as much to do.
  const trap = (turns: number, second: number): number => second > 400 ? 2 : turns === 1 ? 8 : 4
  const even = new Even(), step = 1000 / 120, back: number[] = []
  const play = (from: number, to: number): void => {
    for (let now = 1000 * from; now < 1000 * to;) {
      const { turns } = even
      now += turns * step
      even.took({ worker: 1, card: trap(turns, now / 1000), isLate: false }, step, now)
      if (even.turns < turns) back.push(now / 1000)
    }
  }
  play(0, 440)
  const waits = back.map((at, i) => Math.round(at - (back[i - 1] ?? 0)))
  assert.ok(waits[0]! < 15 && waits[1]! > 30 && waits[1]! < 40 && waits[2]! > 120 && waits[2]! < 130 && back.length === 4 && back[3]! < 435, `${back.map(Math.round).join()}`)
})

// With 3840 by 2160 points everything but the larger pictures went, and never came back, with a card that took 2.7 ms then.
test('while larger pictures are being made on the card nothing goes for them', () => {
  const isMaking = (second: number): boolean => second < 40
  let picture = 0
  const seen = onScreen(120, 90, { card: (enhance, second) => costs(2.5, 3, 3, 1)(enhance) * (isMaking(second) ? 2.2 : 1), holds: second => isMaking(second) && ++picture % 3 === 0 ? 12 : 0, isMaking }, 0x324, 0x320)
  assert.ok(seen.enhance.every(enhance => (enhance & 0xff0) === 0x320 && !(enhance & WITHOUT.rich)))
  // But a picture every 30 ms or so there has to be.
  const slow = onScreen(60, 40, { card: enhance => costs(2.5, 3, 3, 1)(enhance) * 7, isMaking })
  assert.notEqual(slow.enhance.at(-1), 0x324)
})

test('where pictures came late for a while for another reason, as at the beginning of a game, all is there again soon', () => {
  const { enhance, at } = onScreen(60, 60, { card: costs(2, 1, 1, 0.5), holds: second => second > 2 && second < 6 ? 12 : 0 })
  assert.ok(at[enhance.findLastIndex(enhance => enhance !== 0x324)]! < 25, `${at[enhance.findLastIndex(enhance => enhance !== 0x324)]}`)
})

test('when our models are what the card has no time for, all else comes back without them', () => {
  const { enhance } = onScreen(120, 150, { card: costs(2.5, 2.5, 2, 13) })
  assert.ok(enhance.includes(0x100))
  assert.equal(enhance.at(-1), 0x304)
})

test('on another screen pictures come as often as before, and more when there is room', () => {
  const even = new Even(), say = (rate: number, seconds: number, from: number): number => {
    for (let now = from; now < from + 1000 * seconds; now += 1000 / rate) even.took({ worker: 3, card: 3, isLate: false }, 1000 / rate, now)
    return even.turns
  }
  assert.deepEqual([say(60, 3, 0), say(120, 1, 3000), say(120, 12, 4000), say(60, 1, 16_000)], [1, 2, 1, 1])
})

test('where the processors have no time 60 pictures come before 45 on a screen that has more, and where they have some, what nobody sees comes before both', () => {
  const quick = new Sparing(), rules = new Sparing(TELLS)
  quick.shown = rules.shown = shownOf(1000 / 120, 240)
  const first = play(0.9, () => 40, quick)
  assert.deepEqual([first.changes, quick.now.pictures, quick.now.graphics], [1, 60, 'all'])
  play(0.9, () => 40, rules)
  assert.deepEqual([rules.now.pictures, rules.now.rounds, rules.isSpent], [Infinity, 50, false])
  play(1.5, () => 40, rules)
  assert.deepEqual([rules.now.pictures, rules.isSpent], [60, true], 'and before the steps of the game go')
})

// "No more than 60" left 38 of a screen of 75 and 45 of one of 90, also where the rules have a processor for themselves and win nothing by it.
test('where 60 pictures are left none goes on a screen that has hardly more', () => {
  for (const rate of [60, 75, 90]) {
    const rules = new Sparing(TELLS)
    assert.ok(TELLS.every(({ pictures }) => everyOf(1000 / rate, 240, pictures) === 1), `${rate}`)
    rules.shown = shownOf(1000 / rate, 240)
    play(0.9, () => 40, rules)
    assert.deepEqual([rules.now.rounds, rules.isSpent], [50, true], `${rate}: and then nothing is left`)
  }
  assert.deepEqual([120, 144, 240].map(rate => Math.round(rate / everyOf(1000 / rate, 240, 60))), [60, 72, 60])
})
