// This is ours and not translated: how the cells of a way become a path with few corners. docs/large-battles.md has the whole.

import { type LargeGround, type LargeSheet, STEP_DIAGONAL, STEP_STRAIGHT, STEP_X, STEP_Y } from './largeground.ts'
import { ENDLESS, forgetUnits, isClear, isOpenBetween, lineCost, trace } from './largetrace.ts'
import { cellAt, placeOfCell } from './largeway.ts'
import { Coord3D, type Object, Path, PathfindLayerEnum, type LargeOrder } from './all.ts'

/**
 * Moves the corners outward to the lane of a unit, so that a group does not graze the same corner one behind the other: up to `width` cells, or as far as the ground is open there.
 * In a crowd (`rank` -1) who turns sharply comes from the inner side and passes close to the corner, and who turns little passes further out, so the ways lie side by side and do not cross.
 * A small group forms columns: rank is the unit's from right (0) to left (255).
 */
function takeLane(ground: LargeGround, { height, width: sheetWidth, firstCell }: LargeSheet, width: number, rank: number): void {
  for (let i = 1; i < cornerX.length - 1; i++) {
    const inX = cornerX[i]! - cornerX[i - 1]!
    const inY = cornerY[i]! - cornerY[i - 1]!
    const outX = cornerX[i + 1]! - cornerX[i]!
    const outY = cornerY[i + 1]! - cornerY[i]!
    const inLength = Math.sqrt(inX * inX + inY * inY)
    const outLength = Math.sqrt(outX * outX + outY * outY)
    // Twice the sine of half the turn, and the way out of it
    const awayX = inX / inLength - outX / outLength
    const awayY = inY / inLength - outY / outLength
    const turn = Math.sqrt(awayX * awayX + awayY * awayY)
    if (turn < 0.01) continue
    const cell = firstCell + cornerX[i]! * height + cornerY[i]!
    const most = Math.floor(Math.min(width, inLength / 2, outLength / 2))
    let room = 0
    for (let step = 1 << 31 - Math.clz32(most); step >= 1; step >>= 1) {
      const to = room + step
      const x = Math.round(awayX * to / turn)
      const y = Math.round(awayY * to / turn)
      const isInside = cornerX[i]! + x >= 0 && cornerX[i]! + x < sheetWidth && cornerY[i]! + y >= 0 && cornerY[i]! + y < height
      if (to <= most && isInside && isClear(ground, height, cell, x, y)) room = to
    }
    const isLeft = inX * outY - inY * outX > 0
    const share = rank < 0 ? Math.max(0, 1 - turn / SHARP) : (isLeft ? 255 - rank : rank) / 255
    for (let offset = Math.round(room * share); offset > 0; offset >>= 1) {
      const x = cornerX[i]! + Math.round(awayX * offset / turn)
      const y = cornerY[i]! + Math.round(awayY * offset / turn)
      if (!isOpenBetween(ground, height, firstCell + cornerX[i - 1]! * height + cornerY[i - 1]!, x - cornerX[i - 1]!, y - cornerY[i - 1]!)) continue
      if (!isOpenBetween(ground, height, firstCell + x * height + y, cornerX[i + 1]! - x, cornerY[i + 1]! - y)) continue
      cornerX[i] = x
      cornerY[i] = y
      break
    }
  }
}
/** So far from a corner nobody passes for the sake of a lane. */
const WIDEST = 20
/** Twice the sine of half of a turn that keeps to the corner */
const SHARP = 1.9

// The corners of the way that is pulled taut: cells of one sheet
const cornerX: number[] = []
const cornerY: number[] = []

