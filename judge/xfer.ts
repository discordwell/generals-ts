/**
 * Holds the port's Xfer classes against the original's own, call by call: what the memory holds afterwards, the checksum, what is thrown, and each byte of the files.
 *
 *   node judge/xfer.ts <GeneralsMD/Code/GameEngine of Electronic Arts> <Core of GeneralsX> [--fault]
 *
 * The calls are random, with a fixed seed. --fault makes one word of the port's checksums wrong by one. The comparison has to find it.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { type Ref, ref } from '../src/engine/ref.ts'
import { Snapshot } from '../src/engine/snapshot.ts'
import { refTo, Xfer, XferDisk, XferType } from '../src/engine/xfer.ts'
import { XferCRC, XferDeepCRC } from '../src/engine/xfercrc.ts'
import { XferLoad } from '../src/engine/xferload.ts'
import { XferSave } from '../src/engine/xfersave.ts'
import { XferStatus } from '../src/engine/enums.ts'
import { G } from '../src/engine/globals.ts'
import { standIn } from './stand-in.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { fault: { type: 'boolean' } } })
const [ea, core] = positionals
if (!ea || !core) throw new Error('usage: node judge/xfer.ts <GameEngine of Electronic Arts> <Core of GeneralsX> [--fault]')

// ---- The original, twice ----

const build = 'build/xfer'
const files = `${build}/files`
rmSync(files, { recursive: true, force: true })
for (const folder of ['empty/Common', 'empty/GameLogic', 'empty/Utility', 'files']) mkdirSync(join(build, folder), { recursive: true })
const headers = ['Upgrade', 'GameState', 'BitFlagsIO', 'STLTypedefs', 'ModelState', 'Science', 'CRC', 'crc', 'Debug', 'GameMemory', 'AsciiString'].map(h => `Common/${h}.h`)
for (const header of [...headers, 'PreRTS.h', 'winsock2.h', 'GameLogic/GameLogic.h', 'Utility/endian_compat.h']) writeFileSync(join(build, 'empty', header), '')
function compile(program: string, options: string[], folders: string[]): void {
  const include = [`${build}/empty`, ...folders].flatMap(f => ['-I', f])
  execFileSync('clang++', ['-std=c++17', '-O1', '-w', '-fms-extensions', ...options, ...include, 'tools/original/xfer.cpp', '-o', join(build, program)], { stdio: 'inherit' })
}
compile('ea', ['-DORIGINAL_EA', '-fshort-wchar'], [`${ea}/Include`, `${ea}/Source/Common/System`])
compile('reference', ['-DRETAIL_COMPATIBLE_CRC=1', '-DDEEP_CRC_TO_MEMORY=1'], [`${core}/GameEngine/Include`, `${core}/GameEngine/Source/Common/System`, `${core}/GeneralsX/Diagnostics/DeepCRC/Source`])

// ---- The port, with the same names and singletons as in tools/original/xfer.cpp ----

const unhex = (s: string): Uint8Array => Uint8Array.from(s.match(/../g) ?? [], b => parseInt(b, 16))
const hex = (b: Uint8Array): string => Array.from(b, v => v.toString(16).padStart(2, '0')).join('')
const numberIn = (name: string, word: string, count: number): number => Array.from({ length: count }, (_, i) => word + i).indexOf(name)

class Mask {
  readonly m_bits = new Int32Array(4)
  testForAll(that: Mask): boolean { return that.m_bits.every((word, i) => (~this.m_bits[i]! & word) === 0) }
  clear(): void { this.m_bits.fill(0) }
  set_BitFlags(that: Mask): void { that.m_bits.forEach((word, i) => (this.m_bits[i]! |= word)) }
}
const upgradeMask = (bit: number): Mask => {
  const mask = new Mask()
  mask.m_bits[bit >> 5] = 1 << (bit & 31)
  return mask
}
const upgrades = Array.from({ length: 14 }, (_, i) => ({
  friend_getNext: () => upgrades[i - 1] ?? null, getUpgradeName: () => `upgrade${i}`, getUpgradeMask: () => upgradeMask(i * 9),
})) as { friend_getNext(): any, getUpgradeName(): string, getUpgradeMask(): Mask }[]
let added = 0
G.KindOfMaskType = { getNameFromSingleBit: i => (i >= 0 && i < 100 ? `kind${i}` : null), getSingleBitFromName: name => numberIn(name, 'kind', 100) }
G.TheScienceStore = standIn<typeof G.TheScienceStore>({ getInternalNameForScience: s => `science${s}`, getScienceFromInternalName: name => numberIn(name, 'science', 100) })
G.TheUpgradeCenter = standIn<typeof G.TheUpgradeCenter>({ firstUpgradeTemplate: () => upgrades[13]!, findUpgrade: name => upgrades[numberIn(name, 'upgrade', 14)] ?? null })
G.TheGameState = standIn<typeof G.TheGameState>({ realMapPathToPortableMapPath: s => `portable/${s}`, portableMapPathToRealMapPath: s => `real/${s}`, addPostProcessSnapshot: () => void added++ })

class Nested extends Snapshot {
  declare depth: number
  flag = 7
  name = 'nested'
  constructor(depth: number) {
    super()
    this.depth = depth
  }
  step(xfer: Xfer): void {
    xfer.xferInt(refTo(this, 'depth'))
    if (this.depth > 0 && this.depth < 5) xfer.xferSnapshot(new Nested(this.depth - 1))
  }
  crc(xfer: Xfer): void {
    xfer.xferUnsignedByte(refTo(this, 'flag'))
    this.step(xfer)
  }
  xfer(xfer: Xfer): void {
    xfer.xferVersion(ref(3), 3)
    xfer.xferAsciiString(refTo(this, 'name'))
    this.step(xfer)
  }
  loadPostProcess(): void {}
}

if (values.fault) {
  const port = XferCRC.prototype as unknown as { m_crc: number, xferImplementation(data: Uint8Array, dataSize: number): void }
  const right = port.xferImplementation
  let words = 0
  port.xferImplementation = function (data, dataSize) {
    right.call(this, data, dataSize)
    if (words < 20000 && (words += Math.ceil(dataSize / 4)) >= 20000) this.m_crc++
  }
}

const ROW = Array.from({ length: 12 }, (_, i) => `Row.${i}`).join(' ')
/** The fields of a struct in their order: f float, i int, u unsigned. */
const PLAIN: Record<string, string> = {
  xferByte: 'b', xferUnsignedByte: 'B', xferShort: 's', xferUnsignedShort: 'S', xferInt: 'i', xferUnsignedInt: 'u', xferInt64: 'l', xferReal: 'f', xferColor: 'i', xferObjectID: 'i',
  xferDrawableID: 'i', xferScienceType: 'i', xferKindOf: 'i', xferUserEnum: 'i', xferCoord3D: 'x y z:f', xferICoord3D: 'x y z:i', xferRegion3D: 'lo.x lo.y lo.z hi.x hi.y hi.z:f',
  xferIRegion3D: 'lo.x lo.y lo.z hi.x hi.y hi.z:i', xferCoord2D: 'x y:f', xferICoord2D: 'x y:i', xferRegion2D: 'lo.x lo.y hi.x hi.y:f', xferIRegion2D: 'lo.x lo.y hi.x hi.y:i',
  xferRealRange: 'lo hi:f', xferRGBColor: 'red green blue:f', xferRGBAColorReal: 'red green blue alpha:f', xferRGBAColorInt: 'red green blue alpha:u',
  xferMatrix3D: `${ROW}:f`, xferUserMatrix3D: `${ROW}:f`,
}
const LISTS = ['xferSTLObjectIDVector', 'xferSTLObjectIDList', 'xferSTLIntList', 'xferScienceVec']
const SIZE: Record<string, number> = { b: 1, B: 1, s: 2, S: 2, i: 4, u: 4, f: 4, l: 8 }
function getNumber(d: DataView, at: number, kind: string): any {
  const get: Record<string, () => number | bigint> = {
    b: () => d.getInt8(at), B: () => d.getUint8(at), s: () => d.getInt16(at, true), S: () => d.getUint16(at, true), i: () => d.getInt32(at, true), u: () => d.getUint32(at, true),
    f: () => d.getFloat32(at, true), l: () => d.getBigInt64(at, true),
  }
  return get[kind]!()
}
/** The bytes of a number. A whole number that its type cannot hold is named, since -1 and 65535 have the same bytes in a Short. */
function numberHex(v: any, kind: string): string {
  const d = new DataView(new ArrayBuffer(8))
  if (kind === 'l') d.setBigInt64(0, v, true)
  else if (kind === 'f') v === v ? d.setFloat32(0, v, true) : d.setUint32(0, 0xffc00000, true)
  else d.setInt32(0, v, true)
  if (kind !== 'f' && getNumber(d, 0, kind) !== v) return `${v} is no ${kind}`
  return hex(new Uint8Array(d.buffer, 0, SIZE[kind]))
}
const text = (m: Uint8Array): string => String.fromCharCode(...m)
const wide = (m: Uint8Array): string => String.fromCharCode(...new Uint16Array(m.slice().buffer))
const textHex = (s: string): string => hex(Uint8Array.from(s, c => c.charCodeAt(0)))
const wideHex = (s: string): string => hex(new Uint8Array(Uint16Array.from({ length: s.length }, (_, i) => s.charCodeAt(i)).buffer))

