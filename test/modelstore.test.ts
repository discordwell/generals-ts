// The branch with our own models (tools/models/store.ts) is written from several machines, and is all there is of them.
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test, { after } from 'node:test'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { gzipped } from '../tools/models/gzip.ts'
import { fileOf, type Stored, storeText, listWith } from '../tools/models/list.ts'

const root = fileURLToPath(new URL('..', import.meta.url)), place = realpathSync(mkdtempSync(join(tmpdir(), 'store-')))
after(() => rmSync(place, { recursive: true }))
/** GitHub, and two machines. */
const [github, one, other] = ['github', 'one', 'other'].map(name => join(place, name)) as [string, string, string]
const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', ...Object.fromEntries(['AUTHOR', 'COMMITTER'].flatMap(who => [[`GIT_${who}_NAME`, 'a'], [`GIT_${who}_EMAIL`, 'a@example.com']])) }
function git(folder: string, ...words: string[]): string {
  const { status, stdout, stderr } = spawnSync('git', words, { cwd: folder, encoding: 'utf8', env })
  assert.equal(status, 0, `git ${words.join(' ')}: ${stderr}`)
  return stdout.trim()
}
const sumOf = (text: string | Uint8Array): string => createHash('sha256').update(text).digest('hex')
/** Puts a file with this text there, from this machine, as if it were that day. */
const keeping = (folder: string, text: string, daysAgo = 0): Promise<string> => new Promise(resolve => {
  const program = `import { keepOnBranch } from './tools/models/store.ts'\nkeepOnBranch(new Map(${JSON.stringify(text)} ? [['${sumOf(text)}.glb', new TextEncoder().encode(${JSON.stringify(text)})]] : []), Date.now() - ${daysAgo} * 86400000)`
  const child = spawn(process.execPath, ['--input-type=module', '--eval', program], { cwd: folder, env })
  let said = ''
  child.stderr.on('data', data => (said += String(data)))
  child.on('exit', code => resolve(code === 0 ? '' : said || 'it has failed'))
})
const onBranch = (): string[] => git(github, 'ls-tree', '--name-only', 'models-built:files').split('\n')
/** These texts are named by a commit, which goes onto the branches. */
function name(texts: string[], ...branches: string[]): void {
  writeFileSync(join(one, 'models/store.json'), storeText(texts.map(text => ({ name: `towns/${text}.glb`, sum: sumOf(text), size: text.length, replaces: [text] }))))
  git(one, 'add', '--all')
  git(one, 'commit', '--quiet', '--allow-empty', '--message=names')
  git(one, 'push', '--quiet', '--force', 'origin', ...branches.map(branch => `HEAD:refs/heads/${branch}`))
}

git(place, 'init', '--quiet', '--bare', '--initial-branch=main', github)
git(place, 'clone', '--quiet', github, one)
for (const path of ['tools/models/store.ts', 'tools/models/list.ts', 'tools/models/beside.ts', 'tools/models/gzip.ts', 'tools/rust/built.ts', 'src/formats', 'src/engine/giveback.ts', 'package.json', 'LICENSE.md', 'NOTICES.md']) cpSync(join(root, path), join(one, path), { recursive: true })
mkdirSync(join(one, 'models/towns'), { recursive: true })
name([], 'main')
git(place, 'clone', '--quiet', github, other)

test('whoever puts something there in the same minute as others loses nothing of theirs, and nobody of his', async () => {
  // Each push lies there for a moment, so that the others begin from the same state.
  const hook = join(github, 'hooks/pre-receive')
  writeFileSync(hook, '#!/bin/sh\nsleep 0.3\n')
  chmodSync(hook, 0o755)
  const texts = ['a', 'b', 'c', 'd', 'e', 'f']
  assert.deepEqual(await Promise.all(texts.map((text, i) => keeping(i % 2 ? one : other, text))), texts.map(() => ''))
  rmSync(hook)
  assert.deepEqual(onBranch(), texts.map(text => `${sumOf(text)}.glb`).sort())
  assert.equal(git(github, 'rev-list', '--count', 'models-built'), '1', 'and it has no past')
  for (const text of texts) assert.equal(git(github, 'show', `models-built:files/${sumOf(text)}.glb`), text)
  // Nobody names them, so two days later all are gone, and the next one finds an empty branch.
  assert.equal(await keeping(one, '', -2), '')
  assert.equal(git(github, 'show', 'models-built:list.json'), '[]')
  assert.equal(await keeping(other, 'a'), '')
  assert.deepEqual(onBranch(), [`${sumOf('a')}.glb`])
})

