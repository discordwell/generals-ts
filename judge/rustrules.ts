/**
 * Holds the rules that the engine in Rust reads from the player's INI files against those of this one: every field of every template by its name, and the tables of tokens.
 *
 *   node judge/rustrules.ts <folder of Zero Hour, with Generals in ZH_Generals>
 *   node judge/rustrules.ts --generals <folder of Generals>
 *   --repaired      with what Optimized repairs in the files (filerepairs.ts, filerepairs.rs)
 *   --balance FILE  and with a balance set over them (docs/balance.md), which both engines do line by line. Here it is taken back afterwards, and all has to be as it was
 *
 * Things come with the data of all their modules, and each token that a module knows here has to be known there.
 * It goes on with what each map.ini changes, one map after the other as in one evening: overrides, what they leave behind, and what is there again after a game.
 * Then a module, PhysicsBehavior, with 1000 states by chance: what this engine saves the Rust engine loads and saves again, byte for byte, with the same checksum and the same sum for the judge.
 *
 * rust/judge-files writes down what the crate `rules` has. A new kind of template there gets a line in src/templates.rs and one in `ours` below. It also says how long this engine takes for all of its INI files.
 */
import { execFileSync } from 'node:child_process'
import { closeSync, createReadStream, mkdtempSync, openSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import {
  type AISideInfo, AudioEventRTS, type BitFlags, Coord3D, CrateTemplate, type FieldParse, G, GlobalDataFile, HeadlessGameEngine, INI, INILoadType, KEYNAME, mountFolder, MultiIniFieldParse, type NameKeyType, type Overridable, PhysicsBehavior, PhysicsBehaviorModuleData, playGenerals, PlayerTemplate, setStringInRegistry, SpecialPowerTemplate, TerrainRoadType, ThingTemplate, UpgradeTemplate, Version, WeaponBonusSet, WeaponTemplate,
  XferDeepCRC, XferDisk, XferSave,
} from '../src/engine/all.ts'
import { applyChanges } from '../src/engine/changes.ts'
import { repairFiles } from '../src/engine/filerepairs.ts'
import { compile } from '../src/packs/compile.ts'
import { REPAIRS } from '../src/engine/prorules.ts'
import { nodeFolder } from './disk.ts'
import { XferJudge } from './dump.ts'

const { values: { generals, repaired, balance }, positionals: [folder] } = parseArgs({ allowPositionals: true, options: { generals: { type: 'boolean', default: false }, repaired: { type: 'boolean', default: false }, balance: { type: 'string' } } })
if (!folder) throw new Error('usage: node judge/rustrules.ts [--generals] <folder of the game>')
if (generals) playGenerals()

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
if (!generals) {
  mountFolder('ZH_Generals', nodeFolder(resolve(folder, 'ZH_Generals')))
  setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
}
WeaponTemplate.prototype.postProcessLoad = () => {} // It looks up what other files have, and forgets the names.
G.TheVersion = new Version()
G.TheVersion.setVersion(1, generals ? 8 : 4, 0, 0, '', '', '', '')
G.TheGameEngine = new HeadlessGameEngine()
G.TheGameEngine.init_int_char(2, ['port', '-headless'])
console.log(`TypeScript: ${filesRead} INI files with all of their templates in ${reading.toFixed(0)} ms`)

// ---- what this engine has

type Template = Record<string, unknown>
const ours = new Map<string, Map<string, Template>>()
/** A thing that a mod defines twice has modules of the same tag. */
const nth = (name: string, n: number): string => (n === 1 ? name : `${name} (${n})`)
const put = (kind: string, name: string, template: unknown): void => {
  if (!ours.has(kind)) ours.set(kind, new Map())
  let n = 1
  while (ours.get(kind)!.has(nth(name, n))) n++
  ours.get(kind)!.set(nth(name, n), template as Template)
}
/** The last override of each. What a later map changes must not reach what stands here, so it is a copy. */
function putAll(before: string): void {
  const last = <T extends Overridable>(it: T): T => it.getFinalOverride()
  const copy = (it: object): object => Object.assign(Object.create(Object.getPrototypeOf(it) as object) as object, structuredCloneOf(it))
  for (const it of G.TheScienceStore!.m_sciences) put('ScienceInfo', before + KEYNAME(it.m_science), copy(last(it)))
  for (const it of G.TheWeaponStore!.m_weaponTemplateVector) put('WeaponTemplate', before + it.m_name, copy(it))
  for (const [key, it] of G.TheLocomotorStore!.m_locomotorTemplates) put('LocomotorTemplate', before + KEYNAME(key), copy(last(it)))
  for (const [key, it] of G.TheArmorStore!.m_armorTemplates) put('ArmorTemplate', before + KEYNAME(key), copy(it))
  for (let it = G.TheUpgradeCenter!.firstUpgradeTemplate(); it; it = it.friend_getNext()) put('UpgradeTemplate', before + it.m_name, copy(it))
  for (const it of G.TheSpecialPowerStore!.m_specialPowerTemplates) put('SpecialPowerTemplate', before + it.m_name, copy(last(it)))
  for (const [key, it] of G.TheDamageFXStore!.m_dfxmap) put('DamageFX', before + KEYNAME(key), { m_dfx: it.m_dfx.map(levels => levels.map(dfx => ({ ...dfx }))) })
  for (const [key, it] of G.TheObjectCreationListStore!.m_ocls) put('ObjectCreationList', before + KEYNAME(key), { m_name: KEYNAME(key), m_nuggets: [...it.m_nuggets] })
  for (const it of G.ThePlayerTemplateStore!.m_playerTemplates) put('PlayerTemplate', before + it.getName(), { ...copy(it), m_money: it.m_money.countMoney() })
  for (const it of G.TheCrateSystem!.m_crateTemplateVector) put('CrateTemplate', before + it!.m_name, copy(last(it!)))
  G.TheRankInfoStore!.m_rankInfos.forEach((it, i) => put('RankInfo', `${before}${i + 1}`, copy(last(it!))))
  for (let it = G.TheControlBar!.m_commandButtons; it; it = it.m_next) put('CommandButton', before + it.m_name, copy(last(it)))
  for (let it = G.TheControlBar!.m_commandSets; it; it = it.m_next) put('CommandSet', before + it.m_name, copy(last(it)))
  for (let it = G.TheTerrainRoads!.m_bridgeList; it; it = it.m_next) put('TerrainRoadType', before + it.m_name, { ...copy(it), m_next: null })
  put('MultiplayerSettings', `${before}all`, copy(G.TheMultiplayerSettings!))
  put('TAiData', `${before}all`, { ...copy(G.TheAI!.getAiData()!), m_sideInfo: listed(G.TheAI!.getAiData()!.m_sideInfo).sort(bySide).map(skills), m_sideBuildLists: listed(G.TheAI!.getAiData()!.m_sideBuildLists).sort(bySide).map(it => ({ ...it, m_buildList: listed(it.m_buildList) })) })
  put('GlobalData', `${before}all`, { ...copy(G.TheWritableGlobalData!), m_defaultStartingCash: G.TheWritableGlobalData!.m_defaultStartingCash.countMoney() })
}
/** What hangs together by m_next or m_nextBuildList */
function listed<T extends { m_next?: T | null; m_nextBuildList?: T | null }>(first: T | null): T[] {
  const all: T[] = []
  for (let it: T | null | undefined = first; it; it = it.m_next ?? it.m_nextBuildList) all.push(it)
  return all
}
const bySide = (a: { m_side: string }, b: { m_side: string }): number => (a.m_side < b.m_side ? -1 : 1)
const skills = (it: AISideInfo): object => ({ ...it, m_skillSets: [it.m_skillSet1, it.m_skillSet2, it.m_skillSet3, it.m_skillSet4, it.m_skillSet5].map(set => ({ m_skills: set.m_skills.slice(0, set.m_numSkills) })) })
/** Things and the data of their modules, of a map only those that it has changed. */
function putThings(before: string, isAll = before === ''): void {
  for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) {
    const last = it.getFinalOverride()
    if (!isAll && !last.m_isOverride) continue
    // What a set changes is the thing itself, and it is taken back.
    put('ThingTemplate', before + it.getName(), Object.assign(Object.create(null) as object, last, structuredCloneOf(last), { m_behaviorModuleInfo: { m_info: last.m_behaviorModuleInfo.m_info.map(nugget => ({ ...nugget })) } }))
    for (const { m_moduleTag, second } of [...last.m_behaviorModuleInfo.m_info, ...last.m_clientUpdateModuleInfo.m_info]) {
      put(second.constructor.name.replace(/^ModuleData$/, 'BehaviorModuleData'), `${before}${it.getName()} ${m_moduleTag}`, structuredCloneOf(second))
    }
  }
}
/** Lists and the bonuses of a weapon anew, and the rest as it is. */
const structuredCloneOf = (it: object): object => Object.fromEntries(Object.entries(it).map(([field, value]: [string, unknown]) =>
  [field, Array.isArray(value) ? [...(value as unknown[])] : value instanceof WeaponBonusSet ? { m_bonus: value.m_bonus.map(bonus => [...bonus.m_field]) } : value instanceof AudioEventRTS ? { m_eventName: value.m_eventName }
    : value instanceof Map ? new Map([...(value as Map<unknown, unknown>)].map(([key, it]) => [key, Array.isArray(it) ? [...(it as unknown[])] : it])) : value]))
