import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test, { after } from 'node:test'
import { fileURLToPath } from 'node:url'
import { brotliCompressSync, gunzipSync } from 'node:zlib'

const root = fileURLToPath(new URL('..', import.meta.url)), place = realpathSync(mkdtempSync(join(tmpdir(), 'ready-')))
after(() => rmSync(place, { recursive: true }))
/** GitHub, whoever builds, and a relay. */
const [github, builder, relay] = ['github', 'builder', 'relay'].map(name => join(place, name)) as [string, string, string]
const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', ...Object.fromEntries(['AUTHOR', 'COMMITTER'].flatMap(who => [[`GIT_${who}_NAME`, 'a'], [`GIT_${who}_EMAIL`, 'a@example.com']])) }
function run(folder: string, program: string, ...words: string[]): { status: number | null; said: string } {
  const { status, stdout, stderr } = spawnSync(program, words, { cwd: folder, encoding: 'utf8', env })
  return { status, said: stdout + stderr }
}
function git(folder: string, ...words: string[]): string {
  const { status, said } = run(folder, 'git', ...words)
  assert.equal(status, 0, `git ${words.join(' ')}: ${said}`)
  return said.trim()
}
const ready = (folder: string, ...words: string[]): { status: number | null; said: string } => run(folder, process.execPath, 'tools/relay/ready.ts', ...words)
const update = (...words: string[]): string => run(relay, process.execPath, 'tools/relay.ts', 'update', ...words).said

const PROGRAMS = { 'drawing-01234567.wasm': 'd', 'engine-01234567.wasm': 'e', 'threads-01234567.wasm': 't' }
const SCRIPT = 'let program = 1\n'.repeat(500), MODEL = 'glTF of our own'
/** One more commit on these branches. */
function commit(...branches: string[]): string {
  appendFileSync(join(builder, 'README.md'), 'more\n')
  git(builder, 'add', '--all', '--', ':!dist', ':!out')
  git(builder, 'commit', '--quiet', '--message=more')
  git(builder, 'push', '--quiet', 'origin', ...branches.map(branch => `HEAD:refs/heads/${branch}`))
  return git(builder, 'rev-parse', 'HEAD')
}
/** As tools/relay/version.ts would have built it. */
function build(commit: string, script = SCRIPT): void {
  const dist = join(builder, 'dist')
  rmSync(dist, { recursive: true, force: true })
  mkdirSync(dist)
  for (const [name, content] of Object.entries({ 'index.html': `<meta charset="utf-8">${commit}`, 'page-01234567.js': script, 'model-a-01234567.glb': MODEL, ...PROGRAMS })) writeFileSync(join(dist, name), content)
  writeFileSync(join(dist, 'page-01234567.js.br'), brotliCompressSync(script))
  writeFileSync(join(dist, 'page-01234567.js.gz'), '')
}
function publish(branch: string, commit: string): void {
  build(commit)
  for (const words of [['make', 'out'], ['publish', branch, commit, 'out']]) assert.deepEqual(ready(builder, ...words), { status: 0, said: '' })
}
const onBranch = (...words: string[]): string[] => git(github, ...words).split('\n')

git(place, 'init', '--quiet', '--bare', '--initial-branch=main', github)
git(place, 'clone', '--quiet', github, builder)
for (const name of ['tools/relay', 'tools/relay.ts', 'tools/rust/built.ts', 'src/net', 'package.json', 'LICENSE.md', 'NOTICES.md']) cpSync(join(root, name), join(builder, name), { recursive: true })
mkdirSync(join(builder, 'models'))
writeFileSync(join(builder, 'models/a.glb'), MODEL)
const first = commit('main', 'built')
git(place, 'clone', '--quiet', github, relay)

test('where nobody builds pages a relay takes the newest commit, and builds it', () => {
  const newer = commit('main', 'built')
  assert.match(update(), new RegExp(`version ${newer.slice(0, 8)} is not taken: .*install`), 'here it has nothing to install from')
})

