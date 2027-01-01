/**
 * Does everybody find his way? On each map one player sends a tank, a light vehicle and a soldier from his base to each other start, each supply source and each tech building: as groups, with one click each. Who is there, after how long, who
 * stands still somewhere else, and is that the same in both engines?
 *
 *   node judge/travel.ts <folder of Zero Hour, with Generals in ZH_Generals> [--maps "NAME,NAME"] [--part 1/4] [--jobs 4] [--engines rust,ts] [--seconds 300] [--from 1] [--original] [--generals] [--ours maps] [--all] [--to PATTERN]
 *
 * --keep FOLDER: each game of Rust, for `rust/x run line look FILE object=NUMBER`, which says what a unit does; the numbers of the units stand in what this prints.
 *
 * For Rust: `FAST=1 rust/x wasm web` before it. --from: the start from which they go. --all also names those who stand elsewhere in both engines. --to: only to goals with such names, as in '434$'. --log NUMBER: each second of the unit with this number in the list.
 */
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { fileURLToPath } from 'node:url'
import * as Engine from '../src/engine/all.ts'
import type { RustLogic } from '../src/rust/logic.ts'
import { kindsOf } from '../tools/many.ts'
import { rustLogic } from '../tools/rust/node-logic.ts'
import { nodeFolder } from './disk.ts'
import { mountMaps } from './maps.ts'
import { start } from './start.ts'

const { Coord3D, G, GameMessage, GameMessage_Type, GlobalDataFile, HeadlessGameEngine, KindOfType, mountFolder, playGenerals, Region3D, setStringInRegistry, Version } = Engine
const OPTIONS = {
  maps: { type: 'string', default: '' }, part: { type: 'string', default: '1/1' }, jobs: { type: 'string', default: '4' }, engines: { type: 'string', default: 'rust,ts' }, seconds: { type: 'string', default: '300' }, from: { type: 'string', default: '1' },
  original: { type: 'boolean', default: false }, generals: { type: 'boolean', default: false }, ours: { type: 'string' }, all: { type: 'boolean', default: false }, log: { type: 'string' }, keep: { type: 'string' }, to: { type: 'string' }, here: { type: 'boolean', default: false },
} as const
const { values, positionals: [game] } = parseArgs({ allowPositionals: true, options: OPTIONS })
if (!game) throw new Error('usage: node judge/travel.ts <folder of Zero Hour> [--maps NAME,NAME]')

const jobs = Number(values.jobs)
if (!values.here && jobs > 1) {
  const words = process.argv.slice(2).filter((word, at, all) => !/^--(jobs|part)/.test(word) && !/^--(jobs|part)$/.test(all[at - 1] ?? ''))
  const ends = await Promise.all(Array.from({ length: jobs }, (_, at) => new Promise<number | null>(done => {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), ...words, '--here', '--part', `${at + 1}/${jobs}`], { stdio: 'inherit' })
    child.on('close', done)
  })))
  process.exit(ends.every(end => end === 0) ? 0 : 1)
}

const zeroHour = resolve(game), generals = join(zeroHour, 'ZH_Generals')
GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
if (values.generals) {
  mountFolder('', nodeFolder(generals))
  playGenerals()
} else {
  mountFolder('', nodeFolder(zeroHour))
  mountFolder('ZH_Generals', nodeFolder(generals))
  setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
}
if (values.ours) mountMaps(values.ours)
G.TheVersion = new Version()
G.TheVersion.setVersion(1, values.generals ? 8 : 4, 0, 0, '', '', '', '')
const engine = new HeadlessGameEngine(), engines = values.engines.split(',')
G.TheGameEngine = engine
const rust: RustLogic | null = engines.includes('rust') ? await rustLogic(values.generals ? [generals] : [zeroHour, generals], 1) : null
engine.m_logicElsewhere = rust
engine.init_int_char(2, ['port', '-headless'])

const wanted = new Set(values.maps.toLowerCase().split(',').filter(Boolean)), [part, parts] = values.part.split('/').map(Number) as [number, number]
const maps = [...G.TheMapCache!].filter(([, about]) => about.m_isMultiplayer).map(([path, about]) => ({ name: path.split('\\').at(-2)!, players: about.m_numPlayers })).sort((a, b) => (a.name < b.name ? -1 : 1))
  .filter(({ name }) => !wanted.size || wanted.has(name.toLowerCase())).filter((_, number) => number % parts === part - 1)