/** Whatever stands under a key in its store and does not know its name */
const names = new Map<unknown, string>()
function learnNames(): void {
  for (const all of [G.TheFXListStore!.m_fxmap, G.TheObjectCreationListStore!.m_ocls, G.TheArmorStore!.m_armorTemplates, G.TheDamageFXStore!.m_dfxmap]) for (const [key, it] of all as Map<NameKeyType, unknown>) names.set(it, KEYNAME(key))
}
/** The data of each class of modules, of which nothing is said yet: no thing of the game may have it, and a mod's things do. */
for (const [key, it] of G.TheModuleFactory!.m_moduleTemplateMap) {
  const name = KEYNAME(key), data = it.m_createDataProc!(null)!
  if (name[0] !== '1') put(data.constructor.name.replace(/^ModuleData$/, 'BehaviorModuleData'), `begins ${name.slice(1)}`, structuredCloneOf(data))
}
// Before the maps, some of which write over what the files say
const { list, mistakes } = balance === undefined ? { list: '', mistakes: [] } : compile(readFileSync(balance, 'utf8'))
if (repaired) repairFiles(REPAIRS)
putAll('')
putThings('')
const maps: string[] = []
G.TheFileSystem!.getFileListInDirectory('Maps\\', 'map.ini', maps, true)
for (const map of maps) {
  new INI().load(map, INILoadType.INI_LOAD_CREATE_OVERRIDES, null)
  putAll(`${map} `)
  putThings(`${map} `)
  G.TheSubsystemList!.resetAll()
}
putAll('after all maps ')
learnNames()
if (balance !== undefined) {
  if (list === '') throw new Error(`${balance} changes nothing. ${mistakes.map(({ line, text }) => `${line}: ${text}`).join('; ')}`)
  applyChanges(list)
  learnNames()
  putAll('with the set ')
  putThings('with the set ', true)
  applyChanges('')
  putAll('without the set ')
  putThings('without the set ', true)
}
/** What only one of the two engines has: numbers of its own, names that this one forgets when it has the picture, and things that it looks up later. */
const own = new Set(['m_this', 'class', 'data', 'm_moduleData', 'm_indexInLogic', 'm_isProjectile', 'm_deckHeight', 'm_templates', 'm_containerTemplate', 'm_projectileTmpl', 'm_laserTmpl', 'm_stepsPerFrame', 'm_steps', 'm_projectileStreamTmpl', 'm_fireOCLs', 'm_projectileDetonationOCLs', 'm_selectedPortraitImageName', 'm_buttonImageName'])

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
    if (text[at] === '(') return at++, list(')')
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
        if (colon < 0) throw new Error(`cannot read ${text.slice(0, 200)} ... ${text.slice(-200)}`)
        const field = text.slice(at, colon).replace('r#', '')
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

