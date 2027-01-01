// A tunnel's link is shown when the world knows its name, and not before: whoever asks too early is told for a minute that there is no such place. Found on GitHub's Macs, where the page came a minute after the link.

import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { openTunnel, untilKnown } from '../tools/host/tunnel.ts'

test('the link waits until the name is known', async () => {
  const answers = [false, null, false, true, true]
  let asked = 0
  await untilKnown(async () => answers[asked++]!, 1000)
  assert.equal(asked, 4)
})

test('where nobody answers it comes all the same', async () => {
  const began = performance.now()
  await untilKnown(async () => null, 100)
  assert.ok(performance.now() - began < 1000)
})

test('whoever has no internet is told that, and not that a fetch has failed', async context => {
  const folder = mkdtempSync(join(tmpdir(), 'tunnel-')), { PATH } = process.env
  context.after(() => {
    process.env.PATH = PATH
    rmSync(folder, { recursive: true })
  })
  process.env.PATH = '' // Or a cloudflared of this machine would be taken.
  context.mock.method(globalThis, 'fetch', () => Promise.reject(new TypeError('fetch failed')))
  await assert.rejects(openTunnel('', 1, folder, folder, () => {}, () => {}), /^Error: cloudflared cannot be fetched .* Is this computer on the internet\?$/)
})
