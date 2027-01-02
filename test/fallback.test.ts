// The rules in src/engine are finished: whoever changes one is told where in rust/ it is played, and says why if it has to be (tools/fallback.ts).
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { inRust, isRule, refusal } from '../tools/fallback.ts'

const root = join(import.meta.dirname, '..'), engine = readdirSync(join(root, 'src/engine')).map(name => `src/engine/${name}`)

test('a change of a finished rule says why, and one of the client does not have to', () => {
  const change = (files: string[], message: string) => refusal(files, message, 'rust')
  const rule = 'src/engine/stealthupdate.ts', client = ['src/engine/controlbar.ts', 'src/engine/swayclientupdate.ts', 'src/engine/object.ts', 'src/browser/page/main.ts', 'src/net/line.ts', 'rust/small/src/stealthupdate.rs']
  assert.match(change([rule, ...client], 'Tanks hide a little faster'), /src\/engine\/stealthupdate\.ts {2}-> {2}rust\/small\/src\/stealthupdate\.rs\n/)
  assert.equal(change([rule], 'Whoever hides can be loaded again\n\nfallback: a saved game did not load'), '')
  assert.equal(change(client, 'The radar is round'), '')
  assert.equal(refusal([rule], 'Tanks hide a little faster', 'typescript'), '', 'while people play them nobody is asked')
})

test('for each finished rule the place in rust/ is named, and it is there', () => {
  for (const file of engine.filter(isRule)) {
    assert.notEqual(inRust(file), 'rust/', file)
    assert.ok(existsSync(join(root, inRust(file))), `${file}: ${inRust(file)}`)
  }
})

test('a sign at the head of a file names a place that is there', () => {
  const signs = engine.filter(file => file.endsWith('.ts')).map(file => readFileSync(join(root, file), 'utf8').split('\n', 1)[0]!).filter(line => line.includes('fallback'))
  assert.ok(signs.length >= 10)
  for (const [path] of signs.flatMap(line => [...line.matchAll(/rust\/[\w/]+(\.rs)?/g)])) assert.ok(existsSync(join(root, path)), path)
})

test('pnpm check finds a rule that was changed without a reason, committed or not, also where nobody has the hook', t => {
  const folder = mkdtempSync(join(tmpdir(), 'fallback-'))
  t.after(() => rmSync(folder, { recursive: true }))
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=x', '-c', 'user.email=x@example.com', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: folder, stdio: 'ignore' })
  const write = (name: string, text: string) => writeFileSync(join(folder, 'src/engine', name), text), commit = (message: string) => (git('add', '-A'), git('commit', '-qm', message))
  const check = () => spawnSync(process.execPath, [join(root, 'tools/fallback.ts')], { cwd: folder, encoding: 'utf8' })
  const passes = (why: string) => assert.deepEqual([check().status, check().stderr], [0, ''], why)
  mkdirSync(join(folder, 'src/engine'), { recursive: true })
  write('aipathfind.ts', '1')
  passes('a ZIP without git')
  git('init', '-q')
  commit('All that is there')
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')
  passes('nothing is new')
  write('controlbar.ts', '1')
  passes('the client')
  write('aipathfind.ts', '2')
  assert.equal(check().status, 3)
  assert.match(check().stderr, /^Not committed yet\n[^]*rust\/paths\/src\n[^]*fallback: why/)
  commit('Nobody goes around the bridge')
  assert.equal(check().status, 3)
  assert.match(check().stderr, /^\w+ Nobody goes around the bridge\n/)
  git('commit', '--amend', '-qm', 'Nobody goes around the bridge\n\nfallback: the game stopped there')
  passes('with a reason')
})
