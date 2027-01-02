// This is ours and not translated: how a unit of a large battle follows its path. docs/large-battles.md has the whole.

import { HERE, type LargeGround, STEP_X, STEP_Y } from './largeground.ts'
import { GOAL_SHIFT, findTrace, firstGate, gateWays, goneAfter, isClear, isOpenBetween, nearestOpen, partOf, placeOf, tileOf, trace } from './largetrace.ts'
import { cellAt, largeGroundOf, outCenter, placeOfCell } from './largeway.ts'
import { type ClosestPointOnPathInfo, Coord3D, G, type LocomotorSet, type Object, ObjectID, PATHFIND_CELL_SIZE_F, Path, PathfindLayerEnum } from './all.ts'

const fround = Math.fround

/** So many cells ahead a unit looks for walls. */
const LOOK = 12
/** So far ahead on its path a unit looks before a corner, and goes when it was pushed aside. */
const AHEAD = 4 * PATHFIND_CELL_SIZE_F
/** Whoever is no farther from the line of his path is on it. */
const ON_PATH = 0.75 * PATHFIND_CELL_SIZE_F

const wayPoint = new Coord3D()
const renewedEnd = new Coord3D()

/** The first LOOK cells of the line from a cell to a place: 0 clear, 1 beside a wall, 2 through one */
function lookAhead(ground: LargeGround, cell: number, pos: Coord3D, isCenter: boolean, to: Coord3D): number {
  const sheet = ground.map.sheetOf(cell)
  const half = isCenter ? 0 : PATHFIND_CELL_SIZE_F / 2
  const dx = Math.floor((to.x + half) / PATHFIND_CELL_SIZE_F) - Math.floor((pos.x + half) / PATHFIND_CELL_SIZE_F)
  const dy = Math.floor((to.y + half) / PATHFIND_CELL_SIZE_F) - Math.floor((pos.y + half) / PATHFIND_CELL_SIZE_F)
  const long = Math.max(Math.abs(dx), Math.abs(dy))
  const x = ((cell - sheet.firstCell) / sheet.height) | 0
  const y = cell - sheet.firstCell - x * sheet.height
  const endX = x + goneAfter(Math.min(LOOK, long), dx, long)
  const endY = y + goneAfter(Math.min(LOOK, long), dy, long)
  if (endX < 0 || endY < 0 || endX >= sheet.width || endY >= sheet.height) return 2
  if (isClear(ground, sheet.height, cell, dx, dy, LOOK)) return 0
  return isOpenBetween(ground, sheet.height, cell, dx, dy, LOOK) ? 1 : 2
}

/**
 * Path::computePointOnPath for a large battle: where the unit should head for now, and how far it still has to go. The way lies free from corner to corner, so there is little to look at.
 * Corners that lie behind the unit are taken from the path: it never turns back to one, and the path that is saved says by itself how far the unit has come.
 */
