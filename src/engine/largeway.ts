// This is ours and not translated: the ways that the units of a large battle ask for. docs/large-battles.md has the whole.

import { type LargeGround, SITE, STEP_STRAIGHT, largeMap } from './largeground.ts'
import { makePath } from './largepath.ts'
import { EXTRA_UNIT, GOAL_SHIFT, GROUP_SHIFT, NEAR, ENDLESS, apart, findTrace, forgetUnits, nearestOfAll, nearestOpen, nearestWhere, noteUnits, partOf, trace, traceNear, traceTo, wayCost } from './largetrace.ts'
import {
  Coord3D, G, type LocomotorSet, type Object, ObjectID, PATHFIND_CELL_SIZE_F, Path, PathfindCell_CellType, type Pathfinder, PathfindLayerEnum, PlayerType, REAL_TO_INT_FLOOR, intRef, type LargeOrder, ref, type Weapon,
} from './all.ts'

export { Work } from './largetrace.ts'

const fround = Math.fround

const outRadius = intRef()
export const outCenter = ref(false)

/** The ground for a unit. radius and center are left in outRadius and outCenter. */
export function largeGroundOf(pathfinder: Pathfinder, obj: Object, locomotorSet: LocomotorSet): LargeGround {
  pathfinder.getRadiusAndCenter(obj, outRadius, outCenter)
  const isHuman = obj.getControllingPlayer()?.getPlayerType() !== PlayerType.PLAYER_COMPUTER
  return largeMap().ground(locomotorSet.getValidSurfaces(), obj.getCrusherLevel() > 0, outRadius.value, isHuman)
}
/** The number of the cell at a place in the world, inside the map */
export function cellAt(ground: LargeGround, layer: PathfindLayerEnum, pos: Coord3D, isCenter: boolean): number {
  const half = isCenter ? 0 : PATHFIND_CELL_SIZE_F / 2
  const x = REAL_TO_INT_FLOOR(fround(fround(pos.x + half) / PATHFIND_CELL_SIZE_F))
  const y = REAL_TO_INT_FLOOR(fround(fround(pos.y + half) / PATHFIND_CELL_SIZE_F))
  let sheet = ground.map.sheetOfLayer(layer)
  // Beside the bridge and at its end the ground counts, as in Pathfinder::getCell.
  if (x < sheet.x || y < sheet.y || x >= sheet.x + sheet.width || y >= sheet.y + sheet.height) sheet = ground.map.sheets[0]!
  else if (sheet.cells.m_type[(x - sheet.x) * sheet.height + y - sheet.y] === PathfindCell_CellType.CELL_IMPASSABLE) sheet = ground.map.sheets[0]!
  const inX = Math.min(Math.max(x - sheet.x, 0), sheet.width - 1)
  const inY = Math.min(Math.max(y - sheet.y, 0), sheet.height - 1)
  return sheet.firstCell + inX * sheet.height + inY
}

/** Where a unit stands that has this cell */
export function placeOfCell(ground: LargeGround, cell: number, isCenter: boolean, pos: Coord3D): Coord3D {
  const sheet = ground.map.sheetOf(cell)
  const x = ((cell - sheet.firstCell) / sheet.height) | 0
  ground.map.pathfinder.adjustCoordToCell(x + sheet.x, cell - sheet.firstCell - x * sheet.height + sheet.y, isCenter, pos, sheet.layer)
  return pos
}
/** The cell at a place, or the open one nearest to it: of this part, or of any if -1 */
export function largeCellOf(ground: LargeGround, layer: PathfindLayerEnum, pos: Coord3D, isCenter: boolean, part: number): number {
  const cell = cellAt(ground, layer, pos, isCenter)
  if (ground.cells[cell] && ground.cells[cell]! < SITE && (part < 0 || partOf(ground, cell) === part)) return cell
  return nearestOfAll(ground, cell, part)
}
/** The cell where a way from `start` to this place ends: there, or as near to it as one can get */
function goalFrom(ground: LargeGround, start: number, layer: PathfindLayerEnum, pos: Coord3D, isCenter: boolean): number {
  const part = partOf(ground, start)
  if (part >= 0) return largeCellOf(ground, layer, pos, isCenter, part)
  // No way leads out of the tile.
  const place = cellAt(ground, layer, pos, isCenter)
  let best = start
  traceTo(ground, start, cell => {
    if (cell < 0) return best
    if (apart(ground, cell, place) < apart(ground, best, place)) best = cell
    return -1
  })
  return best
}

