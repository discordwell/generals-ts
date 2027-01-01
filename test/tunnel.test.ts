// A tunnel's link is shown when the world knows its name, and not before: whoever asks too early is told for a minute that there is no such place. Found on GitHub's Macs, where the page came a minute after the link.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { untilKnown } from '../tools/host/tunnel.ts'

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
