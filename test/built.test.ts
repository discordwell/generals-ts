import assert from 'node:assert/strict'
import { execFile, execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import type { Crate } from '../tools/rust/built.ts'

test('each commit gets the build that fits it, and who takes one that has just landed waits for its build', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'built-')), here = join(folder, 'here'), there = join(folder, 'there')
  const git = (...words: string[]): string => execFileSync('git', ['-C', here, ...words], { encoding: 'utf8' }).trim()
  const write = (path: string, text: string): void => {
    mkdirSync(dirname(join(here, path)), { recursive: true })
    writeFileSync(join(here, path), text)
  }
  /** As the program beside main does when something has landed. */
  const land = (): void => {
    git('push', '--quiet', 'origin', 'HEAD:main')
    for (const crate of ['web', 'drawpage']) {
      execFileSync('rust/x', ['wasm', crate], { cwd: here, stdio: 'pipe' })
      execFileSync('node', ['tools/rust/built.ts', 'publish', crate, 'HEAD'], { cwd: here, stdio: 'pipe' })
    }
  }
  let copies = 0
  /** What the page gets, in a program that knows nothing of before. */
  const code = (crate: Crate): string => `const { built } = await import(${JSON.stringify(`${pathToFileURL(join(here, 'tools/rust/built.ts'))}?${copies++}`)}); process.stdout.write(built(${JSON.stringify(crate)})?.map(file => Buffer.from(file)).join() ?? '')`
  const take = (crate: Crate): string | undefined => spawnSync('node', ['--input-type=module', '-e', code(crate)], { cwd: here, encoding: 'utf8' }).stdout || undefined
  try {
    execFileSync('git', ['init', '--quiet', '--bare', there])
    mkdirSync(here)
    git('init', '--quiet', '--initial-branch=main')
    git('remote', 'add', 'origin', there)
    git('config', 'user.name', 'test')
    git('config', 'user.email', 'test@localhost')
    mkdirSync(join(here, 'tools/rust'), { recursive: true })
    cpSync('tools/rust/built.ts', join(here, 'tools/rust/built.ts'))
    write('package.json', JSON.stringify({ type: 'module', repository: there }))
    write('.gitignore', 'build/\n')
    for (const name of ['LICENSE.md', 'NOTICES.md']) write(name, name)
    for (const [name, uses] of Object.entries({ drawpage: 'draw', draw: 'below', below: '', web: 'engine', engine: 'ways', ways: '', page: '', threads: '', start: '', rules: '', line: '', object: '', host: '', seen: '' })) {
      write(`rust/${name}/Cargo.toml`, uses && `[dependencies]\n${uses} = { path = "../${uses}" }\n`)
      write(`rust/${name}/src/lib.rs`, name)
    }
    write('rust/draw/src/gl.rs', 'gl')
    // What the page writes when a game begins, and the engine reads: an engine that does not know a word of it begins none.
    const read = { 'rules/src/filerepairs.rs': 'the number of the repairs', 'object/src/prorules.rs': 'the names of the pro rules', 'rules/src/changes.rs': 'what a balance set can say', 'rules/src/ends.rs': 'between which ends', 'line/src/handed.rs': 'what is handed over',
      ...Object.fromEntries(['pagenet', 'inpage', 'disk', 'ours', 'form', 'setup'].map(name => [`host/src/${name}.rs`, 'what a page says that plays for all'])),
      ...Object.fromEntries(['bits', 'kinds', 'letter', 'row', 'words'].map(name => [`seen/src/${name}.rs`, 'the form of the letters']))} as Record<string, string>
    for (const file of Object.keys(read)) write(`rust/${file}`, '4')
    // In place of cargo: a build that says from what it is.
    write('rust/x', `set -e\nmkdir -p build/rust\nrm -f build/rust/$2.taken\n[ ! -e broken ]\nfor name in $2 $([ $2 = drawpage ] || echo $2-threads); do\n  echo "$name of $(cat rust/below/src/lib.rs)" > build/rust/$name.wasm\n  node tools/rust/built.ts number $2 rust > build/rust/$name.number\ndone\n`)
    chmodSync(join(here, 'rust/x'), 0o755)
    git('add', '.')
    git('commit', '--quiet', '-m', 'one')
    land()
    assert.match(take('web')!, /^web of below\n,web-threads of below\n$/)

    for (const [file, what] of Object.entries(read)) {
      write(`rust/${file}`, '5')
      assert.equal(take('web'), undefined, `an engine was taken that knows otherwise ${what}`)
      git('checkout', '--quiet', `rust/${file}`)
    }

    write('rust/below/src/lib.rs', 'other letters')
    assert.equal(take('drawpage'), undefined, 'a build of an older source was taken')
    git('commit', '--quiet', '-am', 'two')
    const newest = (): string => execFileSync('node', ['tools/rust/built.ts', 'newest'], { cwd: here, encoding: 'utf8' }).trim()
    git('push', '--quiet', 'origin', 'HEAD:main')
    assert.equal(newest(), git('rev-parse', 'HEAD~1'), 'the newest has no build yet')
    writeFileSync(join(here, 'broken'), '')
    assert.throws(land)
    rmSync(join(here, 'broken'))
    // It is on main now and has no build yet.
    const waits = promisify(execFile)('node', ['--input-type=module', '-e', code('drawpage')], { cwd: here, encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: '' } }) // As somebody does who is no test
    await new Promise(done => setTimeout(done, 1500))
    land()
    const { stdout, stderr } = await waits
    assert.equal(newest(), git('rev-parse', 'HEAD'))
    assert.equal(stdout, 'drawpage of other letters\n', 'nobody waited for the build')
    assert.match(stderr, /still being made.*git checkout built/)

    // Another copy, which has built nothing.
    rmSync(join(here, 'build'), { recursive: true })
    assert.equal(take('drawpage'), 'drawpage of other letters\n')
    git('checkout', '--quiet', 'HEAD~1')
    assert.equal(take('drawpage'), 'drawpage of below\n')
    git('update-ref', '-d', 'refs/remotes/origin/drawpage-built')
    assert.equal(take('drawpage'), 'drawpage of below\n', 'a copy with main alone fetches the branch')
    appendFileSync(join(here, 'rust/below/src/lib.rs'), '!')
    assert.equal(take('drawpage'), undefined)

    assert.equal(git('rev-list', '--count', 'origin/drawpage-built'), '1', 'the branch has a past')
    assert.ok(!existsSync(join(here, 'build')))

    // `stable` keeps its own, whatever is built later under the same number: these rules do not settle it, and another commit does not get that build.
    git('checkout', '--quiet', '--force', 'main')
    write('rust/below/src/lib.rs', 'the rules of stable')
    git('commit', '--quiet', '-am', 'three')
    land()
    execFileSync('node', ['tools/rust/built.ts', 'stable', 'HEAD'], { cwd: here, stdio: 'pipe' })
    write('rust/below/src/lib.rs', 'newer rules')
    git('commit', '--quiet', '-am', 'four')
    land()
    rmSync(join(here, 'build'), { recursive: true })
    assert.match(take('web')!, /^web of newer rules\n/)
    git('checkout', '--quiet', 'HEAD~1')
    assert.match(take('web')!, /^web of the rules of stable\n,web-threads of the rules of stable\n$/)
    for (const branch of ['stable-built', 'engine-built', 'drawpage-built']) git('update-ref', '-d', `refs/remotes/origin/${branch}`)
    assert.match(take('web')!, /^web of the rules of stable\n/, 'a copy with main alone fetches the branch')
    assert.equal(take('drawpage'), 'drawpage of the rules of stable\n')
    assert.equal(git('rev-list', '--count', 'origin/stable-built'), '1', 'the branch has a past')

    // rust/x asks before it compiles: what main has in rust/ is built already.
    const asks = (crate: Crate): { is: boolean; says: string } => {
      const { status, stderr } = spawnSync('node', ['tools/rust/built.ts', 'take', crate], { cwd: here, encoding: 'utf8' })
      return { is: status === 0, says: stderr }
    }
    const change = (file: string, text: string, at = ''): void => {
      write(`rust/${file}`, text)
      execFileSync('git', ['-C', here, 'commit', '--quiet', '-am', text], { env: { ...process.env, ...(at && { GIT_COMMITTER_DATE: at }) } })
    }
    git('checkout', '--quiet', '--force', 'main')
    change('ways/src/lib.rs', 'ways of long ago', '2001-01-01T00:00:00Z')
    land()
    assert.ok(asks('web').is)
    assert.match(take('web')!, /^web of newer rules\n/, 'what was taken does not fit')
    assert.throws(() => execFileSync('node', ['tools/rust/built.ts', 'stable', 'HEAD'], { cwd: here, stdio: 'pipe' }), /taken from the branch/, 'what was taken was handed out as built from just this commit')
    change('ways/src/lib.rs', 'ways of now')
    change('line/src/lib.rs', 'nothing that the engine is made of')
    land()
    assert.deepEqual(asks('web').says.match(/already|newer/g), ['already'])
    git('checkout', '--quiet', 'HEAD~1')
    assert.deepEqual(asks('web').says.match(/already|newer/g), ['already'], 'other crates have changed and not this one')
    git('checkout', '--quiet', 'HEAD~1')
    assert.match(asks('web').says, /the build is of .*is compiled/, 'rules of another year were taken')
    assert.ok(asks('drawpage').is, 'the number says all of it')
    git('checkout', '--quiet', '--force', 'main')
    change('ways/src/lib.rs', 'ways that nobody has built')
    assert.match(asks('web').says, /not main's, so web is compiled/)
    git('push', '--quiet', 'origin', 'HEAD:main')
    assert.match(asks('web').says, /already.*is not in it yet/, 'who takes the newest main compiles what comes in some minutes')
    assert.match(spawnSync('node', ['--input-type=module', '-e', code('web')], { cwd: here, encoding: 'utf8' }).stderr, /is not in it yet.*EXACT=1/, 'the page does not say that its engine is older')
    change('engine/src/lib.rs', 'another number')
    land()
    git('checkout', '--quiet', 'HEAD~1')
    assert.match(asks('web').says, /already.*1 commits to its rules are not in it yet/)
    git('checkout', '--quiet', '--force', 'main')
    change('ways/src/lib.rs', 'ways of a moment later')
    change('engine/src/lib.rs', 'one more number')
    git('push', '--quiet', 'origin', 'HEAD:main')
    const patient = promisify(execFile)('node', ['tools/rust/built.ts', 'take', 'web'], { cwd: here, encoding: 'utf8' })
    await new Promise(done => setTimeout(done, 1500))
    const other = join(folder, 'builder')
    execFileSync('git', ['clone', '--quiet', '-b', 'main', there, other])
    for (const words of [['config', 'user.name', 'test'], ['config', 'user.email', 'test@localhost']]) execFileSync('git', ['-C', other, ...words])
    execFileSync('rust/x', ['wasm', 'web'], { cwd: other, stdio: 'pipe' })
    execFileSync('node', ['tools/rust/built.ts', 'publish', 'web', 'HEAD'], { cwd: other, stdio: 'pipe' })
    assert.match((await patient).stderr, /waits for it[^]*already/, 'who has the newest main compiled it a second time while it was being built')
    change('ways/src/lib.rs', 'ways of a moment later still')
    land()
    git('checkout', '--quiet', 'HEAD~1')
    assert.match(asks('web').says, /already.*1 commits to its rules are in it that are newer/)
    write('rust/ways/src/lib.rs', 'my own')
    assert.ok(!asks('web').is, 'somebody who has changed a rule got the build without it')
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})