test('a page that was built elsewhere comes whole to the relay, and what the commit has itself is not sent', () => {
  const tip = commit('main', 'built')
  assert.equal(ready(builder, 'wanted').said, `built ${tip}\n`)
  publish('built', tip)
  assert.equal(ready(builder, 'wanted').said, '')
  assert.deepEqual(onBranch('ls-tree', '--name-only', `page-built:${tip}`), ['drawing-01234567.wasm', 'engine-01234567.wasm', 'files.json', 'index.html', 'page-01234567.js.br', 'threads-01234567.wasm'])

  git(relay, 'fetch', '--quiet')
  git(relay, 'checkout', '--quiet', tip)
  assert.deepEqual(ready(relay, 'take', tip), { status: 0, said: '' })
  const dist = join(relay, 'dist'), read = (name: string): Buffer => readFileSync(join(dist, name))
  assert.deepEqual(readdirSync(dist).filter(name => !/\.(br|gz)$/.test(name)).sort(), [...Object.keys(PROGRAMS), 'index.html', 'model-a-01234567.glb', 'page-01234567.js'].sort())
  assert.equal(read('page-01234567.js').toString(), SCRIPT)
  assert.equal(read('model-a-01234567.glb').toString(), MODEL)
  assert.equal(gunzipSync(read('page-01234567.js.gz')).toString(), SCRIPT, 'what costs little is packed here')
  rmSync(dist, { recursive: true })
})

test('a relay that follows a branch takes the newest commit whose page is there, and builds none', () => {
  const had = git(relay, 'rev-parse', 'HEAD')
  commit('main', 'built')
  assert.match(update(), /^There is no newer version\.$/m, 'the newest commit has no page yet')
  const tip = commit('main', 'built')
  publish('built', tip)
  commit('main', 'built')
  // The made-up page is none that two players could play in, so it stays as it was.
  assert.match(update(), new RegExp(`version ${tip.slice(0, 8)} is not taken: .*version\\.ts try`))
  assert.match(update('built'), new RegExp(`version ${tip.slice(0, 8)} is not taken`))
  assert.equal(git(relay, 'rev-parse', 'HEAD'), had)
  // From there to an older commit, which another branch has.
  git(github, 'branch', 'stable', first)
  assert.match(update('stable'), /no page of stable is built yet/)
})

test('a page with a file that is not the one that was built is not taken', () => {
  const tip = commit('main', 'built')
  build(tip)
  ready(builder, 'make', 'out')
  writeFileSync(join(builder, 'out/page-01234567.js.br'), brotliCompressSync('something else'))
  ready(builder, 'publish', 'built', tip, 'out')
  git(relay, 'fetch', '--quiet')
  git(relay, 'checkout', '--quiet', tip)
  const { status, said } = ready(relay, 'take', tip)
  assert.equal(status, 1)
  assert.match(said, /page-01234567\.js has another checksum/)
  // Nor is a page of another commit made into one of this.
  build(first)
  assert.match(ready(builder, 'make', 'out').said, /not that of/)
  // Nor one whose engine was not built yet.
  build(tip)
  rmSync(join(builder, 'dist/engine-01234567.wasm'))
  assert.match(ready(builder, 'make', 'out').said, /without engine\.wasm/)
})

test('the branch keeps the last two pages of each branch that is followed, in one commit', () => {
  const stable = commit('main', 'built')
  git(github, 'branch', '--force', 'stable', stable)
  publish('built', stable)
  assert.equal(ready(builder, 'wanted').said, `stable ${stable}\n`, 'so that it is there as long as stable stays')
  publish('stable', stable)
  const last = [0, 1, 2].map(() => {
    const tip = commit('main', 'built')
    publish('built', tip)
    return tip
  })
  assert.deepEqual(onBranch('ls-tree', '-d', '--name-only', 'page-built').sort(), [stable, last[1], last[2]].sort())
  assert.equal(onBranch('rev-list', 'page-built').length, 1)
  git(relay, 'fetch', '--quiet')
  git(relay, 'checkout', '--quiet', '--force', stable)
  rmSync(join(relay, 'dist'), { recursive: true, force: true })
  assert.deepEqual(ready(relay, 'take', stable), { status: 0, said: '' })
})
