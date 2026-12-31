// This is ours and not translated: how a unit of a large battle finds its way over the ground of src/engine/largeground.ts. docs/large-battles.md has the whole.

import { FAR, HERE, type LargeGround, type LargeSheet, STEP_DIAGONAL, STEP_STRAIGHT, TILE, largeMap } from './largeground.ts'
import {
  type ClosestPointOnPathInfo, Coord3D, G, type LocomotorSet, type Object, ObjectID, PATHFIND_CELL_SIZE_F, Path, PathfindCell_CellFlags, PathfindCell_CellType, type Pathfinder, PathfindLayerEnum, PlayerType, REAL_TO_INT_FLOOR, intRef, type LargeOrder, ref, type Weapon,
} from './all.ts'

const fround = Math.fround
const NEVER = 0x7fffffff
/** One search over the gates serves all goals in a square of 1 << 3 cells, or for the places of a group of 1 << 4. */
const GOAL_SHIFT = 3
const GROUP_SHIFT = 4
/** So many searches over the gates are kept. */
const KEPT = 128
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
  /** Costs below this are final: a search ends when it has reached the tile for which it was made. */
  readonly final: number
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

/** The ways of the gates to the part of the map where the goal lies, at least from those of the tile `from` */
function gateWays(ground: LargeGround, goal: number, from: number, shift: number): GateWays {
  let mine = kept.get(ground)
  if (!mine || mine.version !== ground.version) kept.set(ground, mine = { version: ground.version, ways: new Map() })
  const tile = tileOf(ground, goal)
  const place = placeOf(ground, goal)
  const slot = slotFrom(ground, tile, place)
  const key = ((tile * 4 + (place >> 4 + shift) * 2 + ((place & 15) >> shift)) * 2 + shift - GOAL_SHIFT) * 64 + slot
  const old = mine.ways.get(key)
  if (old && isFinal(ground, old.cost, from, old.final)) return old
  if (!old && mine.ways.size >= KEPT) mine.ways.delete(mine.ways.keys().next().value!)
  const ways = searchGates(ground, tile, middleOf(ground, tile, place, slot, shift), old ? -1 : from)
  mine.ways.set(key, ways)
  return ways
}
function isFinal(ground: LargeGround, cost: Int32Array, tile: number, final: number): boolean {
  for (let i = ground.tileFirst[tile]!; i < ground.tileFirst[tile + 1]!; i++) if (cost[ground.tileGates[i]!]! >= final) return false
  return true
}
/** For all goals of the square around `place`: the cell nearest to its middle that hangs together with them */
function middleOf(ground: LargeGround, tile: number, place: number, slot: number, shift: number): number {
  const { cost } = ground.fields[tile]!
  const size = 1 << shift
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

// The gates that wait, in a ring of lists for costs that are nearly the same. A gate stands in it again each time that a cheaper way from it is found.
const GATE_SHIFT = 4
const GATE_RING = 4096 // more than one way through a tile can cost
const gateFirst = new Int32Array(GATE_RING).fill(-1)
let waitingNext = new Int32Array(1 << 14)
let waitingGate = new Int32Array(1 << 14)
let waitingCost = new Int32Array(1 << 14)

/** The ways of all gates to a place in a tile. With `only` it ends when those of the gates of this tile are known. */
function searchGates(ground: LargeGround, goalTile: number, goalPlace: number, only: number): GateWays {
  const { gateCount, gateSlot, gateTile, tileFirst, tileGates } = ground
  const cost = new Int32Array(gateCount).fill(NEVER)
  const next = new Int32Array(gateCount).fill(-1)
  const tile = new Int32Array(gateCount)
  let entries = 0
  let waiting = 0
  const push = (gate: number, all: number): void => {
    if (entries === waitingNext.length) {
      const longer = (from: Int32Array): Int32Array<ArrayBuffer> => {
        const to = new Int32Array(entries * 2)
        to.set(from)
        return to
      }
      waitingNext = longer(waitingNext)
      waitingGate = longer(waitingGate)
      waitingCost = longer(waitingCost)
    }
    const at = all >> GATE_SHIFT & GATE_RING - 1
    waitingGate[entries] = gate
    waitingCost[entries] = all
    waitingNext[entries] = gateFirst[at]!
    gateFirst[at] = entries++
    ++waiting
  }
  const fields = ground.fields[goalTile]!
  for (let slot = 0; slot < fields.gate.length; slot++) {
    const first = fields.cost[slot << 8 | goalPlace]!
    if (first === FAR) continue
    const gate = tileGates[tileFirst[goalTile]! + slot]!
    cost[gate] = first
    tile[gate] = goalTile
    push(gate, first)
  }
  let final = NEVER
  for (let now = 0; waiting > 0; now++) {
    const at = now & GATE_RING - 1
    if (gateFirst[at]! < 0) continue
    if (only >= 0 && isFinal(ground, cost, only, now << GATE_SHIFT)) {
      final = now << GATE_SHIFT
      gateFirst.fill(-1)
      break
    }
    for (let entry = gateFirst[at]!; entry >= 0; entry = gateFirst[at]!) {
      gateFirst[at] = waitingNext[entry]!
      --waiting
      const gate = waitingGate[entry]!
      const base = waitingCost[entry]!
      if (cost[gate] !== base) continue
      for (let side = gate << 1; side <= (gate << 1 | 1); side++) {
        const through = gateTile[side]!
        const first = tileFirst[through]!
        const { between, gate: gates } = ground.fields[through]!
        const count = gates.length
        const row = gateSlot[side]! * count
        for (let slot = 0; slot < count; slot++) {
          const way = between[row + slot]!
          if (way === FAR) continue
          const from = tileGates[first + slot]!
          const all = base + way + STEP_STRAIGHT
          if (all >= cost[from]!) continue
          cost[from] = all
          next[from] = gate
          tile[from] = through
          push(from, all)
        }
      }
    }
  }
  return { cost, next, tile, final }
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
function traceGates(ground: LargeGround, start: number, goal: number, shift: number): boolean {
  const goalTile = tileOf(ground, goal)
  const goalPlace = placeOf(ground, goal)
  if (slotFrom(ground, goalTile, goalPlace) < 0) return false
  let tile = tileOf(ground, start)
  const ways = gateWays(ground, goal, tile, shift)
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

/** How many cells such searches have looked at, for the queue: a function of the game alone, unlike what is remembered already */
export const Work = { cells: 0 }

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
  const { height, firstCell } = ground.map.sheetOf(start)
  const startX = ((start - firstCell) / height) | 0
  const startY = start - firstCell - startX * height
  const goalX = ((goal - firstCell) / height) | 0
  const goalY = goal - firstCell - goalX * height
  return searchNear(ground, start, Math.min(startX, goalX) - MARGIN, Math.min(startY, goalY) - MARGIN, Math.max(startX, goalX) + MARGIN, Math.max(startY, goalY) + MARGIN, goal, null)
}
/** Is asked for each cell in the order of what it costs to get there, and at last with -1 when there are no more. It answers with the cell where the way should end, one that it was asked for, or with -1. */
type Choice = (cell: number, cost: number) => number
/** Writes the way to a cell in the window around the start into the trace, if one is chosen. */
function traceTo(ground: LargeGround, start: number, choose: Choice): boolean {
  const { height, firstCell } = ground.map.sheetOf(start)
  const x = ((start - firstCell) / height) | 0
  const y = start - firstCell - x * height
  return searchNear(ground, start, x - (WINDOW >> 1), y - (WINDOW >> 1), x + (WINDOW >> 1), y + (WINDOW >> 1), -1, choose)
}
/** From a cell to the goal, or if that is -1 to the one that is chosen, inside of these places of the sheet */
function searchNear(ground: LargeGround, start: number, loX: number, loY: number, hiX: number, hiY: number, goal: number, choose: Choice | null): boolean {
  const { height, width, firstCell } = ground.map.sheetOf(start)
  const { cells } = ground
  loX = Math.max(loX, 0)
  loY = Math.max(loY, 0)
  const sizeX = Math.min(hiX, width - 1) - loX + 1
  const sizeY = Math.min(hiY, height - 1) - loY + 1
  const goalX = goal < 0 ? 0 : (((goal - firstCell) / height) | 0) - loX
  const goalY = goal < 0 ? 0 : goal - firstCell - (goalX + loX) * height - loY
  windowCost.fill(NEVER, 0, sizeX * WINDOW)
  windowDone.fill(0, 0, sizeX * WINDOW)
  let entries = 0
  let waiting = 0
  const push = (at: number, x: number, y: number, cost: number): void => {
    if (goal >= 0) {
      const dx = Math.abs(x - goalX)
      const dy = Math.abs(y - goalY)
      cost += STEP_STRAIGHT * Math.max(dx, dy) + (STEP_DIAGONAL - STEP_STRAIGHT) * Math.min(dx, dy)
    }
    entryCell[entries] = at
    entryNext[entries] = ringFirst[cost & RING - 1]!
    ringFirst[cost & RING - 1] = entries++
    ++waiting
  }
  const placeInWindow = (cell: number): number => {
    const x = ((cell - firstCell) / height) | 0
    return (x - loX) * WINDOW + cell - firstCell - x * height - loY
  }
  const startX = (((start - firstCell) / height) | 0) - loX
  const startY = start - firstCell - (startX + loX) * height - loY
  const first = placeInWindow(start)
  windowCost[first] = 0
  push(first, startX, startY, 0)
  let end = -1
  for (let now = 0; waiting > 0 && end < 0; now++) {
    for (let entry = ringFirst[now & RING - 1]!; entry >= 0; entry = ringFirst[now & RING - 1]!) {
      ringFirst[now & RING - 1] = entryNext[entry]!
      --waiting
      const at = entryCell[entry]!
      if (windowDone[at]) continue
      windowDone[at] = 1
      const x = (at / WINDOW) | 0
      const y = at - x * WINDOW
      const cell = firstCell + (loX + x) * height + loY + y
      ++Work.cells
      const chosen = choose ? choose(cell, now) : cell === goal ? cell : -1
      if (chosen >= 0) {
        end = placeInWindow(chosen)
        break
      }
      for (let i = 0; i < 8; i++) {
        const toX = x + STEP_X[i]!
        const toY = y + STEP_Y[i]!
        if (toX < 0 || toY < 0 || toX >= sizeX || toY >= sizeY) continue
        const to = toX * WINDOW + toY
        const extra = cells[cell + STEP_X[i]! * height + STEP_Y[i]!]!
        if (windowDone[to] || !extra) continue
        if (i >= 4 && (!cells[cell + STEP_X[i]! * height] || !cells[cell + STEP_Y[i]!])) continue
        const all = windowCost[at]! + (i < 4 ? STEP_STRAIGHT : STEP_DIAGONAL) + extra - 1
        if (all >= windowCost[to]!) continue
        windowCost[to] = all
        windowStep[to] = i
        push(to, toX, toY, all)
      }
    }
  }
  ringFirst.fill(-1)
  if (end < 0 && choose) {
    const chosen = choose(-1, 0)
    if (chosen >= 0) end = placeInWindow(chosen)
  }
  if (end < 0) return false
  // Backwards from the end, and then turned around
  traceCount = 0
  for (let at = end; ;) {
    const x = (at / WINDOW) | 0
    put(firstCell + (loX + x) * height + loY + at - x * WINDOW, windowCost[at]!)
    if (at === first) break
    const i = windowStep[at]!
    at -= STEP_X[i]! * WINDOW + STEP_Y[i]!
  }
  trace.subarray(0, traceCount).reverse()
  traceCost.subarray(0, traceCount).reverse()
  return true
}

/** What a cell costs more where somebody stands */
const EXTRA_UNIT = 40
// The cells of the ground that have it for the moment, and what they were
const underUnits: number[] = []
const underCosts: number[] = []

/**
 * Makes the cells around one dear where a unit of this size would touch another one that stands still, for one search. forgetUnits takes it back.
 * The ways themselves know no units, since those move. But near the start and near the end they are who they are.
 */
function noteUnits(ground: LargeGround, middle: number, obj: Object): void {
  const sheet = ground.map.sheetOf(middle)
  const { height, width, firstCell, cells: map } = sheet
  const { radius, cells } = ground
  const middleX = ((middle - firstCell) / height) | 0
  const middleY = middle - firstCell - middleX * height
  const half = WINDOW >> 1
  const id = obj.getID()
  for (let x = Math.max(middleX - half, 0); x <= Math.min(middleX + half, width - 1); x++) {
    for (let y = Math.max(middleY - half, 0); y <= Math.min(middleY + half, height - 1); y++) {
      if (map.m_flags[x * height + y] !== PathfindCell_CellFlags.UNIT_PRESENT_FIXED || map.m_cells[x * height + y]!.getPosUnit() === id) continue
      for (let i = Math.max(x - radius, 0); i <= Math.min(x + radius, width - 1); i++) {
        for (let j = Math.max(y - radius, 0); j <= Math.min(y + radius, height - 1); j++) {
          const cell = firstCell + i * height + j
          const cost = cells[cell]!
          if (cost === 0 || cost > EXTRA_UNIT + 1) continue
          underUnits.push(cell)
          underCosts.push(cost)
          cells[cell] = cost + EXTRA_UNIT + 1
        }
      }
    }
  }
}
function forgetUnits(ground: LargeGround): void {
  while (underUnits.length > 0) ground.cells[underUnits.pop()!] = underCosts.pop()!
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

/**
 * Moves the corners outward to the lane of a unit, so that a group does not graze the same corner one behind the other: up to `width` cells, or as far as the ground is open there.
 * In a crowd (`rank` -1) who turns sharply comes from the inner side and passes close to the corner, and who turns little passes further out, so the ways lie side by side and do not cross.
 * A small group forms columns: rank is the unit's from right (0) to left (255).
 */
function takeLane(ground: LargeGround, height: number, firstCell: number, width: number, rank: number): void {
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
      if (to <= most && isClear(ground, height, cell, Math.round(awayX * to / turn), Math.round(awayY * to / turn))) room = to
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
/** No wall on the line, and none so near that the unit would touch it */
function isClear(ground: LargeGround, height: number, cell: number, dx: number, dy: number): boolean {
  return lineCost(ground, height, cell, dx, dy, STEP_STRAIGHT * Math.max(Math.abs(dx), Math.abs(dy)) + (STEP_DIAGONAL - STEP_STRAIGHT) * Math.min(Math.abs(dx), Math.abs(dy))) !== NEVER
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
const nearestOpen = (ground: LargeGround, cell: number, part: number, most: number): number =>
  nearestWhere(ground, cell, most, at => ground.cells[at]! > 0 && (part < 0 || partOf(ground, at) === part))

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
  // Beside the bridge and at its end the ground counts, as in Pathfinder::getCell.
  if (x < sheet.x || y < sheet.y || x >= sheet.x + sheet.width || y >= sheet.y + sheet.height) sheet = ground.map.sheets[0]!
  else if (sheet.cells.m_type[(x - sheet.x) * sheet.height + y - sheet.y] === PathfindCell_CellType.CELL_IMPASSABLE) sheet = ground.map.sheets[0]!
  const inX = Math.min(Math.max(x - sheet.x, 0), sheet.width - 1)
  const inY = Math.min(Math.max(y - sheet.y, 0), sheet.height - 1)
  return sheet.firstCell + inX * sheet.height + inY
}

/** The cells of a straight line that lineCost has found free, into the trace */
function traceLine(height: number, start: number, dx: number, dy: number): void {
  const stepX = dx < 0 ? -height : height
  const stepY = dy < 0 ? -1 : 1
  dx = Math.abs(dx)
  dy = Math.abs(dy)
  const long = Math.max(dx, dy)
  const short = Math.min(dx, dy)
  let cell = start
  let cost = 0
  let part = long >> 1
  traceCount = 0
  put(start, 0)
  for (let i = 0; i < long; i++) {
    part += short
    cost += STEP_STRAIGHT
    if (part >= long) {
      part -= long
      cell += dx >= dy ? stepY : stepX
      cost += STEP_DIAGONAL - STEP_STRAIGHT
    }
    cell += dx >= dy ? stepX : stepY
    put(cell, cost)
  }
}

/** The way from one cell to another, into the trace */
function findTrace(ground: LargeGround, start: number, goal: number, shift: number = GOAL_SHIFT): boolean {
  const sheet = ground.map.sheetOf(start)
  if (sheet === ground.map.sheetOf(goal)) {
    const { height, firstCell } = sheet
    const x = ((start - firstCell) / height) | 0
    const y = start - firstCell - x * height
    const dx = (((goal - firstCell) / height) | 0) - x
    const dy = (goal - firstCell) % height - y
    const straight = STEP_STRAIGHT * Math.max(Math.abs(dx), Math.abs(dy)) + (STEP_DIAGONAL - STEP_STRAIGHT) * Math.min(Math.abs(dx), Math.abs(dy))
    if (lineCost(ground, height, start, dx, dy, straight) !== NEVER) {
      traceLine(height, start, dx, dy)
      return true
    }
    if (Math.abs(dx) <= NEAR && Math.abs(dy) <= NEAR && traceNear(ground, start, goal)) return true
  }
  return traceGates(ground, start, goal, shift)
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
  const goal = largeCellOf(ground, layer, to, isCenter, partOf(ground, start))
  const ai = obj.getAIUpdateInterface()
  const order = ai && ai.m_largeOrder && ai.m_largeOrder.x === to.x && ai.m_largeOrder.y === to.y ? ai.m_largeOrder : null
  if (goal < 0) return null
  if (!order || order.rank < 0 || !traceWithGroup(ground, start, goal, order, isCenter)) if (!findTrace(ground, start, goal, order ? GROUP_SHIFT : GOAL_SHIFT)) return null
  if (lazy > 0) {
    const place = cellAt(ground, layer, to, isCenter)
    const isFree = (cell: number): boolean => isFreeFor(ground, obj, cell, isCenter)
    if (goal !== place || !isFree(goal)) {
      let best = 0
      let bestCost = Infinity
      for (let i = 0; i < traceCount; i++) {
        if (ground.map.sheetOf(trace[i]!) !== ground.map.sheetOf(place)) continue
        const far = apart(ground, trace[i]!, place)
        const gone = traceCost[i]! / STEP_STRAIGHT
        const cost = far * far + lazy * gone * gone
        if (cost < bestCost && isFree(trace[i]!)) {
          bestCost = cost
          best = i
        }
      }
      traceCount = best + 1
    }
  }
  if (!order || ai!.isBlockedAndStuck()) {
    aroundUnits(ground, obj, true)
    aroundUnits(ground, obj, false)
  }
  return makePath(ground, obj, from, isCenter, order)
}
/** A small group stays together: the way to where the group goes, and only the last part to the unit's own place */
function traceWithGroup(ground: LargeGround, start: number, goal: number, { groupX, groupY }: LargeOrder, isCenter: boolean): boolean {
  groupPos.x = groupX
  groupPos.y = groupY
  const sheet = ground.map.sheetOf(goal)
  const middle = largeCellOf(ground, sheet.layer, groupPos, isCenter, partOf(ground, start))
  if (middle < 0 || apart(ground, start, goal) <= NEAR || !findTrace(ground, start, middle)) return false
  let last = 0
  while (last < traceCount && (ground.map.sheetOf(trace[last]!) !== sheet || apart(ground, trace[last]!, goal) > NEAR)) ++last
  if (last === traceCount) return false
  putAside(0, last + 1)
  if (!traceNear(ground, trace[last]!, goal)) return false
  join(true)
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
  let bestCost = NEVER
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
/** About what the way between two cells of a sheet costs */
function wayCost(ground: LargeGround, cell: number, goal: number): number {
  const straight = Math.round(STEP_STRAIGHT * apart(ground, cell, goal))
  if (straight <= STEP_STRAIGHT * NEAR || partOf(ground, goal) < 0) return straight
  const tile = tileOf(ground, cell)
  const place = placeOf(ground, cell)
  const ways = gateWays(ground, goal, tile, GOAL_SHIFT)
  const slot = firstGate(ground, ways, tile, place)
  return slot < 0 ? straight : ground.fields[tile]!.cost[slot << 8 | place]! + ways.cost[ground.tileGates[ground.tileFirst[tile]! + slot]!]!
}

// A part of the trace while another one is searched
let aside = new Int32Array(4096)
let asideCost = new Int32Array(4096)
let asideCount = 0
function putAside(first: number, end: number): void {
  if (end - first > aside.length) {
    aside = new Int32Array(trace.length)
    asideCost = new Int32Array(trace.length)
  }
  aside.set(trace.subarray(first, end))
  asideCost.set(traceCost.subarray(first, end))
  asideCount = end - first
}
/** Puts the part that lies aside in front of the trace, which begins with its last cell, or behind it, where its first cell is the last of the trace. */
function join(isInFront: boolean): void {
  const count = traceCount
  if (isInFront) {
    const more = asideCount - 1
    const cost = asideCost[more]!
    for (let i = 0; i < more; i++) put(0, 0)
    trace.copyWithin(more, 0, count)
    traceCost.copyWithin(more, 0, count)
    for (let i = more; i < traceCount; i++) traceCost[i]! += cost
    trace.set(aside.subarray(0, more))
    traceCost.set(asideCost.subarray(0, more))
  } else {
    const cost = traceCost[count - 1]! - asideCost[0]!
    for (let i = 1; i < asideCount; i++) put(aside[i]!, asideCost[i]! + cost)
  }
}

/** If the trace leads through somebody who stands near its start (or its end), that part goes around him. The cells around those who stand stay dear until forgetUnits. */
function aroundUnits(ground: LargeGround, obj: Object, isStart: boolean): void {
  const end = isStart ? trace[0]! : trace[traceCount - 1]!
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
  for (; count < traceCount && isNear(isStart ? trace[count]! : trace[traceCount - 1 - count]!); count++) if (ground.cells[isStart ? trace[count]! : trace[traceCount - 1 - count]!]! > EXTRA_UNIT) isBlocked = true
  if (!isBlocked) return
  const from = isStart ? 0 : traceCount - count
  const to = isStart ? count - 1 : traceCount - 1
  if (isStart) putAside(to, traceCount)
  else putAside(0, from + 1)
  if (traceNear(ground, trace[from]!, trace[to]!)) return join(!isStart)
  // It stays as it was.
  if (isStart) return
  traceCount = to + 1
}

/** The corners of a way on one sheet */
interface Stretch { readonly sheet: LargeSheet; readonly x: number[]; readonly y: number[] }

/** The trace as a path, pulled taut. It ends what noteUnits has begun. */
function makePath(ground: LargeGround, obj: Object, from: Coord3D, isCenter: boolean, order: LargeOrder | null): Path {
  const { pathfinder } = ground.map
  const stretches: Stretch[] = []
  for (let first = 0; first < traceCount;) {
    const sheet = ground.map.sheetOf(trace[first]!)
    let last = first
    while (last + 1 < traceCount && ground.map.sheetOf(trace[last + 1]!) === sheet) ++last
    pullTaut(ground, first, last)
    if (order && order.width > 0) takeLane(ground, sheet.height, sheet.firstCell, Math.min(order.width, WIDEST), order.rank)
    stretches.push({ sheet, x: cornerX.slice(), y: cornerY.slice() })
    first = last + 1
  }
  for (let i = 1; i < stretches.length; i++) crossOver(ground, stretches[i - 1]!, stretches[i]!)
  const path = Path.newInstance()
  path.m_groundVersion = ground.version
  path.appendNode(from, obj.getLayer())
  path.markOptimized()
  const isInOpen = trace[0] === cellAt(ground, obj.getLayer(), from, isCenter)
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
  const goal = trace[traceCount - 1]!
  // It is there already.
  if (!path.getFirstNode()!.getNext()) path.appendNode(placeOfCell(ground, goal, isCenter, nodePos), ground.map.sheetOf(goal).layer)
  forgetUnits(ground)
  return path
}
/** The gate at the end of a bridge is one cell. The unit crosses where its way is shortest, over the whole width of the end. */
function crossOver(ground: LargeGround, before: Stretch, after: Stretch): void {
  const bridge = before.sheet.layer === PathfindLayerEnum.LAYER_GROUND ? after.sheet : before.sheet
  const last = before.x.length - 1
  if (last === 0 || after.x.length === 1) return
  // All cells are given by their place on the map here.
  const lineTo = ({ sheet, x, y }: Stretch, corner: number, cellX: number, cellY: number): number => {
    const dx = cellX - sheet.x - x[corner]!
    const dy = cellY - sheet.y - y[corner]!
    const cost = lineCost(ground, sheet.height, sheet.firstCell + x[corner]! * sheet.height + y[corner]!, dx, dy, NEVER - 1)
    if (cost === NEVER) return NEVER
    return STEP_STRAIGHT * Math.sqrt(dx * dx + dy * dy) + cost - STEP_STRAIGHT * Math.max(Math.abs(dx), Math.abs(dy)) - (STEP_DIAGONAL - STEP_STRAIGHT) * Math.min(Math.abs(dx), Math.abs(dy))
  }
  const crossing = [[before.x[last]! + before.sheet.x, before.y[last]! + before.sheet.y]] as [number, number][]
  let bestCost = NEVER
  let best = crossing[0]!
  const [map] = ground.map.sheets
  for (let i = 0; i < crossing.length && i < MOST_CROSSING; i++) {
    const [x, y] = crossing[i]!
    const cost = lineTo(before, last - 1, x, y) + lineTo(after, 1, x, y)
    if (cost < bestCost) {
      bestCost = cost
      best = crossing[i]!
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
  before.x[last] = best[0] - before.sheet.x
  before.y[last] = best[1] - before.sheet.y
  after.x[0] = best[0] - after.sheet.x
  after.y[0] = best[1] - after.sheet.y
}
const MOST_CROSSING = 40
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

/** So many cells before the first place in range an attacker begins to look for its own. */
const BEFORE = 16
/** So far around that place it looks for one behind those who shoot already. It has to bring the unit nearer by so many cells, or it waits where it is. */
const BEHIND = 48
/** What a way to a place nearer to the victim may cost more */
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
  const goal = largeCellOf(ground, PathfindLayerEnum.LAYER_GROUND, target, isCenter, partOf(ground, start))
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
  while (first < traceCount && !reaches(trace[first]!)) ++first
  // Nothing on the way: it stands too near, or no place near the victim is in sight. Look around where it stands or where it would come to.
  const isOnWay = first < traceCount
  if (!isOnWay) first = (target.x - from.x) * (target.x - from.x) + (target.y - from.y) * (target.y - from.y) < reach * reach ? 0 : traceCount - 1
  // With a group behind it goes in deeper.
  const order = obj.getAIUpdateInterface()!.m_largeOrder
  if (isOnWay && victim && order?.victim === victim.getID()) for (let deeper = order.depth; deeper > 0 && first + 1 < traceCount && reaches(trace[first + 1]!); deeper--) ++first
  const place = trace[first]!
  const turn = Math.max(0, first - BEFORE)
  putAside(0, turn + 1)
  noteUnits(ground, trace[turn]!, obj)
  const far = Math.sqrt(distanceOf(place)) + PATHFIND_CELL_SIZE_F
  const near = isOnWay ? far * far : NEVER
  // The first that is as near to the victim as the place on the way. If that takes long, the first at all.
  let any = -1
  let anyCost = 0
  const choose = (cell: number, cost: number): number => {
    if (cell < 0 || any >= 0 && cost > anyCost + LONGER) return any
    const distance = distanceOf(cell)
    if (distance > reach * reach || any >= 0 && distance > near || !isFree(cell) || !reaches(cell)) return -1
    if (distance <= near) return cell
    any = cell
    anyCost = cost
    return -1
  }
  if (traceTo(ground, trace[turn]!, choose)) {
    join(true)
    return makePath(ground, obj, from, isCenter, null)
  }
  forgetUnits(ground)
  if (!isOnWay) return null
  const part = partOf(ground, start)
  const behind = nearestWhere(ground, place, BEHIND, cell => ground.cells[cell]! > 0 && isFree(cell) && partOf(ground, cell) === part)
  if (behind < 0 || ground.map.sheetOf(behind) !== ground.map.sheetOf(start) || apart(ground, behind, place) + WORTH_IT > apart(ground, start, place)) return 'stays'
  return largeFindPath(pathfinder, obj, locomotorSet, from, placeOfCell(ground, behind, isCenter, attackPos))
}
/** Is this cell nobody else's goal? */
function isFreeFor(ground: LargeGround, obj: Object, cell: number, isCenter: boolean): boolean {
  const sheet = ground.map.sheetOf(cell)
  const x = ((cell - sheet.firstCell) / sheet.height) | 0
  return ground.map.pathfinder.checkDestination(obj, x + sheet.x, cell - sheet.firstCell - x * sheet.height + sheet.y, sheet.layer, ground.radius, isCenter)
}
/** How far two cells of a sheet are from each other, in cells */
function apart(ground: LargeGround, a: number, b: number): number {
  const { height, firstCell } = ground.map.sheetOf(a)
  const x = (((a - firstCell) / height) | 0) - (((b - firstCell) / height) | 0)
  const y = (a - firstCell) % height - (b - firstCell) % height
  return Math.sqrt(x * x + y * y)
}
const attackPos = new Coord3D()
const groupPos = new Coord3D()
const renewedEnd = new Coord3D()

/** The cell nearest to this one for which `is` says yes, at most `most` away in both directions, or -1 */
function nearestWhere(ground: LargeGround, cell: number, most: number, is: (cell: number) => boolean): number {
  const { height, width, firstCell } = ground.map.sheetOf(cell)
  const x = ((cell - firstCell) / height) | 0
  const y = cell - firstCell - x * height
  let best = -1
  let bestDistance = NEVER
  for (let ring = 0; ring <= most && ring * ring < bestDistance; ring++) {
    for (let i = Math.max(x - ring, 0); i <= Math.min(x + ring, width - 1); i++) {
      const isEdge = i === x - ring || i === x + ring
      for (let j = y - ring; j <= y + ring; j += isEdge || ring === 0 ? 1 : 2 * ring) {
        if (j < 0 || j >= height) continue
        const distance = (i - x) * (i - x) + (j - y) * (j - y)
        const at = firstCell + i * height + j
        if (distance >= bestDistance || !is(at)) continue
        bestDistance = distance
        best = at
      }
    }
  }
  return best
}

/** So many cells ahead a unit looks for walls. */
const LOOK = 12
/** So far ahead on its path a unit looks before a corner, and goes when it was pushed aside. */
const AHEAD = 4 * PATHFIND_CELL_SIZE_F

const wayPoint = new Coord3D()

/** The first LOOK cells of the line from a cell to a place: 0 clear, 1 beside a wall, 2 through one */
function lookAhead(ground: LargeGround, cell: number, pos: Coord3D, isCenter: boolean, to: Coord3D): number {
  const sheet = ground.map.sheetOf(cell)
  const half = isCenter ? 0 : PATHFIND_CELL_SIZE_F / 2
  let dx = Math.floor((to.x + half) / PATHFIND_CELL_SIZE_F) - Math.floor((pos.x + half) / PATHFIND_CELL_SIZE_F)
  let dy = Math.floor((to.y + half) / PATHFIND_CELL_SIZE_F) - Math.floor((pos.y + half) / PATHFIND_CELL_SIZE_F)
  const length = Math.max(Math.abs(dx), Math.abs(dy))
  if (length > LOOK) {
    dx = Math.round(dx * LOOK / length)
    dy = Math.round(dy * LOOK / length)
  }
  const x = ((cell - sheet.firstCell) / sheet.height) | 0
  const y = cell - sheet.firstCell - x * sheet.height
  if (x + dx < 0 || y + dy < 0 || x + dx >= sheet.width || y + dy >= sheet.height) return 2
  if (isClear(ground, sheet.height, cell, dx, dy)) return 0
  return isOpenBetween(ground, sheet.height, cell, dx, dy) ? 1 : 2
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
    if (path.m_hasExactEnd && !next.getNextOptimized()) return true
    const layer = Math.min(node.getLayer(), next.getLayer())
    const from = cellAt(ground, layer, node.getPosition(), isCenter)
    const to = cellAt(ground, layer, next.getPosition(), isCenter)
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
  const fresh = largeFindPath(ground.map.pathfinder, obj, locomotorSet, pos, renewedEnd.set(end))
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
export function largeDirection(obj: Object, pos: Coord3D, out: Coord3D): boolean {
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
    const second = trace[Math.min(2, traceCount - 1)]!
    const dx = Math.round((second - cell) / height)
    placeOfCell(ground, isOpenBetween(ground, height, cell, dx, second - cell - dx * height) ? second : trace[1]!, isCenter, out)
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