/** Is this a way for largeFindPath? The original's search has those into a building that is no obstacle to the unit, and on walls. */
export function isLargeWay(pathfinder: Pathfinder, obj: Object, to: Coord3D): boolean {
  if (obj.getLayer() === PathfindLayerEnum.LAYER_WALL) return false
  if (pathfinder.m_ignoreObstacleID === ObjectID.INVALID_ID) return true
  const layer = G.TheTerrainLogic!.getLayerForDestination(to)
  const from = obj.getPosition()!
  return !pathfinder.getClippedCell(layer, to)?.isObstaclePresent(pathfinder.m_ignoreObstacleID) && !pathfinder.getClippedCell(obj.getLayer(), from)?.isObstaclePresent(pathfinder.m_ignoreObstacleID)
}

/**
 * The way of a unit to a place, as a path like the original's, but with corners only. Where no way leads there it ends at the open cell nearest to the place, and null is for a unit that stands where nothing is open.
 * It looks at the ground. Only who goes alone or is stuck also goes around those who stand near the start or near the end.
 * With `lazy`, the pathCostMultiplier of Pathfinder::findClosestPath, a unit whose place is taken does not go all the way there, the less the higher it is.
 */
export function largeFindPath(pathfinder: Pathfinder, obj: Object, locomotorSet: LocomotorSet, from: Coord3D, to: Coord3D, lazy: number = 0): Path | null {
  const ground = largeGroundOf(pathfinder, obj, locomotorSet)
  const isCenter = outCenter.value
  const layer = G.TheTerrainLogic!.getLayerForDestination(to)
  const start = startCell(ground, obj, from, isCenter, cellAt(ground, layer, to, isCenter))
  if (start < 0) return null
  const goal = goalFrom(ground, start, layer, to, isCenter)
  const ai = obj.getAIUpdateInterface()
  const order = ai && ai.m_largeOrder && ai.m_largeOrder.x === to.x && ai.m_largeOrder.y === to.y ? ai.m_largeOrder : null
  if (goal < 0) return null
  const isStuck = ai?.isBlockedAndStuck() ?? false
  // A gap that lets one through at a time is no way for a group, unless there is no other.
  const mine = order?.isWide && !isStuck ? ground.forCrowd() : ground
  if (!order || order.rank < 0 || !traceWithGroup(mine, start, goal, order, isCenter)) if (!findTrace(mine, start, goal, order ? GROUP_SHIFT : GOAL_SHIFT, mine === ground ? null : order!.flow, order?.countedIn !== mine.version)) return null
  if (order && mine !== ground) order.countedIn = mine.version
  if (lazy > 0) {
    const place = cellAt(ground, layer, to, isCenter)
    const isFree = (cell: number): boolean => isFreeFor(ground, obj, cell, isCenter)
    if (goal !== place || !isFree(goal)) {
      let best = 0
      let bestCost = Infinity
      for (let i = 0; i < trace.count; i++) {
        if (ground.map.sheetOf(trace.cells[i]!) !== ground.map.sheetOf(place)) continue
        const far = apart(ground, trace.cells[i]!, place)
        const gone = trace.costs[i]! / STEP_STRAIGHT
        const cost = far * far + lazy * gone * gone
        if (cost < bestCost && isFree(trace.cells[i]!)) {
          bestCost = cost
          best = i
        }
      }
      trace.count = best + 1
    }
  }
  // As in Pathfinder::buildActualPath: who goes to a building stops a step before the cell that lies against it.
  if (trace.count > 1 && isPinched(ground, trace.cells[trace.count - 1]!) && !isPinched(ground, trace.cells[trace.count - 2]!)) --trace.count
  if (!order || isStuck) {
    aroundUnits(ground, obj, true)
    aroundUnits(ground, obj, false)
  }
  const path = makePath(mine, obj, from, isCenter, order)
  path.m_groundVersion = ground.version
  return path
}
function isPinched(ground: LargeGround, cell: number): boolean {
  const sheet = ground.map.sheetOf(cell)
  return sheet.cells.m_pinched[cell - sheet.firstCell] !== 0
}
/** A small group stays together: the way to where the group goes, and only the last part to the unit's own place */
function traceWithGroup(ground: LargeGround, start: number, goal: number, { groupX, groupY }: LargeOrder, isCenter: boolean): boolean {
  groupPos.x = groupX
  groupPos.y = groupY
  const sheet = ground.map.sheetOf(goal)
  const middle = largeCellOf(ground, sheet.layer, groupPos, isCenter, partOf(ground, start))
  if (middle < 0 || apart(ground, start, goal) <= NEAR || !findTrace(ground, start, middle)) return false
  let last = 0
  while (last < trace.count && (ground.map.sheetOf(trace.cells[last]!) !== sheet || apart(ground, trace.cells[last]!, goal) > NEAR)) ++last
  if (last === trace.count) return false
  trace.putAside(0, last + 1)
  if (!traceNear(ground, trace.cells[last]!, goal)) return false
  trace.join(true)
  return true
}
/**
 * The cell of a unit, or if that is closed, as in a building where it unloads, the open one through which it comes out with the shortest way to the goal. -1: there is none near.
 */
