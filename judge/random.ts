/**
 * Holds the port's random numbers and its CRC against the original's, word by word.
 *
 *   node judge/random.ts <GeneralsMD/Code/GameEngine of the original>
 *   node judge/random.ts <Core/GameEngine of the reference> --reference
 *
 * With --reference the client's and the audio's generators are only asked with lo < hi: the reference draws nothing otherwise, and Electronic Arts' code does.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { parseArgs } from 'node:util'
import { CRC } from '../src/engine/crc.ts'
import * as port from '../src/engine/randomvalue.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { reference: { type: 'boolean', default: false } } })
const folder = positionals[0]
if (!folder) throw new Error('usage: node judge/random.ts <folder GameEngine of the original> [--reference]')
const { reference } = values

mkdirSync('build/random', { recursive: true })
for (const file of ['Include/Common/crc.h', 'Include/Common/RandomValue.h', 'Include/Common/AudioRandomValue.h', 'Include/GameLogic/LogicRandomValue.h',
  'Include/GameClient/ClientRandomValue.h', 'Source/Common/crc.cpp', 'Source/Common/RandomValue.cpp']) {
  writeFileSync(join('build/random', basename(file)), readFileSync(join(folder, file), 'latin1').replace(/^[ \t]*#[ \t]*include.*$/gm, ''), 'latin1')
}
// _DEBUG only chooses the CRC in C++ over the one in assembler.
execFileSync('clang++', ['-std=c++20', '-O2', '-ffp-contract=off', '-w', '-D_DEBUG', ...(reference ? ['-DREFERENCE', '-DRETAIL_COMPATIBLE_CRC=1'] : []),
  '-Ibuild/random', 'tools/original/random.cpp', '-o', 'build/random/random'], { stdio: 'inherit' })
const bytes = execFileSync('build/random/random', { maxBuffer: 1 << 28 })
const expected = new Uint32Array(new Uint8Array(bytes).buffer)

const fround = Math.fround
const F32 = new Float32Array(1)
const U32 = new Uint32Array(F32.buffer)
const toFloat = (bits: number): number => ((U32[0] = bits), F32[0]!)

let chance = 1
function next(): number {
  chance ^= chance << 13
  chance ^= chance >>> 17
  chance ^= chance << 5
  return chance >>> 0
}

let at = 0
/** `same` is asked for the very number, so that a result which is not wrapped or not rounded does not pass. */
function check(value: number, same: (word: number) => number, what: () => string): void {
  const word = expected[at]
  if (word === undefined || !Object.is(value, same(word))) {
    console.log(`word ${at}: the original gives ${word === undefined ? 'nothing' : same(word)}, the port ${value}, for ${what()}`)
    process.exit(1)
  }
  at++
}
const put = (value: number, what: () => string): void => check(value, (word) => word, what)
const putInt = (value: number, what: () => string): void => check(value, (word) => word | 0, what)
const putReal = (value: number, what: () => string): void => check(value, toFloat, what)

const { RandomValue } = port
function state(when: () => string): void {
  for (let i = 0; i < 6; i++) {
    put(RandomValue.theGameLogicSeed[i]!, () => `theGameLogicSeed[${i}] ${when()}`)
    put(RandomValue.theGameClientSeed[i]!, () => `theGameClientSeed[${i}] ${when()}`)
    put(RandomValue.theGameAudioSeed[i]!, () => `theGameAudioSeed[${i}] ${when()}`)
  }
  put(port.GetGameLogicRandomSeed(), () => `GetGameLogicRandomSeed ${when()}`)
  put(port.GetGameLogicRandomSeedCRC(), () => `GetGameLogicRandomSeedCRC ${when()}`)
  put(RandomValue.TheJudgeLogicDraws, () => `TheJudgeLogicDraws ${when()}`)
}

function boundsInt(): [number, number] {
  const kind = next() & 3
  const a = next()
  const b = next()
  if (kind === 0) return [a | 0, b | 0]
  if (kind === 1) return [a | 0, (a + (b % 5) - 3) | 0]
  if (kind === 2) return [(a % 201) - 100, (b % 201) - 100]
  return [0, b % 1000]
}
function boundsReal(): [number, number] {
  const kind = next() & 3
  const a = next()
  const b = next()
  if (kind === 0) return [toFloat(a), toFloat(b)]
  const lo = fround(fround(a | 0) / 65536)
  const hi = fround(fround(b | 0) / 65536)
  if (kind === 1) return b % 8 === 0 ? [-0, 0] : b % 8 === 1 ? [Infinity, Infinity] : [lo, lo]
  if (kind === 2) return [-hi, hi]
  return [lo, hi]
}

