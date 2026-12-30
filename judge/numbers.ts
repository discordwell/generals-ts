/**
 * Holds the port's mathematics against the reference's, bit by bit, over many numbers.
 *
 *   node judge/numbers.ts <folder of GameMath> [blocks of 65536 numbers for each function] [--fault] [--threads 4]
 *
 * Each function is compared by itself, on several threads.
 * --fault changes the last bit of one result in the port. The comparison has to find it.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import * as gm from '../src/engine/gamemath.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { fault: { type: 'boolean' }, threads: { type: 'string', default: '4' } } })
const folder = positionals[0]
if (!folder) throw new Error('usage: node judge/numbers.ts <folder of GameMath> [blocks] [--fault] [--threads 4]')
const blocks = Number(positionals[1] ?? 16)
const program = 'build/numbers'

const fround = Math.fround
const F64 = new Float64Array(1)
const F32 = new Float32Array(F64.buffer)
const U32 = new Uint32Array(F64.buffer)
let state = 1
let hash = 0
function next(): number {
  state ^= state << 13
  state ^= state >>> 17
  state ^= state << 5
  return state >>> 0
}
function number(): number {
  const kind = next() & 3
  const bits = next()
  if (kind < 2) {
    U32[0] = bits
    return F32[0]!
  }
  return fround(fround(bits | 0) / (kind === 2 ? 268435456 : 524288))
}
function wide(): number {
  const kind = next() & 3
  const low = next()
  const high = next()
  if (kind < 2) {
    U32[0] = low
    U32[1] = high
    return F64[0]!
  }
  return ((high | 0) + low / 4294967296) / (kind === 2 ? 268435456 : 524288)
}
function word(w: number): void {
  hash = Math.imul(hash ^ w, 16777619)
  hash ^= hash >>> 15
}
function put(f: number): void {
  F32[0] = f
  word(f !== f ? 0x7fc00000 : U32[0]!)
}
function putWide(d: number): void {
  F64[0] = d
  const [low, high] = [U32[0]!, U32[1]!]
  word(d !== d ? 0 : low)
  word(d !== d ? 0x7ff80000 : high)
}

type One = (x: number) => number
type Two = (x: number, y: number) => number
const f1: Record<string, One> = {
  sinf: gm.gm_sinf, cosf: gm.gm_cosf, tanf: gm.gm_tanf, asinf: gm.gm_asinf, acosf: gm.gm_acosf, atanf: gm.gm_atanf, expf: gm.gm_expf, logf: gm.gm_logf,
  log10f: gm.gm_log10f, sinhf: gm.gm_sinhf, coshf: gm.gm_coshf, tanhf: gm.gm_tanhf, sqrtf: x => fround(Math.sqrt(x)), floorf: Math.floor, ceilf: Math.ceil,
}
const f2: Record<string, Two> = { atan2f: gm.gm_atan2f, powf: gm.gm_powf }
const d1: Record<string, One> = {
  sin: gm.gm_sin, cos: gm.gm_cos, tan: gm.gm_tan, asin: gm.gm_asin, acos: gm.gm_acos, exp: gm.gm_exp, log: gm.gm_log, log10: gm.gm_log10, sinh: gm.gm_sinh,
  cosh: gm.gm_cosh, tanh: gm.gm_tanh, sqrt: Math.sqrt, floor: Math.floor, ceil: Math.ceil,
}
if (values.fault) {
  let calls = 0
  f1.sinf = x => (++calls === 70000 ? fround(gm.gm_sinf(x) * (1 + 2 ** -23)) : gm.gm_sinf(x))
}

const tests: Record<string, () => void> = {}
for (const [name, f] of Object.entries(f1)) tests[name] = () => put(f(number()))
for (const [name, f] of Object.entries(f2)) tests[name] = () => { const a = number(); const b = number(); put(f(a, b)) }
for (const [name, f] of Object.entries(d1)) tests[name] = () => putWide(f(wide()))

/** The blocks in which this function differs from the reference. */
function differing(name: string): number[] {
  const theirs = execFileSync(program, [String(blocks), name], { maxBuffer: 1 << 28 }).toString().trim().split('\n')
  if (theirs.length !== blocks) throw new Error(`the reference gave ${theirs.length} blocks of ${name}, not ${blocks}`)
  const once = tests[name]!
  const bad: number[] = []
  for (let b = 0; b < blocks; b++) {
    state = (0x9e3779b9 ^ Math.imul(b, 2654435761)) | 0 || 1
    hash = 2166136261 | 0
    for (let i = 0; i < 65536; i++) once()
    if (theirs[b] !== `${name} ${b} ${(hash >>> 0).toString(16).padStart(8, '0')}`) bad.push(b)
  }
  return bad
}

if (isMainThread) {
  mkdirSync('build', { recursive: true })
  const sources = ['float', 'double', 'common'].flatMap(p => readdirSync(join(folder, p)).filter(f => f.endsWith('.c')).map(f => join(folder, p, f)))
  const include = ['-I', join(folder, 'include'), '-I', join(folder, 'common')]
  execFileSync('gcc', ['-O2', '-ffp-contract=off', '-w', ...include, 'tools/original/numbers.c', ...sources, '-o', program, '-lm'], { stdio: 'inherit' })
  const waiting = Object.keys(tests)
  const count = waiting.length
  let same = 0
  await Promise.all(Array.from({ length: Number(values.threads) }, () => new Promise<void>((done, fail) => {
    const worker = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2), workerData: 'compare' })
    const give = (): void => {
      const name = waiting.shift()
      if (name) worker.postMessage(name)
      else void worker.terminate().then(() => done())
    }
    worker.on('error', fail)
    worker.on('message', ([name, bad]: [string, number[]]) => {
      if (bad.length) console.log(`${name} DIFFERS in ${bad.length} of ${blocks} blocks, first ${bad[0]}`)
      else same++
      give()
    })
    give()
  })))
  console.log(`${same} of ${count} functions are the same over ${blocks * 65536} numbers each`)
  process.exitCode = same === count ? 0 : 1
} else if (workerData === 'compare') parentPort!.on('message', (name: string) => parentPort!.postMessage([name, differing(name)]))
