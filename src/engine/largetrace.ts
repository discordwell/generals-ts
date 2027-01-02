// This is ours and not translated: searches over the ground of src/engine/largeground.ts, from cell to cell. docs/large-battles.md has the whole.

import { FAR, HERE, type LargeGround, SITE, STEP_DIAGONAL, STEP_STRAIGHT, STEP_X, STEP_Y, TILE } from './largeground.ts'
import { CrushSquishTestType, G, type Object, type ObjectID, PathfindCell_CellFlags, Pro, Relationship } from './all.ts'

/** What it costs where no way leads */
export const ENDLESS = 0x7fffffff
/** One search over the gates serves all goals in a square of 1 << 3 cells, or for the places of a group of 1 << 4. */
export const GOAL_SHIFT = 3
export const GROUP_SHIFT = 4
/** So many costs of gates are kept in all searches together, which is some 1200 of them on a large map of the original and 80 on one of 1900 cells. */
const KEPT = 4000000
/** Up to here a way is searched cell by cell, in the square around both ends and so many cells more. */
export const NEAR = 24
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

/** Each unit that goes through a gate before another one holds that one up by so much, on a gate one cell wide. */
const DELAY = 45
/** So many frames pass until the next one is through. */
const THROUGH = 120
/** Longer than this no wait counts: more than GATE_RING holds. */
const LONGEST = 20000

/** What one order counts for each kind of mover, since each has gates of its own. It lives with the order and is not saved. */
export class Flow {
  private readonly counts = new Map<LargeGround, GateCounts>()
  of(ground: LargeGround): GateCounts {
    let counts = this.counts.get(ground)
    if (!counts) this.counts.set(ground, counts = new GateCounts())
    return counts
  }
}
/** How many units of one order are on their way through each gate of a ground. Who asks later takes another way when the shortest one is full. */
class GateCounts {
  private version = 0
  private loads: Int32Array = new Int32Array(0)
  /** What a gate costs more, as it was at the beginning of this frame. It is worked out anew when units were counted since, or after a while. */
  private waits: Int32Array = new Int32Array(0)
  private frame = -1
  private hasNew = false
  private began = 0
  private readonly ways = new Map<number, GateWays>()

  find(ground: LargeGround, key: number, goalTile: number, goalPlace: number): GateWays {
    const now = G.TheGameLogic!.getFrame()
    if (this.version !== ground.version) {
      this.version = ground.version
      this.loads = new Int32Array(ground.gateCount)
      this.waits = new Int32Array(ground.gateCount)
      this.began = now
      this.frame = -1
    }
    if (this.frame < 0 || this.hasNew && this.frame !== now || now - this.frame >= AGAIN) {
      this.frame = now
      this.hasNew = false
      this.ways.clear()
      for (let gate = 0; gate < ground.gateCount; gate++) {
        const width = ground.gateWidth[gate]!
        const left = this.loads[gate]! - (now - this.began) * width / THROUGH
        this.waits[gate] = left > 0 ? Math.min(Math.round(left * DELAY / width), LONGEST) : 0
      }
    }
    let ways = this.ways.get(key)
    if (!ways) this.ways.set(key, ways = searchGates(ground, goalTile, goalPlace, -1, this.waits))
    return ways
  }
  add(gate: number): void {
    ++this.loads[gate]!
    this.hasNew = true
  }
}
const AGAIN = 300

/** What is remembered of a ground until it changes: the ways to goals, and the answers of nearestOfAll */
interface Kept { version: number; readonly ways: Map<number, GateWays>; readonly nearest: Map<number, number> }
const kept = new WeakMap<LargeGround, Kept>()
function keptOf(ground: LargeGround): Kept {
  let mine = kept.get(ground)
  if (!mine || mine.version !== ground.version) kept.set(ground, mine = { version: ground.version, ways: new Map(), nearest: new Map() })
  return mine
}

/** The cells of the way that was found last, and what it costs up to each of them */
class Trace {
  cells = new Int32Array(4096)
  costs = new Int32Array(4096)
  count = 0
  // A part of it while another one is searched
  private aside = new Int32Array(4096)
  private asideCosts = new Int32Array(4096)
  private asideCount = 0