interface Traveller { id: number; kind: string; to: string; goalX: number; goalY: number; near: number; x: number; y: number; stoodSince: number; there: number; died: boolean }
const frame = (): void => {
  G.TheGameClient!.updateHeadless()
  G.TheMessageStream!.propagateMessages()
  ;(engine.m_logicElsewhere ?? G.TheGameLogic!).UPDATE()
}
const send = (type: Engine.GameMessage_Type, give: (msg: Engine.GameMessage) => void): void => {
  const msg = new GameMessage(type)
  msg.friend_setPlayerIndex(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
  give(msg)
  G.TheCommandList!.appendMessage(msg)
}

function play(map: string, seconds: number): { all: Traveller[]; took: number } {
  if (G.TheGameLogic!.isInGame()) G.TheGameLogic!.clearGameData(false)
  start(`skirmish ${values.generals ? '' : 'US=1;'}M=07maps/${map};MC=0;MS=0;SD=7;C=100;${values.generals ? '' : 'SR=0;SC=10000;O=N;'}S=HA,1,0,TT,0,2,${Number(values.from) - 1},-1,1:X:X:X:X:X:X:X:${values.original ? '' : 'R1:'};`)
  do frame()
  while (!G.TheGameLogic!.isInGame() || G.TheGameLogic!.getFrame() < 5)

  const terrain = G.TheTerrainLogic!, pathfinder = G.TheAI!.pathfinder()!, me = G.ThePlayerList!.getLocalPlayer()!, kinds = kindsOf(Engine)
  const middleOf = (is: (template: Engine.ThingTemplate) => boolean): Engine.ThingTemplate => {
    const some = kinds.filter(is).sort((a, b) => a.friend_getBuildCost() - b.friend_getBuildCost())
    return some[some.length >> 1]!
  }
  const isVehicle = (it: Engine.ThingTemplate): boolean => it.isKindOf(KindOfType.KINDOF_VEHICLE) && !it.isKindOf(KindOfType.KINDOF_TRANSPORT)
  const three = [middleOf(it => isVehicle(it) && it.getCrusherLevel() > 1), middleOf(it => isVehicle(it) && it.getCrusherLevel() === 0), middleOf(it => it.isKindOf(KindOfType.KINDOF_INFANTRY))]
  const goals: { name: string; x: number; y: number; near: number }[] = []
  for (let way = terrain.getFirstWaypoint(); way; way = way.getNext()) {
    const found = /^Player_(\d+)_Start$/i.exec(way.getName())
    if (found && found[1] !== values.from) goals.push({ name: `start ${found[1]}`, x: way.getLocation()!.x, y: way.getLocation()!.y, near: 100 })
  }
  for (let thing = G.TheGameLogic!.getFirstObject(); thing; thing = thing.getNextObject()) {
    const is = (kind: Engine.KindOfType): boolean => thing.isKindOf(kind)
    if (is(KindOfType.KINDOF_TECH_BUILDING) || is(KindOfType.KINDOF_SUPPLY_SOURCE)) {
      goals.push({ name: `${thing.getTemplate()!.getName()} ${thing.getID()}`, x: thing.getPosition()!.x, y: thing.getPosition()!.y, near: 100 + thing.getGeometryInfo().getBoundingCircleRadius() })
    }
  }
  goals.sort((a, b) => (a.name < b.name ? -1 : 1))
  if (values.to) goals.splice(0, goals.length, ...goals.filter(goal => new RegExp(values.to!).test(goal.name)))

  // Free places, the nearest to the start first, all in the zone in which most of them are.
  const home = terrain.getWaypointByName(`Player_${values.from}_Start`)!.getLocation()!, extent = new Region3D()
  terrain.getExtent(extent)
  const isFree = (i: number, j: number): boolean => {
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const cell = pathfinder.getCell(1, i + a, j + b)
      if (!cell || cell.getType() !== 0 || cell.getFlags() !== 0) return false
    }
    return true
  }
  const spots: { x: number; y: number; zone: number }[] = []
  for (let i = Math.floor(extent.lo.x / 10) + 4; i < extent.hi.x / 10 - 4; i += 4) for (let j = Math.floor(extent.lo.y / 10) + 4; j < extent.hi.y / 10 - 4; j += 4) {
    if (Math.hypot(i * 10 - home.x, j * 10 - home.y) < 900 && isFree(i, j)) spots.push({ x: i * 10 + 5, y: j * 10 + 5, zone: pathfinder.m_zoneManager.getEffectiveZone(1, false, pathfinder.getCell(1, i, j)!.getZone()) })
  }
  const zones = new Map<number, number>()
  for (const spot of spots) if (Math.hypot(spot.x - home.x, spot.y - home.y) < 400) zones.set(spot.zone, (zones.get(spot.zone) ?? 0) + 1)
  const zone = [...zones].sort((a, b) => b[1] - a[1])[0]?.[0]
  const places = spots.filter(spot => spot.zone === zone).sort((a, b) => Math.hypot(a.x - home.x, a.y - home.y) - Math.hypot(b.x - home.x, b.y - home.y))

  const all: Traveller[] = []
  for (const goal of goals) for (const template of three) {
    const spot = places.shift()
    if (!spot) break
    const thing = G.TheThingFactory!.newObject(template, me.getDefaultTeam())!
    thing.setPosition(new Coord3D(spot.x, spot.y, terrain.getGroundHeight(spot.x, spot.y)))
    all.push({ id: thing.getID(), kind: template.getName(), to: goal.name, goalX: goal.x, goalY: goal.y, near: goal.near, x: spot.x, y: spot.y, stoodSince: 0, there: -1, died: false })
  }
  if (engine.m_logicElsewhere) rust!.again()
  for (let i = 0; i < 30; i++) frame()
  const began = G.TheGameLogic!.getFrame(), clock = performance.now()
  for (const goal of goals) {
    const ids = all.filter(it => it.to === goal.name).map(it => it.id)
    if (ids.length === 0) continue
    send(GameMessage_Type.MSG_CREATE_SELECTED_GROUP, msg => {
      msg.appendBooleanArgument(true)
      for (const id of ids) msg.appendObjectIDArgument(id)
    })
    send(GameMessage_Type.MSG_DO_MOVETO, msg => msg.appendLocationArgument(new Coord3D(goal.x, goal.y, terrain.getGroundHeight(goal.x, goal.y))))
  }
  for (let second = 1; second <= seconds; second++) {
    for (let i = 0; i < 30; i++) frame()
    if (!G.TheGameLogic!.isInGame()) break
    let going = 0
    for (const [number, it] of all.entries()) {
      const thing = G.TheGameLogic!.findObjectByID(it.id)
      if (!thing || thing.isEffectivelyDead()) {
        it.died = true
        continue
      }
      const { x, y } = thing.getPosition()!
      if (Number(values.log ?? -1) === number) console.log(`  ${second} s: ${x.toFixed(1)}, ${y.toFixed(1)}, ${Math.hypot(x - it.goalX, y - it.goalY).toFixed(0)} from ${it.to}`)
      if (Math.hypot(x - it.x, y - it.y) > 8) [it.x, it.y, it.stoodSince] = [x, y, second]
      if (it.there < 0 && Math.hypot(x - it.goalX, y - it.goalY) < it.near) it.there = second
      if (second - it.stoodSince < 25) going++
    }
    if (going === 0) break
  }
  return { all, took: (performance.now() - clock) / Math.max(1, G.TheGameLogic!.getFrame() - began) }
}

