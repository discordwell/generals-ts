/**
 * Plays each known fault of the original in a small game of its own, without the repairs and with them (docs/repairs.md), and beside it what has to go on working. test/knownfaults.test.ts looks at the single places in the code.
 *
 *   node judge/faults.ts <folder of Zero Hour, with Generals in ZH_Generals> [--only tunnel,crate] [--large] [--at-once 4]
 *
 * It says of each scene what happens in the game without repairs and in the one with them, and ends with 1 when a fault does not happen in the first or happens in the second, or something right does not work in one of them. By the rules for large
 * battles (--large) some do not happen in the first either. What a scene needs it finds in the player's own files by what it is, not by its name. Each game has a process of its own.
 */
import { execFile } from 'node:child_process'
import { resolve } from 'node:path'
import { parseArgs, promisify } from 'node:util'
import {
  BuildAssistant_LocalLegalToBuildOptions, CommandOption, Coord3D, DisabledType as D, G, GameMessage_Type as T, GameMessageArgumentDataType as A, HeadlessGameEngine, isArmedByPower, KindOfType as K, LegalBuildCode, MAX_COMMANDS_PER_SET, MaxHealthChangeType, type ModuleData, mountFolder, NAMEKEY, type Object as Thing,
  ObjectStatusTypes as S, type OCLUpdateModuleData, PathfindLayerEnum, type Player, type ProductionUpdateModuleData, Region3D, REPAIRS, setStringInRegistry, type SpecialPowerModuleInterface, SpecialPowerType as P, type ThingTemplate, type TransportContainModuleData, UpgradeStatusType,
  Version, WeaponBonusConditionType as Bonus,
} from '../src/engine/all.ts'
import { nodeFolder } from './disk.ts'
import { type Argument, messageOf } from './people.ts'
import { start } from './start.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { only: { type: 'string', default: '' }, large: { type: 'boolean', default: false }, 'at-once': { type: 'string', default: '4' }, scene: { type: 'string' }, closed: { type: 'boolean', default: false } },
})
const [game] = positionals
if (!game) throw new Error('usage: node judge/faults.ts <folder of Zero Hour> [--only tunnel,crate] [--large]')

const int = (n: number): Argument => [A.ARGUMENTDATATYPE_INTEGER, n | 0], real = (x: number): Argument => [A.ARGUMENTDATATYPE_REAL, Math.fround(x)], flag = (b: boolean): Argument => [A.ARGUMENTDATATYPE_BOOLEAN, b]
const id = (o: Thing | null): Argument => [A.ARGUMENTDATATYPE_OBJECTID, o ? o.getID() : 0], at = (c: Coord3D): Argument => [A.ARGUMENTDATATYPE_LOCATION, c]
const { max, hypot } = Math

const now = (): number => G.TheGameLogic!.getFrame()
function run(frames: number, until: () => boolean = () => false): boolean {
  for (let i = 0; i < frames && !until(); i++) {
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    G.TheGameLogic!.UPDATE()
  }
  return until()
}

let me: Player, enemy: Player
/** The middle of a flat and empty place */
let x = 0, y = 0
const spot = (a: number, b: number): Coord3D => new Coord3D(Math.fround(x + a), Math.fround(y + b), G.TheTerrainLogic!.getGroundHeight(Math.fround(x + a), Math.fround(y + b)))

function* things(): Generator<Thing> { for (let o = G.TheGameLogic!.getFirstObject(); o; o = o.getNextObject()) yield o }
const isThere = (o: Thing): boolean => G.TheGameLogic!.findObjectByID(o.getID()) !== null
/** What has come into the world since this was called */
function newcomers(): () => Thing[] {
  const before = new Set([...things()].map(o => o.getID()))
  return () => [...things()].filter(o => !before.has(o.getID()))
}
const kindOf = (t: ThingTemplate | Thing, ...kinds: K[]): boolean => kinds.every(kind => t.isKindOf(kind))
const partOf = <Data extends ModuleData>(t: ThingTemplate, name: string): Data | null => (t.getBehaviorModuleInfo().m_info.find(({ first }) => first === name)?.second as Data | undefined) ?? null

