/**
 * Holds the arithmetic of the engine in Rust (rust/math) against the original's C and C++, bit by bit, over many numbers.
 *
 *   node judge/rust-math.ts <folder of GeneralsX> <folder of GameMath> <GeneralsMD/Code/GameEngine of the original>
 *        [--blocks 64] [--every 4096] [--ways native,arm,node,chromium,firefox,webkit] [--only NAME,NAME] [--at-once 8] [--built]
 *
 * --blocks: so many blocks of random inputs for each test, 65536 numbers or 4096 cases each.
 * --every: so many of the 4096 parts of all floats there are, for the functions of one float. In one way after the other: 4096 is all of them.
 * --ways: where the Rust runs. `native` also says where it differs. `arm` is a program for ARM under qemu-aarch64-static, for a machine that is none.
 * --built: the programs of the C and C++ lie in build/ already. Without it judge/numbers.ts, judge/wwmath.ts and judge/random.ts make them, and hold the port in TypeScript against them too.
 *
 * The tests and their numbers are those of tools/original/numbers.c, wwmath.cpp and random.cpp. rust/mathjudge does the same with the Rust.
 */
import { execFile, execFileSync } from 'node:child_process'
import { parseArgs, promisify } from 'node:util'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    blocks: { type: 'string', default: '64' }, every: { type: 'string', default: '64' }, ways: { type: 'string', default: 'native,node' }, only: { type: 'string' },
    'at-once': { type: 'string', default: '8' }, built: { type: 'boolean', default: false },
  },
})
const [reference, gamemath, original] = positionals
if (!reference || !gamemath || !original) throw new Error('usage: see the head of judge/rust-math.ts')
const atOnce = Number(values['at-once'])
const run = promisify(execFile)
const big = { maxBuffer: 1 << 30 }

if (!values.built) {
  const node = (...args: string[]): void => void execFileSync(process.execPath, args, { stdio: 'inherit' })
  node('judge/numbers.ts', gamemath, '4', '--threads', values['at-once'])
  node('judge/wwmath.ts', reference, gamemath, '4', '--threads', values['at-once'])
}
const program = execFileSync('rust/x', ['run', 'mathjudge', 'where'], { ...big, env: { ...process.env, FAST: '1' } }).toString().trim()
const list = execFileSync(program, big).toString().trim().split('\n')
const names = list.filter(name => !values.only || values.only.split(',').includes(name))
/** The functions of GameMath come first in the list, before the first `every:`. */
const isNumbers = (name: string): boolean => list.indexOf(name) < list.findIndex(other => other.startsWith('every:'))

/** Goes over all floats there are. */
const isEvery = (name: string): boolean => /^every:|^same:(sin|cos|acos|toInt|round|(generals:)?(floor|ceil)|sqrt|atan2_1|atan2_left)$/.test(name)
/** The blocks of a test. */
const count = (name: string): number => (name.startsWith('random:') ? 1 : isEvery(name) ? Number(values.every) : Number(values.blocks))

/** Does all of it, so many at once. */
async function all<T>(list: T[], work: (of: T) => Promise<void>): Promise<void> {
  const waiting = [...list]
  await Promise.all(Array.from({ length: atOnce }, async () => { for (let of; (of = waiting.shift()) !== undefined;) await work(of) }))
}

/** What the original says: a checksum for each block. */
async function theirs(name: string, from: number, to: number): Promise<string[]> {
  // The functions for four numbers against those for one: so many lanes differ.
  if (name.startsWith('same:')) return Array.from({ length: to - from }, () => '00000000')
  if (name.startsWith('random:')) {
    // judge/random.ts leaves the program for the sources that it was given last.
    const [folder, ...more] = name === 'random:reference' ? [`${reference}/Core/GameEngine`, '--reference'] : [original!]
    execFileSync(process.execPath, ['judge/random.ts', folder!, ...more], { stdio: 'inherit' })
    let hash = 2166136261 | 0
    for (const word of new Uint32Array(new Uint8Array(execFileSync('build/random/random', big)).buffer)) {
      hash = Math.imul(hash ^ word, 16777619)
      hash ^= hash >>> 15
    }
    return [(hash >>> 0).toString(16).padStart(8, '0')]
  }
  const last = (text: string): string[] => text.trim().split('\n').map(line => line.split(' ').at(-1)!)
  if (name.startsWith('every:')) return last((await run('build/numbers', ['every', name.slice(6), String(from), String(to)], big)).stdout)
  const [test, game] = name.split(':').reverse() as [string, string?]
  const said = isNumbers(name) ? run('build/numbers', [String(to), name], big) : run(`build/wwmath/${game ?? 'zerohour'}`, [test, String(to)], big)
  return last((await said).stdout).slice(from)
}

