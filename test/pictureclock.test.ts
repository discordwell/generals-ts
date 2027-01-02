import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Tape } from '../src/browser/d3d8tape.ts'
import { Camera, Turns } from '../src/browser/pictureclock.ts'
import { FARTHEST } from '../src/engine/framepacer.ts'

const random = (seed: number) => (): number => (seed = (seed * 48271) % 2147483647) / 2147483647

/** Sixteen seconds of a screen with so many pictures a second. Each tape holds one of these numbers of frames of the logic, and comes some milliseconds behind their time. `beyond`: as in a room, where what moves goes on beyond the last one. */
function play(hertz: number, frames: readonly number[], late: readonly [number, number], beyond = 0): { steps: number[]; behind: number } {
  const chance = random(7), turns = new Turns(), step = 1000 / hertz, shown: number[] = [], behind: number[] = []
  let due = 0, sent = 0, before = 0, newest = 0
  const tapes = Array.from({ length: 900 }, () => {
    due += frames[Math.floor(chance() * frames.length)]! * 1000 / 30
    sent = Math.max(sent, due + late[0] + chance() * (late[1] - late[0])) // One comes behind the other.
    return { time: { at: due, step: 1000 / 30, beyond, isAtOnce: false }, sent } as Tape
  })
  for (let now = 0; now < 20_000; now += step) {
    while (tapes[0]!.sent + 1 <= now) turns.add(tapes.shift()!)
    turns.tick(now)
    for (let tape = turns.next(); tape; tape = turns.next()) [before, newest] = [newest, tape.time!.at]
    if (now < 4_000) continue
    shown.push(before + (newest - before) * turns.phase)
    behind.push(now - shown.at(-1)!)
  }
  return { steps: shown.slice(1).map((time, i) => (time - shown[i]!) / step), behind: behind.reduce((a, b) => a + b) / behind.length }
}

// The original draws every frame itself, so no comparison sees this.
test('what moves goes evenly from picture to picture, however unevenly the tapes come and however many frames one holds', () => {
  for (const [what, frames, late, most] of [['a small game', [1], [3, 6], 45], ['a large battle', [1], [25, 42], 80], ['the logic is late at times', [1, 1, 2], [25, 45], 115], ['a slow machine', [2, 3], [50, 95], 200]] as const) {
    for (const hertz of [60, 75, 90, 120, 144]) for (const beyond of [0, FARTHEST]) {
      if (beyond > 0 && frames.length > 1) continue // In a room each frame comes by itself.
      const { steps, behind } = play(hertz, frames, late, beyond), off = steps.map(step => Math.abs(step - 1)).sort((a, b) => a - b)
      const where = `${what}${beyond > 0 ? ' in a room' : ''}, ${hertz} pictures a second`
      assert.ok(steps.every(step => step > -0.01), `${where}: it goes back`)
      assert.ok(off[Math.floor(off.length * 0.95)]! < 0.05, `${where}: 5 of 100 steps are ${off[Math.floor(off.length * 0.95)]!.toFixed(2)} of a step off`)
      assert.ok(steps.filter(step => step < 0.05).length < steps.length * 0.005, `${where}: it stands still`)
      assert.ok(behind < most, `${where}: ${behind.toFixed(0)} ms behind the game`)
    }
  }
})

// In a room all went back by up to a whole frame when a letter was held up or the clock of the line was put right between two frames: it was shown beyond its last place by then, and began its way to the next one anew.
test('nothing goes back or leaps ahead, also when letters are held up and the clock of the line is put right', () => {
  for (const beyond of [0, FARTHEST]) for (const right of [-40, -12, 0, 40]) for (const held of [0, 30, 700]) {
    const chance = random(5), turns = new Turns(), shown: number[] = [], where = `${beyond} beyond, ${right} ms put right, ${held} ms held up`
    let sent = 0, frame = 0
    const tapes = Array.from({ length: 900 }, (_, i) => {
      const at = i * 1000 / 30 + (i % 50 === 9 ? right : 6 * chance())
      sent = Math.max(sent, i * 1000 / 30 + 5 + 10 * chance() + (i % 90 === 40 ? held : 0))
      return { time: { frame: i, at, step: 1000 / 30, beyond, isAtOnce: false }, sent } as Tape
    })
    for (let now = 0; now < 28_000; now += 1000 / 120) {
      while (tapes[0]!.sent + 1 <= now) turns.add(tapes.shift()!)
      turns.tick(now)
      for (let tape = turns.next(); tape; tape = turns.next()) ({ frame } = tape.time!)
      assert.ok(turns.phase <= 1 + beyond, `${where}: ${turns.phase} of the way`)
      if (now > 1000) shown.push(frame - 1 + turns.phase)
    }
    const steps = shown.slice(1).map((place, i) => place - shown[i]!)
    assert.ok(Math.min(...steps) > -0.001, `${where}: ${Math.min(...steps)} of a frame`)
    if (held === 0) assert.ok(Math.max(...steps) < 1, `${where}: ${Math.max(...steps)} frames at once`)
  }
})

test('a game that has stumbled once is not seen late for the seconds behind that', () => {
  const turns = new Turns(), late: number[] = []
  // One frame takes 200 ms, and the next tape has four in it.
  const tapes = Array.from({ length: 300 }, (_, i) => ({ time: { at: (i > 100 ? i + 4 : i) * 1000 / 30, step: 1000 / 30, beyond: 0, isAtOnce: false }, sent: (i > 100 ? i + 4 : i) * 1000 / 30 + (i === 100 ? 200 : i === 101 ? 40 : 5) }) as Tape)
  for (let now = 0; now < 9000; now += 1000 / 60) {
    while (tapes[0]!.sent + 1 <= now) turns.add(tapes.shift()!)
    turns.tick(now)
    while (turns.next());
    if (now > 4000) late.push(turns.behind)
  }
  assert.ok(Math.max(...late) < 45, `${Math.max(...late)} ms behind the game`)
})

test('the camera moves evenly and soon, though it is told when the engine has time for that', () => {
  for (const hertz of [60, 90, 120, 144]) {
    const camera = new Camera(), chance = random(11), view = (x: number): Float32Array => Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, 0, 1)
    const told: { at: number; since: number }[] = []
    for (let at = 1000, since = 984; at < 8000; since = at, at += 8 + 20 * chance()) told.push({ at, since })
    const behind: number[] = []
    for (let now = 900; now < 7900; now += 1000 / hertz) {
      while (told[0] && told[0].at + 1 <= now) {
        const { at, since } = told.shift()!
        camera.hear({ view: view((at - 984) / 100), at, since, sent: at })
      }
      camera.tick(now)
      if (now > 3000) behind.push(now - 984 - camera.see(view((now - 984) / 100))[12]! * 100)
    }
    assert.ok(Math.max(...behind) - Math.min(...behind) < 3 && Math.max(...behind) < 35, `${hertz} pictures a second: ${Math.min(...behind)} to ${Math.max(...behind)} ms`)
  }
})
