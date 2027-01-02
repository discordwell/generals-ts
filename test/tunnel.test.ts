// A tunnel's link is shown when the world knows its name, and not before: whoever asks too early is told for a minute that there is no such place. Found on GitHub's Macs, where the page came a minute after the link.

import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { openTunnel, untilKnown, whyNot } from '../tools/host/tunnel.ts'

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

// Found by somebody who played a stranger: whatever the cause was, the window spoke of an empty file, which cloudflared calls an error at every start, also when all goes well.
test('when no tunnel comes the window says what went wrong last, and not that the settings are empty', () => {
  const start = '2027-01-02T08:20:00Z ERR Configuration file /rooms/cloudflared.yml was empty\n2027-01-02T08:20:00Z INF Requesting new quick Tunnel on trycloudflare.com...\n'
  assert.equal(whyNot(`${start}2027-01-02T08:20:09Z ERR Failed to dial a quic connection\n2027-01-02T08:20:19Z ERR Unable to establish connection\n2027-01-02T08:20:19Z INF Retrying\n`), 'Unable to establish connection')
  assert.equal(whyNot(`${start}failed to request quick Tunnel: no such host\n`), 'failed to request quick Tunnel: no such host')
  assert.match(whyNot(start), /^Cloudflare gives no connection/)
})
