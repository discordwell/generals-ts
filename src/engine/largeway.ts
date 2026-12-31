// This is ours and not translated: how a unit of a large battle finds its way over the ground of src/engine/largeground.ts. docs/large-battles.md has the whole.

import { FAR, HERE, type LargeGround, STEP_DIAGONAL, STEP_STRAIGHT, TILE, largeMap } from './largeground.ts'
import {
  Coord3D, G, type LocomotorSet, type Object, ObjectID, PATHFIND_CELL_SIZE_F, Path, type Pathfinder, PathfindLayerEnum, PlayerType, REAL_TO_INT_FLOOR, intRef, ref,
} from './all.ts'

const fround = Math.fround
const NEVER = 0x7fffffff
/** One search over the gates serves all goals in a square of so many cells. */
const GOAL_SHIFT = 3
/** So many searches over the gates are kept. */
const KEPT = 256
/** Up to here a way is searched cell by cell, in the square around both ends and so many cells more. */
const NEAR = 24
const MARGIN = 16
const WINDOW = NEAR + 2 * MARGIN + 1

/** What the way from each gate to a goal costs, and where it leads */
interface GateWays {
  readonly cost: Int32Array
  /** The next gate, or -1 where the goal lies in the tile */
  readonly next: Int32Array
  /** The tile between the two */
  readonly tile: Int32Array
}

const kept = new WeakMap<LargeGround, { version: number; ways: Map<number, GateWays> }>()

// The cells of the way that was found last, and what it costs up to each of them
let trace = new Int32Array(4096)
let traceCost = new Int32Array(4096)
let traceCount = 0

function put(cell: number, cost: number): void {
  if (traceCount === trace.length) {
    const cells = new Int32Array(traceCount * 2)
    const costs = new Int32Array(traceCount * 2)
    cells.set(trace)
    costs.set(traceCost)
    trace = cells
    traceCost = costs
  }
  trace[traceCount] = cell
  traceCost[traceCount++] = cost
}

const tileOf = (ground: LargeGround, cell: number): number => {
  const sheet = ground.map.sheetOf(cell)
  const x = ((cell - sheet.firstCell) / sheet.height) | 0
  const y = cell - sheet.firstCell - x * sheet.height
  return sheet.firstTile + (x >> 4) * sheet.tilesY + (y >> 4)
}
/** Inside of its tile */
const placeOf = (ground: LargeGround, cell: number): number => {
  const sheet = ground.map.sheetOf(cell)
  const x = ((cell - sheet.firstCell) / sheet.height) | 0
  return (x & 15) << 4 | (cell - sheet.firstCell - x * sheet.height) & 15
}

/** The first slot whose gate can be reached from a place in the tile, or -1 */
function slotFrom(ground: LargeGround, tile: number, place: number): number {
  const { gate, cost } = ground.fields[tile]!
  for (let slot = 0; slot < gate.length; slot++) if (cost[slot << 8 | place] !== FAR) return slot
  return -1
}
/** Two cells have the same number here if a way leads from one to the other. -1: no way leads out of the tile. */
export function partOf(ground: LargeGround, cell: number): number {
  if (!ground.cells[cell]) return -1
  const tile = tileOf(ground, cell)
  const slot = slotFrom(ground, tile, placeOf(ground, cell))
  return slot < 0 ? -1 : ground.gatePart[ground.tileGates[ground.tileFirst[tile]! + slot]!]!
}

/** The ways of all gates to the part of the map where this cell lies */
function gateWays(ground: LargeGround, goal: number): GateWays {
  let mine = kept.get(ground)
  if (!mine || mine.version !== ground.version) kept.set(ground, mine = { version: ground.version, ways: new Map() })
  const tile = tileOf(ground, goal)
  const place = placeOf(ground, goal)
  const slot = slotFrom(ground, tile, place)
  const key = (tile * 4 + (place >> 4 + GOAL_SHIFT) * 2 + ((place & 15) >> GOAL_SHIFT)) * 64 + slot
  let ways = mine.ways.get(key)
  if (ways) return ways
  if (mine.ways.size >= KEPT) mine.ways.delete(mine.ways.keys().next().value!)
  ways = searchGates(ground, tile, middleOf(ground, tile, place, slot))
  mine.ways.set(key, ways)
  return ways
}
/** For all goals of the square around `place`: the cell nearest to its middle that hangs together with them */
function middleOf(ground: LargeGround, tile: number, place: number, slot: number): number {
  const { cost } = ground.fields[tile]!
  const size = 1 << GOAL_SHIFT
  const fromX = (place >> 4) & ~(size - 1)
  const fromY = place & 15 & ~(size - 1)
  let best = place
  let bestDistance = NEVER
  for (let x = fromX; x < fromX + size; x++) {
    for (let y = fromY; y < fromY + size; y++) {
      if (cost[slot << 8 | x << 4 | y] === FAR || slotFrom(ground, tile, x << 4 | y) !== slot) continue
      const dx = 2 * (x - fromX) + 1 - size
      const dy = 2 * (y - fromY) + 1 - size
      if (dx * dx + dy * dy >= bestDistance) continue
      bestDistance = dx * dx + dy * dy
      best = x << 4 | y
    }
  }
  return best
}