let x: Xfer = new XferCRC()
function call(line: string): string {
  const [op = '', a = '', b = ''] = line.split(' ')
  const m = op.startsWith('xfer') ? unhex(a) : new Uint8Array(0)
  const view = new DataView(m.buffer)
  const any = x as any
  const layout = PLAIN[op]
  if (layout && !layout.includes(':')) {
    const value = ref(getNumber(view, 0, layout))
    if (op === 'xferUserEnum') x.xferUser_Ref(value, XferType.Enum)
    else any[op](value)
    return numberHex(value.value, layout)
  }
  if (layout) {
    const [names, kind] = layout.split(':') as [string, string]
    const struct: any = { Row: new Float32Array(12) }
    const places = names.split(' ').map((name, i): Ref<number> => {
      const [outer, inner] = name.split('.') as [string, string | undefined]
      const owner = inner ? (struct[outer] ??= {}) : struct
      owner[inner ?? outer] = getNumber(view, 4 * i, kind)
      return refTo(owner, inner ?? outer)
    })
    if (op === 'xferUserMatrix3D') x.xferUser(struct.Row, 48)
    else any[op](struct)
    return places.map(p => numberHex(p.value, kind)).join('')
  }
  if (LISTS.includes(op)) {
    const list = Array.from({ length: m.length >> 2 }, (_, i) => view.getInt32(4 * i, true))
    any[op](list)
    return list.map(v => numberHex(v, 'i')).join('')
  }
  switch (op) {
    case 'xferSTLIntListNull': x.xferSTLIntList(null); return ''
    case 'xferBool': { const v = ref(m[0] !== 0); x.xferBool(v); return v.value ? '01' : '00' }
    case 'xferVersion': { const v = ref(m[0]!); x.xferVersion(v, Number(b)); return numberHex(v.value, 'B') }
    case 'xferUpgradeMask': {
      const mask = new Mask()
      const raw = new Uint8Array(mask.m_bits.buffer)
      raw.set(m)
      x.xferUpgradeMask(mask)
      return hex(raw)
    }
    case 'xferUser': x.xferUser(m, m.length); return hex(m)
    case 'xferMarkerLabel': return ''
    case 'xferAsciiString': { const s = ref(text(m)); x.xferAsciiString(s); return textHex(s.value) }
    case 'xferMapName': { const s = ref(text(m)); x.xferMapName(s); return textHex(s.value) }
    case 'xferUnicodeString': { const s = ref(wide(m)); x.xferUnicodeString(s); return wideHex(s.value) }
    case 'snapshot': {
      if (a === 'null') { x.xferSnapshot(null); return '' }
      const nested = new Nested(Number(a))
      x.xferSnapshot(nested)
      return `${nested.depth} ${nested.flag} ${textHex(nested.name)} ${added}`
    }
    case 'setOptions': x.setOptions(Number(a)); return String(x.getOptions())
    case 'clearOptions': x.clearOptions(Number(a)); return String(x.getOptions())
    case 'beginBlock': return String(x.beginBlock())
    case 'endBlock': x.endBlock(); return ''
    case 'skip': x.skip(Number(a)); return ''
    case 'skipBlock': { const size = x.beginBlock(); x.skip(size); return String(size) }
    case 'open': x.open(a); return x.getIdentifier()
    case 'close': x.close(); return x.getIdentifier()
    case 'delete': x.destroy(); x = undefined as unknown as Xfer; return ''
    case 'new': {
      x = { XferSave: () => new XferSave(), XferLoad: () => new XferLoad(), XferCRC: () => new XferCRC(), XferDeepCRC: () => new XferDeepCRC(), 'XferDeepCRC(false)': () => new XferDeepCRC(false) }[a]!()
      return `${x.getXferMode()} ${x.getOptions()}`
    }
  }
  throw new Error(`unknown call ${op}`)
}
function answer(line: string): string {
  let out: string
  try {
    out = call(line)
  } catch (error) {
    const status = XferStatus[(error as Error).message as keyof typeof XferStatus]
    if (status === undefined) throw error
    out = `throw ${status}`
  }
  return x instanceof XferCRC ? `${out} ${x.getCRC().toString(16).padStart(8, '0')}` : out
}

