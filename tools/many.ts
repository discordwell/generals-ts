// Scenes with many units, for whoever measures: judge/many.ts plays them without a screen, tools/play.ts in a page. Each function gets all of src/engine/all.ts and can be sent to the worker of a page as it stands,
// so it uses nothing else of this file. What a scene needs it finds in the player's own files by what it is.

import type { Coord3D, ThingTemplate } from '../src/engine/all.ts'

type EngineType = typeof import('../src/engine/all.ts')

/**
 * places: each to a place of its own, by an order of its own. block: all stand together and get one order. armies: two blocks attack each other.
 * gap, bridge, water: a block of several kinds, through the narrowest place of the map, over a bridge, and by the longest way round.
 */
export const SCENES = ['places', 'block', 'armies', 'gap', 'bridge', 'water'] as const

export interface Many {
  scene: (typeof SCENES)[number]
  /** In `armies` of each side */
  count: number
  /** Of the list of kindsOf. Several take turns. None: a tank, and in the scenes with several kinds a tank, a lighter vehicle and a soldier, each the one in the middle by price. */
  kinds: number[]
}

interface Unit {
  id: number
  x: number
  y: number
  goalX: number
  goalY: number
  /** Frames from the order until it was on its way, had gone and had arrived. -1 as long as it has not. */
  started: number
  went: number
  arrived: number
}
export interface Running extends Many {
  units: Unit[]
  /** Who gets which one at the start: a click for all of a player */
  orders: { player: number; ids: number[]; x: number; y: number; isAttack: boolean }[]
  /** The frame of the order */
  began: number
  /** Who stands this near to the goal is there: as much room as all of them take, half as much again and a little */
  near: number
  /** From the middle of the block straight to the goal, and by the way that a unit finds */
  distance: number
  way: number
}

/** What has become of the units. */
export interface Standing {
  /** Since the order */
  frame: number
  alive: number
  /** Has or had a path, since the order */
  started: number
  waiting: number
  /** Is 15 away from where it stood */
  went: number
  /** Stands still near its goal */
  arrived: number
  /** Has gone, stands still, and not near its goal */
  gaveUp: number
}

/** All that walks or drives, fights and can be built, in the order of the player's files. */
export function kindsOf(Engine: EngineType): ThingTemplate[] {
  const { BuildableStatus, G, KindOfType: K } = Engine
  const kinds: ThingTemplate[] = []
  for (let template = G.TheThingFactory!.firstTemplate(); template; template = template.friend_getNextTemplate()) {
    const isUnit = (template.isKindOf(K.KINDOF_VEHICLE) || template.isKindOf(K.KINDOF_INFANTRY)) && ![K.KINDOF_AIRCRAFT, K.KINDOF_DOZER, K.KINDOF_HARVESTER, K.KINDOF_BOAT, K.KINDOF_DRONE, K.KINDOF_IGNORED_IN_GUI, K.KINDOF_MOB_NEXUS].some(kind => template.isKindOf(kind))
    if (isUnit && template.isKindOf(K.KINDOF_CAN_ATTACK) && template.isKindOf(K.KINDOF_SELECTABLE) && template.isBuildableItem() && template.getBuildable() === BuildableStatus.BSTATUS_YES) kinds.push(template)
  }
  return kinds
}