test('what a version names that somebody may have stays, and so does what came today; all else goes', async () => {
  git(github, 'update-ref', '-d', 'refs/heads/models-built')
  name(['in stable'], 'stable', 'main')
  name(['in the download'], 'main')
  const download = git(one, 'rev-parse', 'HEAD')
  name(['in main'], 'main', 'built')
  for (const text of ['in stable', 'in the download', 'in main', 'in none']) assert.equal(await keeping(one, text, 3), '')
  const tree = git(one, 'hash-object', '-w', 'package.json'), readme = join(place, 'README.md')
  writeFileSync(readme, `Built from https://example.com/tree/${download}.`)
  const blob = git(one, 'hash-object', '-w', readme)
  const made = spawnSync('git', ['mktree'], { cwd: one, encoding: 'utf8', env, input: `100644 blob ${blob}\tREADME.md\n100644 blob ${tree}\tpackage.json\n` }).stdout.trim()
  git(one, 'push', '--quiet', 'origin', `${git(one, 'commit-tree', made, '-m', 'download')}:refs/heads/download`)
  assert.equal(await keeping(other, 'of today, and main does not name it yet'), '')
  const stays = ['in stable', 'in the download', 'in main', 'of today, and main does not name it yet'].map(text => `${sumOf(text)}.glb`).sort()
  assert.deepEqual(onBranch(), stays)
  // A day after the last version that had it.
  name(['in main'], 'stable')
  assert.equal(await keeping(one, ''), '')
  assert.deepEqual(onBranch(), stays)
  assert.equal(await keeping(one, '', -2), '')
  assert.deepEqual(onBranch(), ['in the download', 'in main'].map(text => `${sumOf(text)}.glb`).sort())
  // Where a version cannot be read nobody knows what it names.
  writeFileSync(readme, 'Built from somewhere.')
  const other2 = spawnSync('git', ['mktree'], { cwd: one, encoding: 'utf8', env, input: `100644 blob ${git(one, 'hash-object', '-w', readme)}\tREADME.md\n` }).stdout.trim()
  git(one, 'push', '--quiet', '--force', 'origin', `${git(one, 'commit-tree', other2, '-m', 'download')}:refs/heads/download`)
  assert.equal(await keeping(one, '', -9), '')
  assert.equal(onBranch().length, 2)
})

test('models lie there packed: a version from before finds its own as they were, and whoever gets them has the files themselves', async () => {
  git(github, 'update-ref', '-d', 'refs/heads/models-built')
  git(github, 'update-ref', '-d', 'refs/heads/download')
  git(one, 'update-ref', '-d', 'refs/remotes/origin/download')
  const house = 'a wall and a wall and a wall and a wall', list = (): Stored[] => JSON.parse(readFileSync(join(one, 'models/store.json'), 'utf8')) as Stored[]
  const run = (...words: string[]): string => {
    const { status, stdout, stderr } = spawnSync(process.execPath, ['tools/models/store.ts', ...words], { cwd: one, encoding: 'utf8', env })
    assert.equal(status, 0, stderr)
    return stdout
  }
  for (const text of [house, 'a barn and a barn']) assert.equal(await keeping(one, text), '')
  name([house], 'stable', 'main')
  const [before] = list()
  assert.match(run('pack'), /^1 models are packed now/)
  const [after] = list(), lies = spawnSync('git', ['show', `models-built:files/${fileOf(after!)}`], { cwd: github }).stdout
  assert.deepEqual(after, { ...before, sum: sumOf(lies), size: lies.length, packed: before!.sum })
  assert.equal(gunzipSync(lies).toString(), house)
  assert.deepEqual(onBranch(), [`${sumOf(house)}.glb`, `${sumOf('a barn and a barn')}.glb`, `${sumOf(lies)}.glb.gz`].sort())
  // Both kinds in one list, and the second time there is nothing to pack.
  const barn: Stored = { name: 'towns/barn.glb', sum: sumOf('a barn and a barn'), size: 17, replaces: ['barn'] }
  writeFileSync(join(one, 'models/store.json'), storeText([after!, barn]))
  assert.match(run('get', join(place, 'got')), /^2 files/)
  assert.deepEqual([after!, barn].map(({ name }) => readFileSync(join(place, 'got', name), 'utf8')), [house, 'a barn and a barn'])
  assert.match(run('get', join(place, 'got')), /^0 files/)
  // Two days later stable still has the file as it was, and main the packed one.
  writeFileSync(join(one, 'models/store.json'), storeText([after!]))
  git(one, 'commit', '--quiet', '--all', '--message=packed')
  git(one, 'push', '--quiet', 'origin', 'HEAD:main')
  assert.match(run('pack'), /^0 models/)
  assert.equal(await keeping(one, '', -2), '')
  assert.deepEqual(onBranch(), [`${sumOf(house)}.glb`, fileOf(after!)].sort())
})

