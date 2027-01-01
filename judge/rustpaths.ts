/**
 * Writes down what the path finder of this engine is asked in a game, with all that the answers depend on and the answers. The Rust engine gives its own to the same questions: rust/judge-paths.
 *
 *   node judge/rustpaths.ts <folder of Zero Hour> --start "<what>" --to <file> [--last 740] [--chance 300] [--at 1,400] [--only findPath,findAttackPath] [--generals]
 *   FAST=1 rust/x run judge-paths <file>... <folder of Zero Hour>
 *
 *   ... --start "skirmish ...R1:..." --many gap,500 --groups 20      and with `large=1` behind the files: the ways of large battles, rust/large
 *
 *   ... --start "skirmish ...R1:..." --many gap,500 --last 60         and with `march=900` behind the files: the scene goes on in Rust, as in judge/many.ts
 *
 * --start has all that a game can begin with: judge/start.ts. --chance asks so many questions more in the frames of --at, or in the last one (0: before the first one of a saved game): units that are there, for a way to places and victims by chance.
 * --many puts a scene of tools/many.ts on the map. --groups: so many orders to groups of 1 to all of its units, each with the places that they get and the way of each of them.
 */
import { closeSync, openSync, writeSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import {
  type Bridge, Coord3D, G, GlobalDataFile, HeadlessGameEngine, KindOfType, LocomotorSet, mountFolder, type Object as Thing, Path, PathfindCellBlock, Pathfinder, PathfindZoneManager, playGenerals, PlayerType, setStringInRegistry, type Team, Version, type Weapon,
} from '../src/engine/all.ts'
import * as Engine from '../src/engine/all.ts'
import { kindsOf, type Many, placeMany, type Running } from '../tools/many.ts'
import { nodeFolder } from './disk.ts'
import { start as begin } from './start.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { generals: { type: 'boolean', default: false }, start: { type: 'string' }, to: { type: 'string' }, last: { type: 'string', default: '740' }, chance: { type: 'string', default: '0' }, at: { type: 'string' }, only: { type: 'string' }, many: { type: 'string' }, groups: { type: 'string', default: '0' } } })
const [game] = positionals
if (!game || !values.start || !values.to) throw new Error('usage: node judge/rustpaths.ts <folder of Zero Hour> --start "<what>" --to <file>')

/** Numbers of four bytes, one after the other */
class Words {
  private readonly file = openSync(values.to!, 'w')
  private readonly data = new DataView(new ArrayBuffer(1 << 20))
  private at = 0
  int(...numbers: number[]): void { for (const n of numbers) this.data.setInt32(this.room(), n, true) }
  real(...numbers: number[]): void { for (const n of numbers) this.data.setFloat32(this.room(), n, true) }
  coord(pos: Coord3D): void { this.real(pos.x, pos.y, pos.z) }
  text(text: string): void { this.int(text.length, ...Array.from(text, letter => letter.charCodeAt(0))) }
  list(numbers: ArrayLike<number>): void {
    this.int(numbers.length)
    for (let i = 0; i < numbers.length; i++) this.int(numbers[i]!)
  }
  private room(): number {
    if (this.at === this.data.byteLength) this.flush()
    this.at += 4
    return this.at - 4
  }
  private flush(): void {
    writeSync(this.file, new Uint8Array(this.data.buffer, 0, this.at))
    this.at = 0
  }
  done(): void {
    this.flush()
    closeSync(this.file)
  }
}
const out = new Words()
// As `record` in rust/judge-paths/src/main.rs
const MAP = 1, CELLS = 2, ZONES = 3, THING = 4, RELATIONS = 5, GONE = 6, ASK = 7, EXTENT = 8, HEIGHTS = 9, SCENE = 10

// ---- what is there

const pathfinder = (): Pathfinder => G.TheAI!.pathfinder()!
/** The cells of the ground and then those of each layer, as they lie in Rust */
const blocks = (): PathfindCellBlock[] => [pathfinder().m_blockOfMapCells!, ...pathfinder().m_layers.slice(1).map(layer => layer.m_blockOfMapCells ?? new PathfindCellBlock(0, 0))]
/** What was written last: of each block its arrays, and three numbers for each cell in which somebody stands or to which he goes */
interface Known { m_type: Uint8Array; m_flags: Uint8Array; m_pinched: Uint8Array; m_connectsToLayer: Uint8Array; m_zone: Uint32Array; m_obstacleID: Int32Array; units: Int32Array }
let known: (Known | null)[] = []
let map: PathfindCellBlock | null = null
let zonesChanged = true
let ground = new Uint8Array(0)
let extent = ''
const things = new Map<number, string>()
const teams: Team[] = []
let relations = ''

function tellMap(): void {
  const { m_extent, m_layers, m_wallPieces, m_numWallPieces } = pathfinder()
  const heights = G.TheTerrainVisual!.getLogicHeightMap()!
  out.int(MAP, values.generals ? 1 : 0, m_extent.hi.x, m_extent.hi.y, heights.getXExtent(), heights.getYExtent(), heights.getBorderSize())
  out.list(G.TheTerrainLogic!.m_boundaries.flatMap(({ x, y }) => [x, y])) // a mission has several, and goes on from one to the next
  ground = heights.getDataPtr()!.slice(0, heights.getXExtent() * heights.getYExtent())
  out.list(ground)
  out.real(pathfinder().m_wallHeight)
  const bridges: Bridge[] = []
  for (let bridge = G.TheTerrainLogic!.getFirstBridge(); bridge; bridge = bridge.getNext()) bridges.push(bridge)
  out.int(bridges.length)
  for (const bridge of bridges) {
    const { from, to, fromLeft, fromRight, toLeft, toRight, curDamageState } = bridge.peekBridgeInfo()
    out.int(bridge.getLayer(), curDamageState)
    for (const point of [from, to, fromLeft, fromRight, toLeft, toRight]) out.coord(point)
  }
  for (const layer of m_layers) out.int(layer.m_bridge ? 1 : 0, layer.m_destroyed ? 1 : 0, layer.m_layer, layer.m_xOrigin, layer.m_yOrigin, layer.m_width, layer.m_height, layer.m_startCell.x, layer.m_startCell.y, layer.m_endCell.x, layer.m_endCell.y)
  out.list(m_wallPieces.slice(0, m_numWallPieces))
  map = pathfinder().m_blockOfMapCells
  known = blocks().map(() => null)
  zonesChanged = true
}
/** A building makes the ground level, and a crater digs it up. */
function tellHeights(): void {
  const now = G.TheTerrainVisual!.getLogicHeightMap()!.getDataPtr()!
  if (ground.every((height, i) => height === now[i])) return
  ground = now.slice(0, ground.length)
  out.int(HEIGHTS)
  out.list(ground)
}
function tellCells(): void {
  const changed: number[] = []
  let first = 0
  for (const [b, cells] of blocks().entries()) {
    if (cells.count === 0) continue
    const { m_type, m_flags, m_pinched, m_connectsToLayer, m_zone, m_obstacleID, m_aircraftGoal } = cells
    const isNew = !known[b], old = known[b] ??= { m_type: m_type.slice(), m_flags: m_flags.slice(), m_pinched: m_pinched.slice(), m_connectsToLayer: m_connectsToLayer.slice(), m_zone: m_zone.slice(), m_obstacleID: m_obstacleID.slice(), units: new Int32Array(cells.count * 3) }
    for (let i = 0; i < cells.count; i++) {
      const isThere = m_flags[i] !== 0 || m_aircraftGoal[i] !== 0, isObstacle = m_type[i] === 4
      const pos = isThere ? cells.cell(i).getPosUnit() : 0, goal = isThere ? cells.cell(i).getGoalUnit() : 0, aircraft = isThere ? cells.cell(i).getGoalAircraft() : 0
      if (!isNew && m_type[i] === old.m_type[i] && m_flags[i] === old.m_flags[i] && m_pinched[i] === old.m_pinched[i] && m_connectsToLayer[i] === old.m_connectsToLayer[i] && m_zone[i] === old.m_zone[i] &&
        m_obstacleID[i] === old.m_obstacleID[i] && pos === old.units[i * 3] && goal === old.units[i * 3 + 1] && aircraft === old.units[i * 3 + 2]) continue
      old.units.set([pos, goal, aircraft], i * 3)
      changed.push(first + i, m_type[i]! | m_flags[i]! << 8 | m_pinched[i]! << 16, m_connectsToLayer[i]!, cells.m_layer[i]!, m_zone[i]!, isObstacle ? m_obstacleID[i]! : 0, isObstacle ? cells.m_obstacleFlags[i]! >> 3 & 3 : 0, pos, goal, aircraft)
    }
    Object.assign(old, { m_type: m_type.slice(), m_flags: m_flags.slice(), m_pinched: m_pinched.slice(), m_connectsToLayer: m_connectsToLayer.slice(), m_zone: m_zone.slice(), m_obstacleID: m_obstacleID.slice() })
    first += cells.count
  }
  if (changed.length === 0) return
  out.int(CELLS)
  out.list(changed)
}
function tellZones(): void {
  const zm = pathfinder().m_zoneManager
  out.int(ZONES, zm.m_maxZone)
  for (const table of [zm.m_groundCliffZones, zm.m_groundWaterZones, zm.m_groundRubbleZones, zm.m_terrainZones, zm.m_crusherZones, zm.m_hierarchicalZones]) out.list(table!.subarray(0, zm.m_maxZone))
  for (const block of zm.m_blockOfZoneBlocks!) {
    out.int(block.m_firstZone, block.m_numZones, block.m_interactsWithBridge ? 1 : 0)
    if (block.m_numZones > 1) for (const table of [block.m_groundCliffZones, block.m_groundWaterZones, block.m_groundRubbleZones, block.m_crusherZones]) out.list(table!.subarray(0, block.m_numZones))
  }
  for (const layer of pathfinder().m_layers) out.int(layer.m_zone)
  zonesChanged = false
}
function teamOf(thing: Thing): number {
  const team = thing.getTeam()
  if (!team) return -1
  if (!teams.includes(team)) teams.push(team)
  return teams.indexOf(team)
}
const isComputers = (thing: Thing): boolean => thing.getControllingPlayer()?.getPlayerType() === PlayerType.PLAYER_COMPUTER
function tellThings(): void {
  const here = new Set<number>(), all: Thing[] = []
  for (let thing = G.TheGameLogic!.getFirstObject(); thing; thing = thing.getNextObject()) all.push(thing)
  // By their numbers: so they get them in Rust.
  for (const thing of all.sort((a, b) => a.getID() - b.getID())) {
    const id = thing.getID(), ai = thing.getAIUpdateInterface(), pos = thing.getPosition()!
    here.add(id)
    const state = [
      teamOf(thing), isComputers(thing) ? 1 : 0, thing.getLayer(), ai ? 1 : 0, ai?.canPathThroughUnits() ? 1 : 0, ai?.getIgnoredObstacleID() ?? 0, ai?.isIdle() ? 1 : 0, thing.isDisabled() ? 1 : 0, thing.getContainedBy()?.getID() ?? 0, thing.m_interfaces.m_slavedUpdate?.getSlaverID() ?? 0, ai?.getPathfindGoalCell()?.x ?? 0, ai?.getPathfindGoalCell()?.y ?? 0,
      thing.getConstructionPercent() === 0 ? 1 : 0, ai?.getPath() || ai?.isWaitingForPath() ? 1 : 0,
    ]
    const places = [pos.x, pos.y, pos.z, thing.getOrientation(), thing.getGeometryInfo().getBoundingCircleRadius()]
    const locomotor = ai?.getCurLocomotor()?.m_template?.m_name ?? '', weapon = thing.getCurrentWeapon()?.getName() ?? ''
    const key = [thing.getTemplate()!.getName(), ...state, ...places, locomotor, weapon].join()
    if (things.get(id) === key) continue
    things.set(id, key)
    out.int(THING, id)
    out.text(thing.getTemplate()!.getName())
    out.int(...state)
    out.real(...places)
    out.text(locomotor)
    out.text(weapon)
  }
  for (const id of things.keys()) if (!here.has(id)) {
    things.delete(id)
    out.int(GONE, id)
  }
  const now = teams.flatMap(one => teams.map(other => one.getRelationship(other)))
  if (now.join() === relations) return
  relations = now.join()
  out.int(RELATIONS)
  out.list(now)
}
function tellAll(): void {
  if (pathfinder().m_blockOfMapCells !== map) tellMap()
  const { lo, hi } = pathfinder().m_logicalExtent, now = [lo.x, lo.y, hi.x, hi.y]
  if (now.join() !== extent) out.int(EXTENT, ...now)
  extent = now.join()
  tellHeights()
  tellCells()
  if (zonesChanged) tellZones()
  tellThings()
}

// ---- what is asked

type Value = { ints: number[] } | { reals: number[] } | { text: string } | { path: Path | null }
const NO_SET = { m_validLocomotorSurfaces: 0, m_downhillOnly: false }
const at = (pos: Coord3D | null): Value => ({ reals: pos ? [pos.x, pos.y, pos.z] : [0, 0, 0] })
const ints = (...numbers: (number | boolean)[]): Value => ({ ints: numbers.map(Number) })
/** For each question what it is asked with, and what comes of it beside its answer. The number is the one of rust/judge-paths. */
const ASKED: Record<string, { number: number; who: number; set: number; asks: (args: any[]) => Value[]; changes: number[] }> = {
  findPath: { number: 1, who: 0, set: 1, asks: ([, , from, to]) => [at(from), at(to)], changes: [] },
  findClosestPath: { number: 2, who: 0, set: 1, asks: ([, , from, to, blocked, multiplier]) => [at(from), at(to), ints(blocked), { reals: [multiplier] }], changes: [3] },
  findAttackPath: { number: 3, who: 0, set: 1, asks: ([, , from, victim, victimPos]) => [at(from), ints(victim?.getID() ?? 0), at(victimPos ?? victim?.getPosition())], changes: [] },
  findSafePath: { number: 4, who: 0, set: 1, asks: ([, , from, one, other, radius]) => [at(from), at(one), at(other), { reals: [radius] }], changes: [] },
  patchPath: { number: 5, who: 0, set: 1, asks: ([, , path, blocked]) => [{ path }, ints(blocked)], changes: [] },
  getMoveAwayFromPath: { number: 6, who: 0, set: -1, asks: ([, other, path, other2, path2]) => [ints(other.getID()), { path }, ints(other2?.getID() ?? 0), { path: path2 }], changes: [] },
  findGroundPath: { number: 7, who: -1, set: -1, asks: ([from, to, diameter, crusher]) => [at(from), at(to), ints(diameter, crusher)], changes: [] },
  adjustDestination: { number: 8, who: 0, set: 1, asks: ([, , dest, group]) => [at(dest), ints(group ? 1 : 0), at(group ?? null)], changes: [2] },
  adjustToPossibleDestination: { number: 9, who: 0, set: 1, asks: ([, , dest]) => [at(dest)], changes: [2] },
  adjustToLandingDestination: { number: 10, who: 0, set: -1, asks: ([, dest]) => [at(dest)], changes: [1] },
  adjustTargetDestination: { number: 11, who: 0, set: -1, asks: ([, target, pos, , dest]) => [ints(target?.getID() ?? 0), at(pos ?? target?.getPosition()), at(dest)], changes: [4] },
  snapClosestGoalPosition: { number: 12, who: 0, set: -1, asks: ([, pos]) => [at(pos)], changes: [1] },
  isLinePassable: { number: 13, who: 0, set: -1, asks: ([, surfaces, layer, from, to, blocked, pinched]) => [ints(surfaces, layer, blocked, pinched), at(from), at(to)], changes: [] },
  isAttackViewBlockedByObstacle: { number: 14, who: 0, set: -1, asks: ([, from, victim, pos]) => [at(from), ints(victim?.getID() ?? 0), at(pos)], changes: [] },
  clientSafeQuickDoesPathExist: { number: 15, who: -1, set: 0, asks: ([, from, to]) => [at(from), at(to)], changes: [] },
  getAircraftPath: { number: 16, who: 0, set: -1, asks: ([, to]) => [at(to)], changes: [] },
}
function tell(value: Value): void {
  if ('ints' in value) out.int(...value.ints)
  else if ('reals' in value) out.real(...value.reals)
  else if ('text' in value) out.text(value.text)
  else {
    const numbers = new Map<unknown, number>()
    for (let node = value.path?.getFirstNode(); node; node = node.getNext()) numbers.set(node, numbers.size)
    out.int(value.path ? 1 : 0, value.path?.getBlockedByAlly() ? 1 : 0, numbers.size)
    for (let node = value.path?.getFirstNode(); node; node = node.getNext()) {
      out.coord(node.getPosition())
      out.int(node.getLayer(), node.getCanOptimize() ? 1 : 0, numbers.get(node.getNextOptimized()) ?? -1)
    }
  }
}

let isInside = false
/** How often, and how many milliseconds that took */
const counts = new Map<string, [number, number]>()
const only = values.only?.split(',')
/** Those that a game asks at every step: one of so many is enough. */
const SELDOM: Record<string, number> = { isLinePassable: 50, clientSafeQuickDoesPathExist: 20, isAttackViewBlockedByObstacle: 50 }
let asked = 0, isByChance = false
const isWanted = (name: string): boolean => (isByChance || !SELDOM[name] || ++asked % SELDOM[name] === 0) && G.TheGameLogic!.isInGame() && pathfinder().m_isMapReady && (!only || only.includes(name))

const prototype = Pathfinder.prototype as unknown as Record<string, (...args: any[]) => unknown>
for (const [name, { number, who, set, asks, changes }] of Object.entries(ASKED)) {
  const does = prototype[name]!
  prototype[name] = function (this: Pathfinder, ...args: any[]): unknown {
    if (isInside || !isWanted(name) || (who >= 0 && !args[who])) return does.apply(this, args)
    isInside = true
    try {
      tellAll()
      const thing: Thing | null = who >= 0 ? args[who] : null, locomotors: typeof NO_SET = set >= 0 ? args[set] : NO_SET
      const asked = asks(args).map(value => ('reals' in value ? { reals: [...value.reals] } : value)), ignore = this.m_ignoreObstacleID
      // A path that is asked with has to be written before it is changed.
      out.int(ASK, number, G.TheGameLogic!.getFrame(), thing?.getID() ?? 0, ignore, locomotors.m_validLocomotorSurfaces, locomotors.m_downhillOnly ? 1 : 0)
      asked.forEach(tell)
      const before = this.m_cumulativeCellsAllocated, began = performance.now(), answer = does.apply(this, args), took = performance.now() - began
      if (answer === null || answer instanceof Path) tell({ path: answer as Path | null })
      else out.int(Number(answer ?? 0))
      changes.forEach(i => tell(at(args[i])))
      out.int(this.m_cumulativeCellsAllocated - before)
      const [count, time] = counts.get(name) ?? [0, 0]
      counts.set(name, [count + 1, time + took])
      return answer
    } finally {
      isInside = false
    }
  }
}
const zones = PathfindZoneManager.prototype as unknown as Record<string, (...args: unknown[]) => unknown>
for (const name of ['calculateZones', 'updateZonesForModify']) {
  const does = zones[name]!
  zones[name] = function (...args: unknown[]) {
    zonesChanged = true
    return does.apply(this, args)
  }
}
// ---- questions by chance

let seed = 1
function chance(below: number): number {
  if (!(below >= 1)) throw new Error(`a chance number below ${below}`) // or places would be NaN, and the answers to them say nothing
  seed = Math.imul(seed, 1664525) + 1013904223 | 0
  return (seed >>> 8) % below
}
function ask(count: number): void {
  isByChance = true
  const units: Thing[] = [], others: Thing[] = []
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) {
    if (it.getAIUpdateInterface()?.isDoingGroundMovement() && !it.isKindOf(KindOfType.KINDOF_IMMOBILE)) units.push(it)
    if (!it.isKindOf(KindOfType.KINDOF_PROJECTILE) && !it.isKindOf(KindOfType.KINDOF_SHRUBBERY)) others.push(it)
  }
  if (units.length === 0) return console.log('nobody drives here')
  const { hi } = pathfinder().m_extent
  const place = (): Coord3D => {
    const pos = new Coord3D(Math.fround(chance(hi.x * 100) / 10), Math.fround(chance(hi.y * 100) / 10), 0)
    pos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)
    return pos
  }
  const near = (pos: Coord3D, far: number): Coord3D => {
    const to = pos.clone()
    to.x = Math.fround(to.x + chance(2 * far) - far)
    to.y = Math.fround(to.y + chance(2 * far) - far)
    return to
  }
  const pf = pathfinder()
  for (let i = 0; i < count; i++) {
    const unit = units[chance(units.length)]!, ai = unit.getAIUpdateInterface()!, set: LocomotorSet = ai.getLocomotorSet(), from = unit.getPosition()!
    const other = others[chance(others.length)]!, weapon: Weapon | null = unit.getCurrentWeapon()
    const to = chance(3) ? place() : near(from, 300)
    const first = pf.findPath(unit, set, from, to)
    pf.findClosestPath(unit, set, from, to.clone(), chance(2) === 1, chance(2) ? Math.fround(0.2) : 0, false)
    if (first) pf.patchPath(unit, set, first, chance(2) === 1)
    if (weapon && other !== unit) pf.findAttackPath(unit, set, from, other, other.getPosition()!, weapon)
    if (weapon) pf.findAttackPath(unit, set, from, null, near(from, 800), weapon)
    pf.findSafePath(unit, set, from, near(from, 50), near(from, 50), 100)
    if (first) pf.getMoveAwayFromPath(unit, units[chance(units.length)]!, first, null, null)
    pf.findGroundPath(from, to, 2 * (1 + chance(4)), chance(2) === 1)
    pf.adjustDestination(unit, set, near(other.getPosition()!, 60))
    pf.adjustDestination(unit, set, near(to, 60), to)
    pf.adjustToPossibleDestination(unit, set, near(other.getPosition()!, 60))
    pf.adjustToLandingDestination(unit, near(other.getPosition()!, 60))
    pf.snapClosestGoalPosition(unit, near(other.getPosition()!, 60))
    pf.isLinePassable(unit, set.getValidSurfaces(), unit.getLayer(), from, near(from, 200), chance(2) === 1, chance(2) === 1)
    pf.isAttackViewBlockedByObstacle(unit, from, other, other.getPosition()!)
    pf.getAircraftPath(unit, to)
  }
  isByChance = false
}

