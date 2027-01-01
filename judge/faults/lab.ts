/** What the scenes of judge/faults.ts have in common: a small game on an empty place, who stands in it, and orders as a player gives them. What a scene needs it finds in the player's own files by what it is, not by its name. */
import { resolve } from 'node:path'
import {
  Coord3D, DisabledType as D, G, GameMessage_Type as T, GameMessageArgumentDataType as A, HeadlessGameEngine, KindOfType as K, MAX_COMMANDS_PER_SET, type ModuleData, mountFolder, NAMEKEY, type Object as Thing, ObjectStatusTypes as S,
  PathfindLayerEnum, type Player, type PlayerTemplate, Region3D, REPAIRS, setStringInRegistry, type SpecialPowerModuleInterface, SpecialPowerType as P, type ThingTemplate, UpgradeStatusType, Version,
} from '../../src/engine/all.ts'
import { nodeFolder } from '../disk.ts'
import { type Argument, messageOf } from '../people.ts'
import { start } from '../start.ts'

const { hypot } = Math
export const int = (n: number): Argument => [A.ARGUMENTDATATYPE_INTEGER, n | 0], real = (x: number): Argument => [A.ARGUMENTDATATYPE_REAL, Math.fround(x)], flag = (b: boolean): Argument => [A.ARGUMENTDATATYPE_BOOLEAN, b]
export const id = (o: Thing | null): Argument => [A.ARGUMENTDATATYPE_OBJECTID, o ? o.getID() : 0], at = (c: Coord3D): Argument => [A.ARGUMENTDATATYPE_LOCATION, c]

export const now = (): number => G.TheGameLogic!.getFrame()
export function run(frames: number, until: () => boolean = () => false): boolean {
  for (let i = 0; i < frames && !until(); i++) {
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    G.TheGameLogic!.UPDATE()
  }
  return until()
}

export let me: Player, enemy: Player
/** The middle of a flat and empty place */
export let x = 0, y = 0
export const spot = (a: number, b: number): Coord3D => new Coord3D(Math.fround(x + a), Math.fround(y + b), G.TheTerrainLogic!.getGroundHeight(Math.fround(x + a), Math.fround(y + b)))

export function* things(): Generator<Thing> { for (let o = G.TheGameLogic!.getFirstObject(); o; o = o.getNextObject()) yield o }
export const isThere = (o: Thing): boolean => G.TheGameLogic!.findObjectByID(o.getID()) !== null
/** What has come into the world since this was called */
export function newcomers(): () => Thing[] {
  const before = new Set([...things()].map(o => o.getID()))
  return () => [...things()].filter(o => !before.has(o.getID()))
}
export const kindOf = (t: ThingTemplate | Thing, ...kinds: K[]): boolean => kinds.every(kind => t.isKindOf(kind))
export const partOf = <Data extends ModuleData>(t: ThingTemplate, name: string): Data | null => (t.getBehaviorModuleInfo().m_info.find(({ first }) => first === name)?.second as Data | undefined) ?? null