// A heap of gates, the cheapest first
let heapGate = new Int32Array(1024)
let heapCost = new Int32Array(1024)
let heapSize = 0
function pushGate(gate: number, cost: number): void {
  if (heapSize === heapGate.length) {
    const gates = new Int32Array(heapSize * 2)
    const costs = new Int32Array(heapSize * 2)
    gates.set(heapGate)
    costs.set(heapCost)
    heapGate = gates
    heapCost = costs
  }
  let at = heapSize++
  while (at > 0) {
    const above = (at - 1) >> 1
    if (heapCost[above]! <= cost) break
    heapCost[at] = heapCost[above]!
    heapGate[at] = heapGate[above]!
    at = above
  }
  heapCost[at] = cost
  heapGate[at] = gate
}
function dropFirst(): void {
  const cost = heapCost[--heapSize]!
  const gate = heapGate[heapSize]!
  let at = 0
  for (;;) {
    let below = 2 * at + 1
    if (below >= heapSize) break
    if (below + 1 < heapSize && heapCost[below + 1]! < heapCost[below]!) ++below
    if (heapCost[below]! >= cost) break
    heapCost[at] = heapCost[below]!
    heapGate[at] = heapGate[below]!
    at = below
  }
  heapCost[at] = cost
  heapGate[at] = gate
}

function searchGates(ground: LargeGround, goalTile: number, goalPlace: number): GateWays {
  const { gateCount, tileFirst, tileGates, nearFirst, nearGate, nearCost, nearTile } = ground
  const cost = new Int32Array(gateCount).fill(NEVER)
  const next = new Int32Array(gateCount).fill(-1)
  const tile = new Int32Array(gateCount)
  heapSize = 0
  const fields = ground.fields[goalTile]!
  for (let slot = 0; slot < fields.gate.length; slot++) {
    const first = fields.cost[slot << 8 | goalPlace]!
    if (first === FAR) continue
    const gate = tileGates[tileFirst[goalTile]! + slot]!
    cost[gate] = first
    tile[gate] = goalTile
    pushGate(gate, first)
  }
  while (heapSize > 0) {
    const gate = heapGate[0]!
    const now = heapCost[0]!
    dropFirst()
    if (cost[gate] !== now) continue
    for (let i = nearFirst[gate]!; i < nearFirst[gate + 1]!; i++) {
      const from = nearGate[i]!
      const all = now + nearCost[i]!
      if (all >= cost[from]!) continue
      cost[from] = all
      next[from] = gate
      tile[from] = nearTile[i]!
      pushGate(from, all)
    }
  }
  return { cost, next, tile }
}

const STEP_X = [1, -1, 0, 0, 1, 1, -1, -1]
const STEP_Y = [0, 0, 1, -1, 1, -1, 1, -1]

/** Goes from a place of a tile to one of its gates and writes the cells into the trace, without the first one. Returns what the trace costs then. */
function follow(ground: LargeGround, tile: number, slot: number, place: number, all: number): number {
  const { step } = ground.fields[tile]!
  const { height } = ground.map.tileSheet[tile]!
  let cell = ground.cellOf(tile, place)
  for (let i = step[slot << 8 | place]!; i !== HERE; i = step[slot << 8 | place]!) {
    place += STEP_X[i]! << 4
    place += STEP_Y[i]!
    cell += STEP_X[i]! * height + STEP_Y[i]!
    all += (i < 4 ? STEP_STRAIGHT : STEP_DIAGONAL) + ground.cells[cell]! - 1
    put(cell, all)
  }
  return all
}

