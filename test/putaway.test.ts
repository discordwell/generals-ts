import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HIDDEN, watchPutAway } from '../src/browser/page/putaway.ts'

test('a game is saved once when its tab has been hidden for a minute or the browser stops it, and not when somebody only looks away', context => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  let saved = 0
  const { hide, stop } = watchPutAway(() => saved++), show = (is: boolean): void => hide(!is)
  const wait = (time: number): number => {
    context.mock.timers.tick(time)
    return saved
  }
  show(false)
  assert.equal(wait(HIDDEN - 1), 0)
  show(true)
  assert.equal(wait(HIDDEN), 0)
  show(false)
  assert.equal(wait(HIDDEN), 1)
  stop()
  assert.equal(wait(10 * HIDDEN), 1)
  show(true)
  show(false)
  stop()
  assert.equal(wait(HIDDEN), 2)
})