export function* templates(): Generator<ThingTemplate> { for (let t = G.TheThingFactory!.firstTemplate(); t; t = t.friend_getNextTemplate()) yield t }
/** What somebody has buttons for, in the order of the files: buildings by who builds them, units by the building they come from. */
export function offers(from: (t: ThingTemplate) => boolean): Map<ThingTemplate, ThingTemplate> {
  const offered = new Map<ThingTemplate, ThingTemplate>()
  for (const maker of templates()) {
    const set = from(maker) && maker.isBuildableItem() ? G.TheControlBar!.findCommandSet(maker.friend_getCommandSetString()) : null
    for (let i = 0; set && i < MAX_COMMANDS_PER_SET; i++) {
      const made = set.getCommandButton(i)?.getThingTemplate()
      if (made && !offered.has(made)) offered.set(made, maker)
    }
  }
  return offered
}
export let buildings: Map<ThingTemplate, ThingTemplate>, units: Map<ThingTemplate, ThingTemplate>
export function first(some: Iterable<ThingTemplate>, is: (t: ThingTemplate) => boolean): ThingTemplate {
  for (const t of some) if (is(t)) return t
  throw new Error('These files have nothing of the kind.')
}
export const building = (is: (t: ThingTemplate) => boolean): ThingTemplate => first(buildings.keys(), is)
export const unit = (is: (t: ThingTemplate) => boolean): ThingTemplate => first(units.keys(), is)
export const infantry = (): ThingTemplate => unit(t => kindOf(t, K.KINDOF_INFANTRY, K.KINDOF_CAN_ATTACK) && !kindOf(t, K.KINDOF_MOB_NEXUS) && t.getMaxSimultaneousOfType() === 0)
export const tank = (): ThingTemplate => unit(t => kindOf(t, K.KINDOF_VEHICLE, K.KINDOF_CAN_ATTACK) && !kindOf(t, K.KINDOF_AIRCRAFT) && t.getCrusherLevel() > 1)
/** Of the side whose builders walk: it needs no power. */
export const barracks = (): ThingTemplate => building(t => kindOf(t, K.KINDOF_FS_BARRACKS) && kindOf(buildings.get(t)!, K.KINDOF_INFANTRY))
export const factory = (): ThingTemplate => building(t => kindOf(t, K.KINDOF_FS_WARFACTORY))

/** Two free places on the ground, so far from each other, of which the second is higher by this, or lower when it is below 0 */
export function slope(distance: number, height: number, tolerance: number): [Coord3D, Coord3D] {
  const extent = new Region3D(), pathfinder = G.TheAI!.pathfinder()!
  G.TheTerrainLogic!.getExtent(extent)
  const isFree = (a: number, b: number, half: number): boolean => {
    for (let i = -half; i <= half; i++) for (let j = -half; j <= half; j++) {
      const cell = pathfinder.getCell(PathfindLayerEnum.LAYER_GROUND, Math.floor(a / 10) + i, Math.floor(b / 10) + j)
      if (!cell || cell.getType() !== 0 || cell.getFlags() !== 0) return false
    }
    return true
  }
  for (let b = extent.lo.y + 200; b < extent.hi.y - 200; b += 40) for (let a = extent.lo.x + 200; a < extent.hi.x - 200; a += 40) {
    if (!isFree(a, b, 3)) continue
    const to = spot(a - x, b - y)
    for (let i = 0; i < 8; i++) {
      const from = spot(a - x + distance * Math.cos(i * Math.PI / 4), b - y + distance * Math.sin(i * Math.PI / 4))
      if (Math.abs(to.z - from.z - height) < tolerance && isFree(from.x, from.y, 2)) return [from, to]
    }
  }
  throw new Error('This map has no such slope.')
}

