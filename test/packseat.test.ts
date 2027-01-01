// The pack of a room on its way to a guest (src/browser/page/packseat.ts), without a page.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Link } from '../src/browser/link.ts'
import type { PackWish } from '../src/browser/page/brand.ts'
import { PackSeat } from '../src/browser/page/packseat.ts'
import { writeChanges } from '../src/engine/all.ts'

test('a host who takes another pack while a guest is still asked about the first one leaves nobody waiting', async () => {
  const hears = new Map<string, (words: unknown) => void>(), wishes: PackWish[] = []
  const link = { on: (name: string, hear: (words: unknown) => void) => void hears.set(name, hear), send: (name: string, words: unknown) => void (name === 'get pack' && wishes.push(words as PackWish)) } as unknown as Link
  const { ofRoom } = new PackSeat(link), listOf = (name: string): string => writeChanges({ name, version: '1', all: [], text: '', pack: { address: `somebody/${name}`, version: '1', sum: 'a'.repeat(64) } })
  let first = 'waits'
  void ofRoom.get(listOf('large')).then(is => void (first = String(is)))
  const second = ofRoom.get(listOf('small'))
  assert.deepEqual(wishes.map(({ name }) => name), ['large', 'small'])
  // Nobody has pressed the button for the large one. The small one the host has to send.
  hears.get('pack comes')!({ id: wishes[1]!.id, file: null })
  assert.equal(await second, false)
  assert.equal(first, 'waits')
})