// ---- large battles: what no method of the path finder is

const countLarge = (name: string): void => void counts.set(name, [(counts.get(name)?.[0] ?? 0) + 1, 0])
function askLarge(number: number, thing: Thing, asks: Value[], does: () => void): void {
  isInside = true
  tellAll()
  const { m_validLocomotorSurfaces, m_downhillOnly } = thing.getAIUpdateInterface()!.getLocomotorSet()
  out.int(ASK, number, G.TheGameLogic!.getFrame(), thing.getID(), pathfinder().m_ignoreObstacleID, m_validLocomotorSurfaces, m_downhillOnly ? 1 : 0)
  asks.forEach(tell)
  does()
  isInside = false
}
const placeAt = (x: number, y: number): Coord3D => new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y))
function askGroups(count: number): void {
  isByChance = true
  const { lo, hi } = pathfinder().m_logicalExtent, logic = G.TheGameLogic as unknown as { m_frame: number }
  const units: Thing[] = []
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.getAIUpdateInterface()?.isDoingGroundMovement() && !it.isKindOf(KindOfType.KINDOF_IMMOBILE) && !it.isContained()) units.push(it)
  for (let i = 0; i < count; i++) {
    const middle = units[chance(units.length)]!.getPosition()!, many = [1, 2, 4, 5, 9, 24, 39, 40, 80, 200, 600][chance(11)]!
    const some = [...units].sort((a, b) => Math.hypot(a.getPosition()!.x - middle.x, a.getPosition()!.y - middle.y) - Math.hypot(b.getPosition()!.x - middle.x, b.getPosition()!.y - middle.y) || a.getID() - b.getID()).slice(0, many)
    const goal = placeAt(Math.fround((lo.x + chance(hi.x - lo.x)) * 10 + 5), Math.fround((lo.y + chance(hi.y - lo.y)) * 10 + 5))
    for (const unit of some) pathfinder().removeGoal(unit)
    const places: { unit: Thing; pos: Coord3D }[] = []
    askLarge(18, some[0]!, [{ ints: [some.length, ...some.map(unit => unit.getID())] }, at(goal)], () => {
      places.push(...Engine.largeGroupPlaces(some, goal))
      out.int(places.length)
      for (const { unit, pos } of places) {
        out.int(unit.getID())
        out.coord(pos)
      }
      countLarge('largeGroupPlaces')
    })
    places.forEach(({ unit, pos }, i) => {
      pathfinder().findPath(unit, unit.getAIUpdateInterface()!.getLocomotorSet(), unit.getPosition()!, pos.clone())
      if (i % 50 === 49) logic.m_frame++
    })
    // An attack on somebody, and on a place
    const victim = units[chance(units.length)]!, attackers = some.filter(unit => unit !== victim && unit.getCurrentWeapon())
    if (attackers.length > 0) askLarge(19, attackers[0]!, [{ ints: [attackers.length, ...attackers.map(unit => unit.getID()), victim.getID()] }], () => Engine.placeAttackers(attackers, victim))
    for (const unit of attackers.slice(0, 40)) {
      const aim = chance(4) ? victim : null, pos = aim ? victim.getPosition()! : goal
      askLarge(17, unit, [at(unit.getPosition()), { ints: [aim?.getID() ?? 0] }, at(pos)], () => {
        const way = Engine.largeFindAttackPath(pathfinder(), unit, unit.getAIUpdateInterface()!.getLocomotorSet(), aim, pos, unit.getCurrentWeapon()!)
        out.int(way === null ? 0 : way === 'stays' ? 2 : 1)
        if (way && way !== 'stays') tell({ path: way })
        countLarge('largeFindAttackPath')
      })
    }
    logic.m_frame++
  }
  isByChance = false
}

