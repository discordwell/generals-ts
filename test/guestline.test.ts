// What a guest's page makes of the time in which letters come (src/guest/letters.ts): frames go on evenly over a line that is late and loses some.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Letters } from '../src/guest/letters.ts'
import { SETTINGS, Viewer } from '../src/seen/host.ts'
import { add, SET, World } from '../src/seen/world.ts'

const PERIOD = 1000 / 30, CELLS = 100

function small(): World {
  const world = new World()
  Object.assign(world, { count: 1, across: 400, cellsWide: 10, cellsHigh: 10, clear: new Uint32Array(SET * CELLS).fill(1), explored: new Uint32Array(SET * CELLS).fill(1), facts: [Int32Array.of(7)] })
  add(world.allies, 0, 0)
  world.room(1, 0)
  world.frame = 1000
  return world
}

/** `over`: when the match is decided, in milliseconds. A host sends a letter each thirtieth of a second. So long is the way, in milliseconds, or the letter is lost: null. Gives of each round of the page, 60 a second, how many frames have run by then. */
function play(seconds: number, way: (letter: number) => number | null, pause: (time: number) => boolean = () => false, over = Infinity): { ran: number[]; letters: Letters } {
  const world = small(), viewer = new Viewer(0, SETTINGS), coming: { at: number; due: number; bytes: Uint8Array }[] = [], ran: number[] = []
  let isAnew = true, clock = 0
  const letters = new Letters(0, { across: 400, cells: CELLS }, { confirm: (newest, before) => viewer.confirm(newest, before), again: () => assert.fail('a letter did not fit') })
  let number = 0
  for (let time = 0, next = 0; time < seconds * 1000; time++) {
    if (pause(time)) next++
    else clock++
    if (time >= next) {
      next += PERIOD
      world.frame++
      world.see()
      viewer.look(world)
      const bytes = viewer.letter(world, { x: 0, y: 0, across: 300, up: 200 }), takes = way(number++)
      if (takes !== null) coming.push({ at: time + takes, due: clock, bytes })
    }
    for (const letter of coming.filter(({ at }) => at <= time)) {
      letters.read({ bytes: letter.bytes, at: letter.due, speed: 100, cameAt: time, isFirst: isAnew }, time)
      isAnew = false
    }
    coming.splice(0, coming.length, ...coming.filter(({ at }) => at > time))
    letters.isOver = time >= over
    if (time % 16 !== 0) continue
    for (let left = letters.isReady ? letters.due(time, 1000) : 0; left > 0; left--) letters.next()
    ran.push(letters.ran)
  }
  return { ran, letters }
}
const steps = (ran: readonly number[]): number[] => ran.slice(1).map((now, i) => now - ran[i]!)

test('over an even line a frame runs for each letter', () => {
  const { ran, letters } = play(20, () => 75)
  assert.ok(Math.abs(letters.ran - 20 * 30) < 8, `${letters.ran} frames`)
  assert.ok(Math.max(...steps(ran.slice(60))) <= 1)
  assert.equal(letters.before, 1000)
})

test('letters that are lost or late are not seen: nothing stands still, and nobody has to catch up', () => {
  for (let seed = 1; seed < 6; seed++) {
    let state = seed
    const random = (): number => ((state = Math.imul(state, 1103515245) + 12345 >>> 0) >>> 8) / 0x1000000
    const { ran } = play(60, () => (random() < 0.02 ? null : 75 + random() * 20)), after = ran.slice(120)
    let stood = 0, longest = 0
    for (const step of steps(after)) longest = Math.max(longest, stood = step === 0 ? stood + 16 : 0)
    assert.ok(longest <= 80, `stood for ${longest} ms`)
    assert.ok(Math.max(...steps(after)) <= 2, `${Math.max(...steps(after))} frames at once`)
  }
})

test('behind a line that was dead for a second the page is in time again, and never goes on alone for long', () => {
  const { ran, letters } = play(30, n => (n >= 300 && n < 330 ? null : 75))
  const at = (second: number): number => ran[Math.floor(second * 1000 / 16)]!
  assert.ok(at(11) - at(10) <= 12, `${at(11) - at(10)} frames alone`)
  assert.ok(Math.abs(letters.ran - 30 * 30) < 8)
})

