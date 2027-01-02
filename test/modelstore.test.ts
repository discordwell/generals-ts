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
import { addedUp } from '../src/formats/differences.ts'
import { type Gltf, GlbWriter } from '../src/formats/glb.ts'
import { asDifferences } from '../tools/models/differences.ts'
import { gzipped } from '../tools/models/gzip.ts'
import { fileOf, packedAddress, type Stored, storeText, listWith } from '../tools/models/list.ts'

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
/** Puts a file with this content there, from this machine, as if it were that day. */
const keeping = (folder: string, content: string | Uint8Array, daysAgo = 0, end = '.glb'): Promise<string> => new Promise(resolve => {
  const program = `import { keepOnBranch } from './tools/models/store.ts'\nkeepOnBranch(new Map(${content.length} ? [['${sumOf(content)}${end}', Buffer.from('${Buffer.from(content).toString('base64')}', 'base64')]] : []), Date.now() - ${daysAgo} * 86400000)`
  const child = spawn(process.execPath, ['--input-type=module', '--eval', program], { cwd: folder, env })
  let said = ''
  child.stderr.on('data', data => (said += String(data)))
  child.on('exit', code => resolve(code === 0 ? '' : said || 'it has failed'))
})
/** A model of so many triangles */
function wall(triangles: number): Uint8Array {
  const json: Gltf = { asset: { version: '2.0' }, meshes: [] }, glb = new GlbWriter(json)
  const attributes = { POSITION: glb.numbers(Float32Array.from({ length: 3 * triangles + 6 }, (_, i) => i + ((i * 7919) % 1000) / 8), 'VEC3') }
  json.meshes!.push({ primitives: [{ attributes, indices: glb.numbers(Uint32Array.from({ length: 3 * triangles }, (_, i) => (i % 3) + Math.floor(i / 3)), 'SCALAR') }] })
  return glb.end()
}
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
for (const path of ['tools/models/store.ts', 'tools/models/list.ts', 'tools/models/beside.ts', 'tools/models/gzip.ts', 'tools/models/differences.ts', 'tools/rust/built.ts', 'src/formats', 'src/engine/giveback.ts', 'package.json', 'LICENSE.md', 'NOTICES.md']) cpSync(join(root, path), join(one, path), { recursive: true })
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

test('models lie there packed, with their numbers as differences: a version from before finds its own as they were, and whoever gets them has the files themselves', async () => {
  git(github, 'update-ref', '-d', 'refs/heads/models-built')
  git(github, 'update-ref', '-d', 'refs/heads/download')
  git(one, 'update-ref', '-d', 'refs/remotes/origin/download')
  const house = wall(90), barn = wall(70), earlier = gzipped(barn), list = (): Stored[] => JSON.parse(readFileSync(join(one, 'models/store.json'), 'utf8')) as Stored[]
  const run = (...words: string[]): string => {
    const { status, stdout, stderr } = spawnSync(process.execPath, ['tools/models/store.ts', ...words], { cwd: one, encoding: 'utf8', env })
    assert.equal(status, 0, stderr)
    return stdout
  }
  assert.equal(await keeping(one, house), '')
  assert.equal(await keeping(one, earlier, 0, '.glb.gz'), '')
  /** One lies there as it is, and one as it was packed before there were differences. */
  const before: Stored[] = [{ name: 'towns/barn.glb', sum: sumOf(earlier), size: earlier.length, packed: sumOf(barn), replaces: ['barn'] }, { name: 'towns/house.glb', sum: sumOf(house), size: house.length, replaces: ['house'] }]
  const names = (list: Stored[], ...branches: string[]): void => {
    writeFileSync(join(one, 'models/store.json'), storeText(list))
    git(one, 'commit', '--quiet', '--all', '--message=names')
    git(one, 'push', '--quiet', '--force', 'origin', ...branches.map(branch => `HEAD:refs/heads/${branch}`))
  }
  names(before, 'stable', 'main')
  assert.match(run('get', join(place, 'before')), /^2 files/)
  assert.match(run('pack'), /^2 models are packed now/)
  const after = list(), lying = after.map(one => spawnSync('git', ['show', `models-built:files/${fileOf(one)}`], { cwd: github }).stdout)
  assert.deepEqual(after, before.map(({ name, replaces }, i) => ({ name, sum: sumOf(lying[i]!), size: lying[i]!.length, packed: sumOf([barn, house][i]!), replaces })))
  assert.ok(after[0]!.size < 0.9 * earlier.length, `${earlier.length} > ${after[0]!.size}`)
  for (const folder of ['before', 'after']) {
    if (folder === 'after') assert.match(run('get', join(place, folder)), /^2 files/)
    assert.deepEqual(before.map(({ name }) => sumOf(readFileSync(join(place, folder, name)))), [barn, house].map(sumOf))
  }
  assert.match(run('get', join(place, 'after')), /^0 files/)
  // Two days later stable still has its files, and main the new ones.
  names(after, 'main')
  assert.match(run('pack'), /^0 models/)
  assert.equal(await keeping(one, '', -2), '')
  assert.deepEqual(onBranch(), [...before, ...after].map(fileOf).sort())
})

