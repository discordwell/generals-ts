import assert from 'node:assert/strict'
import { test } from 'node:test'
import { household, visitor } from '../tools/relay/limits.ts'

/** Of the range that is kept for examples. */
const example = (last: number): string => [203, 0, 113, last].join('.')

test('behind a proxy each visitor has an address of his own, also when a helper on the machine adds itself', () => {
  for (const itself of ['127.0.0.1', '::1', '::ffff:127.0.0.1']) assert.equal(visitor(`${example(7)}, ${itself}`), example(7))
  assert.equal(visitor(example(7)), example(7))
  assert.equal(visitor('2001:db8::7, ::1'), '2001:db8::7')
  assert.equal(visitor(`${example(1)}, ${example(7)}, 127.0.0.1`), example(7), 'what a visitor writes himself stands in front')
  assert.equal(visitor('127.0.0.1'), '')
  assert.equal(visitor(''), '')
  assert.notEqual(household(visitor(`${example(7)}, 127.0.0.1`)), household(visitor(`${example(8)}, 127.0.0.1`)))
})