function* templates(): Generator<ThingTemplate> { for (let t = G.TheThingFactory!.firstTemplate(); t; t = t.friend_getNextTemplate()) yield t }
/** What somebody has buttons for, in the order of the files: buildings by who builds them, units by the building they come from. */
function offers(from: (t: ThingTemplate) => boolean): Map<ThingTemplate, ThingTemplate> {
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
let buildings: Map<ThingTemplate, ThingTemplate>, units: Map<ThingTemplate, ThingTemplate>
function first(some: Iterable<ThingTemplate>, is: (t: ThingTemplate) => boolean): ThingTemplate {
  for (const t of some) if (is(t)) return t
  throw new Error('These files have nothing of the kind.')
}
const building = (is: (t: ThingTemplate) => boolean): ThingTemplate => first(buildings.keys(), is)
const unit = (is: (t: ThingTemplate) => boolean): ThingTemplate => first(units.keys(), is)
const infantry = (): ThingTemplate => unit(t => kindOf(t, K.KINDOF_INFANTRY, K.KINDOF_CAN_ATTACK) && !kindOf(t, K.KINDOF_MOB_NEXUS) && t.getMaxSimultaneousOfType() === 0)
const tank = (): ThingTemplate => unit(t => kindOf(t, K.KINDOF_VEHICLE, K.KINDOF_CAN_ATTACK) && !kindOf(t, K.KINDOF_AIRCRAFT) && t.getCrusherLevel() > 1)
/** Of the side whose builders walk: it needs no power. */
const barracks = (): ThingTemplate => building(t => kindOf(t, K.KINDOF_FS_BARRACKS) && kindOf(buildings.get(t)!, K.KINDOF_INFANTRY))
const factory = (): ThingTemplate => building(t => kindOf(t, K.KINDOF_FS_WARFACTORY))

/** Finished, with all that happens when it is */
function put(owner: Player | null, t: ThingTemplate, a: number, b: number, angle = 0): Thing {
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
function order(type: T, who: Thing | Thing[], ...args: Argument[]): void {
  const all = [who].flat(), player = all[0]!.getControllingPlayer()!
  G.TheCommandList!.appendMessage(messageOf(player, T.MSG_CREATE_SELECTED_GROUP, [flag(true), ...all.map(id)]))
  G.TheCommandList!.appendMessage(messageOf(player, type, args))
}
const number = (t: ThingTemplate): Argument => int(t.getTemplateID())
const orderToBuild = (worker: Thing, what: ThingTemplate, a: number, b: number): void => order(T.MSG_DOZER_CONSTRUCT, worker, number(what), at(spot(a, b)), real(0))
const unfinished = (): Thing[] => [...things()].filter(o => o.testStatus(S.OBJECT_STATUS_UNDER_CONSTRUCTION))
/** Everything that has to stand before somebody may build this, far off */
function prepare(what: ThingTemplate): ThingTemplate {
  for (let i = 0; i < what.getPrereqCount(); i++) {
    const needed = what.getNthPrereq(i).m_prereqUnits[0]?.unit
    if (needed && ![...things()].some(o => o.getTemplate() === needed)) put(me, prepare(needed), -330, -330 + 220 * [...things()].filter(o => kindOf(o, K.KINDOF_STRUCTURE) && o.getPosition()!.x < x - 300).length)
  }
  return what
}
/** Begun by a worker of its own, who stands so far off */
function begin(what: ThingTemplate, a = 0, b = 0, away = -110): [site: Thing, worker: Thing] {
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
function finish(site: Thing): void {
  run(150, () => site.getConstructionPercent() > 0)
  site.setConstructionPercent(99)
  run(400, () => site.getConstructionPercent() < 0)
}
const wound = (o: Thing, by: number): void => o.getBodyModule()!.internalChangeHealth(Math.fround(-by))
const isIn = (who: Thing, what: Thing): boolean => who.getContainedBy() === what
/** Does its middle lie where the ground belongs to this building? */
function isInside(who: Thing, what: Thing): boolean {
  const { x: a, y: b } = who.getPosition()!
  return isThere(what) && G.TheAI!.pathfinder()!.getCell(PathfindLayerEnum.LAYER_GROUND, Math.floor(a / 10), Math.floor(b / 10))?.getObstacleID() === what.getID()
}
const near = (o: Thing, a: number, b: number): number => hypot(o.getPosition()!.x - x - a, o.getPosition()!.y - y - b)
function powerOf(o: Thing, type?: P): SpecialPowerModuleInterface {
  for (const m of o.getBehaviorModules()) {
    const power = m.getSpecialPower()
    if (power && (type === undefined || power.getSpecialPowerTemplate()!.getSpecialPowerType() === type)) return power
  }
  throw new Error('It has no such power.')
}
const usePower = (o: Thing, power: SpecialPowerModuleInterface, place: Coord3D): void => order(T.MSG_DO_SPECIAL_POWER_AT_LOCATION, o, int(power.getSpecialPowerTemplate()!.getID()), at(place), real(0), id(null), int(0), id(o))
const useOn = (o: Thing, power: SpecialPowerModuleInterface, target: Thing): void => order(T.MSG_DO_SPECIAL_POWER_AT_OBJECT, o, int(power.getSpecialPowerTemplate()!.getID()), id(target), int(0), id(null))
const shotsIn = (frames: number, act: () => void): number => {
  const come = newcomers(), seen = new Set<number>()
  act()
  run(frames, () => {
    for (const o of come()) if (kindOf(o, K.KINDOF_PROJECTILE)) seen.add(o.getID())
    return false
  })
  return seen.size
}
/** A soldier who can capture, and has waited long enough */
function capturer(a: number, b: number): [Thing, SpecialPowerModuleInterface] {
  const type = P.SPECIAL_INFANTRY_CAPTURE_BUILDING
  const soldier = put(me, unit(t => t.getBehaviorModuleInfo().m_info.some(({ second }) => (second as { m_specialPowerTemplate?: { getSpecialPowerType(): number } }).m_specialPowerTemplate?.getSpecialPowerType() === type)), a, b)
  for (let upgrade = G.TheUpgradeCenter!.firstUpgradeTemplate(); upgrade; upgrade = upgrade.friend_getNext()) if (soldier.affectedByUpgrade(upgrade)) me.addUpgrade(upgrade, UpgradeStatusType.UPGRADE_STATUS_COMPLETE)
  soldier.updateUpgradeModules()
  const power = powerOf(soldier, type)
  run(1500, () => power.getPercentReady() >= 1)
  return [soldier, power]
}

interface Result { fault: boolean; right: boolean; says: string | number }
const scenes: Record<string, () => Result> = {
  storm() {
    const storm = [...buildings.keys()].filter(t => kindOf(t, K.KINDOF_FS_SUPERWEAPON)).map(t => put(me, t, 0, 0)).filter(o => isArmedByPower(o) || void G.TheGameLogic!.destroyObject(o))[0]!
    run(5)
    const early = shotsIn(250, () => order(T.MSG_DO_FORCE_ATTACK_GROUND, storm, at(spot(250, 250))))
    order(T.MSG_DO_STOP, storm)
    run(400)
    const power = powerOf(storm)
    power.setReadyFrame(now())
    const later = shotsIn(400, () => usePower(storm, power, spot(250, 250)))
    return { fault: early > 0, right: later > 0, says: `${early} rockets before the time, ${later} at it` }
  },
  unfinishedPower() {
    const [site] = begin(building(t => kindOf(t, K.KINDOF_FS_SUPERWEAPON)))
    const before = powerOf(site).getPercentReady()
    finish(site)
    const power = powerOf(site), after = power.getPercentReady()
    power.setReadyFrame(now())
    return { fault: before === 1, right: after < 0.01 && power.isReady(), says: `ready to ${Math.round(before * 100)} of 100 while it is built` }
  },
  supplies() {
    const zone = building(t => partOf(t, 'OCLUpdate') !== null), delay = partOf<OCLUpdateModuleData>(zone, 'OCLUpdate')!.m_minDelay
    const [site] = begin(zone)
    run(150, () => site.getConstructionPercent() > 0)
    site.setConstructionPercent(98)
    for (let i = 0; i < 300 && site.getConstructionPercent() >= 0; i++) {
      site.setDisabledUntil(D.DISABLED_SUBDUED, now() + 20)
      run(1)
    }
    const done = now(), come = newcomers()
    run(delay + 200, () => come().some(o => kindOf(o, K.KINDOF_AIRCRAFT)))
    const waited = now() - done
    return { fault: waited < delay / 2, right: waited < delay + 200, says: `the first drop after ${waited} frames of ${delay}` }
  },
  tunnel() {
    const kind = building(t => partOf(t, 'TunnelContain') !== null), home = put(me, prepare(kind), -200, 0), soldier = put(me, infantry(), -160, -40)
    run(10)
    order(T.MSG_ENTER, soldier, id(null), id(home))
    run(300, () => isIn(soldier, home))
    const [site] = begin(kind, 200, 0, -70)
    order(T.MSG_EVACUATE, site)
    run(60)
    const early = !soldier.getContainedBy()
    if (early) return { fault: true, right: true, says: 'he comes out of the unfinished one' }
    finish(site)
    order(T.MSG_EVACUATE, site)
    run(90)
    return { fault: false, right: !soldier.getContainedBy() && near(soldier, 200, 0) < 100, says: 'he comes out when it is finished' }
  },
  lastTunnel() {
    const kind = building(t => partOf(t, 'TunnelContain') !== null), home = put(me, prepare(kind), -200, 0), soldier = put(me, infantry(), -160, -40)
    run(10)
    order(T.MSG_ENTER, soldier, id(null), id(home))
    run(300, () => isIn(soldier, home))
    begin(kind, 200, 0, -70)
    order(T.MSG_SELL, home)
    run(200)
    return { fault: soldier.getContainedBy() !== null, right: isThere(soldier), says: soldier.getContainedBy() ? 'he sits in the unfinished one' : 'he comes out when the last one is sold' }
  },
  unfinishedFactory() {
    const kind = barracks(), [site, worker] = (put(me, kind, 300, 300), begin(kind)), made = first(units.keys(), t => units.get(t) === kind && t.getPrereqCount() <= 1)
    order(T.MSG_DO_STOP, worker)
    const come = newcomers()
    const makes = (): number => {
      const are = (): number => come().filter(o => o.getTemplate() === made).length, before = are()
      order(T.MSG_QUEUE_UNIT_CREATE, site, number(made), int(1))
      run(600, () => are() > before)
      return are() - before
    }
    const early = makes()
    order(T.MSG_RESUME_CONSTRUCTION, worker, id(site))
    finish(site)
    return { fault: early > 0, right: makes() > 0, says: `${early} units out of it before it stands` }
  },
  exit() {
    const kind = building(t => partOf(t, 'TunnelContain') !== null), house = put(me, kind, 0, 0), soldier = put(me, infantry(), 300, 0)
    run(5)
    order(T.MSG_EXIT, house, id(soldier))
    run(30)
    const jumped = near(soldier, 300, 0) > 100
    order(T.MSG_ENTER, soldier, id(null), id(house))
    const goesIn = run(900, () => isIn(soldier, house))
    order(T.MSG_EXIT, house, id(soldier))
    return { fault: jumped, right: goesIn && run(60, () => !soldier.getContainedBy()), says: jumped ? 'he is at a door 300 away' : 'he stays where he is' }
  },
  fromTheCar() {
    const worker = first(buildings.values(), t => kindOf(t, K.KINDOF_INFANTRY)), what = first(buildings.keys(), t => buildings.get(t) === worker && kindOf(t, K.KINDOF_FS_BARRACKS))
    const [site, he] = begin(what, 0, 0, -100), old = put(me, what, 260, -100), car = put(me, unit(t => kindOf(t, K.KINDOF_VEHICLE, K.KINDOF_TRANSPORT) && !kindOf(t, K.KINDOF_AIRCRAFT) && partOf<TransportContainModuleData>(t, 'TransportContain')?.m_initialPayload.count === 0), -20, -72)
    wound(old, 400)
    run(5)
    order(T.MSG_DO_REPAIR, he, id(old))
    run(3)
    order(T.MSG_ENTER, he, id(null), id(car))
    const goesIn = run(300, () => isIn(he, car))
    order(T.MSG_DO_MOVETO, car, at(spot(250, -250)))
    run(250)
    order(T.MSG_DO_MOVETO, car, at(spot(-20, -72)))
    const before = site.getConstructionPercent()
    run(400)
    const built = site.getConstructionPercent() - before
    order(T.MSG_EVACUATE, car)
    run(60)
    order(T.MSG_RESUME_CONSTRUCTION, he, id(site))
    const from = site.getConstructionPercent()
    return { fault: built > 1, right: goesIn && (from < 0 || run(300, () => site.getConstructionPercent() > from + 1 || site.getConstructionPercent() < 0)), says: `${max(0, built).toFixed(0)} of 100 built from inside` }
  },
  throughWalls() {
    const house = put(enemy, factory(), 0, 0), [soldier, power] = capturer(-150, -20)
    useOn(soldier, power, house)
    run(5)
    order(T.MSG_DO_MOVETO, soldier, at(spot(200, 0)))
    let inside = 0
    const arrives = run(700, () => {
      if (isInside(soldier, house)) inside++
      return near(soldier, 200, 0) < 60
    })
    return { fault: inside > 20, right: arrives, says: `${inside} frames inside of the walls` }
  },
  captureFromInside() {
    const house = put(enemy, factory(), 0, 0), [soldier, power] = capturer(-150, -20)
    useOn(soldier, power, house)
    run(5)
    order(T.MSG_DO_MOVETO, soldier, at(spot(200, 0)))
    run(400, () => isInside(soldier, house) && near(soldier, 0, 0) < 40)
    order(T.MSG_DO_STOP, soldier)
    run(60)
    const inside = isInside(soldier, house)
    run(1500, () => power.getPercentReady() >= 1)
    useOn(soldier, power, house)
    return { fault: inside, right: run(1500, () => house.getControllingPlayer() === me), says: inside ? 'captured from inside' : 'captured from outside' }
  },
  dozerInside() {
    const house = put(me, factory(), 0, 0), dozer = put(me, buildings.get(house.getTemplate()!)!, -150, -20)
    wound(house, house.getBodyModule()!.getMaxHealth() / 2)
    run(5)
    order(T.MSG_DO_REPAIR, dozer, id(house))
    run(5)
    order(T.MSG_DO_MOVETO, dozer, at(spot(200, 0)))
    run(400, () => isInside(dozer, house) && near(dozer, 0, 0) < 40)
    order(T.MSG_DO_STOP, dozer)
    run(150)
    const inside = isInside(dozer, house), health = house.getBodyModule()!.getHealth()
    order(T.MSG_DO_REPAIR, dozer, id(house))
    return { fault: inside, right: run(400, () => house.getBodyModule()!.getHealth() > health + 5), says: inside ? 'the dozer stands inside' : 'the dozer stands outside' }
  },
  overOneself() {
    const [site, worker] = begin(barracks(), 0, 0, 0)
    run(120)
    return { fault: isInside(worker, site), right: site.getConstructionPercent() > 0, says: isInside(worker, site) ? 'he builds it from below' : 'he builds it from beside' }
  },
  outOfReach() {
    const { TERRAIN_RESTRICTIONS, CLEAR_PATH, NO_OBJECT_OVERLAP } = BuildAssistant_LocalLegalToBuildOptions
    const kind = prepare(barracks()), worker = put(me, buildings.get(kind)!, 0, 0), extent = new Region3D(), far = new Coord3D()
    G.TheTerrainLogic!.getExtent(extent)
    run(5)
    const isLegal = (place: Coord3D, options: number, who: Thing | null): boolean => G.TheBuildAssistant!.isLocationLegalToBuild(place, kind, 0, options, who, me) === LegalBuildCode.LBC_OK
    search: for (let a = extent.lo.x + 100; a < extent.hi.x - 100; a += 20) for (let b = extent.lo.y + 100; b < extent.hi.y - 100; b += 20) {
      far.set(new Coord3D(Math.fround(a), Math.fround(b), G.TheTerrainLogic!.getGroundHeight(Math.fround(a), Math.fround(b))))
      if (isLegal(far, TERRAIN_RESTRICTIONS | NO_OBJECT_OVERLAP, null) && !isLegal(far, CLEAR_PATH, worker)) break search
    }
    const isBegun = (): boolean => unfinished().some(o => hypot(o.getPosition()!.x - far.x, o.getPosition()!.y - far.y) < 20)
    orderToBuild(worker, kind, 0, 0)
    order(T.MSG_DOZER_CONSTRUCT, worker, number(kind), at(far), real(0))
    run(3)
    const early = isBegun()
    orderToBuild(worker, kind, 250, 0)
    run(3)
    return { fault: early, right: unfinished().some(o => near(o, 250, 0) < 20), says: early ? 'begun where no way leads' : 'nothing where no way leads' }
  },
  oldWay() {
    const kind = prepare(barracks()), dozer = put(me, buildings.get(kind)!, 0, -150), driver = put(enemy, tank(), -200, 0)
    run(5)
    order(T.MSG_DO_MOVETO, driver, at(spot(200, 0)))
    run(15)
    orderToBuild(dozer, kind, 0, 0)
    run(3)
    const site = unfinished()[0]!
    let inside = 0
    const arrives = run(700, () => {
      if (isInside(driver, site)) inside++
      return near(driver, 200, 0) < 60
    })
    return { fault: inside > 20, right: arrives, says: `${inside} frames inside of the walls` }
  },
  onePlace() {
    const kind = prepare(barracks()), men = [-40, 0, 40].map(a => put(me, buildings.get(kind)!, a, -110))
    run(5)
    for (const man of men) orderToBuild(man, kind, 0, 0)
    run(3)
    const together = unfinished().length
    orderToBuild(men[2]!, kind, 260, 0)
    run(3)
    return { fault: together > 1, right: unfinished().length === together + 1, says: `${together} in one place` }
  },
  power() {
    const energy = (): number => me.getEnergy()!.getProduction(), plant = put(me, building(t => partOf(t, 'OverchargeBehavior') !== null), 0, 0)
    run(5)
    const plain = energy()
    for (let i = 0; i < 3; i++) {
      plant.setDisabledUntil(D.DISABLED_SUBDUED, now() + 20)
      run(3)
      order(T.MSG_TOGGLE_OVERCHARGE, plant)
      run(30)
      order(T.MSG_TOGGLE_OVERCHARGE, plant)
      run(3)
    }
    const after = energy()
    order(T.MSG_TOGGLE_OVERCHARGE, plant)
    run(3)
    return { fault: after > plain, right: energy() > after, says: `${plain} before and ${after} after` }
  },
  lostPower() {
    const energy = (): number => me.getEnergy()!.getProduction(), kind = building(t => t.getEnergyProduction() > 0)
    put(me, kind, 260, 0)
    const [site] = begin(kind), plain = energy()
    site.setDisabledUntil(D.DISABLED_SUBDUED, now() + 60)
    run(3)
    site.kill()
    run(100)
    const after = energy(), [second] = begin(kind)
    finish(second)
    return { fault: after < plain, right: energy() > after, says: `${plain} before and ${after} after` }
  },
  pair() {
    const kind = first(units.values(), t => (partOf<ProductionUpdateModuleData>(t, 'ProductionUpdate')?.m_quantityModifiers.length ?? 0) > 0), house = put(me, kind, 0, 0)
    const soldier = G.TheThingFactory!.findTemplate(partOf<ProductionUpdateModuleData>(kind, 'ProductionUpdate')!.m_quantityModifiers[0]!.m_templateName)!, money = (): number => me.getMoney()!.countMoney()
    run(5)
    const before = money(), come = newcomers(), are = (): number => come().filter(o => o.getTemplate() === soldier).length
    order(T.MSG_QUEUE_UNIT_CREATE, house, number(soldier), int(1))
    run(2000, () => are() > 0)
    order(T.MSG_CANCEL_UNIT_CREATE, house, int(1))
    run(3)
    const paid = before - money(), first1 = are()
    order(T.MSG_QUEUE_UNIT_CREATE, house, number(soldier), int(2))
    run(3)
    order(T.MSG_CANCEL_UNIT_CREATE, house, int(2))
    run(3)
    return { fault: paid === 0, right: before - money() === paid, says: `${first1} for ${paid}` }
  },
  crate() {
    const kind = first(templates(), t => (partOf<ModuleData & { m_money?: number }>(t, 'MoneyCrateCollide') !== null)), some = [[-6, -6], [6, 6], [-6, 6], [6, -6]].map(([a, b]) => put(me, tank(), a!, b!)), money = (): number => me.getMoney()!.countMoney()
    const take = (): number => {
      const before = money()
      put(null, kind, 0, 0)
      run(10)
      return money() - before
    }
    for (const o of some) o.setDisabled(D.DISABLED_PARALYZED)
    run(5)
    const all = take()
    for (const o of some.slice(1)) G.TheGameLogic!.destroyObject(o)
    run(5)
    const one = take()
    return { fault: all > one, right: one > 0, says: `${all} for four, ${one} for one` }
  },
  speaker() {
    const gun = put(me, unit(t => t.m_weaponTemplateSets.some(set => set.isSharedReloadTime()) && kindOf(t, K.KINDOF_VEHICLE)), 0, 0), target = put(enemy, factory(), 220, 0)
    target.getBodyModule()!.setMaxHealth(1e6, MaxHealthChangeType.FULLY_HEAL)
    const plain = shotsIn(1500, () => order(T.MSG_DO_FORCE_ATTACK_OBJECT, gun, id(target)))
    let shots = 0
    for (let i = 0; i < 150; i++) shots += shotsIn(10, () => (i % 2 ? gun.clearWeaponBonusCondition(Bonus.WEAPONBONUSCONDITION_ENTHUSIASTIC) : gun.setWeaponBonusCondition(Bonus.WEAPONBONUSCONDITION_ENTHUSIASTIC)))
    return { fault: shots > 2 * plain, right: plain > 0 && shots >= plain, says: `${plain} shots alone, ${shots} at the edge of a tower` }
  },
  truck() {
    const dock = first(templates(), t => partOf(t, 'SupplyWarehouseDockUpdate') !== null && kindOf(t, K.KINDOF_STRUCTURE)), centre = building(t => partOf(t, 'SupplyCenterDockUpdate') !== null), money = (): number => me.getMoney()!.countMoney()
    const pile = put(null, dock, 0, 0)
    put(me, centre, 0, 700)
    run(5)
    for (const o of things()) if (kindOf(o, K.KINDOF_HARVESTER)) G.TheGameLogic!.destroyObject(o)
    const truck = put(me, unit(t => kindOf(t, K.KINDOF_HARVESTER, K.KINDOF_VEHICLE) && !kindOf(t, K.KINDOF_AIRCRAFT)), 110, 0, Math.PI), wall = building(t => partOf(t, 'TunnelContain') !== null), ring: Thing[] = []
    for (let i = 0; i < 26; i++) ring.push(put(me, wall, 180 * Math.cos(i * Math.PI / 13), 180 * Math.sin(i * Math.PI / 13)))
    run(5)
    const before = money()
    order(T.MSG_DOCK, truck, id(pile))
    run(2000)
    const shut = money() - before
    for (const o of ring) G.TheGameLogic!.destroyObject(o)
    run(5)
    order(T.MSG_DOCK, truck, id(pile))
    return { fault: shut > 0, right: run(3500, () => money() - before > shut), says: `${shut} while it is shut in` }
  },
  noButton() {
    const oil = put(null, first(templates(), t => kindOf(t, K.KINDOF_STRUCTURE, K.KINDOF_TECH_BUILDING) && partOf(t, 'AutoDepositUpdate') !== null), 0, 0), own = put(me, barracks(), 260, 0)
    oil.setTeam(me.getDefaultTeam()!)
    run(5)
    order(T.MSG_SELL, oil)
    order(T.MSG_SELL, own)
    run(250)
    return { fault: !isThere(oil), right: !isThere(own), says: isThere(oil) ? 'only his own building is sold' : 'the oil derrick is sold too' }
  },
  inTheAir() {
    const ship = put(me, unit(t => kindOf(t, K.KINDOF_AIRCRAFT, K.KINDOF_TRANSPORT) && t.getBehaviorModuleInfo().m_info.some(({ first: name }) => /Contain$/.test(name))), 0, 0), soldier = put(me, infantry(), 60, 0)
    const height = (): number => ship.getPosition()!.z - G.TheTerrainLogic!.getGroundHeight(ship.getPosition()!.x, ship.getPosition()!.y)
    run(60)
    ship.getContain()!.addToContain(soldier)
    run(10)
    order(T.MSG_EVACUATE, ship)
    run(500, () => !soldier.getContainedBy())
    order(T.MSG_DO_MOVETO, ship, at(spot(5, 5)))
    run(150, () => height() > 50)
    order(T.MSG_ENTER, soldier, id(null), id(ship))
    const goesIn = run(600, () => isIn(soldier, ship))
    return { fault: height() > 30, right: goesIn, says: `he gets in ${height().toFixed(0)} above the ground` }
  },
  hidden() {
    const spy = put(me, unit(t => kindOf(t, K.KINDOF_INFANTRY) && t.getBehaviorModuleInfo().m_info.some(({ first: name, second }) => name === 'StealthUpdate' && (second as { m_innateStealth?: boolean }).m_innateStealth === true)), 0, 0)
    run(200)
    const isHidden = (): boolean => spy.testStatus(S.OBJECT_STATUS_STEALTHED) && !spy.testStatus(S.OBJECT_STATUS_DETECTED), before = isHidden()
    spy.setDisabledUntil(D.DISABLED_EMP, now() + 300)
    run(10)
    put(enemy, unit(t => kindOf(t, K.KINDOF_VEHICLE, K.KINDOF_CAN_ATTACK) && partOf(t, 'StealthDetectorUpdate') !== null), 50, 0)
    run(100)
    const during = isHidden()
    run(400)
    return { fault: before && during, right: before && !isHidden(), says: during ? 'a detector does not find him' : 'a detector finds him' }
  },
  shield() {
    const kind = barracks(), hits = (isShielded: boolean): number => {
      const shooter = put(me, tank(), -140, 0), house = put(enemy, factory(), 90, 0), health = house.getBodyModule()!.getHealth()
      let site: Thing | null = null
      if (isShielded) {
        put(enemy, kind, 300, 300)
        const worker = put(enemy, buildings.get(kind)!, -45, -120)
        run(5)
        orderToBuild(worker, kind, -45, 0)
        run(3)
        site = unfinished()[0] ?? null
        G.TheGameLogic!.destroyObject(worker)
      }
      run(5)
      order(T.MSG_DO_ATTACK_OBJECT, shooter, id(house))
      const went = !run(120, () => near(shooter, -140, 0) > 40)
      const lost = health - house.getBodyModule()!.getHealth()
      for (const o of [shooter, house, site]) if (o && isThere(o)) G.TheGameLogic!.destroyObject(o)
      run(5)
      return went ? lost : 0
    }
    const free = hits(false), shielded = hits(true)
    return { fault: shielded < free, right: free > 0, says: `${free.toFixed(0)} damage without a building begun before it, ${shielded.toFixed(0)} with one` }
  },
  crateGone() {
    const scrap = first(templates(), t => partOf(t, 'SalvageCrateCollide') !== null), money = first(templates(), t => partOf(t, 'MoneyCrateCollide') !== null), kind = prepare(barracks())
    const survives = (t: ThingTemplate, a: number): boolean => {
      const crate = put(null, t, a, 0), worker = put(me, buildings.get(kind)!, a, -120)
      run(5)
      orderToBuild(worker, kind, a, 0)
      run(3)
      return isThere(crate)
    }
    const prize = survives(money, 0), waste = survives(scrap, 250)
    return { fault: !prize, right: !waste && unfinished().length > 0, says: prize ? 'the money stays, and scrap is cleared away' : 'the money is gone' }
  },
  trap() {
    const trap = put(me, building(t => partOf(t, 'DemoTrapUpdate') !== null), 0, 0), kind = building(t => partOf(t, 'TunnelContain') !== null)
    for (let i = 0; i < kind.getPrereqCount(); i++) put(enemy, kind.getNthPrereq(i).m_prereqUnits[0]!.unit!, 300, 300)
    const worker = put(enemy, buildings.get(kind)!, 38, -120)
    run(60)
    orderToBuild(worker, kind, 38, 0)
    run(3)
    G.TheGameLogic!.destroyObject(worker)
    run(100)
    const early = !isThere(trap), isBegun = unfinished().length > 0 || early
    put(enemy, infantry(), -20, 20)
    return { fault: early, right: isBegun && (early || run(100, () => !isThere(trap))), says: early ? 'a building that is begun sets it off' : 'a soldier sets it off, and no building' }
  },
  guards() {
    const plane = put(me, unit(t => kindOf(t, K.KINDOF_AIRCRAFT, K.KINDOF_CAN_ATTACK) && !kindOf(t, K.KINDOF_TRANSPORT) && partOf(t, 'JetAIUpdate') !== null && !kindOf(t, K.KINDOF_NO_GARRISON)), -60, -60), kind = barracks()
    put(enemy, kind, 330, 330)
    const worker = put(enemy, buildings.get(kind)!, 40, -120)
    run(10)
    order(T.MSG_DO_GUARD_POSITION, plane, at(spot(-60, -60)), int(0))
    orderToBuild(worker, kind, 40, 0)
    run(3)
    const site = unfinished()[0] ?? null
    G.TheGameLogic!.destroyObject(worker)
    const aims = (target: Thing | null): boolean => run(300, () => target !== null && plane.getAI()!.getCurrentVictim() === target), early = aims(site)
    if (site && isThere(site)) G.TheGameLogic!.destroyObject(site)
    const soldier = put(enemy, tank(), 60, -100)
    soldier.setDisabled(D.DISABLED_PARALYZED)
    return { fault: early, right: early || aims(soldier), says: early ? 'it shoots at the building that is begun' : 'it shoots at what can do harm' }
  },
  plan() {
    const house = put(me, building(t => partOf(t, 'BattlePlanUpdate') !== null), 0, 0), mine = put(me, tank(), 200, 0), other = put(enemy, tank(), 900, 600), bonus = Bonus.WEAPONBONUSCONDITION_BATTLEPLAN_SEARCHANDDESTROY
    run(5)
    order(T.MSG_DO_SPECIAL_POWER, house, int(powerOf(house, P.SPECIAL_CHANGE_BATTLE_PLANS).getSpecialPowerTemplate()!.getID()), int(CommandOption.OPTION_THREE), id(null))
    const has = run(900, () => mine.testWeaponBonusCondition(bonus))
    house.setTeam(enemy.getDefaultTeam()!)
    run(5)
    return { fault: mine.testWeaponBonusCondition(bonus), right: has && (mine.testWeaponBonusCondition(bonus) || other.testWeaponBonusCondition(bonus)), says: mine.testWeaponBonusCondition(bonus) ? 'the old owner keeps it' : 'the new owner has it' }
  },
}

/** One game with one scene, in a process of its own */
function play(name: string): Result {
  mountFolder('', nodeFolder(resolve(game!)))
  mountFolder('ZH_Generals', nodeFolder(resolve(game!, 'ZH_Generals')))
  setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
  G.TheVersion = new Version()
  G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
  const engine = new HeadlessGameEngine()
  G.TheGameEngine = engine
  engine.init_int_char(2, ['faults', '-headless'])
  const sizeOf = ({ m_extent: { lo, hi } }: { m_extent: Region3D }): number => (hi.x - lo.x) * (hi.y - lo.y)
  const [path] = [...G.TheMapCache!].filter(([, map]) => map.m_isMultiplayer && map.m_isOfficial).sort((a, b) => sizeOf(b[1]) - sizeOf(a[1]) || (a[0] < b[0] ? -1 : 1))[0]!
  const behind = `${values.large ? 'R1:' : ''}${values.closed ? `F${REPAIRS}:` : ''}`
  start(`skirmish US=1;SR=0;SC=50000;O=N;M=07maps/${path.split(/[\\/]/).at(-2)};MC=0;MS=0;SD=3;C=100;S=HA,1,0,TT,0,2,-1,-1,1:HB,2,0,TT,1,3,-1,-1,1:X:X:X:X:X:X:${behind};`)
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
  buildings = offers(t => kindOf(t, K.KINDOF_DOZER))
  units = offers(t => kindOf(t, K.KINDOF_STRUCTURE))
  return scenes[name]!()
}

if (values.scene) {
  console.log(JSON.stringify(play(values.scene)))
  process.exit(0)
}
const names = Object.keys(scenes).filter(name => !values.only || values.only.split(',').includes(name)), results = new Map<string, Result | string>()
const games = names.flatMap(name => [false, true].map(isClosed => ({ name, isClosed })))
await Promise.all(Array.from({ length: Number(values['at-once']) }, async () => {
  for (let next = games.shift(); next; next = games.shift()) {
    const { name, isClosed } = next
    try {
      const { stdout } = await promisify(execFile)(process.execPath, [...process.execArgv, process.argv[1]!, game, '--scene', name, ...(values.large ? ['--large'] : []), ...(isClosed ? ['--closed'] : [])])
      results.set(`${name} ${isClosed}`, JSON.parse(stdout.trim().split('\n').at(-1)!) as Result)
    } catch (error) {
      results.set(`${name} ${isClosed}`, String((error as { stderr?: string }).stderr ?? error).split('\n').find(line => /Error/.test(line)) ?? String(error))
    }
  }
}))
let isWrong = false
for (const name of names) {
  const [open, closed] = [false, true].map(isClosed => results.get(`${name} ${isClosed}`)!) as [Result | string, Result | string]
  const isRight = typeof open !== 'string' && typeof closed !== 'string' && (open.fault || values.large) && !closed.fault && open.right && closed.right
  isWrong ||= !isRight
  const say = (result: Result | string): string => (typeof result === 'string' ? result : `${result.says}${result.right ? '' : ', AND WHAT IS RIGHT DOES NOT WORK'}`)
  console.log(`${!isRight ? 'WRONG   ' : (open as Result).fault ? 'repaired' : 'absent  '} ${name}: ${say(open)} | ${say(closed)}`)
}
process.exit(isWrong ? 1 : 0)
