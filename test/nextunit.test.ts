import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Drawable, findPrevDrawable, type Object as GameObject } from '../src/engine/all.ts'

/** A list of drawables, of which only the links and the object are asked. */
function list(count: number): Drawable[] {
  const all: Drawable[] = []
  for (let i = 0; i < count; i++) all.push({ getPrevDrawable: () => all[i - 1] ?? null, getNextDrawable: () => all[i + 1] ?? null, getObject: () => ({ number: i }) as unknown as GameObject } as unknown as Drawable)
  return all
}
const wants = (n: number) => (o: GameObject): boolean => (o as unknown as { number: number }).number === n

test('the search for the previous unit ends when there is none, wherever the selected one stands', () => {
  for (const count of [1, 2, 5]) for (const selected of list(count)) assert.equal(findPrevDrawable(selected, () => false), null)
})

test('it finds the one before, and goes on at the end of the list', () => {
  const l = list(5)
  assert.equal(findPrevDrawable(l[4]!, wants(1)), l[1])
  assert.equal(findPrevDrawable(l[1]!, wants(3)), l[3])
  assert.equal(findPrevDrawable(l[0]!, wants(4)), l[4])
})