  put(cell: number, cost: number): void {
    if (this.count === this.cells.length) {
      const { cells, costs } = this
      this.cells = new Int32Array(this.count * 2)
      this.costs = new Int32Array(this.count * 2)
      this.cells.set(cells)
      this.costs.set(costs)
    }
    this.cells[this.count] = cell
    this.costs[this.count++] = cost
  }
  reverse(): void {
    this.cells.subarray(0, this.count).reverse()
    this.costs.subarray(0, this.count).reverse()
  }
  putAside(first: number, end: number): void {
    if (end - first > this.aside.length) {
      this.aside = new Int32Array(this.cells.length)
      this.asideCosts = new Int32Array(this.cells.length)
    }
    this.aside.set(this.cells.subarray(first, end))
    this.asideCosts.set(this.costs.subarray(first, end))
    this.asideCount = end - first
  }
  /** Puts the part that lies aside in front of the trace, which begins with its last cell, or behind it, where its first cell is the last of the trace. */
  join(isInFront: boolean): void {
    const { count, aside, asideCosts, asideCount } = this
    if (isInFront) {
      const more = asideCount - 1
      const cost = asideCosts[more]!
      for (let i = 0; i < more; i++) this.put(0, 0)
      this.cells.copyWithin(more, 0, count)
      this.costs.copyWithin(more, 0, count)
      for (let i = more; i < this.count; i++) this.costs[i]! += cost
      this.cells.set(aside.subarray(0, more))
      this.costs.set(asideCosts.subarray(0, more))
    } else {
      const cost = this.costs[count - 1]! - asideCosts[0]!
      for (let i = 1; i < asideCount; i++) this.put(aside[i]!, asideCosts[i]! + cost)
    }
  }
}
export const trace = new Trace()

export const tileOf = (ground: LargeGround, cell: number): number => {
  const sheet = ground.map.sheetOf(cell)
  const x = ((cell - sheet.firstCell) / sheet.height) | 0
  const y = cell - sheet.firstCell - x * sheet.height
  return sheet.firstTile + (x >> 4) * sheet.tilesY + (y >> 4)
}
/** Inside of its tile */
export const placeOf = (ground: LargeGround, cell: number): number => {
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
export function gateWays(ground: LargeGround, goal: number, from: number, shift: number, counts: GateCounts | null = null): GateWays {
  const mine = keptOf(ground)
  const tile = tileOf(ground, goal)
  const place = placeOf(ground, goal)
  const slot = slotFrom(ground, tile, place)
  const key = ((tile * 4 + (place >> 4 + shift) * 2 + ((place & 15) >> shift)) * 2 + shift - GOAL_SHIFT) * 64 + slot
  if (counts) return counts.find(ground, key, tile, middleOf(ground, tile, place, slot, shift))
  const old = mine.ways.get(key)
  if (old) mine.ways.delete(key) // It becomes the last one again, so that those go first for which nobody has asked for the longest time.
  if (old && isFinal(ground, old.cost, from, old.final)) {
    mine.ways.set(key, old)
    return old
  }
  if (!old && mine.ways.size * ground.gateCount >= KEPT) mine.ways.delete(mine.ways.keys().next().value!)
  const ways = searchGates(ground, tile, middleOf(ground, tile, place, slot, shift), old ? -1 : from)
  mine.ways.set(key, ways)
  return ways
}
function isFinal(ground: LargeGround, cost: Int32Array, tile: number, final: number): boolean {
  if (final === ENDLESS) return true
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
  let bestDistance = ENDLESS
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
function searchGates(ground: LargeGround, goalTile: number, goalPlace: number, only: number, waits: Int32Array | null = null): GateWays {
  const { gateCount, gateSlot, gateTile, tileFirst, tileGates } = ground
  const cost = new Int32Array(gateCount).fill(ENDLESS)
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
    cost[gate] = first + (waits ? waits[gate]! : 0)
    tile[gate] = goalTile
    push(gate, cost[gate]!)
  }
  let final = ENDLESS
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
          const all = base + way + STEP_STRAIGHT + (waits ? waits[from]! : 0)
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
    trace.put(cell, all)
  }
  return all
}