/** Puts the units on the map. */
export function placeMany(Engine: EngineType, { scene, count, kinds }: Many, all: ThingTemplate[]): Running {
  ;(globalThis as { rust?: { rest?(): void } }).rust?.rest?.() // What is put there goes over to the rules, and they may make nobody meanwhile.
  const { Coord3D, G, KindOfType, Large, Region3D } = Engine
  const terrain = G.TheTerrainLogic!, pathfinder = G.TheAI!.pathfinder()!
  const at = (x: number, y: number): Coord3D => new Coord3D(Math.fround(x), Math.fround(y), terrain.getGroundHeight(Math.fround(x), Math.fround(y)))
  const players = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => G.ThePlayerList!.getNthPlayer(i)!).filter(player => player.isPlayableSide() && !player.isPlayerObserver())
  if (kinds.length === 0) {
    const middleOf = (is: (template: ThingTemplate) => boolean): number => {
      const some = all.filter(is).sort((a, b) => a.friend_getBuildCost() - b.friend_getBuildCost())
      return all.indexOf(some[some.length >> 1]!)
    }
    const isVehicle = (template: ThingTemplate): boolean => template.isKindOf(KindOfType.KINDOF_VEHICLE) && !template.isKindOf(KindOfType.KINDOF_TRANSPORT)
    kinds = [middleOf(template => isVehicle(template) && template.getCrusherLevel() > 1)]
    if (scene !== 'places' && scene !== 'block') kinds.push(middleOf(template => isVehicle(template) && template.getCrusherLevel() === 0), middleOf(template => template.isKindOf(KindOfType.KINDOF_INFANTRY)))
  }
  const templates = kinds.map(kind => all[kind]!)

  // The largest one says how far they stand from each other: a cell stays free between them.
  const cells = Math.round(Math.max(...templates.map(template => template.getTemplateGeometryInfo().getBoundingCircleRadius())) / 5) + 1
  const step = cells * 10, half = Math.ceil(cells / 2)
  const extent = new Region3D()
  terrain.getExtent(extent)
  const isClear = (x: number, y: number): boolean => {
    const cell = pathfinder.getCell(1, x, y)
    return cell !== null && cell.getType() === 0
  }
  interface Spot { x: number; y: number }
  const zones = new Map<number, Spot[]>()
  for (let i = Math.floor(extent.lo.x / 10) + 6; i < extent.hi.x / 10 - 6; i += cells) for (let j = Math.floor(extent.lo.y / 10) + 6; j < extent.hi.y / 10 - 6; j += cells) {
    let isFree = true
    for (let a = -half; a <= half && isFree; a++) for (let b = -half; b <= half && isFree; b++) isFree = isClear(i + a, j + b) && pathfinder.getCell(1, i + a, j + b)!.getFlags() === 0
    if (!isFree) continue
    const zone = pathfinder.m_zoneManager.getEffectiveZone(1, false, pathfinder.getCell(1, i, j)!.getZone())
    if (!zones.has(zone)) zones.set(zone, [])
    zones.get(zone)!.push({ x: i * 10 + 5, y: j * 10 + 5 })
  }
  const spots = [...zones.values()].sort((a, b) => b.length - a.length)[0] ?? []
  const needed = scene === 'armies' ? 2 * count : count
  if (spots.length < needed) throw new Error(`There is room for ${spots.length} on this map.`)
  const far = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y)
  let seed = 7
  const shuffle = <T>(list: T[]): T[] => {
    for (let i = list.length - 1; i > 0; i--) {
      seed = (seed * 48271) % 2147483647
      const j = seed % (i + 1)
      ;[list[i], list[j]] = [list[j]!, list[i]!]
    }
    return list
  }

  const units: Unit[] = []
  const put = (army: number, spot: Spot, goal: Spot): number => {
    const object = G.TheThingFactory!.newObject(templates[units.length % templates.length]!, players[army]!.getDefaultTeam())!
    object.setPosition(at(spot.x, spot.y))
    object.setOrientation(Math.fround(Math.atan2(goal.y - spot.y, goal.x - spot.x)))
    units.push({ id: object.getID(), x: spot.x, y: spot.y, goalX: goal.x, goalY: goal.y, started: -1, went: -1, arrived: -1 })
    return object.getID()
  }
  const size = Math.sqrt(count / Math.PI) * step
  const orders: Running['orders'] = []

  if (scene === 'places') {
    const chosen = shuffle([...spots]).slice(0, count)
    chosen.forEach((spot, i) => {
      const goal = chosen[(i + (count >> 1)) % count]!
      put(0, spot, goal)
    })
    return { scene, count, kinds, units, orders, began: 0, near: 40, distance: 0, way: 0 }
  }

  // Middles of blocks: places with the most room around them.
  const room = (middle: Spot): number => spots.reduce((sum, spot) => sum + (far(middle, spot) < 1.15 * size ? 1 : 0), 0)
  const middles = shuffle([...spots]).slice(0, 300).map(spot => ({ ...spot, room: room(spot) })).sort((a, b) => b.room - a.room)
  const roomy = middles.filter(middle => middle.room >= 0.7 * middles[0]!.room)
  const blocked = (a: Spot, b: Spot): number => {
    let sum = 0
    for (let d = 0; d < far(a, b); d += 10) if (!isClear(Math.floor((a.x + ((b.x - a.x) * d) / far(a, b)) / 10), Math.floor((a.y + ((b.y - a.y) * d) / far(a, b)) / 10))) sum++
    return sum
  }
  const pairs = roomy.flatMap((a, i) => roomy.slice(i + 1).map(b => ({ a: a as Spot, b: b as Spot, far: far(a, b) })))

  /** How long the way is, how many cells are free beside it where it is narrowest, and whether it goes over a bridge. The original's path finder looks for it, so that a scene is the same by all rules. */
  interface Way { length: number; width: number; isOverBridge: boolean }
  const template = templates[0]!
  const wayFrom = (a: Spot, b: Spot): Way | null => {
    const isLarge = Large.on
    Large.on = false
    const scout = G.TheThingFactory!.newObject(template, players[0]!.getDefaultTeam())!
    scout.setPosition(at(a.x, a.y))
    const path = pathfinder.findPath(scout, scout.getAIUpdateInterface()!.getLocomotorSet(), at(a.x, a.y), at(b.x, b.y))
    G.TheGameLogic!.destroyObject(scout)
    Large.on = isLarge
    if (path === null) return null
    const found: Way = { length: 0, width: 99, isOverBridge: false }
    for (let node = path.getFirstNode(); node; node = node.getNextOptimized()) {
      const [from, next] = [node.getPosition(), node.getNextOptimized()?.getPosition()]
      found.isOverBridge ||= node.getLayer() > 1
      if (!next) break
      const length = Math.hypot(next.x - from.x, next.y - from.y)
      for (let d = 0; d < length; d += 10) {
        const [x, y] = [Math.floor((from.x + ((next.x - from.x) * d) / length) / 10), Math.floor((from.y + ((next.y - from.y) * d) / length) / 10)]
        let free = 0
        for (; free < found.width; free++) {
          let isFree = true
          for (let side = -free; side <= free && isFree; side++) isFree = isClear(x + side, y - free) && isClear(x + side, y + free) && isClear(x - free, y + side) && isClear(x + free, y + side)
          if (!isFree) break
        }
        found.width = free
      }
      found.length += length
    }
    path.destroy()
    return found
  }

  let best: { a: Spot; b: Spot; way: number } | null = null
  if (scene === 'block' || scene === 'armies') {
    // As far apart as there is room, two armies only so far that they soon meet.
    const wanted = scene === 'block' ? Infinity : 2 * size + 400
    pairs.sort((p, q) => (scene === 'block' ? q.far - p.far : Math.abs(p.far - wanted) + 100 * blocked(p.a, p.b) - Math.abs(q.far - wanted) - 100 * blocked(q.a, q.b)))
    for (const { a, b } of pairs.slice(0, 20)) {
      const found: Way | null = wayFrom(a, b)
      if (found) best = { a, b, way: found.length }
      if (best) break
    }
  } else if (scene === 'bridge') {
    for (let bridge = terrain.getFirstBridge(); bridge && !best; bridge = bridge.getNext()) {
      const { from, to } = bridge.peekBridgeInfo()
      const length = far(from, to)
      const beside = (end: Spot, other: Spot): Spot[] => {
        const wanted = { x: end.x + ((end.x - other.x) / length) * (size + 100), y: end.y + ((end.y - other.y) / length) * (size + 100) }
        return [...middles].sort((p, q) => far(p, wanted) - far(q, wanted)).slice(0, 4)
      }
      for (const a of beside(from, to)) for (const b of beside(to, from)) {
        const found: Way | null = best ? null : wayFrom(a, b)
        if (found?.isOverBridge) best = { a, b, way: found.length }
      }
    }
  } else {
    let bestWorth = -Infinity
    pairs.sort((p, q) => blocked(q.a, q.b) - blocked(p.a, p.b))
    for (const { a, b, far } of pairs.slice(0, 40)) {
      const found: Way | null = wayFrom(a, b)
      const worth = found === null ? -Infinity : scene === 'gap' ? -found.width : found.length / far
      if (found && worth > bestWorth) [best, bestWorth] = [{ a, b, way: found.length }, worth]
    }
  }
  if (!best) throw new Error(`This map has no place for the scene ${scene}.`)
  const { a, b, way } = best
  const taken = new Set<Spot>()
  const block = (army: number, middle: Spot, goal: Spot): void => {
    const nearest = spots.filter(spot => !taken.has(spot)).sort((p, q) => far(p, middle) - far(q, middle)).slice(0, count)
    for (const spot of nearest) taken.add(spot)
    orders.push({ player: players[army]!.getPlayerIndex(), ids: nearest.map(spot => put(army, spot, goal)), x: goal.x, y: goal.y, isAttack: scene === 'armies' })
  }
  block(0, a, b)
  if (scene === 'armies') block(1, b, a)
  return { scene, count, kinds, units, orders, began: 0, near: 1.5 * size + 60, distance: far(a, b), way }
}