function startCell(ground: LargeGround, obj: Object, from: Coord3D, isCenter: boolean, goal: number): number {
  const cell = cellAt(ground, obj.getLayer(), from, isCenter)
  if (ground.cells[cell]) return cell
  const part = partOf(ground, goal)
  let open = nearestOpen(ground, cell, part, OUT)
  if (open < 0) open = nearestOpen(ground, cell, -1, OUT)
  if (open < 0 || ground.map.sheetOf(cell) !== ground.map.sheetOf(goal)) return open
  const most = apart(ground, cell, open) + 4
  let best = open
  let bestCost = ENDLESS
  const openPart = partOf(ground, open)
  nearestWhere(ground, cell, Math.ceil(most), at => {
    const distance = apart(ground, at, cell)
    if (!ground.cells[at] || distance > most || partOf(ground, at) !== openPart) return false
    const cost = Math.round(2 * STEP_STRAIGHT * distance) + wayCost(ground, at, goal)
    if (cost < bestCost) {
      bestCost = cost
      best = at
    }
    return false
  })
  return best
}
const OUT = 16

/** If the trace leads through somebody who stands near its start (or its end), that part goes around him. The cells around those who stand stay dear until forgetUnits. */
function aroundUnits(ground: LargeGround, obj: Object, isStart: boolean): void {
  const end = isStart ? trace.cells[0]! : trace.cells[trace.count - 1]!
  const sheet = ground.map.sheetOf(end)
  const x = ((end - sheet.firstCell) / sheet.height) | 0
  const y = end - sheet.firstCell - x * sheet.height
  const isNear = (cell: number): boolean => {
    if (ground.map.sheetOf(cell) !== sheet) return false
    const cellX = ((cell - sheet.firstCell) / sheet.height) | 0
    return Math.abs(cellX - x) <= NEAR && Math.abs(cell - sheet.firstCell - cellX * sheet.height - y) <= NEAR
  }
  noteUnits(ground, end, obj)
  let count = 1
  let isBlocked = false
  for (; count < trace.count && isNear(isStart ? trace.cells[count]! : trace.cells[trace.count - 1 - count]!); count++) if (ground.cells[isStart ? trace.cells[count]! : trace.cells[trace.count - 1 - count]!]! > EXTRA_UNIT) isBlocked = true
  if (!isBlocked) return
  const from = isStart ? 0 : trace.count - count
  const to = isStart ? count - 1 : trace.count - 1
  if (isStart) trace.putAside(to, trace.count)
  else trace.putAside(0, from + 1)
  if (traceNear(ground, trace.cells[from]!, trace.cells[to]!)) return trace.join(!isStart)
  // It stays as it was.
  if (isStart) return
  trace.count = to + 1
}