export function largePointOnPath(path: Path, obj: Object, locomotorSet: LocomotorSet, pos: Coord3D, out: ClosestPointOnPathInfo): void {
  const pathfinder = G.TheAI!.pathfinder()!
  const ground = largeGroundOf(pathfinder, obj, locomotorSet)
  const isCenter = outCenter.value
  const cell = cellAt(ground, obj.getLayer(), pos, isCenter)
  const now = G.TheGameLogic!.getFrame()
  // The original's search has just made it: into a building, for instance.
  if (path.m_groundVersion === 0) path.m_groundVersion = ground.version
  if (path.m_groundVersion !== ground.version && (now + obj.getID()) % LOOK_AGAIN === 0) {
    path.m_groundVersion = ground.version
    if (!isPathOpen(ground, path, isCenter)) renewPath(ground, path, obj, locomotorSet, pos, now)
  }
  let node = path.m_path!
  let next = node.getNextOptimized()
  /** Is there a corner so near that the unit already heads for wayPoint behind it? */
  let isTurning = false
  for (; next; node = path.m_path!, next = node.getNextOptimized()) {
    const after = next.getNextOptimized()
    if (!after) break
    const left = node.m_nextOptiDist2D - ((pos.x - node.m_pos.x) * node.m_nextOptiDirNorm2D.x + (pos.y - node.m_pos.y) * node.m_nextOptiDirNorm2D.y)
    if (left > PATHFIND_CELL_SIZE_F / 2) {
      if (left > AHEAD || next.getLayer() !== after.getLayer() || next.getLayer() !== node.getLayer()) break
      const { x: dirX, y: dirY } = next.m_nextOptiDirNorm2D
      const passed = (pos.x - next.m_pos.x) * dirX + (pos.y - next.m_pos.y) * dirY
      const at = Math.min(Math.max(passed, 0) + AHEAD - left, next.m_nextOptiDist2D)
      wayPoint.x = fround(next.m_pos.x + dirX * at)
      wayPoint.y = fround(next.m_pos.y + dirY * at)
      wayPoint.z = next.m_pos.z
      isTurning = ground.cells[cell]! > 0 && lookAhead(ground, cell, pos, isCenter, wayPoint) === 0
      // Around the corner on the inner side
      if (!isTurning || passed < 0) break
      isTurning = false
    }
    path.dropFirstNode()
  }
  out.layer = next && next.getLayer() > PathfindLayerEnum.LAYER_GROUND ? next.getLayer() : node.getLayer()
  if (!next) {
    out.posOnPath.set(node.getPosition())
    out.distAlongPath = 0
    return
  }
  const goal = next.getPosition()
  let dx = goal.x - pos.x
  let dy = goal.y - pos.y
  let left = Math.sqrt(dx * dx + dy * dy)
  for (let from = next, to = from.getNextOptimized(); to; from = to, to = from.getNextOptimized()) left += from.m_nextOptiDist2D
  out.distAlongPath = fround(left)
  out.posOnPath.set(isTurning ? wayPoint : goal)
  if (isTurning || !ground.cells[cell]) return
  const straight = lookAhead(ground, cell, pos, isCenter, goal)
  if (straight === 0) return
  // It was pushed aside, or the way itself is narrow: back to the path, some steps ahead.
  const { x: dirX, y: dirY } = node.m_nextOptiDirNorm2D
  const along = Math.max(0, (pos.x - node.m_pos.x) * dirX + (pos.y - node.m_pos.y) * dirY)
  const aside = Math.abs((pos.x - node.m_pos.x) * dirY - (pos.y - node.m_pos.y) * dirX)
  if (straight === 2 && aside < ON_PATH) {
    // The path is open, and the line from the cell beside it meets the wall that it passes. So first onto the path.
    const at = Math.min(along + Math.max(AHEAD / 8, AHEAD / 2 - 5 * aside), node.m_nextOptiDist2D)
    wayPoint.x = fround(node.m_pos.x + dirX * at)
    wayPoint.y = fround(node.m_pos.y + dirY * at)
    wayPoint.z = goal.z
    out.posOnPath.set(wayPoint)
    return
  }
  let best = straight
  // Back to the path itself, and not ahead on it, only if there is a wall between.
  for (let ahead = AHEAD; ahead >= (straight === 2 ? 0 : AHEAD / 2); ahead -= AHEAD / 2) {
    const at = along + ahead
    if (at > node.m_nextOptiDist2D) continue
    wayPoint.x = fround(node.m_pos.x + dirX * at)
    wayPoint.y = fround(node.m_pos.y + dirY * at)
    wayPoint.z = goal.z
    dx = wayPoint.x - pos.x
    dy = wayPoint.y - pos.y
    if (dx * dx + dy * dy < 1) break
    const here = lookAhead(ground, cell, pos, isCenter, wayPoint)
    if (here >= best) continue
    best = here
    out.posOnPath.set(wayPoint)
    if (here === 0) break
  }
  if (best < 2) return
  // Something was built there, or the unit was pushed around a corner. A new path from here, or if that has just been tried by the ground alone.
  if (now >= path.m_renewedIn + RENEW && renewPath(ground, path, obj, locomotorSet, pos, now)) return largePointOnPath(path, obj, locomotorSet, pos, out)
  if (largeDirection(obj, pos, wayPoint)) out.posOnPath.set(wayPoint)
}
/** So many frames pass before a path is made anew once more. */
const RENEW = 30
/** When the ground has changed, all look over their paths within so many frames. */
const LOOK_AGAIN = 15