/** The gate through which a way leaves the tile, as a slot, or -1 */
export function firstGate(ground: LargeGround, ways: GateWays, tile: number, place: number): number {
  const { gate, cost } = ground.fields[tile]!
  let best = -1
  let bestCost = ENDLESS
  for (let slot = 0; slot < gate.length; slot++) {
    const here = cost[slot << 8 | place]!
    const there = ways.cost[ground.tileGates[ground.tileFirst[tile]! + slot]!]!
    if (here === FAR || there === ENDLESS || here + there >= bestCost) continue
    bestCost = here + there
    best = slot
  }
  return best
}

/** Writes the way over the gates into the trace. */
function traceGates(ground: LargeGround, start: number, goal: number, shift: number, counts: GateCounts | null, isCounted: boolean): boolean {
  const goalTile = tileOf(ground, goal)
  const goalPlace = placeOf(ground, goal)
  if (slotFrom(ground, goalTile, goalPlace) < 0) return false
  let tile = tileOf(ground, start)
  const ways = gateWays(ground, goal, tile, shift, counts)
  let place = placeOf(ground, start)
  let slot = firstGate(ground, ways, tile, place)
  if (slot < 0) return false
  trace.count = 0
  trace.put(start, 0)
  let all = 0
  for (;;) {
    all = follow(ground, tile, slot, place, all)
    const gate = ground.tileGates[ground.tileFirst[tile]! + slot]!
    if (counts && isCounted) counts.add(gate)
    if (ways.tile[gate] !== tile) {
      // To the other side
      const side = ground.gateTile[gate << 1] === tile ? 1 : 0
      tile = ground.gateTile[gate << 1 | side]!
      slot = ground.gateSlot[gate << 1 | side]!
      const cell = ground.cellOf(tile, ground.fields[tile]!.gate[slot]!)
      all += STEP_STRAIGHT + ground.cells[cell]! - 1
      trace.put(cell, all)
    }
    place = ground.fields[tile]!.gate[slot]!
    const next = ways.next[gate]!
    if (next < 0) break
    slot = ground.gateSlot[ground.gateTile[next << 1] === tile ? next << 1 : next << 1 | 1]!
  }
  // The last part is the way from the goal to this gate, backwards.
  const first = trace.count
  const before = all
  follow(ground, tile, slot, goalPlace, 0)
  if (trace.count > first) {
    // Without the cell of the gate, which stands there already, and with the goal
    const count = trace.count - first
    for (let i = first; i < trace.count; i++) traceBack[i - first] = trace.cells[i]!
    trace.count = first
    all = before
    let last = trace.cells[first - 1]!
    const { height } = ground.map.tileSheet[tile]!
    for (let i = count - 2; i >= -1; i--) {
      const cell = i < 0 ? goal : traceBack[i]!
      const step = Math.abs(cell - last)
      all += (step === 1 || step === height ? STEP_STRAIGHT : STEP_DIAGONAL) + ground.cells[cell]! - 1
      trace.put(cell, all)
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
export function traceNear(ground: LargeGround, start: number, goal: number): boolean {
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
export function traceTo(ground: LargeGround, start: number, choose: Choice): boolean {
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
  windowCost.fill(ENDLESS, 0, sizeX * WINDOW)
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
  trace.count = 0
  for (let at = end; ;) {
    const x = (at / WINDOW) | 0
    trace.put(firstCell + (loX + x) * height + loY + at - x * WINDOW, windowCost[at]!)
    if (at === first) break
    const i = windowStep[at]!
    at -= STEP_X[i]! * WINDOW + STEP_Y[i]!
  }
  trace.reverse()
  return true
}

/** What the straight line between two cells of a sheet costs, or ENDLESS if it meets a closed cell or costs more than `most`. Only its first `steps` cells are looked at. */
export function lineCost(ground: LargeGround, height: number, from: number, dx: number, dy: number, most: number, steps: number = Infinity): number {
  const { cells } = ground
  const stepX = dx < 0 ? -height : height
  const stepY = dy < 0 ? -1 : 1
  dx = Math.abs(dx)
  dy = Math.abs(dy)
  const long = Math.max(dx, dy)
  const short = Math.min(dx, dy)
  let cost = STEP_STRAIGHT * long + (STEP_DIAGONAL - STEP_STRAIGHT) * short
  if (cost > most) return ENDLESS
  const stepLong = dx >= dy ? stepX : stepY
  const stepShort = dx >= dy ? stepY : stepX
  let cell = from
  let part = long >> 1
  steps = Math.min(steps, long)
  for (let i = 0; i < steps; i++) {
    part += short
    if (part >= long) {
      part -= long
      if (!cells[cell + stepLong] || !cells[cell + stepShort]) return ENDLESS
      cell += stepShort
    }
    cell += stepLong
    const here = cells[cell]!
    if (here === 1) continue
    if (here === 0) return ENDLESS
    cost += here - 1
    if (cost > most) return ENDLESS
  }
  return cost
}

/** No wall on the line, and none so near that the unit would touch it */
export function isClear(ground: LargeGround, height: number, cell: number, dx: number, dy: number, steps: number = Infinity): boolean {
  return lineCost(ground, height, cell, dx, dy, STEP_STRAIGHT * Math.max(Math.abs(dx), Math.abs(dy)) + (STEP_DIAGONAL - STEP_STRAIGHT) * Math.min(Math.abs(dx), Math.abs(dy)), steps) !== ENDLESS
}

/** How far a straight line that goes `all` cells this way has come after so many of its `long` steps: as lineCost goes it, which makes the half between two cells the farther one, to the left as to the right. */
export function goneAfter(steps: number, all: number, long: number): number {
  const gone = Math.floor((steps * Math.abs(all) + (long >> 1)) / Math.max(1, long))
  return all < 0 ? -gone : gone
}

/** Can one go straight from this cell to another of its sheet? */
export function isOpenBetween(ground: LargeGround, height: number, cell: number, dx: number, dy: number, steps: number = Infinity): boolean {
  return lineCost(ground, height, cell, dx, dy, ENDLESS - 1, steps) !== ENDLESS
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
  trace.count = 0
  trace.put(start, 0)
  for (let i = 0; i < long; i++) {
    part += short
    cost += STEP_STRAIGHT
    if (part >= long) {
      part -= long
      cell += dx >= dy ? stepY : stepX
      cost += STEP_DIAGONAL - STEP_STRAIGHT
    }
    cell += dx >= dy ? stepX : stepY
    trace.put(cell, cost)
  }
}

/** The way from one cell to another, into the trace. With a flow it looks at who goes where already, and counts this one too if it is new. */
export function findTrace(ground: LargeGround, start: number, goal: number, shift: number = GOAL_SHIFT, flow: Flow | null = null, isCounted: boolean = true): boolean {
  const sheet = ground.map.sheetOf(start)
  if (sheet === ground.map.sheetOf(goal)) {
    const { height, firstCell } = sheet
    const x = ((start - firstCell) / height) | 0
    const y = start - firstCell - x * height
    const dx = (((goal - firstCell) / height) | 0) - x
    const dy = (goal - firstCell) % height - y
    const straight = STEP_STRAIGHT * Math.max(Math.abs(dx), Math.abs(dy)) + (STEP_DIAGONAL - STEP_STRAIGHT) * Math.min(Math.abs(dx), Math.abs(dy))
    if (lineCost(ground, height, start, dx, dy, straight) !== ENDLESS) {
      traceLine(height, start, dx, dy)
      return true
    }
    if (Math.abs(dx) <= NEAR && Math.abs(dy) <= NEAR && traceNear(ground, start, goal)) return true
  }
  return traceGates(ground, start, goal, shift, flow?.of(ground) ?? null, isCounted)
}

/** The cell nearest to this one for which `is` says yes, at most `most` away in both directions, or -1 */
export function nearestWhere(ground: LargeGround, cell: number, most: number, is: (cell: number) => boolean): number {
  const { height, width, firstCell } = ground.map.sheetOf(cell)
  const x = ((cell - firstCell) / height) | 0
  const y = cell - firstCell - x * height
  let best = -1
  let bestDistance = ENDLESS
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

/** The open cell nearest to this one from which a way leads to `part` (or anywhere if -1), at most `most` cells away, or -1 */
export const nearestOpen = (ground: LargeGround, cell: number, part: number, most: number): number =>
  nearestWhere(ground, cell, most, at => ground.cells[at]! > 0 && ground.cells[at]! < SITE && (part < 0 || partOf(ground, at) === part))

/** The same on the whole sheet, for a cell that is closed or lies in another part. Many units ask for the same one. */
export function nearestOfAll(ground: LargeGround, cell: number, part: number): number {
  const { nearest } = keptOf(ground)
  const key = cell * (ground.gateCount + 1) + part + 1
  let found = nearest.get(key)
  if (found === undefined) {
    if (nearest.size >= NEAREST_KEPT) nearest.clear()
    const { width, height } = ground.map.sheetOf(cell)
    nearest.set(key, found = nearestOpen(ground, cell, part, Math.max(width, height)))
  }
  return found
}
const NEAREST_KEPT = 4096

/** How far two cells are from each other, in cells */
export function apart(ground: LargeGround, a: number, b: number): number {
  const from = ground.map.sheetOf(a)
  const to = ground.map.sheetOf(b)
  const x = (((a - from.firstCell) / from.height) | 0) + from.x - (((b - to.firstCell) / to.height) | 0) - to.x
  const y = (a - from.firstCell) % from.height + from.y - (b - to.firstCell) % to.height - to.y
  return Math.sqrt(x * x + y * y)
}

/** About what the way between two cells costs */
export function wayCost(ground: LargeGround, cell: number, goal: number): number {
  const straight = Math.round(STEP_STRAIGHT * apart(ground, cell, goal))
  if (straight <= STEP_STRAIGHT * NEAR || partOf(ground, goal) < 0) return straight
  const tile = tileOf(ground, cell)
  const place = placeOf(ground, cell)
  const ways = gateWays(ground, goal, tile, GOAL_SHIFT)
  const slot = firstGate(ground, ways, tile, place)
  return slot < 0 ? straight : ground.fields[tile]!.cost[slot << 8 | place]! + ways.cost[ground.tileGates[ground.tileFirst[tile]! + slot]!]!
}

/** What a cell costs more where somebody stands */
export const EXTRA_UNIT = 40
// The cells of the ground that have it for the moment, and what they were
const underUnits: number[] = []
const underCosts: number[] = []

/**
 * Makes the cells around one dear where a unit of this size would touch another one that stands still, for one search. forgetUnits takes it back.
 * The ways themselves know no units, since those move. But near the start and near the end they are who they are.
 */
export function noteUnits(ground: LargeGround, middle: number, obj: Object): void {
  const sheet = ground.map.sheetOf(middle)
  const { height, width, firstCell, cells: map } = sheet
  const { radius, cells } = ground
  const middleX = ((middle - firstCell) / height) | 0
  const middleY = middle - firstCell - middleX * height
  const half = WINDOW >> 1
  const id = obj.getID()
  for (let x = Math.max(middleX - half, 0); x <= Math.min(middleX + half, width - 1); x++) {
    for (let y = Math.max(middleY - half, 0); y <= Math.min(middleY + half, height - 1); y++) {
      if (map.m_flags[x * height + y] !== PathfindCell_CellFlags.UNIT_PRESENT_FIXED) continue
      const other = map.cell(x * height + y).getPosUnit()
      if (other === id || leaves(other) || isCrushed(obj, other)) continue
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
/** Those who have got an order together all stand while the first of them looks for his way. */
function leaves(id: ObjectID): boolean {
  const ai = G.TheGameLogic!.findObjectByID(id)?.getAIUpdateInterface()
  return ai != null && (ai.isWaitingForPath() || ai.getPath() !== null)
}
/** Whom it can drive over is not in its way, as in the original (Pathfinder::checkForMovement), so it does not turn aside for him. Since the repairs of number 6. */
function isCrushed(obj: Object, id: ObjectID): boolean {
  const other = Pro.repairs >= 6 ? G.TheGameLogic!.findObjectByID(id) : null
  return other !== null && obj.getRelationship(other) === Relationship.ENEMIES && obj.canCrushOrSquish(other, CrushSquishTestType.TEST_CRUSH_OR_SQUISH)
}
export function forgetUnits(ground: LargeGround): void {
  while (underUnits.length > 0) ground.cells[underUnits.pop()!] = underCosts.pop()!
}
