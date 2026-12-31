/**
 * Holds the port's strings, NameKeyGenerator, Dict, BitFlags and SparseMatchFinder against the reference's own files.
 *
 *   node judge/names.ts <folder of GeneralsX> [calls]
 *
 * It makes up calls, does them in the port, and gives the same list to tools/original/names.cpp.
 */
import { execFile, execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import * as str from '../src/engine/asciistring.ts'
import * as flags from '../src/engine/bitflags.ts'
import { Dict } from '../src/engine/dict.ts'
import { KEYNAME, NAMEKEY, NameKeyGenerator, StaticNameKey } from '../src/engine/namekeygenerator.ts'
import { ref } from '../src/engine/ref.ts'
import { SparseMatchFinder } from '../src/engine/sparsematchfinder.ts'
import { Dict_DataType } from '../src/engine/enums.ts'
import { G } from '../src/engine/globals.ts'

const gx = process.argv[2]
if (!gx) throw new Error('usage: node judge/names.ts <folder of GeneralsX> [calls]')
const calls = Number(process.argv[3] ?? 300000)

let state = 20030922
/** A number from 0 to n - 1. */
function random(n: number): number {
  state ^= state << 13
  state ^= state >>> 17
  state ^= state << 5
  return (state >>> 0) % n
}
const pick = <T>(list: readonly T[]): T => list[random(list.length)]!
const flip = (): boolean => random(2) === 1

const input: string[] = []
const expected: string[] = []
type Said = string | number | boolean | null
function call(line: string, ...said: Said[]): void {
  input.push(line)
  expected.push(said.map(s => (s === null ? 'null' : typeof s === 'boolean' ? Number(s) : s)).join(' '))
}
/** What the call gives, or the name of what it throws. */
function attempt(f: () => Said[]): Said[] {
  try {
    return f()
  } catch (e) {
    return [(e as Error).message === 'out_of_range' ? 'out_of_range' : 'throw']
  }
}

/** A string as the C++ side writes it. */
const hex = (s: string): string => Array.from(s, c => c.codePointAt(0)!.toString(16)).join('.') || '-'
/** A number as the C++ side reads it. */
const digits = (x: number): string => (Object.is(x, -0) ? '-0' : String(x))
const F32 = new Float32Array(1)
const U32 = new Uint32Array(F32.buffer)
function bits(x: number): string {
  if (Math.fround(x) !== x) return 'not a float'
  F32[0] = x
  return U32[0]!.toString(16)
}

function text(alphabet: string, longest: number): string {
  let s = ''
  for (let n = random(longest + 1); n > 0; n--) s += alphabet[random(alphabet.length)]!
  return s
}
const few = 'aAbB_ z\t.'
const bytes = Array.from({ length: 255 }, (_, i) => String.fromCharCode(i + 1)).join('')
const wide = `${few}\u00a0\u00e9\u00c9\u0416\u0436\u3000\u2028\ufeff\uffe9\uff21\uff41`
const ascii = (): string => text(pick([few, few, bytes]), 8)
const unicode = (): string => text(wide, 8)

const formats = ['%d', '%i', '%u', '%x', '%X', '%5d', '%-7d|', '%05d', '%8.8X', '%02d', '%2.2d', '%02.2d', '%06.3d', '%10.10d', '%+d', '% d', '%.3d', '%2.2x', '%08X', '%hd%%', 'a%db', '%c']
const realFormats = ['%f', '%.2f', '%.0f', '%.1f', '%.3f', '%8.2f', '%-9.1f|', '%09.2f', '%02.2f', '%+.2f', '%g', '%.3g', '%.9g', '%12g', '%.0g']
const stringFormats = ['%s', '%10s', '%-10s|', '%.3s', '%s%%', '(%s)']

function real(): number {
  const kind = random(6)
  if (kind === 0) return (random(2001) - 1000) / 8 // many of them lie right between two
  if (kind === 1) return random(200001) - 100000
  if (kind === 2) return (random(20001) - 10000) / 100
  if (kind === 3) return Math.fround((random(1 << 30) - (1 << 29)) * 10 ** (random(60) - 40))
  if (kind === 4) return pick([0, -0, 0.5, 1.5, 2.5, 1e21, 1e22, 2.5e22, 2.5e25, 4.5e25, Infinity, -Infinity, 0.0001, 0.00001, 999999.5, 1000005, 1000015, 123456.5])
  return Math.fround(random(1 << 24) / (1 << random(24)))
}

function strings(): void {
  const isAscii = flip()
  const [kind, make] = isAscii ? (['ascii', ascii] as const) : (['unicode', unicode] as const)
  const a = make()
  const b = random(3) ? make() : pick([a, str.toLower(a), a.slice(1), a.slice(0, 2)])
  const both = `${hex(a)} ${hex(b)}`
  switch (random(12)) {
    case 0:
      call(`${kind} compare ${both}`, Math.sign(str.compare(a, b)), Math.sign(str.compareNoCase(a, b)), a === b, a < b)
      break
    case 1:
      // An empty string starts and ends with "" in Electronic Arts' code and here, but not in the reference.
      if (a) call(`ascii ends ${hex(str.translate_UnicodeString(a))} ${hex(str.translate_UnicodeString(b))}`, ...ends(str.translate_UnicodeString(a), str.translate_UnicodeString(b)))
      break
    case 2:
      call(`${kind} trim ${hex(a)}`, hex(str.trim(a)))
      break
    case 3:
      call(`${kind} last ${hex(a)}`, hex(a.slice(0, -1)))
      break
    case 4: {
      const [self, tok, seps] = [ref(a), ref(b), pick(['', ' ', '.', 'b_', '\t ', 'z'])]
      const found = seps ? str.nextToken(self, tok, seps) : str.nextToken(self, tok)
      call(`${kind} token ${both} ${hex(seps)}`, found, hex(tok.value), hex(self.value))
      break
    }
    case 5: {
      const f = pick(formats)
      const n = f === '%c' ? 33 + random(90) : f.includes('h') ? random(30000) : pick([0, 1, -1, 7, -2147483648, 2147483647, random(1000), -random(1 << 30)])
      call(`${kind} formatInt ${hex(f)} ${n}`, hex(str.format(f, n)))
      break
    }
    case 6:
    case 7: {
      const [f, x] = [pick(realFormats), real()]
      call(`${kind} formatReal ${hex(f)} ${digits(x)}`, hex(str.format(f, x)))
      break
    }
    case 8: {
      const [f, s] = [pick(stringFormats), isAscii && !random(200) ? 'long '.repeat(1000) : text(few, 12)]
      call(`${kind} formatString ${hex(f)} ${hex(s)}`, hex(str.format(f, s)))
      break
    }
    case 9: {
      const s = pick(['None', 'NONE', 'nonE', 'Non', '', a])
      call(`ascii none ${hex(str.translate_UnicodeString(s))}`, str.isNone(str.translate_UnicodeString(s)))
      break
    }
    case 10: {
      const s = ascii()
      call(`ascii lower ${hex(s)}`, hex(str.toLower(s)))
      break
    }
    case 11: {
      const s = unicode() + pick(['', '', '\u{1f600}'])
      call(`ascii translate ${hex(s)}`, hex(str.translate_UnicodeString(s)))
      const back = flip() ? ascii() : str.translate_UnicodeString(s)
      call(`unicode translate ${hex(back)}`, hex(str.translate_AsciiString(back)))
    }
  }
}
const ends = (a: string, b: string): Said[] => [a.startsWith(b), str.startsWithNoCase(a, b), a.endsWith(b), str.endsWithNoCase(a, b)]

G.TheNameKeyGenerator = new NameKeyGenerator()
const inOrder: string[] = []
let staticKey: StaticNameKey | null = null
function names(): void {
  const generator = G.TheNameKeyGenerator!
  const stem = `${pick(['Tank', 'tank', 'TANK', 'Shed', 'shed', 'Weapon_', 'weapon_'])}${random(20000)}`
  const name = random(20) ? pick([stem, pick(inOrder) ?? stem]) : pick([ascii(), text('aA\u00ff\u00e9', 3)])
  inOrder.push(name)
  switch (random(40)) {
    case 0:
      call(`names newStatic ${hex(name)}`)
      staticKey = new StaticNameKey(name)
      return
    case 1:
      if (staticKey) call('names static', staticKey.key())
      return
    case 2: {
      const key = ref(0)
      NameKeyGenerator.parseStringAsNameKeyType({ getNextToken: () => name }, null, key)
      return call(`names parse ${hex(name)}`, key.value)
    }
    case 3:
      if (random(100)) return
      call('names sync')
      return generator.syncNameKeyID()
    case 4: {
      if (random(300)) return
      const how = pick(['init', 'reset'] as const)
      call(`names ${how}`)
      return generator[how]()
    }
  }
  const kind = random(20)
  if (kind === 0) {
    const key = random(generator.m_nextID + 2)
    call(`names name ${key}`, hex(KEYNAME(key)))
  } else if (kind < 7) call(`names lowercaseKey ${hex(name)}`, generator.nameToLowercaseKey(name))
  else call(`names key ${hex(name)}`, NAMEKEY(name))
}

const dicts = Array.from({ length: 6 }, () => new Dict())
function dict(): void {
  const to = random(6)
  const from = random(6)
  const key = 1 + random(12)
  const d = dicts[to]!
  switch (random(16)) {
    case 0:
      d.set(dicts[from]!)
      return call(`dict assign ${to} ${from}`)
    case 1:
      dicts[to] = dicts[from]!.clone()
      return call(`dict copy ${to} ${from}`)
    case 2:
      if (random(6)) return
      d.clear()
      return call(`dict clear ${to}`)
    case 3:
    case 4: {
      const said: Said[] = [d.getPairCount()]
      for (let i = -1; i <= d.getPairCount(); i++) said.push(d.getNthKey(i), d.getNthType(i))
      for (let i = 0; i < d.getPairCount(); i++) said.push(d.getNthBool(i), d.getNthInt(i), bits(d.getNthReal(i)), hex(d.getNthAsciiString(i)), hex(d.getNthUnicodeString(i)))
      return call(`dict dump ${to}`, ...said)
    }
    case 5:
    case 6:
      return call(`dict remove ${to} ${key}`, d.remove(key))
    case 7:
    case 8:
      d.copyPairFrom(dicts[from]!, key)
      return call(`dict copyPairFrom ${to} ${key} ${from}`)
    case 9: {
      const value = flip()
      d.setBool(key, value)
      return call(`dict setBool ${to} ${key} ${Number(value)}`)
    }
    case 10: {
      const value = random(4294967296) - (flip() ? 2147483648 : 0)
      d.setInt(key, value)
      return call(`dict setInt ${to} ${key} ${value}`)
    }
    case 11: {
      const value = real() / 3
      d.setReal(key, value)
      return call(`dict setReal ${to} ${key} ${digits(value)}`)
    }
    case 12: {
      const value = ascii()
      d.setAsciiString(key, value)
      return call(`dict setAsciiString ${to} ${key} ${hex(value)}`)
    }
    case 13: {
      const value = unicode()
      d.setUnicodeString(key, value)
      return call(`dict setUnicodeString ${to} ${key} ${hex(value)}`)
    }
    default: {
      const e = ref(false)
      const said: Said[] = [d.getType(key), d.known(key, Dict_DataType.DICT_REAL)]
      said.push(d.getBool(key, e), e.value, d.getInt(key, e), e.value, bits(d.getReal(key, e)), e.value, hex(d.getAsciiString(key, e)), e.value, hex(d.getUnicodeString(key)))
      return call(`dict get ${to} ${key}`, ...said)
    }
  }
}

/** Writes down what it is given, and gives it back when loading, which is mode 2 of Xfer. */
const LOAD = 2
class Pieces {
  declare readonly mode: number
  declare readonly pieces: string[]
  private next = 0
  constructor(mode: number, pieces: string[]) {
    this.mode = mode
    this.pieces = pieces
  }
  getXferMode(): number {
    return this.mode
  }
  private piece<T>(v: { value: T }, read: (s: string) => T): void {
    if (this.mode === LOAD) v.value = read(this.pieces[this.next++] ?? '0')
    else this.pieces.push(String(v.value))
  }
  xferVersion(v: { value: number }): void {
    this.piece(v, Number)
  }
  xferInt(v: { value: number }): void {
    this.piece(v, Number)
  }
  xferAsciiString(v: { value: string }): void {
    this.piece(v, String)
  }
  xferUser(array: Int32Array, size: number): void {
    this.pieces.push(Buffer.from(array.buffer, 0, size).toString('hex'))
  }
}

const types = Object.entries({
  ModelConditionFlags: flags.ModelConditionFlags, ArmorSetFlags: flags.ArmorSetFlags, WeaponSetFlags: flags.WeaponSetFlags, KindOfMaskType: flags.KindOfMaskType,
  DisabledMaskType: flags.DisabledMaskType, ObjectStatusMaskType: flags.ObjectStatusMaskType, SpecialPowerMaskType: flags.SpecialPowerMaskType, DamageTypeFlags: flags.DamageTypeFlags,
  UpgradeMaskType: flags.UpgradeMaskType,
}).map(([kind, X]) => {
  type F = flags.BitFlags
  const F = X as unknown as ReturnType<typeof flags.BitFlagsOf>
  const f: F[] = [new F(), new F(), new F(), new F()]
  const size = f[0]!.size()
  const named = kind !== 'UpgradeMaskType'
  type Info = { index: number; yes: F[]; getConditionsYesCount(): number; getNthConditionsYes(i: number): F }
  let infos: Info[] = []
  const finder = new SparseMatchFinder<Info, F>()
  const show = (a: F): string => Array.from({ length: size }, (_, i) => i).filter(i => a.test(i)).map(i => i.toString(16)).join('.') || '-'
  const bit = (): number => (random(300) ? random(size) : pick([-1, size, size + 40]))
  const name = (): string => pick([pick(F.getBitNames()) ?? 'X', str.toLower(pick(F.getBitNames()) ?? 'X'), random(9) ? (F.getBitNames()[0] ?? 'X') : 'NoSuchName'])
  if (named) call(`${kind} names`, ...F.getBitNames())
  call(`${kind} size`, size)

  return (): void => {
    const [i, j, k] = [random(4), random(4), random(4)]
    const [a, b, c] = [f[i]!, f[j]!, f[k]!]
    /** A call that changes `a`, and then says what is in it. */
    const change = (line: string, act: () => Said[] | void): void => call(`${kind} ${line}`, ...attempt(() => [...(act() ?? []), show(f[i]!)]))
    switch (random(named ? 24 : 16)) {
      case 0: {
        const [n, x, y, z] = [random(4), bit(), bit(), bit()]
        return change(`init ${i} ${n} ${x} ${y} ${z}`, () => void (f[i] = new F(F.kInit, ...[x, y, z].slice(0, n))))
      }
      case 1:
      case 2:
      case 3: {
        const [x, v] = [bit(), random(4) ? 1 : 0]
        return change(`set ${i} ${x} ${v}`, () => a.set(x, v))
      }
      case 4: {
        const x = bit()
        return call(`${kind} test ${i} ${x}`, ...attempt(() => [a.test(x)]))
      }
      case 5:
        return change(`assign ${i} ${j}`, () => void a.assign(b))
      case 6:
        return change(`flip ${i}`, () => a.flip())
      case 7:
        return change(`clear ${i}`, () => a.clear())
      case 8:
        return change(`clearFlags ${i} ${j}`, () => a.clear_BitFlags(b))
      case 9:
        return change(`setFlags ${i} ${j}`, () => a.set_BitFlags(b))
      case 10:
        return change(`clearAndSet ${i} ${j} ${k}`, () => a.clearAndSet(b, c))
      case 11:
      case 12:
        return call(`${kind} ask ${i} ${j} ${k}`, a.equals(b), !a.equals(b), a.testForAny(b), a.testForAll(b), a.testForNone(b), a.count(), a.any(),
          a.countIntersection(b), a.countInverseIntersection(b), a.anyIntersectionWith(b), a.testSetAndClear(b, c))
      case 13: {
        if (random(3) === 0 && infos.length) {
          // The finder remembers what it found before the change.
          const n = random(infos.length)
          infos[n]!.yes[0] = b.clone()
          return call(`${kind} changeInfo ${n} ${j}`)
        }
        if (random(10)) return
        const list = Array.from({ length: random(8) }, () => Array.from({ length: 1 + random(2) }, () => Array.from({ length: random(4) }, () => random(size))))
        infos = list.map((sets, index) => {
          const yes = sets.map(set => new F(F.kInit, ...set))
          return { index, yes, getConditionsYesCount: () => yes.length, getNthConditionsYes: n => yes[n]! }
        })
        finder.clear()
        return call(`${kind} infos ${list.length} ${list.map(sets => `${sets.length} ${sets.map(set => set.map(x => x.toString(16)).join('.') || '-').join(' ')}`).join(' ')}`)
      }
      case 14:
      case 15: {
        const find = (): void => call(`${kind} find ${i}`, finder.findBestInfo(infos, a)?.index ?? -1)
        if (size < 64 || random(2)) return find()
        // The bits 31 and 63 are worth the same in the finder's sum.
        for (const [on, off] of [[31, 63], [63, 31]] as const) {
          change(`set ${i} ${on} 1`, () => a.set(on, 1))
          change(`set ${i} ${off} 0`, () => a.set(off, 0))
          find()
        }
        return
      }
      case 16: {
        const x = bit()
        return call(`${kind} nameIfSet ${i} ${x}`, ...attempt(() => [a.getBitNameIfSet(x)]))
      }
      case 17: {
        const x = bit()
        return call(`${kind} nameFromBit ${x}`, F.getNameFromSingleBit(x))
      }
      case 18: {
        const s = name()
        return call(`${kind} fromName ${hex(s)}`, F.getSingleBitFromName(s))
      }
      case 19: {
        const s = name()
        return change(`setByName ${i} ${hex(s)}`, () => [a.setBitByName(s)])
      }
      case 20: {
        const s = ref('')
        a.buildDescription(s)
        return call(`${kind} describe ${i}`, hex(s.value))
      }
      case 21: {
        const how = pick(['parse', 'parse', 'parseFromINI', 'parseSingleBitFromINI'])
        const sign = pick(['', '+', '-'])
        const tokens = Array.from({ length: random(5) }, () => (random(12) ? (random(12) ? sign : pick(['', '+', '-'])) + name() : pick(['none', 'NONE', '+NONE'])))
        const left = [...tokens]
        const ini = {
          getNextTokenOrNull: () => left.shift() ?? null,
          getNextToken: () => left.shift() ?? ((): never => { throw new Error('INI_INVALID_DATA') })(),
        }
        const line = `${how} ${i} ${tokens.length} ${tokens.map(hex).join(' ')}`
        if (how === 'parseSingleBitFromINI') {
          const store = ref(0)
          return call(`${kind} ${line}`, ...attempt(() => (F.parseSingleBitFromINI(ini, null, store), [store.value])))
        }
        const s = ref('before')
        return change(line, () => (how === 'parse' ? (a.parse(ini, s), [hex(s.value)]) : F.parseFromINI(ini, null, ref(a))))
      }
      default: {
        const mode = random(4)
        const load = Array.from({ length: random(4) }, name)
        const pieces = mode === LOAD ? ['1', String(load.length), ...load] : []
        const xfer = new Pieces(mode, [...pieces])
        return change(`xfer ${i} ${mode} ${pieces.length} ${pieces.map(hex).join(' ')}`, () => (a.xfer(xfer), xfer.pieces.map(p => p || '-')))
      }
    }
  }
})

for (let n = 0; n < calls; n++) pick([strings, names, names, dict, pick(types)])()

// The reference: its own files, with tools/original/names.h in the place of the headers that would bring in the rest of the engine.
const build = 'build/names'
rmSync(build, { recursive: true, force: true })
const put = (name: string, content: string): void => {
  mkdirSync(dirname(join(build, name)), { recursive: true })
  writeFileSync(join(build, name), content)
}
for (const name of ['PreRTS.h', 'Common/Debug.h', 'Common/GameMemory.h', 'Common/SubsystemInterface.h', 'Common/STLTypedefs.h', 'Common/INI.h', 'Common/Xfer.h', 'Common/CriticalSection.h',
  'Common/Snapshot.h', 'Common/GameType.h']) put(name, '#include "names.h"\n')
const [zh, core] = [join(gx, 'GeneralsMD/Code/GameEngine'), join(gx, 'Core/GameEngine')]
const read = (file: string): string => readFileSync(file, 'latin1').replaceAll('\r', '')
// The reference has one kind of object more than the game. The port does not have it.
put('Common/KindOf.h', read(join(zh, 'Include/Common/KindOf.h')).replace(/\tKINDOF_NO_ATTACK_WARNING.*\n/, ''))
const lists = [`${zh}/Source/Common/BitFlags.cpp`, `${zh}/Source/Common/System/KindOf.cpp`, `${zh}/Source/Common/System/DisabledTypes.cpp`, `${core}/Source/Common/System/ObjectStatusTypes.cpp`,
  `${zh}/Source/Common/RTS/SpecialPower.cpp`, `${zh}/Source/GameLogic/Object/WeaponSet.cpp`, `${core}/Source/GameLogic/System/Damage.cpp`]
put('lists.inc', lists.flatMap(file => read(file).match(/template<>\nconst char\* const \w+::s_bitNameList\[\][^]*?\n\};\n/g) ?? []).join('').replace('"NO_ATTACK_WARNING",', ''))
const options = ['-std=c++20', '-O1', '-w', '-include', 'names.h', '-DRTS_ZEROHOUR=1', '-DRTS_GENERALS=0', '-DRETAIL_COMPATIBLE_CRC=1', '-DRTS_HAS_ICU', '-DHAVE_STRLCPY', '-DHAVE_STRLCAT',
  '-DHAVE_WCSLCPY', '-DHAVE_WCSLCAT', ...[build, 'tools/original', `${zh}/Include`, `${core}/Include`, `${gx}/Core/Libraries/Source/Lib/Include`, `${gx}/Dependencies/Utility`,
    `${gx}/Dependencies/Precompiled`, `${gx}/Dependencies/ICU`].map(folder => `-I${folder}`)]