test('the same bytes are the same file when they are packed, whatever the machine, and what comes out is what went in', () => {
  // Numbers as corners are, runs, nothing, and what cannot be made smaller
  const corners = new Uint8Array(new Float32Array(9000).map((_, i) => Math.fround(((i * 7919) % 1000) / 8 - (i % 3) * 20)).buffer), noise = new Uint8Array(70_000)
  for (let i = 0, seed = 1; i < noise.length; i++) noise[i] = (seed = (seed * 48271) % 0x7fffffff) >> 8
  for (const bytes of [corners, noise, new Uint8Array(100_000), new Uint8Array(0), new Uint8Array([7]), new TextEncoder().encode('ababababab')]) assert.deepEqual(new Uint8Array(gunzipSync(gzipped(bytes))), bytes)
  assert.equal(sumOf(gzipped(corners)), 'f3cc6a320a1c5f7ba82ecca6a0e9c5a2bc8d105ec5097bcb5c2696a651de189f')
})

test('nothing is pushed that nobody has looked at', () => {
  git(github, 'update-ref', '-d', 'refs/heads/models-built')
  const model = readFileSync(join(root, 'models/airngr_skn.glb')), put = (file: string, content: Uint8Array): string => {
    writeFileSync(join(one, file), content)
    const { status, stdout } = spawnSync(process.execPath, ['tools/models/store.ts', 'put', 'nowhere', file], { cwd: one, encoding: 'utf8', env })
    assert.equal(status, 1)
    return stdout
  }
  // There is no game to hold it against.
  assert.equal(put('models/soldier.glb', model), '')
  assert.match(put('models/towns/house.glb', Buffer.concat([model, new Uint8Array(500_000)])), /KB, and a house in one of its states has 500 at most/)
  assert.match(put('models/towns/walls.webp', new Uint8Array(99)), /this is no PNG/)
  assert.match(put('models/towns/walls.tga', new Uint8Array(99)), /only \.glb/)
  assert.match(put('package-two.json', new Uint8Array(99)), /does not lie in models/)
  assert.equal(git(github, 'for-each-ref', 'refs/heads/models-built'), '')
})

test('the list has each model once, with its pictures, and no picture that nobody needs', () => {
  const walls: Stored = { name: 'towns/walls.webp', sum: 'w', size: 1 }, barn: Stored = { name: 'towns/barn.glb', sum: 'b', size: 1, replaces: ['barn'], pictures: ['walls.webp'] }
  assert.deepEqual(listWith([], [barn, walls]), { list: [barn, walls], wrong: [] })
  const plain: Stored = { name: 'towns/barn.glb', sum: 'c', size: 1, replaces: ['barn'] }
  assert.deepEqual(listWith([barn, walls], [plain]), { list: [plain], wrong: [] })
  assert.match(listWith([], [barn]).wrong.join(), /needs towns\/walls\.webp/)
  assert.match(listWith([barn, walls], [{ ...plain, name: 'towns/other.glb' }]).wrong.join(), /same model of the game, barn/)
  assert.match(listWith([], [walls]).wrong.join(), /no model names this picture/)
})

test('no house of the store lies in the repository itself, where each version of it would stay for ever', () => {
  const { status, stdout } = spawnSync('git', ['-C', root, 'ls-files', 'models/towns'], { encoding: 'utf8' })
  assert.ok(status !== 0 || stdout === '', `Take them out of the commit, and put them where they belong with tools/models/store.ts:\n${stdout}`)
})