const nameOf = (it: Template): unknown => it.m_eventName ?? it.m_name ?? it.m_nameString ?? (it.m_event as Template | undefined)?.m_eventName
/** Where the two differ first, or nothing. */
function difference(theirs: Value, our: unknown, path: string): string {
  const no = (): string => `${path}: TypeScript ${typeof our === 'object' && our ? `${our.constructor.name} ${String(nameOf(our as Template))}` : String(our)}, Rust ${JSON.stringify(theirs)}`
  if (theirs instanceof Text) {
    if (theirs.text.startsWith('bits ')) {
      const bits = theirs.text.slice(5)
      return [...bits].every((bit, i) => (our as BitFlags).test(bits.length - 1 - i) === (bit === '1')) ? '' : no()
    }
    let text = our
    if (typeof our === 'number') text = our > 0 ? KEYNAME(our) : ''
    else if (our === null) text = ''
    else if (typeof our === 'object') text = names.get(our) ?? nameOf(our as Template)
    return text === theirs.text ? '' : no()
  }
  if (Array.isArray(theirs)) {
    if (typeof our !== 'object' || our === null) return no()
    let list = our instanceof Map ? (Array.isArray(theirs[0]) ? [...our] : [...our.values()]) : Array.isArray(our) ? (our as unknown[]) : (Object.values(our) as unknown[])
    if (!(our instanceof Map) && list.length === 1 && Array.isArray(list[0])) list = list[0] // A class around an array
    if (list.length !== theirs.length) return no()
    return theirs.map((it, i) => difference(it, list[i], `${path}[${i}]`)).find(Boolean) ?? ''
  }
  if (theirs === null) return our === null || our === undefined ? '' : no()
  if (typeof theirs === 'boolean') return our === theirs ? '' : no()
  if (typeof theirs === 'object') {
    if (typeof our !== 'object' || our === null) return no()
    return Object.entries(theirs).filter(([field]) => !own.has(field)).map(([field, it]) => {
      if (field === 'base') return difference(it, our, path)
      return field in our ? difference(it, (our as Template)[field], path ? `${path}.${field}` : field) : `${path}.${field} is not in the TypeScript`
    }).find(Boolean) ?? ''
  }
  // A number with a point in it is a float, written as shortly as a float can be.
  const number = Number(theirs)
  return Object.is(our, /[.e]/.test(theirs) ? Math.fround(number) : number) ? '' : no()
}

