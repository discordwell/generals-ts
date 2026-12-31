/**
 * Holds the rules that the engine in Rust reads from the player's INI files against those of this one: every field of every template by its name, and the tables of tokens.
 *
 *   node judge/rustrules.ts <folder of Zero Hour, with Generals in ZH_Generals>
 *
 * It goes on with what each map.ini changes, one map after the other as in one evening: overrides, what they leave behind, and what is there again after a game.
 * Then a module, PhysicsBehavior, with 1000 states by chance: what this engine saves the Rust engine loads and saves again, byte for byte, with the same checksum and the same sum for the judge.
 *
 * rust/judge-files writes down what the crate `rules` has. A new kind of template there gets a line in src/templates.rs and one in `ours` below. It also says how long this engine takes for all of its INI files.
 */
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import {
  Coord3D, type FieldParse, G, GlobalDataFile, HeadlessGameEngine, INI, INILoadType, KEYNAME, mountFolder, MultiIniFieldParse, type Overridable, PhysicsBehavior, PhysicsBehaviorModuleData, setStringInRegistry, Version, WeaponBonusSet, WeaponTemplate,
  XferDeepCRC, XferDisk, XferSave,
} from '../src/engine/all.ts'
import { nodeFolder } from './disk.ts'
import { XferJudge } from './dump.ts'

const folder = process.argv[2]
if (!folder) throw new Error('usage: node judge/rustrules.ts <folder of Zero Hour>')

let reading = 0
let filesRead = 0
const { load } = INI.prototype
INI.prototype.load = function (...words) {
  const start = performance.now()
  load.apply(this, words)
  reading += performance.now() - start
  filesRead++
}
GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
mountFolder('', nodeFolder(resolve(folder)))
mountFolder('ZH_Generals', nodeFolder(resolve(folder, 'ZH_Generals')))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
WeaponTemplate.prototype.postProcessLoad = () => {} // It looks up what other files have, and forgets the names.
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
G.TheGameEngine = new HeadlessGameEngine()
G.TheGameEngine.init_int_char(2, ['port', '-headless'])
console.log(`TypeScript: ${filesRead} INI files with all of their templates in ${reading.toFixed(0)} ms`)

// ---- what this engine has

type Template = Record<string, unknown>
const ours = new Map<string, Map<string, Template>>()
const put = (kind: string, name: string, template: unknown): void => {
  if (!ours.has(kind)) ours.set(kind, new Map())
  ours.get(kind)!.set(name, template as Template)
}
/** The last override of each. What a later map changes must not reach what stands here, so it is a copy. */
function putAll(before: string): void {
  const last = <T extends Overridable>(it: T): T => it.getFinalOverride()
  const copy = (it: object): object => Object.assign(Object.create(Object.getPrototypeOf(it) as object) as object, structuredCloneOf(it))
  for (const it of G.TheScienceStore!.m_sciences) put('ScienceInfo', before + KEYNAME(it.m_science), copy(last(it)))
  for (const it of G.TheWeaponStore!.m_weaponTemplateVector) put('WeaponTemplate', before + it.m_name, copy(it))
  for (const [key, it] of G.TheLocomotorStore!.m_locomotorTemplates) put('LocomotorTemplate', before + KEYNAME(key), copy(last(it)))
  for (const [key, it] of G.TheArmorStore!.m_armorTemplates) put('ArmorTemplate', before + KEYNAME(key), copy(it))
}
/** Lists and the bonuses of a weapon anew, and the rest as it is. */
const structuredCloneOf = (it: object): object => Object.fromEntries(Object.entries(it).map(([field, value]: [string, unknown]) =>
  [field, Array.isArray(value) ? [...(value as unknown[])] : value instanceof WeaponBonusSet ? { m_bonus: value.m_bonus.map(bonus => [...bonus.m_field]) } : value]))
putAll('')
/** Each block once: a template that begins as a copy of another one has the same data. */
const physics = new Set<unknown>()
const templates = []
for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) templates.push(it)
for (const it of templates.reverse()) {
  for (const { first, m_moduleTag, second } of it.m_behaviorModuleInfo.m_info) {
    if (first !== 'PhysicsBehavior' || physics.has(second)) continue
    physics.add(second)
    put('PhysicsBehaviorModuleData', `${it.getName()} ${m_moduleTag}`, second)
  }
}
const maps: string[] = []
G.TheFileSystem!.getFileListInDirectory('Maps\\', 'map.ini', maps, true)
for (const map of maps) {
  new INI().load(map, INILoadType.INI_LOAD_CREATE_OVERRIDES, null)
  putAll(`${map} `)
  G.TheSubsystemList!.resetAll()
}
putAll('after all maps ')
const names = new Map<unknown, string>([...G.TheFXListStore!.m_fxmap].map(([key, list]) => [list, KEYNAME(key)]))