const ARM = 'aarch64-unknown-linux-musl'
function buildArm(): void {
  execFileSync('rustup', ['target', 'add', ARM], { stdio: 'inherit', cwd: 'rust' }) // for the version that rust-toolchain.toml names
  const env = { ...process.env, [`CARGO_TARGET_${ARM.toUpperCase().replaceAll('-', '_')}_LINKER`]: 'rust-lld' }
  execFileSync('rust/x', ['cargo', 'build', '--quiet', '--profile', 'fast', '--target', ARM, '-p', 'mathjudge'], { stdio: 'inherit', env })
}

/** What the Rust says. In a page or in Node one program has one thread, and there are several programs. */
async function ours(way: string, name: string, from: number, to: number): Promise<string[]> {
  const words = [String(from), String(to), name]
  const arm = program.replace('/target/', `/target/${ARM}/`)
  const browser = way !== 'native' && way !== 'arm' && way !== 'node'
  const env = { ...process.env, THREADS: '1', ...(browser && { BROWSER: way }) }
  const said = way === 'native' ? run(program, words, { ...big, env }) : way === 'arm' ? run('qemu-aarch64-static', [arm, ...words], { ...big, env }) : run(process.execPath, ['tools/rust.ts', browser ? 'page' : way, 'mathjudge', ...words], { ...big, env })
  return (await said).stdout.trim().split('\n').at(-1)!.split(' ').slice(1)
}

type Part = { name: string; from: number; to: number }
const parts: Part[] = names.flatMap(name => {
  const step = isEvery(name) ? 128 : 1 << 30
  const list: Part[] = []
  for (let from = 0; from < count(name); from += step) list.push({ name, from, to: Math.min(from + step, count(name)) })
  return list
})
const expected = new Map<Part, string[]>()
for (const part of parts.filter(({ name }) => name.startsWith('random:'))) expected.set(part, await theirs(part.name, part.from, part.to))
await all(parts.filter(part => !expected.has(part)), async part => void expected.set(part, await theirs(part.name, part.from, part.to)))

let failed = false
for (const way of values.ways.split(',')) {
  const start = performance.now()
  if (way === 'arm') buildArm()
  else if (way !== 'native') execFileSync('rust/x', ['wasm', 'mathjudge'], { stdio: 'inherit', env: { ...process.env, FAST: '1' } })
  const bad = new Map<string, number[]>()
  await all(parts, async part => {
    const given = await ours(way, part.name, part.from, part.to)
    const wanted = expected.get(part)!
    if (given.length !== part.to - part.from || wanted.length !== given.length) throw new Error(`${part.name}: ${wanted.length} checksums of the original, ${given.length} of ${way}`)
    given.forEach((hash, i) => { if (hash !== wanted[i]) bad.set(part.name, [...(bad.get(part.name) ?? []), part.from + i]) })
  })
  for (const [name, blocks] of bad) console.log(`${way}: ${name} DIFFERS in ${blocks.length} of ${count(name)} blocks, first ${Math.min(...blocks)}`, way === 'native' ? place(name, Math.min(...blocks)) : '')
  const of = parts.reduce((sum, { from, to }) => sum + to - from, 0)
  console.log(`${way}: ${names.length - bad.size} of ${names.length} tests are the same as the original, ${of} blocks, ${((performance.now() - start) / 1000).toFixed(0)} s`)
  failed ||= bad.size > 0
}
process.exitCode = failed || !names.length ? 1 : 0

/** The first word of the block that differs, for the tests that say it. */
function place(name: string, block: number): string {
  const [test, game] = name.split(':').reverse() as [string, string?]
  if (isNumbers(name) || /^(every|random|same):/.test(name)) return ''
  const wanted = execFileSync(`build/wwmath/${game ?? 'zerohour'}`, [test, String(block), 'detail'], big).toString().trim().split('\n').map(line => line.split(' '))
  const given = execFileSync(program, ['detail', name, String(block)], big).toString().trim().split('\n').map(line => line.split(' '))
  const at = wanted.findIndex((word, i) => word[2] !== given[i]?.[1])
  if (at < 0) return `and has ${given.length} words, not ${wanted.length}`
  return `in case ${wanted[at]![0]}: ${wanted[at]![2]} at tools/original/wwmath.cpp:${wanted[at]![1]}, ${given[at]?.[1]} at rust/mathjudge/src/wwmath.rs:${given[at]?.[0]}`
}