test('the models that main has itself lie there packed too, by the number that git has for each, as long as somebody may have a page with them', async () => {
  git(github, 'update-ref', '-d', 'refs/heads/models-built')
  const run = (): string => {
    const { status, stdout, stderr } = spawnSync(process.execPath, ['tools/models/store.ts', 'armies'], { cwd: one, encoding: 'utf8', env })
    assert.equal(status, 0, stderr)
    return stdout
  }
  const models = [wall(80), wall(60), wall(40)] as const, names = models.map(model => packedAddress(model).split('/').at(-1)!), lands = (tank: Uint8Array, ...branches: string[]): void => {
    writeFileSync(join(one, 'models/tank.glb'), tank)
    writeFileSync(join(one, 'models/soldier.glb'), models[2])
    name([], ...branches)
  }
  lands(models[0], 'stable', 'main')
  assert.match(run(), /^2 models/)
  assert.deepEqual(onBranch(), [names[0]!, names[2]!].sort())
  const lies = spawnSync('git', ['show', `models-built:files/${names[0]!}`], { cwd: github }).stdout
  assert.deepEqual(addedUp(new Uint8Array(gunzipSync(lies))), new Uint8Array(models[0]))
  assert.match(run(), /^0 models/)
  // The tank is another one from now on, and whoever plays stable still has the first.
  lands(models[1], 'main')
  assert.match(run(), /^1 models/)
  assert.equal(await keeping(one, '', -2), '')
  assert.deepEqual(onBranch(), names.toSorted())
  git(one, 'push', '--quiet', '--force', 'origin', 'HEAD:refs/heads/stable')
  assert.equal(await keeping(one, '', -4), '')
  assert.deepEqual(onBranch(), names.slice(1).sort())
  for (const file of ['tank', 'soldier']) rmSync(join(one, `models/${file}.glb`))
  name([], 'main', 'stable')
})

test('the same bytes are the same file when they are packed, whatever the machine, and what comes out is what went in', () => {
  // Numbers as corners are, runs, nothing, and what cannot be made smaller
  const corners = new Uint8Array(new Float32Array(9000).map((_, i) => Math.fround(((i * 7919) % 1000) / 8 - (i % 3) * 20)).buffer), noise = new Uint8Array(70_000)
  for (let i = 0, seed = 1; i < noise.length; i++) noise[i] = (seed = (seed * 48271) % 0x7fffffff) >> 8
  for (const bytes of [corners, noise, new Uint8Array(100_000), new Uint8Array(0), new Uint8Array([7]), new TextEncoder().encode('ababababab')]) assert.deepEqual(new Uint8Array(gunzipSync(gzipped(bytes))), bytes)
  assert.equal(sumOf(gzipped(corners)), 'f3cc6a320a1c5f7ba82ecca6a0e9c5a2bc8d105ec5097bcb5c2696a651de189f')
  assert.equal(sumOf(gzipped(asDifferences(wall(900)))), '98726f99362d66b1c9530dfc96d71da378d38be945fc38d62b903d844285c247')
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