/** The gate through which a way leaves the tile, as a slot, or -1 */
function firstGate(ground: LargeGround, ways: GateWays, tile: number, place: number): number {
  const { gate, cost } = ground.fields[tile]!
  let best = -1
  let bestCost = NEVER
  for (let slot = 0; slot < gate.length; slot++) {
    const here = cost[slot << 8 | place]!
    const there = ways.cost[ground.tileGates[ground.tileFirst[tile]! + slot]!]!
    if (here === FAR || there === NEVER || here + there >= bestCost) continue
    bestCost = here + there
    best = slot
  }
  return best
}

/** Writes the way over the gates into the trace. */
function traceGates(ground: LargeGround, start: number, goal: number): boolean {
  const goalTile = tileOf(ground, goal)
  const goalPlace = placeOf(ground, goal)
  if (slotFrom(ground, goalTile, goalPlace) < 0) return false
  const ways = gateWays(ground, goal)
  let tile = tileOf(ground, start)
  let place = placeOf(ground, start)
  let slot = firstGate(ground, ways, tile, place)
  if (slot < 0) return false
  traceCount = 0
  put(start, 0)
  let all = 0
  for (;;) {
    all = follow(ground, tile, slot, place, all)
    const gate = ground.tileGates[ground.tileFirst[tile]! + slot]!
    if (ways.tile[gate] !== tile) {
      // To the other side
      const side = ground.gateTile[gate << 1] === tile ? 1 : 0
      tile = ground.gateTile[gate << 1 | side]!
      slot = ground.gateSlot[gate << 1 | side]!
      const cell = ground.cellOf(tile, ground.fields[tile]!.gate[slot]!)
      all += STEP_STRAIGHT + ground.cells[cell]! - 1
      put(cell, all)
    }
    place = ground.fields[tile]!.gate[slot]!
    const next = ways.next[gate]!
    if (next < 0) break
    slot = ground.gateSlot[ground.gateTile[next << 1] === tile ? next << 1 : next << 1 | 1]!
  }
  // The last part is the way from the goal to this gate, backwards.
  const first = traceCount
  const before = all
  follow(ground, tile, slot, goalPlace, 0)
  if (traceCount > first) {
    // Without the cell of the gate, which stands there already, and with the goal
    const count = traceCount - first
    for (let i = first; i < traceCount; i++) traceBack[i - first] = trace[i]!
    traceCount = first
    all = before
    let last = trace[first - 1]!
    const { height } = ground.map.tileSheet[tile]!
    for (let i = count - 2; i >= -1; i--) {
      const cell = i < 0 ? goal : traceBack[i]!
      const step = Math.abs(cell - last)
      all += (step === 1 || step === height ? STEP_STRAIGHT : STEP_DIAGONAL) + ground.cells[cell]! - 1
      put(cell, all)
      last = cell
    }
  }
  return true
}
const traceBack = new Int32Array(TILE * TILE)

// The window of the search cell by cell
const windowCost = new Int32Array(WINDOW * WINDOW)
const windowStep = new Uint8Array(WINDOW * WINDOW)
const windowDone = new Uint8Array(WINDOW * WINDOW)
const RING = 256
const ringFirst = new Int32Array(RING).fill(-1)
const entryNext = new Int32Array(WINDOW * WINDOW * 8)
const entryCell = new Int32Array(WINDOW * WINDOW * 8)

