import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openStorage } from '../src/browser/storage.ts'

test('the files of the page are touched more often than each ten minutes: in a private window Chromium would forget them all', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  let touched = 0
  const folder = { getDirectoryHandle: async () => (touched++, folder) }
  Object.defineProperty(navigator, 'storage', { value: { getDirectory: async () => folder }, configurable: true })
  assert.notEqual(await openStorage(), null)
  await openStorage()
  for (let part = 0; part < 6; part++) {
    touched = 0
    t.mock.timers.tick(8 * 60_000)
    assert.ok(touched > 0 && touched < 4, `${touched} times in eight minutes`)
  }
})