/** Some frames later, when they stand: the order, through the command list as clicks give it. */
export function orderMany(Engine: EngineType, running: Running): void {
  const { CommandSourceType, Coord3D, G, GameMessage, GameMessage_Type, Large } = Engine
  const at = (x: number, y: number): Coord3D => new Coord3D(x, y, G.TheTerrainLogic!.getGroundHeight(x, y))
  running.began = G.TheGameLogic!.getFrame()
  for (const unit of running.units) {
    const object = G.TheGameLogic!.findObjectByID(unit.id)
    if (object) [unit.x, unit.y] = [object.getPosition()!.x, object.getPosition()!.y]
    // Not by clicks: each of them would look for the way of a whole group first.
    if (running.scene === 'places') object?.getAIUpdateInterface()!.aiMoveToPosition(at(unit.goalX, unit.goalY), CommandSourceType.CMD_FROM_PLAYER)
  }
  const send = (type: number, player: number, give: (msg: InstanceType<typeof GameMessage>) => void): void => {
    const msg = new GameMessage(type as never)
    msg.friend_setPlayerIndex(player)
    give(msg)
    G.TheCommandList!.appendMessage(msg)
  }
  for (const { player, ids, x, y, isAttack } of running.orders) {
    // One box and one click. An order of the original holds 255 things, so there the player adds one box after the other.
    const atOnce = Large.on ? ids.length : 200
    for (let i = 0; i < ids.length; i += atOnce) {
      send(GameMessage_Type.MSG_CREATE_SELECTED_GROUP, player, msg => {
        msg.appendBooleanArgument(i === 0)
        for (const id of ids.slice(i, i + atOnce)) msg.appendObjectIDArgument(id)
      })
    }
    send(isAttack ? GameMessage_Type.MSG_DO_ATTACKMOVETO : GameMessage_Type.MSG_DO_MOVETO, player, msg => msg.appendLocationArgument(at(x, y)))
  }
}