const sources = ['tools/original/names.cpp', `${zh}/Source/Common/NameKeyGenerator.cpp`, `${core}/Source/Common/Dict.cpp`, `${core}/Source/Common/System/AsciiString.cpp`,
  `${core}/Source/Common/System/UnicodeString.cpp`, `${gx}/Dependencies/ICU/ICU/utf8.cpp`]
const objects = sources.map((_, i) => `${build}/${i}.o`)
await Promise.all([sources.slice(0, 1), sources.slice(1, 3), sources.slice(3)].map(async part => {
  for (const source of part) await promisify(execFile)('clang++', [...options, '-c', source, '-o', objects[sources.indexOf(source)]!])
}))
execFileSync('clang++', [...objects, '-licuuc', '-o', `${build}/names`], { stdio: 'inherit' })

put('calls', `${input.join('\n')}\n`)
const theirs = execFileSync(`${build}/names`, { input: readFileSync(`${build}/calls`), maxBuffer: 1 << 30, encoding: 'latin1' }).split('\n').slice(0, -1)
const said = new Map<string, number>()
const different: string[] = []
for (const [i, line] of input.entries()) {
  const kind = line.split(' ', 2).join(' ')
  said.set(kind, (said.get(kind) ?? 0) + 1)
  if (theirs[i] !== expected[i]) different.push(`call ${i}: ${line}\n  C++  ${theirs[i]}\n  port ${expected[i]}`)
}
if (theirs.length !== input.length) different.push(`the reference answered ${theirs.length} of ${input.length} calls`)
console.log(different.slice(0, 8).join('\n'))
console.log(`${input.length} calls of ${said.size} kinds, the rarest ${Math.min(...said.values())} times; ${G.TheNameKeyGenerator.m_nextID - 1} names in the generator; ${different.length} differ`)
process.exitCode = different.length ? 1 : 0