test('while the clock of the match stands still the page does too', () => {
  const { ran } = play(30, () => 75, time => time > 10000 && time < 15000)
  const at = (second: number): number => ran[Math.floor(second * 1000 / 16)]!
  assert.ok(at(14.5) - at(10.5) <= 7, `${at(14.5) - at(10.5)} frames in the pause`)
  assert.ok(at(29) - at(16) > 380)
})

test('when the match is decided no more letters come, and time goes on for the end and the score', () => {
  const { ran } = play(20, n => (n < 300 ? 75 : null), () => false, 10_000)
  assert.ok(Math.abs(ran.at(-1)! - 20 * 30) < 8, `${ran.at(-1)} frames`)
})

test('when the host goes back in the match, or a page was away for long, it goes on from that moment at once and as evenly', () => {
  for (const jump of [-900, 1200]) {
    const world = small(), letters = new Letters(0, { across: 400, cells: CELLS }, { confirm: (newest, before) => viewer.confirm(newest, before), again: () => assert.fail('a letter did not fit') }), ran: number[] = []
    let viewer = new Viewer(0, SETTINGS), isFirst = true
    for (let n = 0; n < 900; n++) {
      if (n === 450) {
        world.frame += jump
        viewer = new Viewer(0, SETTINGS)
        isFirst = true
      }
      world.frame++
      world.see()
      viewer.look(world)
      const time = n * PERIOD + 50
      letters.read({ bytes: viewer.letter(world, { x: 0, y: 0, across: 300, up: 200 }), at: (world.frame - 1000) * PERIOD + 50_000, speed: 100, cameAt: time, isFirst }, time)
      isFirst = false
      for (let left = letters.isReady ? letters.due(time, 1000) : 0; left > 0; left--) letters.next()
      ran.push(letters.ran)
    }
    const after = steps(ran.slice(30))
    assert.ok(Math.max(...after) <= 6 && letters.ran > 870, `${Math.max(...after)} frames at once, ${letters.ran} in all`)
    assert.ok(Math.abs(letters.before + letters.ran - world.frame) < 8, 'it shows another moment')
    assert.equal(letters.backTo, jump < 0 ? 1000 + 451 + jump : null)
  }
})

// Behind a pause the page took itself for so much ahead for up to a minute, and its pictures were of long ago for the worker that draws: 30 a second in place of 60, and hardly any in a large battle. So it was at each beginning, while the clock waits for all.
test('when the clock of the match has stood still, or went slowly for a while, what is shown is of now again at once', () => {
  for (const [name, clockAt, speedAt] of [
    ['stood', (time: number) => time < 5000 ? time : Math.max(5000, time - 3000), (time: number) => time < 5000 || time >= 8000 ? 100 : 0],
    ['went slowly', (time: number) => time < 5000 ? time : time < 15_000 ? 5000 + (time - 5000) * 0.7 : time - 3000, (time: number) => time < 5000 || time >= 15_000 ? 100 : 70],
  ] as const) {
    const world = small(), viewer = new Viewer(0, SETTINGS), letters = new Letters(0, { across: 400, cells: CELLS }, { confirm: (newest, before) => viewer.confirm(newest, before), again: () => assert.fail('a letter did not fit') })
    for (let n = 0; n < 900; n++) {
      const time = n * PERIOD, clock = clockAt(time), now = time + 50
      world.frame = 1000 + Math.round(clock / PERIOD)
      world.see()
      viewer.look(world)
      letters.read({ bytes: viewer.letter(world, { x: 0, y: 0, across: 300, up: 200 }), at: clock, speed: speedAt(time), cameAt: now, isFirst: n === 0 }, now)
      for (let left = letters.isReady ? letters.due(now, 1000) : 0; left > 0; left--) letters.next()
      // So old is the last frame by the time of the line: FramePacer.takeNetworkPicture says it to the worker that draws.
      const old = (letters.time(now) - letters.ran) * PERIOD
      assert.ok(time < 1000 || old < 200, `${name}: ${(time / 1000).toFixed(1)} s, a frame of ${old.toFixed(0)} ms ago`)
    }
    assert.ok(Math.abs(letters.ran - 27 * 30) < 8, `${name}: ${letters.ran} frames`)
  }
})