const ints = [port.GameLogicRandomValue, port.GameClientRandomValue, port.GameAudioRandomValue]
const reals = [port.GameLogicRandomValueReal, port.GameClientRandomValueReal, port.GameAudioRandomValueReal]
function call(when: () => string): void {
  const which = next() % 3
  const real = next() & 1
  const [lo, hi] = real ? boundsReal() : boundsInt()
  if (reference && which && lo >= hi) return
  const f = (real ? reals : ints)[which]!
  ;(real ? putReal : putInt)(f(lo, hi), () => `${f.name}(${lo}, ${hi}) ${when()}`)
}

function variable(Variable: typeof port.GameLogicRandomVariable | typeof port.GameClientRandomVariable): void {
  const v = new Variable()
  const [lo, hi] = boundsReal()
  const name = Variable.DistributionTypeNames[next() % 6] as keyof typeof Variable.DistributionType
  const type = Variable.DistributionType[name]
  if (reference && Variable === port.GameClientRandomVariable && lo >= hi) return
  const what = (): string => `${Variable.name}(${lo}, ${hi}, ${type})`
  v.setRange(lo, hi)
  put(v.getDistributionType(), what)
  putReal(v.getValue(), what)
  v.setRange(lo, hi, type)
  const copy = new Variable()
  copy.set(v)
  put(copy.getDistributionType(), what)
  putReal(copy.getMinimumValue(), what)
  putReal(copy.getMaximumValue(), what)
  putReal(copy.getValue(), what)
  for (const c of name) put(c.charCodeAt(0), what)
}

const words = [0, 1, 0x80000000, 0xfffffffe, 0xffffffff]
state(() => 'at the start')

const seeds = [0, 1, 0x7fffffff, 0x80000000, 0xffffffff, 5, -0x6fdf3b64 - 20, -7]
for (let s = 0; s < 4096; s++) {
  const seed = s < 8 ? seeds[s]! : next()
  if ((s & 3) === 3 && !reference) port.InitGameLogicRandom(seed)
  else port.InitRandom(seed)
  state(() => `after the seed ${seed}`)
  for (let i = 0; i < 64; i++) call(() => `as call ${i} after the seed ${seed}`)
  state(() => `64 calls after the seed ${seed}`)
}

for (let s = 0; s < 15625; s++) {
  for (let i = 0, rest = s; i < 6; i++, rest = Math.floor(rest / 5)) RandomValue.theGameLogicSeed[i] = words[rest % 5]!
  putInt(port.GameLogicRandomValue(0, -2), () => `state ${s} of the five words`)
  state(() => `after state ${s} of the five words`)
}

port.InitRandom(5)
for (let i = 0; i < 20000; i++) {
  variable(port.GameLogicRandomVariable)
  variable(port.GameClientRandomVariable)
}
state(() => 'after the variables')

for (let i = 0; i < 2000; i++) {
  for (let length = 0; length < 10; length++) {
    const buffer = new Uint8Array(10)
    const kind = next() & 3
    for (let j = 0; j < 10; j++) {
      const any = next()
      buffer[j] = kind === 0 ? 0xff : kind === 1 ? 0 : any
    }
    const what = (): string => `the CRC over ${length} bytes of ${buffer}`
    const crc = new CRC()
    crc.computeCRC(buffer, length)
    put(crc.get(), what)
    for (let j = 0; j < 8; j++) crc.computeCRC(buffer, length)
    put(crc.get(), what)
    crc.computeCRC(null, length)
    put(crc.get(), what)
    crc.computeCRC(buffer, -length)
    put(crc.get(), what)
    crc.clear()
    put(crc.get(), what)
    crc.computeCRC(buffer.subarray(1), length - 1)
    put(crc.get(), what)
  }
}

if (at !== expected.length) throw new Error(`the original gives ${expected.length} words, the port ${at}`)
console.log(`${at} words the same, with ${RandomValue.TheJudgeLogicDraws} draws of the logic's generator`)