for (const { name, players } of maps) {
  const said: string[] = [], results = new Map<string, ReturnType<typeof play>>()
  for (const which of engines) {
    engine.m_logicElsewhere = which === 'rust' ? rust : null
    try {
      results.set(which, play(name, Number(values.seconds)))
      if (which === 'rust' && values.keep) {
        mkdirSync(values.keep, { recursive: true })
        writeFileSync(join(values.keep, `${name}.game`), rust!.history())
      }
    } catch (error) {
      said.push(`  ${which} STOPPED: ${(error as Error).message.split('\n').slice(0, 6).join(' | ')}`)
    }
  }
  const end = (it: Traveller): number => Math.hypot(it.x - it.goalX, it.y - it.goalY), [first, second] = engines.map(which => results.get(which)?.all)
  first?.forEach((it, number) => {
    const other = second?.[number], isThere = end(it) < it.near
    const isSame = !other || (it.died === other.died && (isThere === end(other) < other.near) && (isThere || Math.abs(end(it) - end(other)) < 80))
    if ((isThere || it.died) && isSame || (isSame && !values.all && other)) return
    const say = (one: Traveller): string => (one.died ? 'dead' : end(one) < one.near ? `there after ${one.there} s` : `${Math.round(end(one))} away at ${Math.round(one.x)},${Math.round(one.y)}, since ${one.stoodSince} s`)
    said.push(`  ${number} ${it.kind} (object ${it.id}) to ${it.to} at ${Math.round(it.goalX)},${Math.round(it.goalY)}: ${say(it)}${other ? `; ${engines[1]}: ${say(other)}` : ''}`)
  })
  const sum = engines.map(which => {
    const one = results.get(which)
    return one ? `${which}: ${one.all.filter(it => !it.died && end(it) < it.near).length} of ${one.all.length} there, ${one.took.toFixed(2)} ms a frame` : ''
  })
  console.log(`${name}, ${players} players: ${sum.join('; ')}${said.length ? `\n${said.join('\n')}` : ''}`)
}
process.exit(0)