/** Is everything behind the next corner still open? */
function isPathOpen(ground: LargeGround, path: Path, isCenter: boolean): boolean {
  let node = path.m_path!.getNextOptimized()
  for (let next = node?.getNextOptimized(); node && next; node = next, next = node.getNextOptimized()) {
    const layer = Math.min(node.getLayer(), next.getLayer())
    const from = cellAt(ground, layer, node.getPosition(), isCenter)
    const to = cellAt(ground, layer, next.getPosition(), isCenter)
    // Who shoots or wants to get in somewhere may end where it is closed.
    if (!next.getNextOptimized() && (path.m_hasExactEnd || !ground.cells[to])) return true
    const { firstCell, height } = ground.map.sheetOf(from)
    if (ground.map.sheetOf(to) !== ground.map.sheetOf(from)) return false
    const x = ((from - firstCell) / height) | 0
    const dx = (((to - firstCell) / height) | 0) - x
    if (!ground.cells[from] || !isOpenBetween(ground, height, from, dx, (to - firstCell) % height - (from - firstCell - x * height))) return false
  }
  return true
}
/** The path goes on from here to where it ended, by another way. */
function renewPath(ground: LargeGround, path: Path, obj: Object, locomotorSet: LocomotorSet, pos: Coord3D, now: number): boolean {
  path.m_renewedIn = now
  const end = path.getLastNode()!.getPosition()
  // As in AIUpdateInterface::computePath: a building into which it wants to go is no obstacle.
  const { pathfinder } = ground.map
  pathfinder.setIgnoreObstacleID(obj.getAIUpdateInterface()?.getIgnoredObstacleID() ?? ObjectID.INVALID_ID)
  const fresh = pathfinder.findPath(obj, locomotorSet, pos, renewedEnd.set(end)) ?? pathfinder.findClosestPath(obj, locomotorSet, pos, renewedEnd.set(end), false, 0, false)
  pathfinder.setIgnoreObstacleID(ObjectID.INVALID_ID)
  if (!fresh) return false
  if (path.m_hasExactEnd) {
    // As far as AIUpdateInterface::computeAttackPath moves an end
    const { x, y } = fresh.getLastNode()!.getPosition()
    if ((x - end.x) * (x - end.x) + (y - end.y) * (y - end.y) < 9 * PATHFIND_CELL_SIZE_F * PATHFIND_CELL_SIZE_F) fresh.updateLastNode(end)
  }
  path.takeNodes(fresh)
  return true
}

/** The way to a unit's goal from any place, by the ground alone: a place two cells further on that way. False if there is none. */
function largeDirection(obj: Object, pos: Coord3D, out: Coord3D): boolean {
  const ai = obj.getAIUpdateInterface()
  const end = ai?.getPath()?.getLastNode()
  if (!end) return false
  const pathfinder = G.TheAI!.pathfinder()!
  const ground = largeGroundOf(pathfinder, obj, ai!.getLocomotorSet())
  const isCenter = outCenter.value
  let cell = cellAt(ground, obj.getLayer(), pos, isCenter)
  const goal = cellAt(ground, end.getLayer(), end.getPosition(), isCenter)
  if (!ground.cells[cell]) {
    cell = nearestOpen(ground, cell, partOf(ground, goal), 16)
    if (cell < 0) return false
    placeOfCell(ground, cell, isCenter, out)
    return true
  }
  if (!ground.cells[goal]) return false
  if (tileOf(ground, cell) === tileOf(ground, goal)) {
    if (!findTrace(ground, cell, goal)) return false
    // Not around a corner
    const { height } = ground.map.sheetOf(cell)
    const second = trace.cells[Math.min(2, trace.count - 1)]!
    const dx = Math.round((second - cell) / height)
    placeOfCell(ground, isOpenBetween(ground, height, cell, dx, second - cell - dx * height) ? second : trace.cells[1]!, isCenter, out)
    return true
  }
  const tile = tileOf(ground, cell)
  const slot = firstGate(ground, gateWays(ground, goal, tile, GOAL_SHIFT), tile, placeOf(ground, cell))
  if (slot < 0) return false
  const { step, gate } = ground.fields[tile]!
  let place = placeOf(ground, cell)
  for (let i = 0; i < 2 && step[slot << 8 | place]! < HERE; i++) place += (STEP_X[step[slot << 8 | place]!]! << 4) + STEP_Y[step[slot << 8 | place]!]!
  if (place === gate[slot] && place === placeOf(ground, cell)) {
    // It stands in the gate: to the other side
    const id = ground.tileGates[ground.tileFirst[tile]! + slot]!
    const side = ground.gateTile[id << 1] === tile ? 1 : 0
    const other = ground.gateTile[id << 1 | side]!
    placeOfCell(ground, ground.cellOf(other, ground.fields[other]!.gate[ground.gateSlot[id << 1 | side]!]!), isCenter, out)
    return true
  }
  placeOfCell(ground, ground.cellOf(tile, place), isCenter, out)
  return true
}
