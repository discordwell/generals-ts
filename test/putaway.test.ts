import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HIDDEN, watchPutAway } from '../src/browser/page/putaway.ts'

test('a game is saved once when its tab has been hidden for a minute or the browser stops it, and not when somebody only looks away', context => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const page = Object.assign(new EventTarget(), { hidden: false }), ended = new AbortController()
  let saved = 0
  watchPutAway(() => saved++, ended.signal, page as unknown as Document)
  const show = (is: boolean): void => {
    page.hidden = !is
    page.dispatchEvent(new Event('visibilitychange'))
  }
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
  page.dispatchEvent(new Event('freeze'))
  assert.equal(wait(10 * HIDDEN), 1)
  show(true)
  show(false)
  page.dispatchEvent(new Event('freeze'))
  assert.equal(wait(HIDDEN), 2)
  show(true)
  show(false)
  ended.abort()
  assert.equal(wait(HIDDEN), 2)
})
