// What the download says before its window is there, and where that window cannot do what it does elsewhere: what is the matter, and what to do.

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { openPage } from '../tools/host/machine.ts'

test('a start file that somebody has taken out of the ZIP alone', { skip: process.platform === 'win32' }, context => {
  const folder = mkdtempSync(join(tmpdir(), 'alone-'))
  context.after(() => rmSync(folder, { recursive: true }))
  copyFileSync(fileURLToPath(new URL('../tools/host/host.sh', import.meta.url)), join(folder, 'host.sh'))
  const { status, stdout, stderr } = spawnSync('sh', [join(folder, 'host.sh')], { encoding: 'utf8' })
  assert.equal(status, 1)
  assert.match(stdout + stderr, /^\s*Unpack the whole ZIP first/)
})

test('where no browser opens by itself the window hears of it, and can show the address', async context => {
  const { PATH } = process.env
  context.after(() => void (process.env.PATH = PATH))
  process.env.PATH = ''
  assert.equal(await openPage('http://localhost:1/'), false)
})

test('each key of the window stands in docs/hosting.md, and the way in that asks nothing of anybody comes first in both', () => {
  const text = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8')
  const window = text('../tools/host/window.ts'), lines = window.slice(window.indexOf('function lines()'), window.indexOf('function show()'))
  const keys = [...new Set([...lines.matchAll(/\[([A-Z])\]/g)].map(([, key]) => key))], rows = [...text('../docs/hosting.md').matchAll(/^\| ([A-Z]) \|/gm)].map(([, key]) => key)
  assert.ok(keys.length > 5)
  assert.deepEqual(rows.toSorted(), keys.toSorted())
  // On film the one link gives away where somebody lives, and the other does not.
  assert.match(lines, /\[R\].*the link shows your address/)
  assert.match(lines, /\[T\].*does not show your address/)
  assert.deepEqual(rows.slice(0, 2), keys.filter(key => key === 'T' || key === 'R'))
})