/** Finished, with all that happens when it is */
export function put(owner: Player | null, t: ThingTemplate, a: number, b: number, angle = 0): Thing {
  const o = G.TheThingFactory!.newObject(t, (owner ?? G.ThePlayerList!.getNeutralPlayer()!).getDefaultTeam())!
  o.setPosition(spot(a, b))
  o.setOrientation(Math.fround(angle))
  if (kindOf(o, K.KINDOF_STRUCTURE)) {
    G.TheAI!.pathfinder()!.addObjectToPathfindMap(o)
    for (const m of o.getBehaviorModules()) m.getCreate()?.onBuildComplete()
    if (owner) owner.onStructureConstructionComplete(null, o, false)
  }
  return o
}
export function order(type: T, who: Thing | Thing[], ...args: Argument[]): void {
  const all = [who].flat(), player = all[0]!.getControllingPlayer()!
  G.TheCommandList!.appendMessage(messageOf(player, T.MSG_CREATE_SELECTED_GROUP, [flag(true), ...all.map(id)]))
  G.TheCommandList!.appendMessage(messageOf(player, type, args))
}
export const number = (t: ThingTemplate): Argument => int(t.getTemplateID())
export const orderToBuild = (worker: Thing, what: ThingTemplate, a: number, b: number): void => order(T.MSG_DOZER_CONSTRUCT, worker, number(what), at(spot(a, b)), real(0))
export const unfinished = (): Thing[] => [...things()].filter(o => o.testStatus(S.OBJECT_STATUS_UNDER_CONSTRUCTION))
/** Everything that has to stand before somebody may build this, far off */
export function prepare(what: ThingTemplate): ThingTemplate {
  for (let i = 0; i < what.getPrereqCount(); i++) {
    const needed = what.getNthPrereq(i).m_prereqUnits[0]?.unit
    if (needed && ![...things()].some(o => o.getTemplate() === needed)) put(me, prepare(needed), -330, -330 + 220 * [...things()].filter(o => kindOf(o, K.KINDOF_STRUCTURE) && o.getPosition()!.x < x - 300).length)
  }
  return what
}
/** Begun by a worker of its own, who stands so far off */
export function begin(what: ThingTemplate, a = 0, b = 0, away = -110): [site: Thing, worker: Thing] {
  prepare(what)
  const worker = put(me, buildings.get(what)!, a, b + away)
  run(5)
  orderToBuild(worker, what, a, b)
  run(3)
  const site = unfinished().find(o => o.getTemplate() === what)
  if (!site) throw new Error('It is not begun.')
  return [site, worker]
}
/** The worker does the last of it. */
export function finish(site: Thing): void {
  run(150, () => site.getConstructionPercent() > 0)
  site.setConstructionPercent(99)
  run(400, () => site.getConstructionPercent() < 0)
}
export const wound = (o: Thing, by: number): void => o.getBodyModule()!.internalChangeHealth(Math.fround(-by))
export const isIn = (who: Thing, what: Thing): boolean => who.getContainedBy() === what
/** Does its middle lie where the ground belongs to this building? */
export function isInside(who: Thing, what: Thing): boolean {
  const { x: a, y: b } = who.getPosition()!
  return isThere(what) && G.TheAI!.pathfinder()!.getCell(PathfindLayerEnum.LAYER_GROUND, Math.floor(a / 10), Math.floor(b / 10))?.getObstacleID() === what.getID()
}
export const near = (o: Thing, a: number, b: number): number => hypot(o.getPosition()!.x - x - a, o.getPosition()!.y - y - b)
export function powerOf(o: Thing, type?: P): SpecialPowerModuleInterface {
  for (const m of o.getBehaviorModules()) {
    const power = m.getSpecialPower()
    if (power && (type === undefined || power.getSpecialPowerTemplate()!.getSpecialPowerType() === type)) return power
  }
  throw new Error('It has no such power.')
}
export const usePower = (o: Thing, power: SpecialPowerModuleInterface, place: Coord3D): void => order(T.MSG_DO_SPECIAL_POWER_AT_LOCATION, o, int(power.getSpecialPowerTemplate()!.getID()), at(place), real(0), id(null), int(0), id(o))
export const useOn = (o: Thing, power: SpecialPowerModuleInterface, target: Thing): void => order(T.MSG_DO_SPECIAL_POWER_AT_OBJECT, o, int(power.getSpecialPowerTemplate()!.getID()), id(target), int(0), id(null))
export const shotsIn = (frames: number, act: () => void): number => {
  const come = newcomers(), seen = new Set<number>()
  act()
  run(frames, () => {
    for (const o of come()) if (kindOf(o, K.KINDOF_PROJECTILE)) seen.add(o.getID())
    return false
  })
  return seen.size
}
/** A soldier who can capture, and has waited long enough */
export function capturer(a: number, b: number): [Thing, SpecialPowerModuleInterface] {
  const type = P.SPECIAL_INFANTRY_CAPTURE_BUILDING
  const soldier = put(me, unit(t => t.getBehaviorModuleInfo().m_info.some(({ second }) => (second as { m_specialPowerTemplate?: { getSpecialPowerType(): number } }).m_specialPowerTemplate?.getSpecialPowerType() === type)), a, b)
  for (let upgrade = G.TheUpgradeCenter!.firstUpgradeTemplate(); upgrade; upgrade = upgrade.friend_getNext()) if (soldier.affectedByUpgrade(upgrade)) me.addUpgrade(upgrade, UpgradeStatusType.UPGRADE_STATUS_COMPLETE)
  soldier.updateUpgradeModules()
  const power = powerOf(soldier, type)
  run(1500, () => power.getPercentReady() >= 1)
  return [soldier, power]
}

