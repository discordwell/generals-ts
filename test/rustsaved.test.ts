// Saved games with ?rust (src/rust/saved.ts).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { stepsOfFile } from '../src/rust/saved.ts'

const text = (words: string): number[] => [words.length, ...Buffer.from(words)]
const block = (name: string, ...bytes: number[]): number[] => [...text(name), bytes.length, 0, 0, 0, ...bytes]

test('a file says how many steps a second its game has, and one that is cut off is only read as far as it goes', () => {
  const file = Uint8Array.from([...block('CHUNK_Players', 1, 2, 3), ...block('CHUNK_RustSteps', 60), ...text('SG_EOF')])
  assert.equal(stepsOfFile(file), 60)
  for (let length = 0; length < file.length; length++) assert.ok([0, 60].includes(stepsOfFile(file.slice(0, length))))
  assert.equal(stepsOfFile(Uint8Array.from([...text('CHUNK_Players'), 255, 255, 255, 255, 0])), 0)
})