// ---- the game

GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
mountFolder('', nodeFolder(resolve(game)))
if (values.generals) playGenerals()
else {
  mountFolder('ZH_Generals', nodeFolder(resolve(game, 'ZH_Generals')))
  setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
}
G.TheVersion = new Version()
G.TheVersion.setVersion(1, values.generals ? 8 : 4, 0, 0, '', '', '', '')
G.TheGameEngine = new HeadlessGameEngine()
G.TheGameEngine.init_int_char(2, ['rustpaths', '-headless'])
begin(values.start)
G.TheMessageStream!.propagateMessages()
let running: Running | null = null
const last = Number(values.last), isReplay = values.start.startsWith('replay ')
const when = new Set((values.at ?? values.last).split(',').map(Number))
if (values.start.startsWith('load ') && when.has(0)) ask(Math.max(1, Number(values.chance)))
for (let frames = when.has(0) ? 1 : 0; frames === 0 || (G.TheGameLogic!.isInGame() && G.TheGameLogic!.getFrame() < last); frames++) {
  G.TheGameClient!.updateHeadless()
  if (!isReplay) G.TheMessageStream!.propagateMessages()
  G.TheGameLogic!.UPDATE()
  if (values.many && G.TheGameLogic!.getFrame() === 30) {
    const [scene, count] = values.many.split(',') as [Many['scene'], string]
    isInside = true // The scene looks for its places by the original's ways.
    running = placeMany(Engine, { scene, count: Number(count), kinds: [] }, kindsOf(Engine))
    isInside = false
  }
  if (Number(values.chance) > 0 && when.has(G.TheGameLogic!.getFrame())) ask(Number(values.chance))
  if (Number(values.groups) > 0 && when.has(G.TheGameLogic!.getFrame())) askGroups(Number(values.groups))
}
// The scene, for whoever goes on with it: judge-paths march=900
if (running !== null) {
  const { orders, units, near } = running as Running
  tellAll()
  out.int(SCENE)
  out.real(near)
  out.int(orders.length)
  for (const { player, ids, x, y, isAttack } of orders) {
    out.int(player, isAttack ? 1 : 0)
    out.coord(placeAt(x, y))
    out.list(ids)
  }
  out.int(units.length)
  for (const { id, goalX, goalY } of units) {
    out.int(id)
    out.real(goalX, goalY)
  }
}
out.int(0)
out.done()
console.log([...counts].map(([name, [count, time]]) => `${name} ${count} of ${(time * 1000 / count).toFixed(1)} us`).join(', '))
process.exit()