// A mod with hundreds of things and maps of its own has more lines than one string can hold.
const written = join(mkdtempSync(join(tmpdir(), 'rules-')), 'rust'), into = openSync(written, 'w')
execFileSync('rust/x', ['run', 'judge-files', repaired ? 'repaired' : 'rules', folder, ...(generals ? ['--generals'] : []), ...(list === '' ? [] : [`list=${list}`])], { stdio: ['ignore', into, 'inherit'] })
closeSync(into)
const ofTables: [string, string, string][] = []
const tally = new Map<string, { all: number; same: number; fields: number }>()
const wrong: string[] = []
/** Only a few of each kind */
const told = new Map<string, number>()
const seen = new Map<string, number>()
for await (const line of createInterface({ input: createReadStream(written), crlfDelay: Infinity })) {
  const [kind, called, text] = line.split('\t') as [string, string, string]
  if (kind === 'table') {
    ofTables.push([kind, called, text])
    continue
  }
  // The Rust engine knows the modules of Zero Hour in both games.
  if (generals && called.startsWith('begins ') && !ours.get(kind)?.has(called)) continue
  const count = tally.get(kind) ?? { all: 0, same: 0, fields: 0 }
  tally.set(kind, count)
  count.all++
  const time = (seen.get(`${kind} ${called}`) ?? 0) + 1, name = nth(called, time)
  seen.set(`${kind} ${called}`, time)
  const theirs = parse(text)
  count.fields += Object.keys(theirs as object).length
  const our = ours.get(kind)?.get(name)
  const how = our ? difference(theirs, our, '') : 'not in the TypeScript'
  if (how) {
    const n = told.get(kind) ?? 0
    told.set(kind, n + 1)
    if (n < 3) wrong.push(`${kind} ${name}: ${how}`)
  }
  if (!how) count.same++
  ours.get(kind)?.delete(name)
}
rmSync(dirname(written), { recursive: true })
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
/** The name of a field says little where a function reads into the whole. */
const byToken: Record<string, readonly FieldParse[]> = {
  ThingTemplate: ThingTemplate.s_objectFieldParseTable as readonly FieldParse[], UpgradeTemplate: UpgradeTemplate.m_upgradeFieldParseTable as readonly FieldParse[], SpecialPowerTemplate: SpecialPowerTemplate.getFieldParse() as readonly FieldParse[],
  PlayerTemplate: PlayerTemplate.getFieldParse() as readonly FieldParse[], CrateTemplate: CrateTemplate.TheCrateTemplateFieldParseTable as readonly FieldParse[], TerrainRoadType: TerrainRoadType.m_terrainBridgeFieldParseTable as readonly FieldParse[],
  CommandButton: G.TheControlBar!.m_commandButtons!.getFieldParse() as readonly FieldParse[], CommandSet: G.TheControlBar!.m_commandSets!.friend_getFieldParse() as readonly FieldParse[],
}
for (const [name, table] of Object.entries(byToken)) {
  const theirs = new Set(ofTables.filter(([, of]) => of === name).map(([, , row]) => row.split(' ')[0]))
  for (const [token] of table) if (token !== null && !theirs.has(token)) wrong.push(`table of ${name}: ${token} is not in Rust`)
  console.log(`table of ${name}: ${theirs.size} tokens`)
}
/** Draw modules are read over there. */
const ofModules = [...G.TheModuleFactory!.m_moduleTemplateMap].map(([key, it]) => [KEYNAME(key), it.m_createDataProc!(null)!] as const).filter(([name]) => name[0] !== '1').flatMap(([name, data]) => {
  const all = new MultiIniFieldParse()
  ;(data.constructor as unknown as { buildFieldParse(p: MultiIniFieldParse): void }).buildFieldParse(all)
  return Array.from({ length: all.getCount() }, (_, i) => all.getNthFieldParse(i)!).flat().flatMap(([token]) => (token === null ? [] : [`${name[0]} ${name.slice(1)} ${token}`]))
})
const unknown = execFileSync('rust/x', ['run', 'judge-files', 'tokens'], { input: ofModules.join('\n'), encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'] }).trimEnd()
if (unknown) wrong.push(...unknown.split('\n').map(line => `not a token in Rust: ${line}`))
console.log(`modules: ${ofModules.length} tokens`)
for (const [name, table] of Object.entries(tables)) {
  const theirs = new Set(ofTables.filter(([, of]) => of === name).map(([, , row]) => row.split(' ').slice(0, 2).join(' ')))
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
  const m_wake = random(2 ** 30) * 4 // The lowest two bits are the phase, which here belongs to the class.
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

console.log(wrong.slice(0, 100).join('\n'))
process.exitCode = wrong.length > 0 ? 1 : 0
