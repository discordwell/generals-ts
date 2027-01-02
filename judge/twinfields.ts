/**
 * What of a twin is another than it should be. The client of the engine in TypeScript asks its objects, and with ?rust they are twins that are told by Rust what they have (src/rust/twins.ts): a field that nobody tells stays as it was made, and a
 * window, the pointer or the picture is wrong without a word. By the rules Original a battle is the same in both engines for minutes. So it is played in both, and each number, word and set of bits of each object, its modules and its player is
 * held against the same one of the other engine.
 *
 *   node tools/touches.ts read /tmp/facts.json && FAST=1 rust/x wasm web && node judge/twinfields.ts <folder of Zero Hour, with Generals in ZH_Generals> --facts /tmp/facts.json --start "skirmish US=1;M=07maps/...;S=..." [--at 1800,5400,9000] [--all]
 *
 * --zoo: with one of everything that can be built for each player, and orders for all of them (judge/zoo.ts), and then it goes on also when the two battles are no longer the same: whoever is there in both with the same number is compared. Of a field
 * that moves with a battle some are others then. One that is another in all rows, or stands in the twin as it was made, is one that nobody tells.
 *
 * It names the fields that the client reads, by what tools/touches.ts has found in the text of the program, as long as the two battles are the same: in which frame they part it says too. --all: also the others, which only the logic reads.
 */
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { G, GlobalDataFile, HeadlessGameEngine, mountFolder, type Object as Thing, RandomValue, setStringInRegistry, Version } from '../src/engine/all.ts'
import { rustLogic } from '../tools/rust/node-logic.ts'
import { nodeFolder } from './disk.ts'
import { mountMaps } from './maps.ts'
import { start } from './start.ts'
import { openZoo } from './zoo.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  start: { type: 'string', default: '' }, at: { type: 'string', default: '1800,5400,9000' }, facts: { type: 'string', default: '' }, all: { type: 'boolean', default: false }, zoo: { type: 'boolean', default: false },
} })
const game = resolve(positionals[0] ?? (() => { throw new Error('usage: node judge/twinfields.ts <folder of Zero Hour> --facts FILE --start "skirmish ..."') })())

// ---- what the client reads

interface Facts { classes: { name: string; fields: string[] }[]; fields: string[]; functions: { name: string; file: string; calls: number[]; reads: number[]; writes: number[] }[] }
const facts = JSON.parse(readFileSync(values.facts, 'utf8')) as Facts, fieldsOf = new Map(facts.classes.map(({ name, fields }) => [name, new Set(fields)]))
const CLIENT = /^(w3d|controlbar|drawable|ingameui|actionmanager|\w*xlat|\w*translator|radar\.|eva\.|hotkey|\w*clientupdate|laserupdate|particlesys|score|diplomacy|generalsexppoints|framepacer|audiomanager|gameaudio|statsexporter)/
/** So far a question of the client is followed through the functions that it calls, as long as they change nothing. */
const DEEP = 4
const readBy = new Map<string, string>()
function follow(number: number, who: string, deep: number): void {
  const it = facts.functions[number]!
  for (const field of it.reads) if (!readBy.has(facts.fields[field]!)) readBy.set(facts.fields[field]!, who)
  if (deep < DEEP) for (const next of it.calls) if (facts.functions[next]!.writes.length === 0) follow(next, who, deep + 1)
}
for (const [number, { file, name }] of facts.functions.entries()) if (CLIENT.test(file)) follow(number, `${name} ${file}`, 0)

// ---- what there is