/** After each frame, or as often as somebody wants to know. */
export function lookAtMany(Engine: EngineType, running: Running): Standing {
  const { G } = Engine
  const frame = G.TheGameLogic!.getFrame() - running.began
  const now: Standing = { frame, alive: 0, started: 0, waiting: 0, went: 0, arrived: 0, gaveUp: 0 }
  for (const unit of running.units) {
    const object = G.TheGameLogic!.findObjectByID(unit.id)
    const ai = object?.getAIUpdateInterface()
    if (object && ai && !object.isEffectivelyDead()) {
      const { x, y } = object.getPosition()!
      const isWaiting = ai.isWaitingForPath(), isIdle = ai.isIdle()
      now.alive++
      if (isWaiting) now.waiting++
      if (unit.started < 0 && !isWaiting && ai.getPath() !== null) unit.started = frame
      if (unit.went < 0 && Math.hypot(x - unit.x, y - unit.y) > 15) unit.went = frame
      if (isIdle && frame > 1) {
        const isThere = Math.hypot(x - unit.goalX, y - unit.goalY) < running.near
        if (isThere) now.arrived++
        else if (unit.went >= 0) now.gaveUp++
        if (isThere && unit.arrived < 0) unit.arrived = frame
      }
    }
    if (unit.started >= 0) now.started++
    if (unit.went >= 0) now.went++
  }
  return now
}