/** Pulls the part of the trace between two of its cells taut. All of them lie in one sheet. The corners are left in cornerX and cornerY, with both ends. */
function pullTaut(ground: LargeGround, first: number, last: number): void {
  const { height, firstCell } = ground.map.sheetOf(trace.cells[first]!)
  const xOf = (i: number): number => ((trace.cells[i]! - firstCell) / height) | 0
  const yOf = (i: number): number => (trace.cells[i]! - firstCell) % height
  const isStraight = (from: number, to: number): boolean => {
    const x = xOf(from)
    const y = yOf(from)
    return lineCost(ground, height, trace.cells[from]!, xOf(to) - x, yOf(to) - y, trace.costs[to]! - trace.costs[from]!) !== ENDLESS
  }
  cornerX.length = cornerY.length = 0
  const corner = (i: number): void => { cornerX.push(xOf(i)); cornerY.push(yOf(i)) }
  corner(first)
  for (let at = first; at < last;) {
    let to = last
    if (at + 1 < last && !isStraight(at, last)) {
      // As far as it goes, in steps twice as long each time and then half as long
      to = at + 1
      let step = 8
      while (to + step < last && isStraight(at, to + step)) {
        to += step
        step *= 2
      }
      for (; step >= 1; step >>= 1) if (to + step < last && isStraight(at, to + step)) to += step
    }
    corner(to)
    at = to
  }
  // The trace goes through the middle of the gates. So a corner may stand in the open: move it along the way for as long as the cut is free.
  for (let round = 0; round < 4 && cornerX.length > 2; round++) {
    let isMoved = false
    const isBack = (round & 1) === 1
    for (let i = 1; i < cornerX.length - 1; i++) {
      const at = isBack ? cornerX.length - 1 - i : i
      if (moveCorner(ground, height, firstCell, at, isBack ? -1 : 1)) isMoved = true
    }
    for (let i = cornerX.length - 2; i > 0; i--) {
      // Gone where it stands on a neighbour, or where the way goes straight on
      const cost = lineBetween(ground, height, firstCell, i - 1, i, ENDLESS - 1) + lineBetween(ground, height, firstCell, i, i + 1, ENDLESS - 1)
      const isDouble = cornerX[i] === cornerX[i + 1] && cornerY[i] === cornerY[i + 1] || cornerX[i] === cornerX[i - 1] && cornerY[i] === cornerY[i - 1]
      if (!isDouble && lineBetween(ground, height, firstCell, i - 1, i + 1, cost) === ENDLESS) continue
      cornerX.splice(i, 1)
      cornerY.splice(i, 1)
    }
    if (!isMoved && isBack) break
  }
}
function lineBetween(ground: LargeGround, height: number, firstCell: number, from: number, to: number, most: number): number {
  return lineCost(ground, height, firstCell + cornerX[from]! * height + cornerY[from]!, cornerX[to]! - cornerX[from]!, cornerY[to]! - cornerY[from]!, most)
}
/** Moves a corner along the line to the next one (`forward` 1) or to the one before (-1), as long as the line to its other neighbour stays free and the way gets no dearer. */
function moveCorner(ground: LargeGround, height: number, firstCell: number, at: number, forward: number): boolean {
  const fromX = cornerX[at - forward]!
  const fromY = cornerY[at - forward]!
  const x = cornerX[at]!
  const y = cornerY[at]!
  const dx = cornerX[at + forward]! - x
  const dy = cornerY[at + forward]! - y
  const start = firstCell + fromX * height + fromY
  const before = lineCost(ground, height, start, x - fromX, y - fromY, ENDLESS - 1)
  if (before === ENDLESS) return false
  const length = Math.max(Math.abs(dx), Math.abs(dy))
  let good = 0
  for (let step = 1 << 31 - Math.clz32(length); step >= 1; step >>= 1) {
    const to = good + step
    if (to > length) continue
    const toX = Math.round(dx * to / length)
    const toY = Math.round(dy * to / length)
    const along = lineCost(ground, height, firstCell + x * height + y, toX, toY, ENDLESS - 1)
    if (along === ENDLESS || lineCost(ground, height, start, x + toX - fromX, y + toY - fromY, before + along) === ENDLESS) continue
    good = to
  }
  if (good === 0) return false
  cornerX[at] = x + Math.round(dx * good / length)
  cornerY[at] = y + Math.round(dy * good / length)
  return true
}