/** So many cells before the first place in range an attacker begins to look for its own. */
const BEFORE = 16
/** So far around that place it looks for one behind those who shoot already. It has to bring the unit nearer by so many cells, or it waits where it is. */
const BEHIND = 48
/** What a way to a place as near to the victim as it should be may cost more than one to that place, or to the first in range */
const LONGER = 150
const WORTH_IT = 3

/**
 * The way to a place from which the weapon reaches the victim (or the position): along the way to it until it comes into range, and from there to the free place in range and in sight that is reached first, around those who
 * stand there. Where all of them are taken it ends behind them. 'stays' if that is no nearer than where the unit is: it should ask again after a while. Null if no way leads nearer to the victim at all.
 */
export function largeFindAttackPath(pathfinder: Pathfinder, obj: Object, locomotorSet: LocomotorSet, victim: Object | null, victimPos: Coord3D, weapon: Weapon): Path | 'stays' | null {
  const from = obj.getPosition()!
  const target = victim ? victim.getPosition()! : victimPos
  const ground = largeGroundOf(pathfinder, obj, locomotorSet)
  const isCenter = outCenter.value
  const targetCell = cellAt(ground, PathfindLayerEnum.LAYER_GROUND, target, isCenter)
  const start = startCell(ground, obj, from, isCenter, targetCell)
  if (start < 0) return null
  const goal = goalFrom(ground, start, PathfindLayerEnum.LAYER_GROUND, target, isCenter)
  if (goal < 0 || !findTrace(ground, start, goal)) return null

  // Far off there is nothing to ask.
  const reach = weapon.getAttackDistance(obj, victim, victimPos) + 3 * PATHFIND_CELL_SIZE_F
  const looks = !victim || !victim.isSignificantlyAboveTerrain()
  /** From the victim, squared */
  const distanceOf = (cell: number): number => {
    const sheet = ground.map.sheetOf(cell)
    const x = ((cell - sheet.firstCell) / sheet.height) | 0
    const dx = (x + sheet.x) * PATHFIND_CELL_SIZE_F + half - target.x
    const dy = (cell - sheet.firstCell - x * sheet.height + sheet.y) * PATHFIND_CELL_SIZE_F + half - target.y
    return dx * dx + dy * dy
  }
  const half = isCenter ? PATHFIND_CELL_SIZE_F / 2 : 0
  const reaches = (cell: number): boolean => {
    if (cell === start || distanceOf(cell) > reach * reach) return false
    const pos = placeOfCell(ground, cell, isCenter, attackPos)
    return weapon.isGoalPosWithinAttackRange(obj, pos, victim, victimPos) && !(looks && pathfinder.isAttackViewBlockedByObstacle(obj, pos, victim, victimPos))
  }
  const isFree = (cell: number): boolean => isFreeFor(ground, obj, cell, isCenter)
  let first = 0
  while (first < trace.count && !reaches(trace.cells[first]!)) ++first
  // Nothing on the way: it stands too near, or no place near the victim is in sight. Look around where it stands or where it would come to.
  const isOnWay = first < trace.count
  if (!isOnWay) first = (target.x - from.x) * (target.x - from.x) + (target.y - from.y) * (target.y - from.y) < reach * reach ? 0 : trace.count - 1
  // With a group behind it goes in deeper.
  const order = obj.getAIUpdateInterface()!.m_largeOrder
  const isInRows = isOnWay && victim !== null && order?.victim === victim.getID()
  if (isInRows) for (let deeper = order!.depth; deeper > 0 && first + 1 < trace.count && reaches(trace.cells[first + 1]!); deeper--) ++first
  const place = trace.cells[first]!
  // The search does not leave its sheet: for a place on a bridge, or right behind one, it begins where the way comes onto it.
  let turn = first
  while (turn > 0 && turn > first - BEFORE && ground.map.sheetOf(trace.cells[turn - 1]!) === ground.map.sheetOf(place)) turn--
  trace.putAside(0, turn + 1)
  noteUnits(ground, trace.cells[turn]!, obj)
  const far = Math.sqrt(distanceOf(place)) + PATHFIND_CELL_SIZE_F
  const near = isOnWay ? far * far : ENDLESS
  const placeCost = trace.costs[first]! - trace.costs[turn]!
  // The first that is as near to the victim as the place on the way. If that takes long, the first at all, but in rows the nearest to the victim: at the edge of the range it would stand in the way of those behind it.
  let any = -1
  let anyCost = 0
  let anyDistance = Infinity
  const choose = (cell: number, cost: number): number => {
    if (cell < 0 || any >= 0 && cost > Math.max(anyCost, placeCost) + LONGER) return any
    const distance = distanceOf(cell)
    if (distance > reach * reach || distance > near && distance >= anyDistance || !isFree(cell) || !reaches(cell)) return -1
    if (distance <= near) return cell
    if (any < 0) anyCost = cost
    any = cell
    anyDistance = isInRows ? distance : 0
    return -1
  }
  if (traceTo(ground, trace.cells[turn]!, choose)) {
    trace.join(true)
    return makePath(ground, obj, from, isCenter, null)
  }
  forgetUnits(ground)
  if (!isOnWay) return null
  const part = partOf(ground, start)
  const behind = nearestWhere(ground, place, BEHIND, cell => ground.cells[cell]! > 0 && ground.cells[cell]! < SITE && isFree(cell) && partOf(ground, cell) === part)
  if (behind < 0 || apart(ground, behind, place) + WORTH_IT > apart(ground, start, place)) return 'stays'
  return largeFindPath(pathfinder, obj, locomotorSet, from, placeOfCell(ground, behind, isCenter, attackPos))
}
/** Is this cell nobody else's goal? */
function isFreeFor(ground: LargeGround, obj: Object, cell: number, isCenter: boolean): boolean {
  const sheet = ground.map.sheetOf(cell)
  const x = ((cell - sheet.firstCell) / sheet.height) | 0
  return ground.map.pathfinder.checkDestination(obj, x + sheet.x, cell - sheet.firstCell - x * sheet.height + sheet.y, sheet.layer, ground.radius, isCenter)
}

const attackPos = new Coord3D()
const groupPos = new Coord3D()

/** Who waits for a way. It grows, and forgets nobody. */
export class LargeQueue {
  private ids: number[] = []
  private first = 0
  private readonly waiting = new Set<number>()
  private pace = 0
  get size(): number { return this.waiting.size }
  add(id: number): void {
    if (this.waiting.has(id)) return
    this.waiting.add(id)
    this.ids.push(id)
  }
  take(): number {
    const id = this.ids[this.first++]!
    if (this.first === this.ids.length) this.ids.length = this.first = this.pace = 0
    this.waiting.delete(id)
    return id
  }
  /** So many get their way in this frame: all that wait now within half a second. */
  get share(): number { return this.pace = Math.max(this.pace, 80, Math.ceil(this.waiting.size / 15)) }
  /** But no more when the searches among those who stand around have looked at so many cells. */
  static readonly CELLS = 40000
}
