import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fallsOf } from '../tools/warmap/falls.ts'

/** In each second who has something, and who hits whom */
const war = (...seconds: [has: number[], hits?: [who: number, whom: number][]][]) => seconds.map(([has, hits = []]) => ({ things: Uint8Array.from(has.flatMap(player => [player, 1, 0, 0, 0, 0])), hits: Uint8Array.from(hits.flatMap(hit => [...hit, 0, 0, 0, 0])) }))

test('an army that has nothing for a moment and builds again falls once, behind its last second', () => {
  const falls = fallsOf([1, 2], war([[1, 2], [[1, 2]]], [[1]], [[1, 2], [[2, 1]]], [[1, 2], [[1, 2]]], [[1]], [[1]]))
  assert.deepEqual(falls, [{ at: 4, player: 2, by: 1, isLate: false }])
})
test('whoever is gone has beaten nobody, if somebody who is there has struck too', () => {
  const seconds = war([[1, 2, 3], [[2, 3], [2, 3], [2, 3], [1, 3]]], [[1, 3], [[1, 3]]], [[1]])
  assert.deepEqual(fallsOf([1, 2, 3], seconds), [{ at: 1, player: 2, by: null, isLate: false }, { at: 2, player: 3, by: 1, isLate: false }])
})
test('what he fired before he was gone is said as such', () => {
  const seconds = war([[1, 2, 3], [[1, 2], [2, 3]]], [[1, 3]], [[1]])
  assert.deepEqual(fallsOf([1, 2, 3], seconds), [{ at: 1, player: 2, by: 1, isLate: false }, { at: 2, player: 3, by: 2, isLate: true }])
})
test('who struck him last counts more than who struck him most long ago', () => {
  const seconds = war([[1, 2, 3], Array.from({ length: 20 }, () => [1, 3])], ...Array.from({ length: 200 }, (): [number[]] => [[1, 2, 3]]), [[1, 2, 3], [[2, 3]]], [[1, 2]])
  assert.equal(fallsOf([1, 2, 3], seconds).at(-1)!.by, 2)
})