/** Writes the shortest way between two cells of a sheet that are not further apart than NEAR into the trace, if one lies in the window around them. */
function traceNear(ground: LargeGround, start: number, goal: number): boolean {
  const sheet = ground.map.sheetOf(start)
  const { height, width, firstCell } = sheet
  const startX = ((start - firstCell) / height) | 0
  const startY = start - firstCell - startX * height
  const goalX = ((goal - firstCell) / height) | 0
  const goalY = goal - firstCell - goalX * height
  const loX = Math.max(Math.min(startX, goalX) - MARGIN, 0)
  const loY = Math.max(Math.min(startY, goalY) - MARGIN, 0)
  const sizeX = Math.min(Math.max(startX, goalX) + MARGIN, width - 1) - loX + 1
  const sizeY = Math.min(Math.max(startY, goalY) + MARGIN, height - 1) - loY + 1
  windowCost.fill(NEVER, 0, sizeX * WINDOW)
  windowDone.fill(0, 0, sizeX * WINDOW)
  let entries = 0
  let waiting = 0
  const remaining = (x: number, y: number): number => {
    const dx = Math.abs(x - startX)
    const dy = Math.abs(y - startY)
    return STEP_STRAIGHT * Math.max(dx, dy) + (STEP_DIAGONAL - STEP_STRAIGHT) * Math.min(dx, dy)
  }
  const push = (cell: number, cost: number): void => {
    entryCell[entries] = cell
    entryNext[entries] = ringFirst[cost & RING - 1]!
    ringFirst[cost & RING - 1] = entries++
    ++waiting
  }
  // From the goal to the start, so that the steps lead to the goal
  const first = (goalX - loX) * WINDOW + goalY - loY
  const last = (startX - loX) * WINDOW + startY - loY
  windowCost[first] = 0
  windowStep[first] = HERE
  let now = remaining(goalX, goalY)
  push(first, now)
  for (; waiting > 0 && !windowDone[last]; now++) {
    for (let entry = ringFirst[now & RING - 1]!; entry >= 0; entry = ringFirst[now & RING - 1]!) {
      ringFirst[now & RING - 1] = entryNext[entry]!
      --waiting
      const at = entryCell[entry]!
      if (windowDone[at]) continue
      windowDone[at] = 1
      if (at === last) break
      const x = (at / WINDOW) | 0
      const y = at - x * WINDOW
      const cell = firstCell + (loX + x) * height + loY + y
      const base = windowCost[at]! + ground.cells[cell]! - 1
      for (let i = 0; i < 8; i++) {
        const toX = x + STEP_X[i]!
        const toY = y + STEP_Y[i]!
        if (toX < 0 || toY < 0 || toX >= sizeX || toY >= sizeY) continue
        const to = toX * WINDOW + toY
        if (windowDone[to] || !ground.cells[cell + STEP_X[i]! * height + STEP_Y[i]!]) continue
        if (i >= 4 && (!ground.cells[cell + STEP_X[i]! * height] || !ground.cells[cell + STEP_Y[i]!])) continue
        const all = base + (i < 4 ? STEP_STRAIGHT : STEP_DIAGONAL)
        if (all >= windowCost[to]!) continue
        windowCost[to] = all
        windowStep[to] = i ^ (i < 4 ? 1 : 3)
        push(to, all + remaining(loX + toX, loY + toY))
      }
    }
  }
  ringFirst.fill(-1)
  if (!windowDone[last]) return false
  traceCount = 0
  put(start, 0)
  const total = windowCost[last]!
  for (let at = last, cell = start; at !== first;) {
    const i = windowStep[at]!
    at += STEP_X[i]! * WINDOW + STEP_Y[i]!
    cell += STEP_X[i]! * height + STEP_Y[i]!
    put(cell, total - windowCost[at]!)
  }
  return true
}

/** What the straight line between two cells of a sheet costs, or NEVER if it meets a closed cell or costs more than `most` */
function lineCost(ground: LargeGround, height: number, from: number, dx: number, dy: number, most: number): number {
  const { cells } = ground
  const stepX = dx < 0 ? -height : height
  const stepY = dy < 0 ? -1 : 1
  dx = Math.abs(dx)
  dy = Math.abs(dy)
  const long = Math.max(dx, dy)
  const short = Math.min(dx, dy)
  let cost = STEP_STRAIGHT * long + (STEP_DIAGONAL - STEP_STRAIGHT) * short
  if (cost > most) return NEVER
  const stepLong = dx >= dy ? stepX : stepY
  const stepShort = dx >= dy ? stepY : stepX
  let cell = from
  let part = long >> 1
  for (let i = 0; i < long; i++) {
    part += short
    if (part >= long) {
      part -= long
      if (!cells[cell + stepLong] || !cells[cell + stepShort]) return NEVER
      cell += stepShort
    }
    cell += stepLong
    const here = cells[cell]!
    if (here === 1) continue
    if (here === 0) return NEVER
    cost += here - 1
    if (cost > most) return NEVER
  }
  return cost
}

// The corners of the way that is pulled taut: cells of one sheet
const cornerX: number[] = []
const cornerY: number[] = []

