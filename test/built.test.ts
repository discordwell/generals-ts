import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { built, type Crate, CRATES } from '../tools/rust/built.ts'

for (const crate of Object.keys(CRATES) as Crate[]) test(`a build of ${crate} fits the source`, () => assert.ok(built(crate), 'the line above says what to do'))

test('the number of drawpage knows all that it is made of', () => {
  const { source } = CRATES.drawpage
  for (const crate of source) {
    const uses = [...readFileSync(`rust/${crate}/Cargo.toml`, 'utf8').matchAll(/path = "\.\.\/([^"]+)"/g)].map(([, name]) => name!)
    for (const name of uses) assert.ok((source as readonly string[]).includes(name), `${crate} uses ${name}: it belongs into source of tools/rust/built.ts`)
  }
})

test('each commit gets the build that fits it, and none lands without one', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'built-')), here = join(folder, 'here'), there = join(folder, 'there')
  const git = (...words: string[]): string => execFileSync('git', ['-C', here, ...words], { encoding: 'utf8' }).trim()
  const write = (path: string, text: string): void => {
    mkdirSync(dirname(join(here, path)), { recursive: true })
    writeFileSync(join(here, path), text)
  }
  /** As the hook does before a push. */
  const land = (): void => void execFileSync('node', ['tools/rust/built.ts', 'landing'], { cwd: here, encoding: 'utf8', stdio: 'pipe', input: `HEAD ${git('rev-parse', 'HEAD')} refs/heads/main ${'0'.repeat(40)}\n` })
  let copies = 0
  /** What the page gets, in a program that knows nothing of before. */
  const take = (crate: Crate): string | undefined => {
    const code = `const { built } = await import(${JSON.stringify(`${pathToFileURL(join(here, 'tools/rust/built.ts'))}?${copies++}`)}); process.stdout.write(built(${JSON.stringify(crate)})?.map(file => Buffer.from(file)).join() ?? '')`
    return spawnSync('node', ['--input-type=module', '-e', code], { cwd: here, encoding: 'utf8' }).stdout || undefined
  }
  try {
    execFileSync('git', ['init', '--quiet', '--bare', there])
    mkdirSync(here)
    git('init', '--quiet')
    git('remote', 'add', 'origin', there)
    git('config', 'user.name', 'test')
    git('config', 'user.email', 'test@localhost')
    mkdirSync(join(here, 'tools/rust'), { recursive: true })
    cpSync('tools/rust/built.ts', join(here, 'tools/rust/built.ts'))
    write('package.json', JSON.stringify({ type: 'module', repository: there }))
    write('.gitignore', 'build/\n')
    for (const name of ['LICENSE.md', 'NOTICES.md']) write(name, name)
    for (const { source } of Object.values(CRATES)) for (const path of source) if (!path.endsWith('.rs')) write(`rust/${path}/src/lib.rs`, path)
    write('rust/draw/src/gl.rs', 'gl')
    // In place of cargo: a build that says from what it is.
    write('rust/x', `set -e\nmkdir -p build/rust\n[ ! -e broken ]\nfor name in $2 $([ $2 = drawpage ] || echo $2-threads); do\n  echo "$name of $(cat rust/draw/src/lib.rs)" > build/rust/$name.wasm\n  node tools/rust/built.ts number $2 rust > build/rust/$name.number\ndone\n`)
    chmodSync(join(here, 'rust/x'), 0o755)
    git('add', '.')
    git('commit', '--quiet', '-m', 'one')
    land()
    assert.match(take('web')!, /^web of draw\n,web-threads of draw\n$/)

    write('rust/draw/src/lib.rs', 'other letters')
    assert.equal(take('drawpage'), undefined, 'a build of an older source was taken')
    git('commit', '--quiet', '-am', 'two')
    writeFileSync(join(here, 'broken'), '')
    assert.throws(land, /Not pushed/, 'it landed without a build')
    rmSync(join(here, 'broken'))
    land()

    // Another copy, which has built nothing.
    rmSync(join(here, 'build'), { recursive: true })
    assert.equal(take('drawpage'), 'drawpage of other letters\n')
    git('checkout', '--quiet', 'HEAD~1')
    assert.equal(take('drawpage'), 'drawpage of draw\n')
    git('update-ref', '-d', 'refs/remotes/origin/drawpage-built')
    assert.equal(take('drawpage'), 'drawpage of draw\n', 'a copy with main alone fetches the branch')
    appendFileSync(join(here, 'rust/draw/src/lib.rs'), '!')
    assert.equal(take('drawpage'), undefined)

    assert.equal(git('rev-list', '--count', 'origin/drawpage-built'), '1', 'the branch has a past')
    assert.ok(!existsSync(join(here, 'build')))
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})
