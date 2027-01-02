// The tracks that vehicles press into the ground. In a wide bend they broke into fans with a white block at each end: a tank turns in jerks of six degrees, and hears of its direction before it hears of its place, so each jerk was taken for
// somebody who turns on the spot.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Trail, Trails, WORDS } from '../src/browser/trail.ts'

const DEGREES = Math.PI / 180

/** Drives so, step by step: how far it goes and by how much it turns in each. All stretches that come of it: whether it is a turn on the spot, how far it leads and how far it turns. */
function drive(steps: readonly (readonly [far: number, turn: number])[]): { isSweep: boolean; far: number; turned: number }[] {
  const trails = new Trails(), trail = new Trail({ aside: 7, wide: 2, long: 12, pitch: 1.5, pattern: 'bars' }), rows = new Map<number, { isSweep: boolean; far: number; turned: number }>()
  let x = 0, y = 0, angle = 0
  const ask = (time: number): void => {
    if (!trail.hasMoved(x, y, angle)) return
    trails.go(trail, x, y, 0, angle, 0, time)
    const words = trails.take().slice(), numbers = new Float32Array(words.buffer)
    for (let at = 0; at < words.length; at += WORDS) {
      const [fromX, fromY, , , toX, toY] = numbers.subarray(at + 1)
      rows.set(words[at]!, { isSweep: (words[at + 12]! >> 29 & 1) !== 0, far: Math.hypot(toX! - fromX!, toY! - fromY!), turned: Math.abs(numbers[at + 10]!) })
    }
  }
  for (const [step, [far, turn]] of steps.entries()) {
    angle += turn
    ask(33 * step)
    x += far * Math.cos(angle)
    y += far * Math.sin(angle)
    ask(33 * step)
  }
  return [...rows.values()]
}
const straight = (steps: number): [number, number][] => Array.from({ length: steps }, () => [1.1, 0])

test('a tank that goes round a wide bend in jerks turns nowhere on the spot', () => {
  for (const apart of [1, 2, 3, 4, 5, 7]) {
    const rows = drive([...straight(60), ...Array.from({ length: 15 * apart }, (_, i): [number, number] => [1.1, i % apart === 0 ? 6 * DEGREES : 0]), ...straight(60)])
    assert.deepEqual(rows.filter(row => row.isSweep), [], `a jerk in each ${apart} steps`)
    assert.ok(rows.every(row => row.far < 30 && row.turned < 20 * DEGREES))
  }
})

test('who turns about on the spot sweeps the ground once', () => {
  const sweeps = drive([...straight(60), ...Array.from({ length: 25 }, (): [number, number] => [0, 6 * DEGREES]), ...straight(60)]).filter(row => row.isSweep)
  assert.equal(sweeps.length, 1)
  assert.ok(sweeps[0]!.turned > 120 * DEGREES)
})
