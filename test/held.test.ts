import assert from 'node:assert/strict'
import { test } from 'node:test'

test('on a page without locks a seat is held by one tab, and free again when that one is closed', async t => {
  const open = new Set<BroadcastChannel>(), Usual = globalThis.BroadcastChannel
  globalThis.BroadcastChannel = class extends Usual {
    constructor(name: string) {
      super(name)
      open.add(this)
    }
  }
  const closeAll = (): void => open.forEach(channel => channel.close())
  t.after(() => {
    closeAll()
    globalThis.BroadcastChannel = Usual
  })
  // Node is no secure context, as the page of somebody who has a link with http.
  const { hold, isHeld } = await import('../src/browser/page/held.ts')
  assert.deepEqual([await isHeld('a'), await hold('a'), await isHeld('a'), await hold('a'), await hold('b')], [false, true, true, false, true])
  closeAll()
  assert.deepEqual([await isHeld('a'), await hold('a')], [false, true])
})