/** The directions in which the way in the trace begins and ends, as two pairs of x and y of the length 1 */
export function endsOfWay(ground: LargeGround): [number, number, number, number] {
  const sheetOf = (at: number): LargeSheet => ground.map.sheetOf(trace.cells[at]!)
  let last = 0
  while (last + 1 < trace.count && sheetOf(last + 1) === sheetOf(0)) ++last
  pullTaut(ground, 0, last)
  const [outX, outY] = direction(0, 1)
  let first = trace.count - 1
  while (first > 0 && sheetOf(first - 1) === sheetOf(trace.count - 1)) --first
  if (first > 0) pullTaut(ground, first, trace.count - 1)
  const [backX, backY] = direction(cornerX.length - 1, -1)
  return [outX, outY, -backX, -backY]
}
/** From a corner to the first one that is some cells away */
function direction(from: number, step: number): [number, number] {
  let x = 1
  let y = 0
  let length = 1
  for (let to = from + step; to >= 0 && to < cornerX.length; to += step) {
    x = cornerX[to]! - cornerX[from]!
    y = cornerY[to]! - cornerY[from]!
    length = Math.sqrt(x * x + y * y)
    if (length > 12) break
  }
  return length > 0 ? [x / length, y / length] : [1, 0]
}

const nodePos = new Coord3D()

/** The corners of a way on one sheet */
interface Stretch { readonly sheet: LargeSheet; readonly x: number[]; readonly y: number[] }

/** The trace as a path, pulled taut. It ends what noteUnits has begun. */
export function makePath(ground: LargeGround, obj: Object, from: Coord3D, isCenter: boolean, order: LargeOrder | null): Path {
  const { pathfinder } = ground.map
  const stretches: Stretch[] = []
  for (let first = 0; first < trace.count;) {
    const sheet = ground.map.sheetOf(trace.cells[first]!)
    let last = first
    while (last + 1 < trace.count && ground.map.sheetOf(trace.cells[last + 1]!) === sheet) ++last
    pullTaut(ground, first, last)
    if (order && order.width > 0) takeLane(ground, sheet, Math.min(order.width, WIDEST), order.rank)
    stretches.push({ sheet, x: cornerX.slice(), y: cornerY.slice() })
    first = last + 1
  }
  for (let i = 1; i < stretches.length; i++) crossOver(ground, stretches[i - 1]!, stretches[i]!, order && order.width > 0 && order.rank < 0 ? order.lane : -1)
  const path = Path.newInstance()
  path.appendNode(from, obj.getLayer())
  path.markOptimized()
  const isInOpen = trace.cells[0] === cellAt(ground, obj.getLayer(), from, isCenter)
  stretches.forEach(({ sheet, x, y }, i) => {
    // Where a bridge begins and ends two corners lie at the same place, and the one of the bridge counts.
    const isMap = sheet.layer === PathfindLayerEnum.LAYER_GROUND
    const begin = i === 0 ? isInOpen ? 1 : 0 : isMap ? 1 : 0
    const end = isMap && i + 1 < stretches.length ? x.length - 1 : x.length
    for (let at = begin; at < end; at++) {
      pathfinder.adjustCoordToCell(x[at]! + sheet.x, y[at]! + sheet.y, isCenter, nodePos, sheet.layer)
      path.appendNode(nodePos, sheet.layer)
    }
  })
  const goal = trace.cells[trace.count - 1]!
  // It is there already.
  if (!path.getFirstNode()!.getNext()) path.appendNode(placeOfCell(ground, goal, isCenter, nodePos), ground.map.sheetOf(goal).layer)
  forgetUnits(ground)
  return path
}
/**
 * The gate at the end of a bridge is one cell. The unit crosses where its way is shortest, over the whole width of the end. A crowd uses all of that width, or it would stand still around one corner: `lane` says
 * where, of 255 from right to left. It is -1 for all others.
 */