// ---- The calls ----

let state = 1
function random(n: number): number {
  state ^= state << 13
  state ^= state >>> 17
  state ^= state << 5
  return (state >>> 0) % n
}
const pick = <T>(list: readonly T[]): T => list[random(list.length)]!
const junk = (n: number): string => Array.from({ length: n }, () => random(256).toString(16).padStart(2, '0')).join('')
const small = (known: boolean): string => numberHex(known || random(9) ? random(100) : -1, 'i')
const real = (): string => (random(4) ? numberHex((random(2 ** 31) - 2 ** 30) / 65536, 'f') : pick(['0000c0ff', '00000080', '00000000', '0000807f', '000080ff', '01000000', '010080bf']))
function characters(units: number, bytes: 1 | 2): string {
  return Array.from({ length: units }, () => (bytes === 1 ? numberHex(1 + random(255), 'B') : numberHex(1 + random(random(2) ? 255 : 0xd7ff), 'S'))).join('')
}
/**
 * One call that hands over data. The reference guesses from the first Unicode string whether a file has its own old format. A string of one character, or a place in the
 * file where none begins, misleads it: it gets neither, so no names that are not known and no lists that are not empty.
 */
function data(longest: number, unicode: boolean, reference: boolean): string {
  const op = pick([...Object.keys(PLAIN), ...LISTS, 'xferBool', 'xferVersion', 'xferUpgradeMask', 'xferUser', 'xferMarkerLabel', 'xferAsciiString', 'xferMapName', ...(unicode ? ['xferUnicodeString'] : []),
    'snapshot', 'xferSTLIntListNull', 'xferAsciiString'])
  const length = pick([0, 1, 2, 3, 4, random(30), random(longest), 127, 128, 255, 256, longest - 1, longest])
  if (op === 'xferScienceType' || op === 'xferKindOf') return `${op} ${small(reference)}`
  if (PLAIN[op]) {
    const [names, kind = names] = PLAIN[op].split(':') as [string, string | undefined]
    return `${op} ${Array.from({ length: names.split(' ').length }, () => (kind === 'f' ? real() : junk(SIZE[kind!]!))).join('')}`
  }
  if (LISTS.includes(op)) return `${op} ${Array.from({ length: random(6) }, op === 'xferScienceVec' ? () => small(reference) : () => junk(4)).join('')}`
  switch (op) {
    case 'xferBool': return `${op} 0${random(2)}`
    case 'xferVersion': return `${op} ${numberHex(random(5), 'B')} ${random(8) ? 4 : 1}`
    case 'xferUpgradeMask': return `${op} ${random(3) ? junk(16) : '00'.repeat(16)}`
    case 'xferUser': return `${op} ${junk(random(4) ? random(20) : random(3000))}`
    case 'snapshot': return `${op} ${random(9) ? random(4) : 'null'}`
    case 'xferAsciiString': case 'xferMapName': return `${op} ${characters(op === 'xferMapName' ? length % 200 : length, 1)}`
    case 'xferUnicodeString': return `${op} ${characters(reference && length === 1 ? 2 : length, 2)}`
  }
  return op
}
const LONGEST = 16386
const CALLS = 6000
function sums(kind: string, unicode: boolean, calls: number): string[] {
  const lines = [`new ${kind}`, `open ${files}/${kind}${calls}`]
  for (let i = 0; i < calls; i++) lines.push(random(40) ? data(random(20) ? 300 : LONGEST, unicode, !unicode) : pick(['beginBlock', 'endBlock', 'skip 5', 'xferMarkerLabel']))
  const long = `xferSTLIntList ${junk(4 * 65537)}`   // more than the count can say
  return [...lines, long, 'close', 'close', 'delete']
}
/** Saves, and loads what was saved with some blocks skipped. */
function saves(name: string, reference: boolean): { save: string[], load: string[] } {
  const save: string[] = []
  const load: string[] = []
  let open = 0
  let skipped = 0   // the depth of the block that the loading skips
  for (let i = 0; i < 120; i++) {
    const kind = random(12)
    if (kind === 0) {
      open++
      save.push('beginBlock')
      if (!skipped) load.push(random(3) ? 'beginBlock' : (skipped = open, 'skipBlock'))
    } else if (kind === 1 && (open || !random(9))) {
      save.push('endBlock')
      if (!skipped) load.push('endBlock')
      if (skipped === open) skipped = 0
      open = Math.max(0, open - 1)
    } else {
      const line = kind === 2 && random(2) ? `skip ${reference || random(5) ? random(10) : -random(10)}` : data(256, true, reference)
      save.push(line)
      const [op = '', a = ''] = line.split(' ')
      if (skipped || (/String/.test(op) && a.length > (op === 'xferUnicodeString' ? 1020 : 510))) continue
      // Other values than those that come, to see that all of them are written over. A list has to be empty.
      if (LISTS.includes(op)) load.push(`${op} ${reference || random(20) ? '' : small(true)}`)
      else if (/String|MapName/.test(op)) load.push(`${op} 4142`)
      else load.push(op.startsWith('xfer') && op !== 'xferBool' && op !== 'xferVersion' ? `${op} ${junk(a.length / 2)}` : line)
    }
  }
  const options = pick([[], ['setOptions 1'], ['setOptions 4294967295', 'clearOptions 4294967294'], ['setOptions 4294967295', 'clearOptions 1']])
  return { save: ['new XferSave', `open ${name}`, ...save, ...(random(2) ? ['close', 'delete'] : ['open again', 'delete'])], load: ['new XferLoad', ...options, `open ${name}`, ...load, ...(random(2) ? ['close', 'delete'] : ['delete'])] }
}