// ---- what the Rust engine has, as its Debug writes it

type Value = string | boolean | null | Text | Value[] | { [field: string]: Value }
/** A string, unlike a number that is written the same. */
class Text {
  declare readonly text: string
  constructor(text: string) { this.text = text }
}
function parse(text: string): Value {
  let at = 0
  const blank = (): void => { while (text[at] === ' ' || text[at] === ',') at++ }
  const list = (end: string): Value[] => {
    const all: Value[] = []
    for (blank(); text[at] !== end; blank()) all.push(value())
    at++
    return all
  }
  const value = (): Value => {
    blank()
    if (text[at] === '[') return at++, list(']')
    if (text[at] === '"') {
      let end = at + 1
      while (text[end] !== '"') end += text[end] === '\\' ? 2 : 1
      const quoted = text.slice(at, end + 1).replace(/\\u\{(\w+)\}/g, (_, hex: string) => `\\u${hex.padStart(4, '0')}`).replaceAll("\\'", "'").replaceAll('\\0', '\\u0000')
      at = end + 1
      return new Text(JSON.parse(quoted) as string)
    }
    const word = /[^ ,()[\]{}"]+/y
    word.lastIndex = at
    const name = word.exec(text)![0]
    at += name.length
    if (text[at] === '(') return at++, list(')')[0]! // Some(x), or an enum with its number
    if (text.startsWith(' {', at)) {
      at += 2
      const fields: { [field: string]: Value } = {}
      for (blank(); text[at] !== '}'; blank()) {
        const colon = text.indexOf(':', at)
        const field = text.slice(at, colon)
        at = colon + 1
        fields[field] = value()
      }
      at++
      return fields
    }
    return name === 'true' ? true : name === 'false' ? false : name === 'None' ? null : name !== 'NaN' && /^[A-Z]/.test(name) ? {} : name // A class without fields has only its name.
  }
  return value()
}

/** Where the two differ first, or nothing. */
function difference(theirs: Value, our: unknown, path: string): string {
  const no = (): string => `${path}: TypeScript ${typeof our === 'object' && our ? our.constructor.name : String(our)}, Rust ${JSON.stringify(theirs)}`
  if (theirs instanceof Text) {
    let text = our
    if (typeof our === 'number') text = our > 0 ? KEYNAME(our) : ''
    else if (our === null) text = ''
    else if (typeof our === 'object') text = names.get(our) ?? (our as { m_eventName?: string }).m_eventName ?? (our as { m_name?: string }).m_name
    return text === theirs.text ? '' : no()
  }
  if (Array.isArray(theirs)) {
    if (typeof our !== 'object' || our === null) return no()
    let list = Array.isArray(our) ? (our as unknown[]) : (Object.values(our) as unknown[])
    if (list.length === 1 && Array.isArray(list[0])) list = list[0] // A class around an array
    if (list.length !== theirs.length) return no()
    return theirs.map((it, i) => difference(it, list[i], `${path}[${i}]`)).find(Boolean) ?? ''
  }
  if (theirs === null) return our === null || our === undefined ? '' : no()
  if (typeof theirs === 'boolean') return our === theirs ? '' : no()
  if (typeof theirs === 'object') {
    if (typeof our !== 'object' || our === null) return no()
    return Object.entries(theirs).map(([field, it]) => {
      if (field === 'base') return difference(it, our, path)
      return field in our ? difference(it, (our as Template)[field], path ? `${path}.${field}` : field) : `${path}.${field} is not in the TypeScript`
    }).find(Boolean) ?? ''
  }
  // A number with a point in it is a float, written as shortly as a float can be.
  const number = Number(theirs)
  return Object.is(our, /[.e]/.test(theirs) ? Math.fround(number) : number) ? '' : no()
}

const lines = execFileSync('rust/x', ['run', 'judge-files', 'rules', folder], { encoding: 'utf8', maxBuffer: 2 ** 30, stdio: ['ignore', 'pipe', 'inherit'] }).trimEnd().split('\n').map(line => line.split('\t') as [string, string, string])
const tally = new Map<string, { all: number; same: number; fields: number }>()
const wrong: string[] = []
for (const [kind, name, text] of lines) {
  if (kind === 'table') continue
  const count = tally.get(kind) ?? { all: 0, same: 0, fields: 0 }
  tally.set(kind, count)
  count.all++
  const theirs = parse(text)
  count.fields += Object.keys(theirs as object).length
  const our = ours.get(kind)!.get(name)
  const how = our ? difference(theirs, our, '') : 'not in the TypeScript'
  if (how) wrong.push(`${kind} ${name}: ${how}`)
  else count.same++
  ours.get(kind)!.delete(name)
}
for (const [kind, rest] of ours) for (const name of rest.keys()) wrong.push(`${kind} ${name}: not in Rust`)
for (const [kind, { all, same, fields }] of tally) console.log(`${kind}: ${same} of ${all} are the same, ${fields} fields`)

// ---- the tables

const tables: Record<string, readonly FieldParse[]> = {
  WeaponTemplate: WeaponTemplate.TheWeaponTemplateFieldParseTable,
  LocomotorTemplate: [...G.TheLocomotorStore!.m_locomotorTemplates.values()][0]!.getFieldParse() as readonly FieldParse[],
}
const p = new MultiIniFieldParse()
PhysicsBehaviorModuleData.buildFieldParse(p)
tables.PhysicsBehaviorModuleData = p.getNthFieldParse(p.getCount() - 1)!
for (const [name, table] of Object.entries(tables)) {
  const theirs = new Set(lines.filter(([kind, of]) => kind === 'table' && of === name).map(([, , row]) => row.split(' ').slice(0, 2).join(' ')))
  const size = theirs.size
  for (const [token, , , offset] of table) if (token !== null && !theirs.delete(`${token} ${offset === 0 ? '' : offset}`)) wrong.push(`table of ${name}: ${token} for ${offset} is not in Rust`)
  for (const row of theirs) wrong.push(`table of ${name}: only in Rust: ${row}`)
  console.log(`table of ${name}: ${size} tokens`)
}

// ---- a module that this engine saves and the other one loads

const random = (below: number): number => Math.floor(Math.random() * below)
const finite = (): number => Math.fround((Math.random() - 0.5) * 10 ** (random(12) - 5))
const real = (): number => (random(20) ? finite() : NaN)
/** Never NaN: the judge's dump in TypeScript has another one there than in a single number. */
const place = (): object => Object.assign(new Coord3D(), { x: finite(), y: finite(), z: finite() })
const states = Array.from({ length: 1000 }, (): Template => {
  const m_wake = random(2 ** 32)
  return Object.assign(Object.create(PhysicsBehavior.prototype) as Template, {
    m_sleepy: { friend_getPriority: () => m_wake }, m_nextCallFrameAndPhase: m_wake, m_yawRate: real(), m_rollRate: real(), m_pitchRate: real(), m_accel: place(), m_prevAccel: place(), m_vel: place(),
    m_turning: random(3) - 1, m_ignoreCollisionsWith: random(9000), m_flags: random(4096), m_mass: real(), m_currentOverlap: random(9000), m_previousOverlap: random(9000), m_motiveForceExpires: random(2 ** 32),
    m_extraBounciness: real(), m_extraFriction: real(), m_velMag: real(),
  })
})
/** The bytes, the checksum and the judge's sum. */
const ways = states.map(state => {
  const physics = state as unknown as PhysicsBehavior
  const save = new XferSave()
  save.open('one')
  physics.xfer(save)
  save.close()
  const crc = new XferDeepCRC(false)
  crc.open('')
  physics.xfer(crc)
  const judge = new XferJudge(() => {}, undefined)
  physics.xfer(judge)
  const sum = (judge as unknown as { sum: number }).sum
  return [Buffer.from(XferDisk.files.get('one')!), crc.getCRC(), sum].map(it => (typeof it === 'number' ? (it >>> 0).toString(16).padStart(8, '0') : it)) as [Buffer, string, string]
})
const back = execFileSync('rust/x', ['run', 'judge-files', 'saved'], { input: Buffer.concat(ways.map(way => way[0])), encoding: 'utf8', maxBuffer: 2 ** 30, stdio: ['pipe', 'pipe', 'inherit'] }).trimEnd().split('\n').map(line => line.split('\t'))
let loaded = 0
ways.forEach(([bytes, crc, sum], i) => {
  const [theirBytes, theirCRC, theirSum, text] = back[i] as [string, string, string, string]
  const fields = parse(text) as { [field: string]: Value }
  for (const left of ['m_prevPos', 'm_lastCollidee', 'm_originalAllowBounce']) delete fields[left] // Not saved.
  const how = theirBytes !== bytes.toString('hex') ? `saved as ${theirBytes}, here ${bytes.toString('hex')}` : theirCRC !== crc ? `checksum ${theirCRC}, here ${crc}` : theirSum !== sum ? `sum ${theirSum}, here ${sum}` : difference(fields, states[i], '')
  if (how) wrong.push(`PhysicsBehavior ${i}: ${how}`)
  else loaded++
})
console.log(`PhysicsBehavior, saved here and loaded and saved again in Rust: ${loaded} of ${states.length} are the same, ${ways[0]![0].length} bytes each`)

console.log(wrong.slice(0, 40).join('\n'))
process.exitCode = wrong.length > 0 ? 1 : 0
