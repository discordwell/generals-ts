// What the page hands over to the engine in Rust of a game that stands as it is: a room, or a game that was loaded.

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { BLOCKS } from '../src/rust/saved.ts'

test('each block of a saved game that Rust reads is handed over', () => {
  const folder = join(import.meta.dirname, '../rust/saves/src')
  const read = new Set(readdirSync(folder).flatMap(file => [...readFileSync(join(folder, file), 'utf8').matchAll(/b"(CHUNK_\w+)"/g)].map(([, name]) => name!)))
  // The first three src/rust/beside.ts writes, and the last one only a file of Rust's own has.
  for (const other of ['CHUNK_Sides', 'CHUNK_Teams', 'CHUNK_Scripts', 'CHUNK_ManyPlayers']) read.delete(other)
  assert.ok(read.has('CHUNK_GameLogic') && read.has('CHUNK_ProRules'))
  assert.deepEqual([...read].filter(name => !BLOCKS.has(name)), [])
})