/** Which calls went through in which class, and what they threw. */
const seen = new Set<string>()
let same = 0
let different = 0
function compare(program: string, lines: string[]): void {
  const theirs = execFileSync(join(build, program), { input: lines.join('\n') + '\n', maxBuffer: 1 << 30 }).toString().split('\n')
  if (theirs.length !== lines.length + 1) throw new Error(`${program} gave ${theirs.length - 1} answers to ${lines.length} calls`)
  lines.forEach((line, i) => {
    if (line.startsWith('new')) kind = line.slice(4)
    const ours = answer(line)
    const thrown = /^throw \d+/.exec(theirs[i]!)?.[0]
    seen.add(`${kind} ${line.split(' ')[0]}${thrown ? ` ${thrown}` : ''}`)
    if (ours === theirs[i]) same++
    else if (++different <= 10) console.log(`${program}, call ${i}, ${kind}, ${line.slice(0, 80)}\n  original ${theirs[i]!.slice(0, 160)}\n  port     ${ours.slice(0, 160)}`)
  })
}
let kind = ''
let equalFiles = 0
function compareFile(name: string): void {
  const [theirs, ours] = [readFileSync(name), XferDisk.files.get(name)]
  if (ours && theirs.equals(ours)) equalFiles++
  else if (++different <= 10) console.log(`${name} differs: ${theirs.length} bytes, the port's has ${ours?.length}`)
}

