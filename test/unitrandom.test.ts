import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lots, mix, UnitRandom } from '../src/engine/unitrandom.ts'

// rust/math/tests/unitrandom.rs has the same sum, and proves there that nobody is favoured.
test('both engines draw the same numbers in the fast order', () => {
  const bits = new DataView(new ArrayBuffer(4))
  const real = (f: number): number => { bits.setFloat32(0, f); return bits.getUint32(0) }
  let sum = 2166136261 | 0
  const add = (word: number): void => {
    sum = Math.imul(sum ^ word, 16777619)
    sum = (sum << 5) | (sum >>> 27)
  }
  for (let n = 0; n < 100_000; n++) {
    const seed = mix(n), unit = Math.imul(n, 77) >>> 0, frame = Math.imul(n, 2654435761) >>> 0
    const stream = new UnitRandom(seed, unit, frame, n & 0xffff)
    add(stream.randomValue())
    add(stream.int(-3, n % 1000))
    add(real(stream.real(-1.5, n * 0.25)))
    add(stream.int(5, 5))
    add(real(stream.real(2, 2)))
    add(stream.randomValue())
    add(lots(seed, frame, n % 5))
  }
  assert.equal((sum >>> 0).toString(16).padStart(8, '0'), '746e1f1e')
})
