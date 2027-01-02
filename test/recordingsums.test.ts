import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checksumsOf, type Recording } from '../judge/recording.ts'
import { GameMessage_Type } from '../src/engine/all.ts'

const sumsOf = (...said: [frame: number, sum: number, player?: number][]): [number, number][] => {
  const orders = said.map(([frame, sum, player = 2]) => ({ frame, type: GameMessage_Type.MSG_LOGIC_CRC, player, args: [{ kind: 0, value: sum }] }))
  return [...checksumsOf({ options: 'M=map;C=100;', orders } as unknown as Recording)]
}

// A game of two that was the same to its end was said to part after three seconds.
test('as long as nothing moves each sum is the same, and each belongs to its own frame', () => {
  assert.deepEqual(sumsOf([103, 5], [103, 5, 3], [203, 5], [204, 5, 3], [303, 5], [403, 7]), [[100, 5], [200, 5], [300, 5], [400, 7]])
})
test('the last one that a program says again at the end is none of a later frame', () => {
  assert.deepEqual(sumsOf([103, 5], [203, 6], [680, 6]), [[100, 5], [200, 6]])
})
