// With ?rust most of what is in the picture is drawn by Rust itself: its rows come between those that the client has written (src/rust/lent.ts, src/browser/cratelook.ts).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RowWriter } from '../src/browser/cratelook.ts'
import type { CrateModels } from '../src/browser/cratemodels.ts'

const HEAD = 8, UNIT = 20, ID = 12, CONTROLS = 14
interface List { room(words: number): number; u32: Uint32Array }

test('rows stand in the order of their numbers, whoever has made them, and each finds its controls', () => {
  const writer = new RowWriter({} as CrateModels), { units, controls } = writer as unknown as { units: List; controls: List }
  // The client has the models 3 and 9, the second with one control.
  for (const [id, count] of [[3, 0], [9, 1]] as const) {
    const at = units.room(UNIT)
    units.u32[at + ID] = id
    units.u32[at + CONTROLS] = count
  }
  controls.u32[controls.room(2)] = 77
  // Rust has 5 and 11, with a control each.
  const words = new Uint32Array(2 * UNIT + 4)
  for (const [at, id] of [5, 11].entries()) {
    words[at * UNIT + ID] = id
    words[at * UNIT + CONTROLS] = (at << 8) | 1
  }
  words.set([101, 0, 102, 0], 2 * UNIT)

  const block = writer.end(1, 0, { units: 2, controls: 2, words }), count = block[2]!, first = HEAD + UNIT * count
  assert.deepEqual([count, block[3]], [4, 3])
  const rows = Array.from({ length: count }, (_, at) => block.subarray(HEAD + UNIT * at, HEAD + UNIT * (at + 1)))
  const controlOf = (row: Uint32Array): number | null => ((row[CONTROLS]! & 255) === 0 ? null : block[first + 2 * (row[CONTROLS]! >>> 8)]!)
  assert.deepEqual(rows.map(row => [row[ID], controlOf(row)]), [[3, null], [5, 101], [9, 77], [11, 102]])
})

test('without anybody who is lent the block is the one of the client alone', () => {
  const writer = new RowWriter({} as CrateModels), { units } = writer as unknown as { units: List }
  units.u32[units.room(UNIT) + ID] = 3
  const block = writer.end(1)
  assert.deepEqual([block[2], block[HEAD + ID], block.length], [1, 3, HEAD + UNIT])
})