/** Pulls the part of the trace between two of its cells taut. All of them lie in one sheet. The corners are left in cornerX and cornerY, with both ends. */
function pullTaut(ground: LargeGround, first: number, last: number): void {
  const { height, firstCell } = ground.map.sheetOf(trace[first]!)
  const xOf = (i: number): number => ((trace[i]! - firstCell) / height) | 0
  const yOf = (i: number): number => (trace[i]! - firstCell) % height
  const isStraight = (from: number, to: number): boolean => {
    const x = xOf(from)
    const y = yOf(from)
    return lineCost(ground, height, trace[from]!, xOf(to) - x, yOf(to) - y, traceCost[to]! - traceCost[from]!) !== NEVER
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
      const cost = lineBetween(ground, height, firstCell, i - 1, i, NEVER - 1) + lineBetween(ground, height, firstCell, i, i + 1, NEVER - 1)
      const isDouble = cornerX[i] === cornerX[i + 1] && cornerY[i] === cornerY[i + 1] || cornerX[i] === cornerX[i - 1] && cornerY[i] === cornerY[i - 1]
      if (!isDouble && lineBetween(ground, height, firstCell, i - 1, i + 1, cost) === NEVER) continue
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
  const before = lineCost(ground, height, start, x - fromX, y - fromY, NEVER - 1)
  if (before === NEVER) return false
  const length = Math.max(Math.abs(dx), Math.abs(dy))
  let good = 0
  for (let step = 1 << 31 - Math.clz32(length); step >= 1; step >>= 1) {
    const to = good + step
    if (to > length) continue
    const toX = Math.round(dx * to / length)
    const toY = Math.round(dy * to / length)
    const along = lineCost(ground, height, firstCell + x * height + y, toX, toY, NEVER - 1)
    if (along === NEVER || lineCost(ground, height, start, x + toX - fromX, y + toY - fromY, before + along) === NEVER) continue
    good = to
  }
  if (good === 0) return false
  cornerX[at] = x + Math.round(dx * good / length)
  cornerY[at] = y + Math.round(dy * good / length)
  return true
}

/** The open cell nearest to this one from which a way leads to `part` (or anywhere if -1), at most `most` cells away, or -1 */
function nearestOpen(ground: LargeGround, cell: number, part: number, most: number): number {
  const sheet = ground.map.sheetOf(cell)
  const { height, width, firstCell } = sheet
  const x = ((cell - firstCell) / height) | 0
  const y = cell - firstCell - x * height
  let best = -1
  let bestDistance = NEVER
  for (let ring = 0; ring <= most && ring * ring < bestDistance; ring++) {
    for (let i = Math.max(x - ring, 0); i <= Math.min(x + ring, width - 1); i++) {
      const isEdge = i === x - ring || i === x + ring
      for (let j = y - ring; j <= y + ring; j += isEdge || ring === 0 ? 1 : 2 * ring) {
        if (j < 0 || j >= height) continue
        const at = firstCell + i * height + j
        if (!ground.cells[at]) continue
        const distance = (i - x) * (i - x) + (j - y) * (j - y)
        if (distance >= bestDistance || part >= 0 && partOf(ground, at) !== part) continue
        bestDistance = distance
        best = at
      }
    }
  }
  return best
}

const outRadius = intRef()
const outCenter = ref(false)
const nodePos = new Coord3D()

/** The ground for a unit. radius and center are left in outRadius and outCenter. */
export function largeGroundOf(pathfinder: Pathfinder, obj: Object, locomotorSet: LocomotorSet): LargeGround {
  pathfinder.getRadiusAndCenter(obj, outRadius, outCenter)
  const isHuman = obj.getControllingPlayer()?.getPlayerType() !== PlayerType.PLAYER_COMPUTER
  return largeMap().ground(locomotorSet.getValidSurfaces(), obj.getCrusherLevel() > 0, outRadius.value, isHuman)
}
/** The number of the cell at a place in the world, inside the map */
function cellAt(ground: LargeGround, layer: PathfindLayerEnum, pos: Coord3D, isCenter: boolean): number {
  const half = isCenter ? 0 : PATHFIND_CELL_SIZE_F / 2
  const x = REAL_TO_INT_FLOOR(fround(fround(pos.x + half) / PATHFIND_CELL_SIZE_F))
  const y = REAL_TO_INT_FLOOR(fround(fround(pos.y + half) / PATHFIND_CELL_SIZE_F))
  let sheet = ground.map.sheetOfLayer(layer)
  if (x < sheet.x || y < sheet.y || x >= sheet.x + sheet.width || y >= sheet.y + sheet.height) sheet = ground.map.sheets[0]!
  const inX = Math.min(Math.max(x - sheet.x, 0), sheet.width - 1)
  const inY = Math.min(Math.max(y - sheet.y, 0), sheet.height - 1)
  return sheet.firstCell + inX * sheet.height + inY
}

/** The way from one cell to another, into the trace */
function findTrace(ground: LargeGround, start: number, goal: number): boolean {
  const sheet = ground.map.sheetOf(start)
  if (sheet === ground.map.sheetOf(goal)) {
    const { height, firstCell } = sheet
    const x = ((start - firstCell) / height) | 0
    const y = start - firstCell - x * height
    const dx = (((goal - firstCell) / height) | 0) - x
    const dy = (goal - firstCell) % height - y
    const straight = STEP_STRAIGHT * Math.max(Math.abs(dx), Math.abs(dy)) + (STEP_DIAGONAL - STEP_STRAIGHT) * Math.min(Math.abs(dx), Math.abs(dy))
    if (lineCost(ground, height, start, dx, dy, straight) !== NEVER) {
      traceCount = 0
      put(start, 0)
      if (goal !== start) put(goal, straight)
      return true
    }
    if (Math.abs(dx) <= NEAR && Math.abs(dy) <= NEAR && traceNear(ground, start, goal)) return true
  }
  return traceGates(ground, start, goal)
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
 * It looks at the ground and at no unit.
 */
export function largeFindPath(pathfinder: Pathfinder, obj: Object, locomotorSet: LocomotorSet, from: Coord3D, to: Coord3D): Path | null {
  const ground = largeGroundOf(pathfinder, obj, locomotorSet)
  const isCenter = outCenter.value
  let start = cellAt(ground, obj.getLayer(), from, isCenter)
  let goal = cellAt(ground, G.TheTerrainLogic!.getLayerForDestination(to), to, isCenter)
  if (!ground.cells[start]) {
    const goalPart = partOf(ground, goal)
    let open = nearestOpen(ground, start, goalPart, 16)
    if (open < 0) open = nearestOpen(ground, start, -1, 16)
    if (open < 0) return null
    start = open
  }
  const part = partOf(ground, start)
  goal = largeCellOf(ground, G.TheTerrainLogic!.getLayerForDestination(to), to, isCenter, part)
  if (goal < 0 || !findTrace(ground, start, goal)) return null

  const path = Path.newInstance()
  path.appendNode(from, obj.getLayer())
  path.markOptimized()
  for (let first = 0; first < traceCount;) {
    // One sheet after the other. Where a bridge begins and ends two cells of the trace lie at the same place, and the one of the bridge counts.
    const sheet = ground.map.sheetOf(trace[first]!)
    let last = first
    while (last + 1 < traceCount && ground.map.sheetOf(trace[last + 1]!) === sheet) ++last
    pullTaut(ground, first, last)
    const isMap = sheet.layer === PathfindLayerEnum.LAYER_GROUND
    const from = first === 0 || isMap ? 1 : 0
    const to = isMap && last + 1 < traceCount ? cornerX.length - 1 : cornerX.length
    for (let i = from; i < to; i++) {
      pathfinder.adjustCoordToCell(cornerX[i]! + sheet.x, cornerY[i]! + sheet.y, isCenter, nodePos, sheet.layer)
      path.appendNode(nodePos, sheet.layer)
    }
    first = last + 1
  }
  if (!path.getFirstNode()!.getNext()) {
    // It is there already.
    path.appendNode(placeOfCell(ground, goal, isCenter, nodePos), ground.map.sheetOf(goal).layer)
  }
  return path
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
  if (ground.cells[cell] && (part < 0 || partOf(ground, cell) === part)) return cell
  const { width, height } = ground.map.sheetOf(cell)
  return nearestOpen(ground, cell, part, Math.max(width, height))
}
/** Can one go straight from this cell to another of its sheet? */
export function isOpenBetween(ground: LargeGround, height: number, cell: number, dx: number, dy: number): boolean {
  return lineCost(ground, height, cell, dx, dy, NEVER - 1) !== NEVER
}

/** Who waits for a way. It grows, and forgets nobody. */
export class LargeQueue {
  private ids: number[] = []
  private first = 0
  private readonly waiting = new Set<number>()
  get size(): number { return this.waiting.size }
  add(id: number): void {
    if (this.waiting.has(id)) return
    this.waiting.add(id)
    this.ids.push(id)
  }
  take(): number {
    const id = this.ids[this.first++]!
    if (this.first === this.ids.length) this.ids.length = this.first = 0
    this.waiting.delete(id)
    return id
  }
  /** So many get their way in one frame: thousands within a second. */
  get share(): number { return Math.max(80, this.waiting.size >> 4) }
}
