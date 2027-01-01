// What the download says before its window is there, and where that window cannot do what it does elsewhere: what is the matter, and what to do.

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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

/** The start file on a machine without Node.js, whose programs do what `programs` says. */
function startWith(programs: Record<string, string>): string {
  const folder = mkdtempSync(join(tmpdir(), 'bare-'))
  try {
    mkdirSync(join(folder, 'program'))
    mkdirSync(join(folder, 'bin'))
    copyFileSync(fileURLToPath(new URL('../tools/host/host.sh', import.meta.url)), join(folder, 'host.sh'))
    const all: Record<string, string> = { uname: 'case $1 in -s) echo Linux;; *) echo x86_64;; esac', dirname: 'echo "${1%/*}"', rm: 'exit 0', mkdir: '/bin/mkdir "$@"', ...programs }
    for (const [name, script] of Object.entries(all)) writeFileSync(join(folder, 'bin', name), `#!/bin/sh\n${script}\n`, { mode: 0o755 })
    const { status, stdout } = spawnSync('/bin/sh', [join(folder, 'host.sh')], { encoding: 'utf8', input: '\n', env: { PATH: join(folder, 'bin') } })
    assert.equal(status, 1)
    return stdout
  } finally {
    rmSync(folder, { recursive: true })
  }
}

test('Node.js cannot be fetched, or does not run on a system that is too old for it', { skip: process.platform === 'win32' }, () => {
  const without = startWith({ curl: 'exit 6' })
  assert.match(without, /This needs Node\.js: \d+ MB from nodejs\.org/)
  assert.match(without, /That did not work\. Is this computer on the internet, and is there room on this disk\?/)
  const [, sum] = /'Linux x86_64'\) .* sum=(\w+)/.exec(readFileSync(new URL('../tools/host/host.sh', import.meta.url), 'utf8'))!
  const old = startWith({ curl: 'exit 0', sha256sum: `echo "${sum}  node.tar.gz"`, tar: `/bin/mkdir -p node/bin; printf '#!/bin/sh\\nexit 1\\n' > node/bin/node; /bin/chmod +x node/bin/node` })
  assert.match(old, /Node\.js does not run on this system: it needs macOS 13\.5, or a Linux from 2019 or later\./)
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
