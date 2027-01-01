import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { Disk } from '../tools/relay/shelf.ts'

test('when there is no room for more states of games, the room that has the most of them gives one up, and no other', context => {
  const folder = mkdtempSync(join(tmpdir(), 'shelf-'))
  context.after(() => rmSync(folder, { recursive: true }))
  const disk = new Disk(folder, 130), state = (size: number): Uint8Array => new Uint8Array(size)
  context.mock.method(console, 'error', () => {})
  assert.ok(disk.begin('few-1-1800', state(10)))
  for (const frame of [1800, 3600, 5400]) assert.ok(disk.begin(`many-1-${frame}`, state(40)))
  // It is the one that has the most itself.
  assert.equal(disk.begin('many-1-7200', state(40)), false)
  assert.ok(disk.begin('few-1-3600', state(10)) && disk.add('few-1-3600', state(10)))
  assert.deepEqual(disk.names().sort(), ['few-1-1800', 'few-1-3600', 'many-1-3600', 'many-1-5400'])
  assert.equal(disk.read('few-1-3600')?.length, 20)
  assert.equal(disk.read('many-1-1800'), null)
})
