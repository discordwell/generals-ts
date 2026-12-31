/**
 * Holds the port's INI reader against the C++ of Electronic Arts and against that of the reference, field by field and bit by bit.
 *
 *   node judge/ini.ts <folder of Electronic Arts' source> <folder of GeneralsX> [files] [numbers] [seed] [--rust]
 *
 * It compiles INI.cpp of both, writes many small files with invented names and all kinds of mistakes in them, and lets all three read them.
 * Then it does the same with single numbers, where sscanf, strtof and the port have to give the same float. With --rust the reader of the Rust engine (rust/ini) gets the same files and numbers and has to say the same.
 */
import { spawn, execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { INI, INIException, INIFile, MultiIniFieldParse, theTypeTable, type FieldParse, type INIFieldParseProc } from '../src/engine/ini.ts'
import { GameClientRandomVariable } from '../src/engine/randomvalue.ts'
import type { Ref } from '../src/engine/ref.ts'
import { INILoadType } from '../src/engine/enums.ts'
import { G } from '../src/engine/globals.ts'
import { standIn } from './stand-in.ts'

const withRust = process.argv.includes('--rust')
const [ea, reference, fileCount = '60000', numberCount = '1500000', seed = '1'] = process.argv.slice(2).filter(word => word !== '--rust')
if (!ea || !reference) throw new Error("usage: node judge/ini.ts <folder of Electronic Arts' source> <folder of GeneralsX> [files] [numbers] [seed]")
const eaEngine = join(ea, 'GeneralsMD/Code/GameEngine')
const core = join(reference, 'Core/GameEngine')

let state = Number(seed)
function next(below: number): number {
  state ^= state << 13
  state ^= state >>> 17
  state ^= state << 5
  return (state >>> 0) % below
}
const one = <T>(list: readonly T[]): T => list[next(list.length)]!
const many = (below: number, make: () => string): string => Array.from({ length: next(below) }, make).join('')

// ---- the table of fields, for both languages

const flagNames = Array.from({ length: 40 }, (_, i) => `Flag${i}`)
const lookup = [{ name: 'Near', value: 7 }, { name: 'Far', value: -300000 }, { name: 'near', value: 8 }]
/** Token, parse function, its data in the C++ and here, field, and what stands in the file. */
const fields: [string, string, string, unknown, string, () => string][] = [
  ['Byte', 'parseUnsignedByte', 'NULL', null, 'm_byte', () => small(260)],
  ['Short', 'parseShort', 'NULL', null, 'm_short', () => small(32800)],
  ['UnsignedShort', 'parseUnsignedShort', 'NULL', null, 'm_unsignedShort', () => small(65600)],
  ['Int', 'parseInt', 'NULL', null, 'm_int', () => whole()],
  ['UnsignedInt', 'parseUnsignedInt', 'NULL', null, 'm_unsignedInt', () => whole()],
  ['Real', 'parseReal', 'NULL', null, 'm_real', () => real()],
  ['Positive', 'parsePositiveNonZeroReal', 'NULL', null, 'm_positive', () => real()],
  ['Angle', 'parseAngleReal', 'NULL', null, 'm_angle', () => real()],
  ['AngularVelocity', 'parseAngularVelocityReal', 'NULL', null, 'm_angularVelocity', () => real()],
  ['Bool', 'parseBool', 'NULL', null, 'm_bool', () => yes()],
  ['Bit0', 'parseBitInInt32', '1', 1, 'm_bitInInt', () => yes()],
  ['Bit31', 'parseBitInInt32', '0x80000000u', 0x80000000, 'm_bitInInt', () => yes()],
  ['String', 'parseAsciiString', 'NULL', null, 'm_string', () => text()],
  ['Quoted', 'parseQuotedAsciiString', 'NULL', null, 'm_quoted', () => {
    const string = text()
    if (/^"([ \t=]|$)/.test(string)) only |= 1 // The original adds to a string that nobody set.
    return string
  }],
  ['Strings', 'parseAsciiStringVector', 'NULL', null, 'm_strings', () => words()],
  ['Append', 'parseAsciiStringVectorAppend', 'NULL', null, 'm_append', () => words()],
  ['Sciences', 'parseScienceVector', 'NULL', null, 'm_sciences', () => words() + one(['', '', ' none', ' None More'])],
  ['Label', 'parseAndTranslateLabel', 'NULL', null, 'm_label', () => word()],
  ['Image', 'parseMappedImage', 'NULL', null, 'm_image', () => word()],
  ['Anim', 'parseAnim2DTemplate', 'NULL', null, 'm_anim', () => word()],
  ['Percent', 'parsePercentToReal', 'NULL', null, 'm_percent', () => real() + one(['%', '%', ' %', '%%', ''])],
  ['Bits8', 'parseBitString8', 'flagNames', [...flagNames, null], 'm_bits8', () => {
    const names = flags(next(20) ? 9 : 10) // Flag8 is one too many.
    if (names.trim() === '' || /[+-]/.test(names)) only |= 1 // The original adds to a number that nobody set.
    return names
  }],
  ['Bits32', 'parseBitString32', 'flagNames', [...flagNames, null], 'm_bits32', () => flags(41)],
  ['RGB', 'parseRGBColor', 'NULL', null, 'm_rgb', () => tagged(['R', 'G', 'B'], () => small(256))],
  ['RGBA', 'parseRGBAColorInt', 'NULL', null, 'm_rgba', () => tagged(['R', 'G', 'B', 'A'].slice(0, 3 + next(2)), () => small(256))],
  ['Color', 'parseColorInt', 'NULL', null, 'm_color', () => tagged(['R', 'G', 'B', 'A'].slice(0, 3 + next(2)), () => small(256))],
  ['Coord3', 'parseCoord3D', 'NULL', null, 'm_coord3', () => tagged(['X', 'Y', 'Z'], real)],
  ['Coord2', 'parseCoord2D', 'NULL', null, 'm_coord2', () => tagged(['X', 'Y'], real)],
  ['ICoord2', 'parseICoord2D', 'NULL', null, 'm_icoord2', () => tagged(['X', 'Y'], whole)],
  ['DynamicSound', 'parseDynamicAudioEventRTS', 'NULL', null, 'm_dynamicSound', () => one([word(), word(), 'NoSound', 'nosound'])],
  ['Sound', 'parseAudioEventRTS', 'NULL', null, 'm_sound', () => one([word(), word(), 'NoSound'])],
  ['Thing', 'parseThingTemplate', 'NULL', null, 'm_thing', () => one([word(), 'NONE'])],
  ['Armor', 'parseArmorTemplate', 'NULL', null, 'm_armor', () => one([word(), 'None'])],
  ['Weapon', 'parseWeaponTemplate', 'NULL', null, 'm_weapon', () => one([word(), 'None'])],
  ['FX', 'parseFXList', 'NULL', null, 'm_fx', () => one([word(), 'None'])],
  ['Particles', 'parseParticleSystemTemplate', 'NULL', null, 'm_particles', () => one([word(), 'None'])],
  ['DamageFX', 'parseDamageFX', 'NULL', null, 'm_damageFX', () => one([word(), 'none'])],
  ['OCL', 'parseObjectCreationList', 'NULL', null, 'm_ocl', () => one([word(), 'None'])],
  ['Upgrade', 'parseUpgradeTemplate', 'NULL', null, 'm_upgrade', () => one([word(), 'None'])],
  ['Power', 'parseSpecialPowerTemplate', 'NULL', null, 'm_power', () => one([word(), 'None'])],
  ['Science', 'parseScience', 'NULL', null, 'm_science', () => word()],
  ['Index', 'parseIndexList', 'flagNames', [...flagNames, null], 'm_index', () => flag(41)],
  ['ByteIndex', 'parseByteSizedIndexList', 'flagNames', [...flagNames, null], 'm_byteIndex', () => flag(41)],
  ['Lookup', 'parseLookupList', 'lookup', lookup, 'm_lookup', () => one(['Near', 'near', 'NEAR', 'far', 'FAR', 'Far', 'Farther'])],
  ['Random', 'parseGameClientRandomVariable', 'NULL', null, 'm_random', () => `${real()} ${real()} ${one(['', '', 'uniform', 'CONSTANT', 'High_Bias', 'GAUSSIAN', 'none'])}`],
  ['DurationReal', 'parseDurationReal', 'NULL', null, 'm_durationReal', () => real()],
  ['Duration', 'parseDurationUnsignedInt', 'NULL', null, 'm_duration', () => whole()],
  ['DurationShort', 'parseDurationUnsignedShort', 'NULL', null, 'm_durationShort', () => whole()],
  ['Velocity', 'parseVelocityReal', 'NULL', null, 'm_velocity', () => real()],
  ['Acceleration', 'parseAccelerationReal', 'NULL', null, 'm_acceleration', () => real()],
  ['Sounds', 'parseSoundsList', 'NULL', null, 'm_sounds', () => words(one([',', ', ', ' ']))],
]

// ---- what stands in the files. A mistake ends the reading of a file, so they are rare.

/** 1: Electronic Arts' code cannot tell, as it is compiled here; mostly since Microsoft's sscanf takes the text otherwise. 2: the reference has another rule. */
let only = 0
const mistake = (): boolean => next(60) === 0
function digits(n: number): string {
  let s = ''
  while (s.length < n) s += next(10)
  return s
}
const sign = (): string => one(['', '', '', '', '-', '+'])
const small = (n: number): string => (mistake() ? one(['12.75', '7up', '-1', '-32768', '-32769', '65536', 'x', '-', '+-1', '']) : one(['', '', '+']) + next(n))
function whole(): string {
  if (mistake()) return one(['', '.5', '-', '+', '--5', '1e3', '0x10', '%5', '2147483647', '-2147483648'])
  if (next(20)) return sign() + digits(1 + next(9))
  only |= 2
  return sign() + (1 + next(9)) + digits(9 + next(8))
}
function real(): string {
  if (mistake()) {
    const broken = one(['', '.', '-', '+', '-.', 'e5', '--1', '+-1', '-+1', '1.5f', '1,5', '1.2.3', 'one', '.e1', '1e', '1e+', '1.5ex', 'inf', '-Infinity', 'nan', 'NAN(1)', '0x1p3', '-0x.8'])
    if (/^(1e|1e\+|1.5ex|.*inf.*|nan.*|.?0x.*)$/i.test(broken)) only |= 1
    return broken
  }
  return number()
}
function number(): string {
  const s = sign()
  switch (next(8)) {
    case 0: case 1: return s + next(2000)
    case 2: case 3: return `${s}${next(1000)}.${digits(1 + next(4))}`
    case 4: return `${s}.${digits(1 + next(9))}`
    case 5: return `${s}${digits(next(12) + 1)}.${digits(next(30))}`
    case 6: return `${s}${digits(1 + next(3))}${one(['', '.', `.${digits(5)}`])}${one(['e', 'E'])}${one(['', '-', '+'])}${next(48)}`
    default: return s + halfway()
  }
}
const F32 = new Float32Array(1)
const U32 = new Uint32Array(F32.buffer)
/** A number that lies exactly between two floats, and one that lies a little beside it: a double cannot tell some of these apart. */
function halfway(): string {
  U32[0] = next(9) ? next(0x7f800000) : one([0, 1, 0x7fffff, 0x800000, 0x7f7fffff])
  const low = F32[0]!
  U32[0]!++
  const middle = Number.isFinite(F32[0]!) ? (low + F32[0]!) / 2 : 3.4028235677973366e38
  let top = 0
  while (!Number.isInteger(middle * 2 ** top)) top++
  // middle = n / 2 to the power of top = n * 5 to the power of top / 10 to the power of top
  let n = BigInt(middle * 2 ** top) * 5n ** BigInt(top)
  let point = top
  if (next(3)) {
    const more = next(12)
    n = n * 10n ** BigInt(more) + BigInt(next(3) - 1)
    point += more
  }
  const s = n.toString().padStart(point + 1, '0')
  return point === 0 ? s : `${s.slice(0, -point)}.${s.slice(-point)}`
}
const letter = (): string => 'abkQZ_08\xe4'[next(9)]!
const word = (): string => (mistake() ? one(['', 'x', 'xNone', ':', '"']) : letter() + many(6, letter))
const words = (between = ' '): string => Array.from({ length: next(4) }, word).join(between)
const text = (): string =>
  next(3) ? word() : `"${one(['', '', ' '])}${Array.from({ length: next(4) }, () => (next(3) ? word() : letter())).join(one([' ', ' ', '  ', '=', '\t']))}${one(['"', '"', '"', '" more', ' "', '', '"; note'])}`
const yes = (): string => (mistake() ? one(['', 'true', '1', 'yess']) : one(['Yes', 'No', 'YES', 'no', 'yes']))
const flag = (n: number): string => (mistake() ? one(['', 'Flag', 'none', '+Flag1']) : one(['Flag', 'FLAG', 'flag']) + next(n))
function flags(n: number): string {
  const [before, after] = one([['', ''], ['+', '-'], ['-', '+']] as const)
  return Array.from({ length: 1 + next(4) }, () => (mistake() ? one(['', '+', '-', 'None']) : one([before, before, after])) + flag(n - 1)).join(' ')
}
const tagged = (names: string[], make: () => string): string =>
  names.map(n => (mistake() ? one(['', 'X', n + n]) : one([n, n, n.toLowerCase()])) + one([':', ':', ': ', ' ']) + make()).join(one([' ', ' ', '  ', '\t']))
const list = (names: readonly string[]): string =>
  Array.from({ length: 1 + next(5) }, () => (mistake() ? one(['', '+', 'Flag1', '+Flag1']) : one([() => one(['ALL', 'All']), () => 'none', () => '+' + one(names), () => '-' + one(names), () => '-' + one(names)])())).join(' ')

const source = (path: string): string => readFileSync(path, 'latin1').replaceAll('\r', '')
const strings = (code: string, start: RegExp): string[] => {
  const part = start.exec(code)
  if (!part) throw new Error(`not found: ${start}`)
  return [...code.slice(part.index + part[0].length).split('};')[0]!.matchAll(/"([^"]*)"/g)].map(m => m[1]!)
}
const eaINI = source(join(eaEngine, 'Source/Common/INI/INI.cpp'))
const damageNames = strings(source(join(eaEngine, 'Source/GameLogic/System/Damage.cpp')), /DamageTypeFlags::s_bitNameList\[\] = \n\{/)
const veterancyNames = strings(source(join(eaEngine, 'Source/Common/System/GameCommon.cpp')), /TheVeterancyNames\[\] = \n\{/)
const deathNames = strings(source(join(eaEngine, 'Include/GameLogic/Damage.h')), /TheDeathNames\[\] = \n\{/)
fields.push(
  ['Veterancy', 'parseVeterancyLevelFlags', 'NULL', null, 'm_veterancy', () => list(veterancyNames)],
  ['DamageTypes', 'parseDamageTypeFlags', 'NULL', null, 'm_damageTypes', () => list(damageNames)],
  ['DeathTypes', 'parseDeathTypeFlags', 'NULL', null, 'm_deathTypes', () => list(deathNames)],
)

const blocks = (code: string): (readonly [token: string, parse: string])[] => [...code.slice(code.indexOf('theTypeTable[]')).split('};')[0]!.matchAll(/"(\w+)",\s*([\w:]+)/g)].map(m => [m[1]!, m[2]!] as const)
/** The blocks that the test reads itself. Of the others only the name of their function is compared. */
const own = ['Armor', 'Weapon', 'Science', 'Rank', 'Road']
const others = blocks(eaINI).filter(([token]) => !own.includes(token) && token !== 'WebpageURL')

const eol = (): string => one(['\n', '\n', '\r\n', ' \n', '; note = 3\n', ' ;\n', '\t; a\0b\n'])
const blank = (): string => (next(6) ? '' : one(['\n', '  \n', '; only a note\n', '\r\n', ';\n']))
const line = (token: string, value: string): string => blank() + one(['', '  ', '\t']) + token + one([' = ', ' = ', '=', ' ', '\t=\t', ' == ']) + value + eol()
const end = (): string => blank() + one(['End', 'END', '  end', 'End ; note', 'End = 1']) + one(['\n', '\n', '\n', '\r\n', ''])

function file(): string {
  let s = blank()
  for (let blocks = 1 + next(2); blocks > 0; blocks--) {
    if (next(12) === 0) s += line(one(others)[0], '')
    if (next(30) === 0) s += `${line('Road', '')}End\n`
    if (next(5) === 0) {
      s += 'Weapon Small\n'
      for (let i = next(5); i > 0; i--) s += one([() => line('Load', real()), () => line('SecondWheel', small(100)), () => line(word(), word())])()
    } else {
      s += one(['Armor', 'Armor Big', 'Armor = Big', '  Armor'])
      if (next(100) === 0) s += '\0'
      s += eol()
      for (let i = next(9); i > 0; i--) {
        const [token, , , , , make] = one(fields)
        s += line(token, make() + (next(9) ? '' : one([' more', ' ', '\t7', '\x01', '=']) ))
        if (next(12) === 0) s += line('Axle', '') + line('Load', real()) + line(one(['Load', 'Load', 'SecondWheel', 'Load ']), small(9)) + end()
      }
    }
    if (next(80) === 0) s += line(one(['Speed', 'real', 'Real:', '__proto__', 'toString']), '1')
    if (next(100) === 0) s += `${'Int = 5'.padEnd(1015 + next(16))}Real = 3${eol()}` // The next line may begin inside the word.
    if (next(50)) s += end()
  }
  if (next(200) === 0) s += one(['Horse\n', 'armor\n', '__proto__\n', 'constructor\n', 'Science\n', 'Rank\n', 'Armor\nInt = x', 'Armor\nInt = x'])
  return s
}

// ---- the port's side

type Sound = { name: string; infos: number; setEventName(name: string): void }
const sound = (): Sound => ({ name: '', infos: 0, setEventName(name) { this.name = name } })
class Axle {
  m_load = 0
  m_wheels = [0, 0, 0]
}
class DamageBits {
  bits = damageNames.map(() => false)
  clear(): void { this.bits.fill(false) }
  set(i: number): void { this.bits[i] = true }
}
class Wagon {
  m_byte = 0xa5; m_short = -2; m_unsignedShort = 0xfffe; m_int = -3; m_unsignedInt = 4; m_real = 0.5; m_positive = 0.5; m_angle = 0.5; m_angularVelocity = 0.5
  m_bool = false; m_bitInInt = 0x80000001; m_string = ''; m_quoted = ''; m_strings = ['kept']; m_append = ['kept']; m_sciences: number[] = []; m_label = ''
  m_image = null; m_anim = null; m_percent = 0.5; m_bits8 = 0x41; m_bits32 = 0x80000100; m_rgb = { red: 0, green: 0, blue: 0 }; m_rgba = { red: 0, green: 0, blue: 0, alpha: 0 }; m_color = 0
  m_coord3 = { x: 0, y: 0, z: 0 }; m_coord2 = { x: 0, y: 0 }; m_icoord2 = { x: 0, y: 0 }; m_dynamicSound: { m_event: Sound } | null = null; m_sound = sound()
  m_thing = null; m_armor = null; m_weapon = null; m_fx = null; m_particles = null; m_damageFX = null; m_ocl = null; m_upgrade = null; m_power = null; m_science = 0
  m_index = 9; m_byteIndex = 0; m_lookup = 9; m_random = new GameClientRandomVariable()
  m_durationReal = 0; m_duration = 0; m_durationShort = 0; m_velocity = 0; m_acceleration = 0; m_veterancy = 0; m_sounds: string[] = []; m_damageTypes = new DamageBits(); m_deathTypes = 0
  m_front = new Axle(); m_rear = new Axle(); m_other = ''
}
let wagon = new Wagon()
const axleTable: FieldParse<Axle>[] = [['Load', INI.parseReal, null, 'm_load'], ['SecondWheel', INI.parseInt, null, 'm_wheels.1'], [null, null, null, 0]]
const parseAxle: INIFieldParseProc = (ini, _instance, store: Ref<Axle>) => ini.initFromINI(store.value, axleTable)
const parseOther: INIFieldParseProc = (ini, instance, store: Ref<string>, userData: string) => {
  if (instance !== wagon) throw new Error('another instance')
  store.value += `${userData}=${ini.getNextToken()};`
}
const wagonTable: FieldParse<Wagon>[] = [
  ...fields.map(([token, parse, , userData, field]) => [token, INI[parse as 'parseInt'], userData, field] as FieldParse<Wagon>), ['Axle', parseAxle, null, 'm_rear'], ['Int', INI.parseReal, null, 'm_real'], [null, null, null, 0]]
const otherTable: FieldParse<Wagon>[] = [['Load', INI.parseReal, null, 'm_real'], [null, parseOther, null, 'm_other']]
theTypeTable.Armor = ini => ini.initFromINI(wagon, wagonTable)
theTypeTable.Weapon = ini => {
  const p = new MultiIniFieldParse()
  p.add(axleTable, 'm_front')
  p.add(otherTable)
  ini.initFromINIMulti(wagon, p)
}
theTypeTable.Science = ini => ini.initFromINIMultiProc(wagon, p => { for (let i = 0; i < 17; i++) p.add(axleTable) })
theTypeTable.Rank = ini => ini.initFromINI(null, axleTable)
theTypeTable.Road = ini => ini.initFromINI(wagon, null)
let called = ''
for (const [token, parse] of others) theTypeTable[token] = () => void (called += parse)

const find = (name: string): string | null => (name[0] === 'x' ? null : name)
Object.assign(G, {
  TheGameText: { fetch: (label: string) => (label[0] === 'x' ? '' : `text of ${label}`) },
  TheMappedImageCollection: { findImageByName: find }, TheAnim2DCollection: { findTemplate: find }, TheAudio: { getInfoForAudioEvent: (e: Sound) => { e.infos++ } }, TheThingFactory: { findTemplate: find },
  TheArmorStore: { findArmorTemplate: find }, TheWeaponStore: { findWeaponTemplate: find }, TheFXListStore: { findFXList: find }, TheParticleSystemManager: { findTemplate: find },
  TheDamageFXStore: { findDamageFX: find }, TheObjectCreationListStore: { findObjectCreationList: find }, TheUpgradeCenter: { findUpgrade: find }, TheSpecialPowerStore: { findSpecialPowerTemplate: find },
  TheScienceStore: { friend_lookupScience: (name: string) => { if (name[0] === 'x') throw new Error('no such science'); return name.length * 256 + name.charCodeAt(0) } },
  DynamicAudioEventRTS: class { m_event = sound(); destroy(): void {} }, DamageTypeFlags: { s_bitNameList: [...damageNames, null] }, TheDeathNames: [...deathNames, null], TheVeterancyNames: [...veterancyNames, null],
} satisfies Partial<Record<keyof typeof G, unknown>>)

const bytes = Buffer.alloc(8)
/** An unsigned number, a signed one and floats. What the type cannot hold is printed as it is, and then nothing is the same as it. */
const hex = (n: number): string => (n === n >>> 0 ? n.toString(16) : `not unsigned: ${n}`)
const int = (n: number): string => (n === (n | 0) ? hex(n >>> 0) : `not an Int: ${n}`)
const f = (...reals: number[]): string => reals.map(r => (Object.is(r, Math.fround(r)) ? (bytes.writeFloatLE(r), hex(bytes.readUInt32LE())) : `not rounded: ${r}`)).join(' ')
const s = (v: string | null): string => `'${v ?? 'null'}'`
const all = (v: string[]): string => [hex(v.length), ...v.map(s)].join(' ')
const heard = (v: Sound): string => `${s(v.name)} ${hex(v.infos)}`
const damageBits = (v: DamageBits): string => v.bits.map(Number).join('')
function dump(w: Wagon): string {
  return [
    hex(w.m_byte), hex(w.m_short === (w.m_short << 16) >> 16 ? w.m_short & 0xffff : -1), hex(w.m_unsignedShort), int(w.m_int), hex(w.m_unsignedInt), f(w.m_real, w.m_positive, w.m_angle, w.m_angularVelocity), hex(+w.m_bool), hex(w.m_bitInInt), s(w.m_string),
    s(w.m_quoted), all(w.m_strings), all(w.m_append), [w.m_sciences.length, ...w.m_sciences].map(hex).join(' '), s(w.m_label), s(w.m_image), s(w.m_anim), f(w.m_percent), hex(w.m_bits8), hex(w.m_bits32),
    f(w.m_rgb.red, w.m_rgb.green, w.m_rgb.blue), hex(w.m_rgba.red), hex(w.m_rgba.green), hex(w.m_rgba.blue), hex(w.m_rgba.alpha), int(w.m_color), f(w.m_coord3.x, w.m_coord3.y, w.m_coord3.z, w.m_coord2.x, w.m_coord2.y),
    int(w.m_icoord2.x), int(w.m_icoord2.y), w.m_dynamicSound ? heard(w.m_dynamicSound.m_event) : s(null), heard(w.m_sound), s(w.m_thing), s(w.m_armor), s(w.m_weapon), s(w.m_fx), s(w.m_particles), s(w.m_damageFX),
    s(w.m_ocl), s(w.m_upgrade), s(w.m_power), int(w.m_science), int(w.m_index), hex(w.m_byteIndex), int(w.m_lookup), f(w.m_random.m_low, w.m_random.m_high), int(w.m_random.m_type), f(w.m_durationReal), hex(w.m_duration),
    hex(w.m_durationShort), f(w.m_velocity, w.m_acceleration), hex(w.m_veterancy), all(w.m_sounds), damageBits(w.m_damageTypes), hex(w.m_deathTypes), f(w.m_front.m_load), int(w.m_front.m_wheels[1]!), f(w.m_rear.m_load),
    int(w.m_rear.m_wheels[1]!), s(w.m_other), s(called), '',
  ].join(' ')
}

// ---- both sides of the C++

const copies = 'build/ini'
rmSync(copies, { recursive: true, force: true })
/** Electronic Arts' code uses the variable of a loop after the loop, and turns pointers into numbers of 32 bits, as Visual C++ 6 took it. */
const patches: [string, string][] = [
  ['for (const FieldParse* parse = parseTable; parse->token; ++parse)', 'const FieldParse* parse = parseTable; for (; parse->token; ++parse)'],
  ['void* userData = 0;', 'const void* userData = 0;'],
  ['(UnsignedInt)userData', '(UnsignedInt)(uintptr_t)userData'],
]
function build(side: 'ea' | 'reference'): Promise<string> {
  const folder = join(copies, side)
  const write = (name: string, text: string): void => {
    mkdirSync(dirname(join(folder, name)), { recursive: true })
    writeFileSync(join(folder, name), text, 'latin1')
  }
  const engine = (name: string): string => (side === 'ea' ? eaEngine : /INIException|BitFlags/.test(name) ? join(reference!, 'GeneralsMD/Code/GameEngine') : core)
  const header = (name: string): string => source(join(engine(name), 'Include', name))
  let code = side === 'ea' ? eaINI : source(join(core, 'Source/Common/INI/INI.cpp'))
  const real = ['Common/INI.h', 'Common/INIException.h', 'Common/GameCommon.h', 'Common/Errors.h', 'Common/BitFlags.h', 'GameLogic/Damage.h', 'GameClient/Color.h', ...(side === 'ea' ? [] : ['Common/SimulationValue.h'])]
  for (const text of [code, ...real.map(header)]) for (const [, name] of text.matchAll(/^#include (?:"|<(?=Utility))(.+?)[">]/gm)) write(name!, '')
  for (const name of real) write(name, header(name).replace('enum ScienceType;', 'enum ScienceType : int;').replaceAll('1UL', '1U')) // An unsigned long had 32 bits.
  if (side === 'ea') {
    for (const [from, to] of patches) {
      if (code.split(from).length !== 2) throw new Error(`INI.cpp is another one: ${from}`)
      code = code.replace(from, to)
    }
  }
  write('INI.cpp', `#include "Common/Errors.h"\n${code}`)
  const pointer = side === 'ea' ? 'const char *' : 'const char *const '
  const names = (list: string[]): string => `{${list.map(n => `"${n}", `).join('')}NULL};\n`
  write('names.inc', `template <> ${pointer}DamageTypeFlags::s_bitNameList[] = ${names(damageNames)}${pointer}TheVeterancyNames[] = ${names(veterancyNames)}`)
  write('flags.inc', flagNames.map(n => `"${n}",\n`).join(''))
  write('fields.inc', fields.map(([token, parse, userData, , field]) => `F("${token}", ${parse}, ${userData}, ${field})\n`).join(''))
  write('blocks.inc', blocks(code).filter(([token]) => !own.includes(token)).map(([, parse]) => `BLOCK(${parse})\n`).join(''))
  const program = join(folder, 'ini')
  return new Promise((resolve, reject) => {
    const flags = ['-std=c++20', '-O1', '-w', '-ffp-contract=off', ...(side === 'ea' ? [] : ['-DREFERENCE']), '-I', folder, 'tools/original/ini.cpp', '-o', program]
    spawn('clang++', flags, { stdio: 'inherit' }).on('exit', status => (status === 0 ? resolve(program) : reject(new Error(`${side} does not compile`))))
  })
}
const sides = ['ea', 'reference'] as const
const programs = await Promise.all(sides.map(build))
const run = (program: string, args: string[], input: Buffer): Buffer => execFileSync(program, args, { input, maxBuffer: 2 ** 31, stdio: ['pipe', 'pipe', 'ignore'] })
function pieces(output: Buffer): string[] {
  const list: string[] = []
  for (let at = 0; at < output.length; ) {
    const size = output.readUInt32LE(at)
    list.push(output.toString('latin1', at + 4, at + 4 + size))
    at += 4 + size
  }
  return list
}

// ---- files

const files = Array.from({ length: Number(fileCount) }, () => {
  only = 0
  const text = file()
  return { text, only }
})
const inFolder = ['b.ini', 'A.ini', 'a.ini', 'sub/c.ini', '_z.ini', 'Z.ini', 'Sub\\B.ini', 'sub/A.ini', 'c/z.ini', '[.ini']
const packed = Buffer.concat(files.flatMap(({ text }) => [Buffer.from(new Uint32Array([text.length]).buffer), Buffer.from(text, 'latin1')]))
const [fromEA, fromReference] = programs.map(program => pieces(run(program, ['files', ...inFolder], packed))) as [string[], string[]]

const rust = (what: string, input: Buffer): Buffer => execFileSync('rust/x', ['run', 'judge-files', what], { input, maxBuffer: 2 ** 31, stdio: ['pipe', 'pipe', 'inherit'] })
const piece = (text: string): Buffer => Buffer.concat([Buffer.from(new Uint32Array([text.length]).buffer), Buffer.from(text, 'latin1')])
const fromRust = withRust ? pieces(rust('wagon', Buffer.concat([piece(others.map(([token, parse]) => `${token} ${parse}`).join('\n')), packed]))) : null

const opened: string[] = []
G.TheFileSystem = standIn<typeof G.TheFileSystem>({
  openFile(name) {
    const filename = name!
    if (filename[0] !== '#') opened.push(filename)
    return { readEntireAndClose: () => (filename[0] === '#' ? Buffer.from(files[Number(filename.slice(1))]!.text, 'latin1') : new Uint8Array()) }
  },
  getFileListInDirectory(directory, _searchName, list) {
    const names = new Map(inFolder.toReversed().map(name => [name.toLowerCase(), name]))
    list.push(...[...names.keys()].sort().map(name => directory + names.get(name)))
  },
})
const wrong = (what: string, port: unknown, original: unknown): never => {
  console.log(`${what}\nport:     ${port}\noriginal: ${original}`)
  process.exit(1)
}
const ini = new INI()
const ends = new Map<string, number>()
const compared = [0, 0]
files.forEach(({ text, only }, i) => {
  wagon = new Wagon()
  called = ''
  let sum = 0
  const xferUser = (data: Uint8Array, size: number): void => {
    sum = (Math.imul(sum, 31) + size) | 0
    for (let k = 0; k < size; k++) sum = (Math.imul(sum, 31) + data[k]!) | 0
  }
  let last = 'read'
  let first = 'read'
  let unknownField = false // The reference goes on after one.
  try {
    ini.load(`#${i}`, INILoadType.INI_LOAD_OVERWRITE, { xferUser })
  } catch (e) {
    last = first = 'thrown'
    if (e instanceof INIException) last = `INIException ${e.message}`
    // The reference keeps the message of the innermost one.
    for (let cause: unknown = e; cause instanceof Error; cause = cause.cause) if (cause instanceof INIException) first = `INIException ${cause.message}`
    let cause = e
    while (cause instanceof Error && cause.cause) cause = cause.cause
    const reason = (cause as Error).message.split(':')[0]!
    unknownField = (cause as Error).message.includes('Unknown field')
    ends.set(reason, (ends.get(reason) ?? 0) + 1)
  }
  if (INIFile.s_xfer !== null) wrong('s_xfer', 'still set', 'null')
  const rest = `|${sum >>> 0} ${ini.getLineNum()} ${ini.getFilename()}|`
  const [ofEA, ofReference] = [fromEA[i]!, fromReference[i]!]
  const compare = [!(only & 1), !(only & 2) && !unknownField]
  compared[0]! += +compare[0]!
  compared[1]! += +compare[1]!
  if (compare[0] && last + rest + dump(wagon) !== ofEA) wrong(`file ${i}, Electronic Arts\n${text}`, last + rest + dump(wagon), ofEA)
  // Where a coordinate, a list of sciences or a number that is not above 0 ends the reading, a part of it is in the field already. In Rust a field gets its value when it is right.
  const begun = /field '(Coord3|I?Coord2|Positive|Sciences)'/.test(first)
  if (fromRust && (begun ? !fromRust[i]!.startsWith(last + rest) : last + rest + dump(wagon) !== fromRust[i])) wrong(`file ${i}, Rust\n${text}`, last + rest + dump(wagon), fromRust[i])
  // It counts the bits for the kinds of death from 0 and not from -1.
  const deaths = wagon.m_deathTypes
  wagon.m_deathTypes = ((deaths << 1) | (deaths >>> 31)) >>> 0
  if (compare[1] && first + rest + dump(wagon) !== ofReference) wrong(`file ${i}, reference\n${text}`, first + rest + dump(wagon), ofReference)
})
ini.loadDirectory('some\\folder', true, INILoadType.INI_LOAD_OVERWRITE, null)
for (const list of [fromEA, fromReference]) if (opened.map(name => `${name}\n`).join('') !== list.at(-1)) wrong('order of the files in a folder', opened, list.at(-1))
console.log(`${files.length} files: the same as Electronic Arts' INI.cpp in ${compared[0]}, as the reference's in ${compared[1]}${fromRust ? `, as the Rust engine's in all ${fromRust.length}` : ''}. What ended them otherwise than well:`, Object.fromEntries(ends))

// ---- numbers

const numbers = Array.from({ length: Number(numberCount) }, number)
const results = programs.map(program => {
  const output = run(program, ['numbers'], Buffer.from(numbers.join('\n')))
  return new Uint32Array(output.buffer.slice(output.byteOffset, output.byteOffset + output.length))
})
if (withRust) {
  const output = rust('numbers', Buffer.from(numbers.join('\n')))
  const bits = new Uint32Array(output.buffer.slice(output.byteOffset, output.byteOffset + output.length))
  numbers.forEach((text, i) => {
    F32[0] = INI.scanReal(text)
    if (U32[0] !== bits[i]) wrong(`${text}, Rust`, hex(U32[0]!), hex(bits[i]!))
  })
  console.log(`${numbers.length} numbers: the Rust engine gives the same floats`)
}
let twice = 0
numbers.forEach((text, i) => {
  F32[0] = INI.scanReal(text)
  const port = U32[0]!
  if (results.some(r => r[3 * i] !== port || r[3 * i + 1] !== port || r[3 * i + 2] !== port)) wrong(text, hex(port), results.map(r => `${hex(r[3 * i]!)} ${hex(r[3 * i + 1]!)} ${hex(r[3 * i + 2]!)}`))
  F32[0] = Number(text)
  if (U32[0] !== port) twice++
})
console.log(`${numbers.length} numbers: sscanf, strtof, scanReal of both and the port give the same float. ${twice} of them come out wrong when they are rounded to a double first.`)