export interface Result { fault: boolean; right: boolean; says: string | number }
export type Scenes = Record<string, () => Result>

/** The number of the side by which the settings of a game say it, if there is one of the kind, and otherwise of the first */
const numberOf = (isMine: (side: PlayerTemplate) => boolean): number => {
  const sides = G.ThePlayerTemplateStore!.m_playerTemplates.map((side, i) => ({ side, i })).filter(({ side }) => side.isPlayableSide() && isMine(side))
  if (!sides[0]) throw new Error('These files have no such side.')
  return sides[0].i
}
/** A game on the largest map of the files, with two players who own nothing but what the files give them, and everybody sees everything */
export function openGame(game: string, isClosed: boolean, isLarge: boolean, isMine: ((side: PlayerTemplate) => boolean) | null = null): void {
  mountFolder('', nodeFolder(resolve(game)))
  mountFolder('ZH_Generals', nodeFolder(resolve(game, 'ZH_Generals')))
  setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
  G.TheVersion = new Version()
  G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
  const engine = new HeadlessGameEngine()
  G.TheGameEngine = engine
  engine.init_int_char(2, ['faults', '-headless'])
  buildings = offers(t => kindOf(t, K.KINDOF_DOZER))
  units = offers(t => kindOf(t, K.KINDOF_STRUCTURE))
  const sizeOf = ({ m_extent: { lo, hi } }: { m_extent: Region3D }): number => (hi.x - lo.x) * (hi.y - lo.y)
  const [path] = [...G.TheMapCache!].filter(([, map]) => map.m_isMultiplayer && map.m_isOfficial).sort((a, b) => sizeOf(b[1]) - sizeOf(a[1]) || (a[0] < b[0] ? -1 : 1))[0]!
  const behind = `${isLarge ? 'R1:' : ''}${isClosed ? `F${REPAIRS}:` : ''}`
  start(`skirmish US=1;SR=0;SC=50000;O=N;M=07maps/${path.split(/[\\/]/).at(-2)};MC=0;MS=0;SD=3;C=100;S=HA,1,0,TT,0,${isMine ? numberOf(isMine) : 2},-1,-1,1:HB,2,0,TT,1,3,-1,-1,1:X:X:X:X:X:X:${behind};`)
  G.TheMessageStream!.propagateMessages()
  run(30)
  ;[me, enemy] = [0, 1].map(i => G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${i}`))!) as [Player, Player]
  for (const player of [me, enemy]) G.ThePartitionManager!.revealMapForPlayerPermanently(player.getPlayerIndex())

  const extent = new Region3D(), pathfinder = G.TheAI!.pathfinder()!, half = 40
  G.TheTerrainLogic!.getExtent(extent)
  const isEmpty = (i: number, j: number): boolean => {
    const height = G.TheTerrainLogic!.getGroundHeight(i * 10, j * 10)
    for (let a = -half; a <= half; a++) for (let b = -half; b <= half; b++) {
      const cell = pathfinder.getCell(PathfindLayerEnum.LAYER_GROUND, i + a, j + b)
      if (!cell || cell.getType() !== 0 || cell.getFlags() !== 0 || Math.abs(G.TheTerrainLogic!.getGroundHeight((i + a) * 10, (j + b) * 10) - height) > 3) return false
    }
    return true
  }
  search: for (let i = Math.floor(extent.lo.x / 10) + half + 3; i < extent.hi.x / 10 - half - 3; i += 5) for (let j = Math.floor(extent.lo.y / 10) + half + 3; j < extent.hi.y / 10 - half - 3; j += 5) if (isEmpty(i, j)) {
    ;[x, y] = [i * 10, j * 10]
    break search
  }
  if (x === 0) throw new Error('This map has no place for it.')
}