type Snapshot = Map<string, { what: string; fields: Map<string, unknown> }>
const classOf = new Map<string, string | null>()
/** The class that has this field, as tools/touches.ts calls it. */
function placeOf(it: object, field: string): string {
  const key = `${it.constructor.name}.${field}`
  if (!classOf.has(key)) {
    let found: string | null = null
    for (let at = Object.getPrototypeOf(it) as object | null; at && !found; at = Object.getPrototypeOf(at) as object | null) if (fieldsOf.get(at.constructor.name)?.has(field)) found = `${at.constructor.name}.${field}`
    classOf.set(key, found)
  }
  return classOf.get(key) ?? key
}
/** What can be compared: numbers, words, bits, places, and lists of these. Nothing for what points to somebody. */
function plain(value: unknown, deep = 0): unknown {
  if (value === null || ['number', 'boolean', 'string'].includes(typeof value)) return value
  if (typeof value !== 'object' || value === undefined || deep > 2) return undefined
  const { m_bits, Row, x, y, z } = value as { m_bits?: ArrayLike<number>; Row?: ArrayLike<number>; x?: number; y?: number; z?: number }
  if (m_bits) return Array.from(m_bits).join(' ')
  if (Row) return Array.from(Row)
  if (typeof x === 'number' && typeof y === 'number') return [x, y, z ?? 0]
  if (ArrayBuffer.isView(value)) return Array.from(value as unknown as ArrayLike<number>)
  const items = value instanceof Map ? [...value].flat() : value instanceof Set ? [...value] : Array.isArray(value) ? value : null
  if (items) {
    const all = items.map(it => plain(it, deep + 1))
    return all.includes(undefined) ? undefined : all
  }
  if (deep === 0 || Object.getPrototypeOf(value) !== Object.prototype && Object.keys(value).length > 6) return undefined
  const all = Object.values(value).map(it => plain(it, deep + 1))
  return all.includes(undefined) ? undefined : all
}
function look(snapshot: Snapshot, key: string, what: string, part: object | null | undefined): void {
  if (!part) return
  const fields = new Map<string, unknown>()
  for (const [name, value] of Object.entries(part)) {
    const it = plain(value)
    if (it !== undefined) fields.set(placeOf(part, name), it)
  }
  snapshot.set(key, { what, fields })
}
function all(): Snapshot {
  const snapshot: Snapshot = new Map()
  for (let thing: Thing | null = G.TheGameLogic!.getFirstObject(); thing; thing = thing.getNextObject()) {
    const id = thing.getID(), name = thing.getTemplate()!.getName(), ai = thing.getAIUpdateInterface()
    const parts: [string, object | null | undefined][] = [
      ['', thing], ['experience', thing.getExperienceTracker()], ['weapons', thing.m_weaponSet], ['locomotor', ai?.getCurLocomotor()], ['geometry', thing.getGeometryInfo()],
      ...thing.getBehaviorModules().map((module, at): [string, object] => [`module ${at}`, module]), ...(ai?.m_turretAI ?? []).map((turret, at): [string, object | null] => [`turret ${at}`, turret]),
      ...thing.m_weaponSet.m_weapons.map((weapon, at): [string, object | null] => [`weapon ${at}`, weapon]),
    ]
    for (const [part, it] of parts) look(snapshot, `${id} ${part}`, `${name} ${id}`, it)
  }
  for (let at = 0; at < G.ThePlayerList!.getPlayerCount(); at++) {
    const player = G.ThePlayerList!.getNthPlayer(at)!
    for (const [part, it] of Object.entries({ player, energy: player.getEnergy(), money: player.getMoney(), score: player.getScoreKeeper(), academy: player.getAcademyStats() })) look(snapshot, `player ${at} ${part}`, `player ${at}`, it)
  }
  return snapshot
}

// ---- the same battle twice

GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
mountFolder('', nodeFolder(game))
mountFolder('ZH_Generals', nodeFolder(join(game, 'ZH_Generals')))
mountMaps(join(import.meta.dirname, '../maps'))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
const engine = new HeadlessGameEngine()
G.TheGameEngine = engine
const rust = await rustLogic([game, join(game, 'ZH_Generals')], 1)
engine.init_int_char(2, ['port', '-headless'])
const logic = G.TheGameLogic!, frames = values.at.split(',').map(Number)
/** Who is there and where, in one line for each frame */
const places = (): string => {
  let all = ''
  for (let thing: Thing | null = logic.getFirstObject(); thing; thing = thing.getNextObject()) {
    const { x, y } = thing.getPosition()!
    all += `${thing.getTemplate()!.getName()} ${thing.getID()} ${x.toFixed(1)} ${y.toFixed(1)};`
  }
  return all
}
let traces: string[] = [], parted = 0
/** Chance in the frame in which the zoo is opened: each thing that is made takes some of it. */
let chance: Uint32Array | null = null
function zoo(isRust: boolean): (() => void)[] {
  const { theGameLogicSeed } = RandomValue
  if (chance) theGameLogicSeed.set(chance)
  else chance = theGameLogicSeed.slice()
  const [me, foe] = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, at) => G.ThePlayerList!.getNthPlayer(at)!).filter(player => player.isPlayableSide())
  const orders = openZoo(me!, foe!)
  if (isRust) rust.again()
  return orders
}
function play(isRust: boolean): Snapshot[] {
  engine.m_logicElsewhere = isRust ? rust : null
  start(values.start)
  const taken: Snapshot[] = []
  let orders: (() => void)[] = []
  do {
    if (values.zoo && orders.length === 0 && logic.getFrame() === 2) orders = zoo(isRust)
    if (logic.getFrame() >= 40 && logic.getFrame() % 6 === 0) orders.shift()?.()
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    ;(engine.m_logicElsewhere ?? logic).UPDATE()
    const frame = logic.getFrame(), now = places().split(';').sort().join(';')
    if (!isRust) traces[frame] = now
    else if (parted === 0 && traces[frame] !== undefined && traces[frame] !== now) {
      parted = frame
      const before = new Set(traces[frame].split(';')), after = new Set(now.split(';'))
      console.log(`The battles part in frame ${frame}: TypeScript has ${[...before].filter(it => !after.has(it)).slice(0, 4).join('; ')}, and Rust ${[...after].filter(it => !before.has(it)).slice(0, 4).join('; ')}`)
    }
    if (frames.includes(frame)) taken.push(all())
  } while (logic.getFrame() < Math.max(...frames) && logic.isInGame())
  logic.clearGameData(false)
  return taken
}
const there = play(false), here = play(true)

const isSame = (a: unknown, b: unknown): boolean => Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((it, at) => isSame(it, b[at])) : typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= 1e-3 * Math.max(1, Math.abs(a)) : a === b
const found = new Map<string, { wrong: number; of: number; example: string }>()
for (const [at, right] of there.entries()) {
  if (parted !== 0 && frames[at]! >= parted && !values.zoo) continue
  const twins = here[at] ?? new Map() as Snapshot, alone = [...right.keys()].filter(key => !twins.has(key)).length
  console.log(`frame ${frames[at]}: ${right.size} parts, ${alone} of them not in Rust`)
  for (const [key, { what, fields }] of right) {
    const twin = twins.get(key)
    if (twin?.what !== what) continue
    for (const [name, value] of fields) {
      const row = found.get(name) ?? { wrong: 0, of: 0, example: '' }, its = twin.fields.get(name)
      found.set(name, row)
      row.of++
      if (isSame(value, its)) continue
      if (row.wrong++ === 0) row.example = `${what} at ${frames[at]}: ${String(value).slice(0, 60)}, and the twin ${String(its).slice(0, 60)}`
    }
  }
}
const rows = [...found].filter(([name, { wrong }]) => wrong > 0 && (values.all || readBy.has(name))).sort(([, a], [, b]) => b.wrong - a.wrong)
for (const [name, { wrong, of, example }] of rows) console.log(`${String(wrong).padStart(6)} of ${String(of).padEnd(6)} ${name}  ${example}${readBy.has(name) ? `  | ${readBy.get(name)}` : ''}`)
console.log(`${rows.length} fields that the client reads are others in a twin`)
process.exit()