function crossOver(ground: LargeGround, before: Stretch, after: Stretch, lane: number): void {
  const bridge = before.sheet.layer === PathfindLayerEnum.LAYER_GROUND ? after.sheet : before.sheet
  const last = before.x.length - 1
  if (last === 0 || after.x.length === 1) return
  // All cells are given by their place on the map here.
  const lineTo = ({ sheet, x, y }: Stretch, corner: number, cellX: number, cellY: number): number => {
    const dx = cellX - sheet.x - x[corner]!
    const dy = cellY - sheet.y - y[corner]!
    const cost = lineCost(ground, sheet.height, sheet.firstCell + x[corner]! * sheet.height + y[corner]!, dx, dy, ENDLESS - 1)
    if (cost === ENDLESS) return ENDLESS
    return STEP_STRAIGHT * Math.sqrt(dx * dx + dy * dy) + cost - STEP_STRAIGHT * Math.max(Math.abs(dx), Math.abs(dy)) - (STEP_DIAGONAL - STEP_STRAIGHT) * Math.min(Math.abs(dx), Math.abs(dy))
  }
  const crossing = [[before.x[last]! + before.sheet.x, before.y[last]! + before.sheet.y]] as [number, number][]
  let bestCost = ENDLESS
  let best = crossing[0]!
  /** Those with the least cost of their own: not beside the railing */
  let free: [number, number][] = []
  let least = ENDLESS
  const [map] = ground.map.sheets
  for (let i = 0; i < crossing.length && i < MOST_CROSSING; i++) {
    const [x, y] = crossing[i]!
    const cost = lineTo(before, last - 1, x, y) + lineTo(after, 1, x, y)
    if (cost < bestCost) {
      bestCost = cost
      best = crossing[i]!
    }
    const own = ground.cells[bridge.firstCell + (x - bridge.x) * bridge.height + y - bridge.y]!
    if (lane >= 0 && cost < ENDLESS && own <= least) {
      if (own < least) free = []
      least = own
      free.push(crossing[i]!)
    }
    for (let step = 0; step < 8; step++) {
      const toX = x + STEP_X[step]!
      const toY = y + STEP_Y[step]!
      const onBridge = (toX - bridge.x) * bridge.height + toY - bridge.y
      const onMap = (toX - map!.x) * map!.height + toY - map!.y
      if (toX < bridge.x || toY < bridge.y || toX >= bridge.x + bridge.width || toY >= bridge.y + bridge.height) continue
      if (bridge.cells.m_connectsToLayer[onBridge] !== PathfindLayerEnum.LAYER_GROUND || map!.cells.m_connectsToLayer[onMap] !== bridge.layer) continue
      if (!ground.cells[bridge.firstCell + onBridge] || !ground.cells[onMap] || crossing.some(([x, y]) => x === toX && y === toY)) continue
      crossing.push([toX, toY])
    }
  }
  if (free.length > 1) {
    const aheadX = after.x[1]! + after.sheet.x - before.x[last - 1]! - before.sheet.x
    const aheadY = after.y[1]! + after.sheet.y - before.y[last - 1]! - before.sheet.y
    const toLeft = ([x, y]: [number, number]): number => y * aheadX - x * aheadY
    free.sort((a, b) => toLeft(a) - toLeft(b) || a[0] - b[0] || a[1] - b[1])
    best = free[Math.round(lane * (free.length - 1) / 255)]!
  }
  before.x[last] = best[0] - before.sheet.x
  before.y[last] = best[1] - before.sheet.y
  after.x[0] = best[0] - after.sheet.x
  after.y[0] = best[1] - after.sheet.y
}
const MOST_CROSSING = 40
