// A machine that had slept laid its disk back while the relay ran already. The file of the relay's door was another one from then on, and `node tools/relay.ts update` said that no relay runs.

import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { Door, tell } from '../tools/relay/door.ts'

const folderFor = (t: { after(then: () => void): void }): string => {
  const folder = mkdtempSync(join(tmpdir(), 'door-'))
  t.after(() => rmSync(folder, { recursive: true, force: true }))
  return folder
}
const hear = async (word: string): Promise<string> => `heard ${word}`

test('a door whose file is gone, or is a dead one, is made anew', async t => {
  const folder = folderFor(t)
  const door = new Door(folder, hear)
  await door.open()
  t.after(() => door.close())
  assert.equal(await tell(folder, 'one'), 'heard one')

  rmSync(door.at)
  await door.look()
  assert.equal(await tell(folder, 'two'), 'heard two')

  // Closing takes away the file under its first name only.
  const dead = createServer().listen(`${door.at}-`)
  await once(dead, 'listening')
  renameSync(`${door.at}-`, door.at)
  dead.close()
  assert.ok(existsSync(door.at))
  await door.look()
  assert.equal(await tell(folder, 'three'), 'heard three')
})

test('whoever comes while the door is gone waits for the new one', async t => {
  const folder = folderFor(t)
  const door = new Door(folder, hear)
  await door.open()
  t.after(() => door.close())
  rmSync(door.at)
  setTimeout(() => void door.look(), 100)
  assert.equal(await tell(folder, 'one'), 'heard one')
})

test('there is one relay in a folder at a time, also after one was killed', async t => {
  const folder = folderFor(t)
  const program = `import { Door } from ${JSON.stringify(new URL('../tools/relay/door.ts', import.meta.url).href)}; await new Door(${JSON.stringify(folder)}, async () => 'the first').open(); console.log('open')`
  const first = spawn(process.execPath, ['--input-type=module', '-e', program], { stdio: ['ignore', 'pipe', 'inherit'] })
  t.after(() => first.kill('SIGKILL'))
  await once(first.stdout, 'data')
  const second = new Door(folder, hear)
  t.after(() => second.close())
  await assert.rejects(second.open(), /already/)
  assert.equal(await tell(folder, 'one'), 'the first')

  first.kill('SIGKILL')
  await once(first, 'exit')
  await second.open()
  assert.equal(await tell(folder, 'two'), 'heard two')
})

test('without a relay nobody answers', { skip: process.platform !== 'linux' }, async t => {
  assert.equal(await tell(folderFor(t), 'one'), null)
})