compare('ea', [...sums('XferCRC', true, CALLS), ...sums('XferDeepCRC', true, CALLS)])
compareFile(`${files}/XferDeepCRC${CALLS}`)
compare('reference', [...sums('XferCRC', false, CALLS), ...sums('XferDeepCRC(false)', false, CALLS)])

for (const program of ['ea', 'reference']) {
  const sessions = Array.from({ length: 150 }, (_, i) => ({ name: `${files}/${program}${i}`, ...saves(`${files}/${program}${i}`, program === 'reference') }))
  added = 0
  compare(program, sessions.flatMap(s => s.save))
  for (const s of sessions) compareFile(s.name)
  added = 0
  compare(program, sessions.flatMap(s => s.load))
  if (program === 'reference') continue

  // Files that are cut off or damaged. Only Electronic Arts' code: the reference guesses the width of the characters from what it reads.
  for (const s of sessions) {
    const content = readFileSync(s.name)
    for (let n = random(6); n > 0 && content.length; n--) content[random(content.length)] = pick([0, 1, 255, random(256)])
    const damaged = content.subarray(0, random(2) ? content.length : random(content.length))
    writeFileSync(s.name, damaged)
    XferDisk.files.set(s.name, new Uint8Array(damaged))
  }
  added = 0
  compare(program, [...sessions.flatMap(s => s.load), 'new XferLoad', `open ${files}/none`, 'close', 'delete'])
}

const names = Object.keys(XferStatus)
const methods = [...new Set([...seen].map(key => key.split(' ')[1]!).filter(name => name.startsWith('xfer')))]
for (const k of ['XferCRC', 'XferDeepCRC', 'XferDeepCRC(false)', 'XferSave', 'XferLoad']) {
  const missing = methods.filter(name => !seen.has(`${k} ${name}`))
  const thrown = [...new Set([...seen].filter(key => key.startsWith(`${k} `)).flatMap(key => key.split(' throw ').slice(1)))].map(status => names[Number(status)])
  console.log(`${k}: ${methods.length - missing.length} of ${methods.length} methods${missing.length ? `, not ${missing.join(' ')}` : ''}; thrown: ${thrown.sort().join(' ')}`)
}
console.log(`${same} of ${same + different} answers and ${equalFiles} files are the same`)
process.exitCode = different ? 1 : 0
