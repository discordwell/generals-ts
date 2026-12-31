// This is ours and not translated: the places of a group in a large battle. docs/large-battles.md has the whole.

import { type LargeGround, SITE, STEP_STRAIGHT, STEP_X, STEP_Y } from './largeground.ts'
import { endsOfWay } from './largepath.ts'
import { Flow, apart, findTrace, isOpenBetween, partOf, wayCost } from './largetrace.ts'
import { cellAt, largeCellOf, largeGroundOf, outCenter as outCenterOfWay, placeOfCell } from './largeway.ts'
import { Coord3D, G, type Object, ObjectID, PATHFIND_CELL_SIZE_F, intRef, ref, refTo, roomFor, type Xfer } from './all.ts'

/** The block is so much wider than deep: WIDE to DEEP */
const WIDE = 3
const DEEP = 2
/** From so many units on each one takes its own way, and the lanes are as wide as the block. */
const CROWDED = 40

/** So many columns side by side a group that is not crowded forms on its way. From so many units on it shuns narrow places, as in the original. */
const COLUMNS = 3
const WIDE_WAY = 5
/** Whose ways end no more cells apart than this go together. */
const TOGETHER = 8

/** What an order to a group has given to one of its units, for as long as it goes to this place or attacks this victim. */
export class LargeOrder {
  /** Its place */
  x = 0
  y = 0
  /** Where the group goes, how many cells wide the block of its places is, and how wide its lanes on the way */
  groupX = 0
  groupY = 0
  block = 0
  width = 0
  /** Of 255, from right to left. -1 in a crowd, where the turn itself says who passes where: see takeLane in largepath.ts. */
  rank = -1
  /** In a crowd too: its place side by side with all the others, of 255 from right to left, for the mouth of a bridge */
  lane = 0
  /** Is it a group to which a narrow place is dearer than a way around it? */
  isWide = false
  /** In a crowd: who goes where already */
  flow: Flow | null = null
  /** and the ground (LargeGround.version) for which this unit is counted there */
  countedIn = 0
  /** When it attacks this one: so many cells further than to the edge of its range it should go. */
  victim: ObjectID = ObjectID.INVALID_ID
  depth = 0

  xfer(xfer: Xfer): void {
    xfer.xferReal(refTo(this, 'x'))
    xfer.xferReal(refTo(this, 'y'))
    xfer.xferReal(refTo(this, 'groupX'))
    xfer.xferReal(refTo(this, 'groupY'))
    xfer.xferInt(refTo(this, 'block'))
    xfer.xferInt(refTo(this, 'width'))
    xfer.xferInt(refTo(this, 'rank'))
    xfer.xferInt(refTo(this, 'lane'))
    xfer.xferBool(refTo(this, 'isWide'))
    xfer.xferObjectID(refTo(this, 'victim'))
    xfer.xferInt(refTo(this, 'depth'))
  }
}

interface Place { readonly pos: Coord3D; readonly along: number; readonly across: number; readonly number: number }

const outRadius = intRef()
const outCenter = ref(false)

/**
 * A place of its own for each of these units around `goal`, in a block that looks the way they come, over open ground that hangs together. Who comes first gets one of those that lie deepest, by the way, so nobody
 * stands where the others have to pass. Who is on the left gets one on the left.
 * Returns them in the order in which they should set off, the front first.
 */
export function largeGroupPlaces(units: readonly Object[], goal: Coord3D): { unit: Object; pos: Coord3D }[] {
  const flow = units.length >= CROWDED ? new Flow() : null
  return byReach(units, goal).flatMap(some => placesOf(some, goal, units.length, flow))
}

/** Those who come equally near to the goal go together. Who climbs over cliffs or crosses water does not stay behind with who cannot. */
function byReach(units: readonly Object[], goal: Coord3D): Object[][] {
  const pathfinder = G.TheAI!.pathfinder()!
  const layer = G.TheTerrainLogic!.getLayerForDestination(goal)
  const all: { readonly end: number; readonly units: Object[] }[] = []
  for (const unit of units) {
    const ground = largeGroundOf(pathfinder, unit, unit.getAIUpdateInterface()!.getLocomotorSet())
    const isCenter = outCenterOfWay.value
    const start = largeCellOf(ground, unit.getLayer(), unit.getPosition()!, isCenter, -1)
    const end = start < 0 ? -1 : largeCellOf(ground, layer, goal, isCenter, partOf(ground, start))
    const same = all.find(other => other.end === end || other.end >= 0 && end >= 0 && apart(ground, other.end, end) <= TOGETHER)
    if (same) same.units.push(unit)
    else all.push({ end, units: [unit] })
  }
  return all.map(({ units }) => units)
}

/** The places of those who go together, `count` with all others who have the same order */
function placesOf(units: readonly Object[], goal: Coord3D, count: number, flow: Flow | null): { unit: Object; pos: Coord3D }[] {
  const pathfinder = G.TheAI!.pathfinder()!
  const isCrowded = flow !== null
  // The widest ones first: the others find room around them.
  const widths = new Map<number, Object[]>()
  for (const unit of units) {
    pathfinder.getRadiusAndCenter(unit, outRadius, outCenter)
    // A crowd stands as close as the original's units do, so that it finds room.
    const width = Math.max(2 * outRadius.value + (outCenter.value ? 1 : 0), isCrowded ? 0 : Math.ceil(roomFor(unit) / PATHFIND_CELL_SIZE_F))
    const same = widths.get(width)
    if (same) same.push(unit)
    else widths.set(width, [unit])
  }
  const all: { unit: Object; pos: Coord3D }[] = []
  // In a small group each place is good for all, so that whoever is there first can go through to the last one.
  const classes = [...widths.keys()].sort((a, b) => b - a)
  for (const width of isCrowded ? classes : classes.slice(0, 1)) {
    const same = isCrowded ? widths.get(width)! : units
    const approach = approachOf(widths.get(width)!, goal)
    const places = approach ? findPlaces(widths.get(width)![0]!, same.length, same.length > 1 ? width : 1, approach) : []
    const inRow = Math.max(1, Math.round(Math.sqrt(same.length * WIDE / DEEP)))
    // Who is faster comes as from a place that is nearer.
    const speeds = same.map(unit => Math.max(0.1, unit.getAIUpdateInterface()!.getCurLocomotorSpeed()))
    const speed = Math.min(...speeds)
    const movers = same.map((unit, number) => {
      const pos = unit.getPosition()!
      if (!approach) return { unit, along: 0, across: 0, number }
      const { ground, isCenter, goal, outX, outY } = approach
      return { unit, along: -wayCost(ground, cellAt(ground, unit.getLayer(), pos, isCenter), goal) * speed / speeds[number]!, across: pos.y * outX - pos.x * outY, number }
    })
    const columns = Math.min(COLUMNS, same.length)
    const ranks = new Map<Object, number>()
    const lanes = new Map<Object, number>()
    movers.sort((a, b) => a.across - b.across || a.number - b.number).forEach(({ unit }, i) => {
      ranks.set(unit, columns < 2 ? 0 : Math.round(255 * Math.floor(i * columns / same.length) / (columns - 1)))
      lanes.set(unit, Math.round(255 * i / Math.max(1, same.length - 1)))
    })
    inRows(movers, inRow)
    inRows(places, inRow)
    if (!isCrowded) keepOrder(movers, places)
    movers.forEach(({ unit }, i) => {
      const pos = places[i]?.pos ?? goal.clone()
      const order = new LargeOrder()
      order.x = pos.x
      order.y = pos.y
      order.groupX = goal.x
      order.groupY = goal.y
      order.block = (Math.min(inRow, same.length) - 1) * width
      order.width = isCrowded ? order.block : (columns - 1) * width
      order.rank = isCrowded ? -1 : ranks.get(unit)!
      order.lane = lanes.get(unit)!
      order.flow = flow
      order.isWide = count >= WIDE_WAY
      unit.getAIUpdateInterface()!.m_largeOrder = count > 1 ? order : null
      if (places[i]) pathfinder.updateGoal(unit, pos, G.TheTerrainLogic!.getLayerForDestination(pos))
      all.push({ unit, pos })
    })
  }
  return all
}

/** How a group comes to its goal */
interface Approach {
  readonly ground: LargeGround
  readonly isCenter: boolean
  /** The cell of the unit in its middle, and that of the goal */
  readonly start: number
  readonly goal: number
  /** Where its way begins, and where it ends */
  readonly outX: number
  readonly outY: number
  readonly inX: number
  readonly inY: number
}
function approachOf(units: readonly Object[], goal: Coord3D): Approach | null {
  const pathfinder = G.TheAI!.pathfinder()!
  let x = 0
  let y = 0
  for (const unit of units) {
    x += unit.getPosition()!.x / units.length
    y += unit.getPosition()!.y / units.length
  }
  const far = (unit: Object): number => (unit.getPosition()!.x - x) * (unit.getPosition()!.x - x) + (unit.getPosition()!.y - y) * (unit.getPosition()!.y - y)
  const middle = units.reduce((best, unit) => far(unit) < far(best) ? unit : best)
  const ground = largeGroundOf(pathfinder, middle, middle.getAIUpdateInterface()!.getLocomotorSet())
  pathfinder.getRadiusAndCenter(middle, outRadius, outCenter)
  const isCenter = outCenter.value
  const start = largeCellOf(ground, middle.getLayer(), middle.getPosition()!, isCenter, -1)
  if (start < 0) return null
  const end = largeCellOf(ground, G.TheTerrainLogic!.getLayerForDestination(goal), goal, isCenter, partOf(ground, start))
  if (end < 0) return null
  const [outX, outY, inX, inY] = findTrace(ground, start, end) ? endsOfWay(ground) : [1, 0, 1, 0]
  return { ground, isCenter, start, goal: end, outX, outY, inX, inY }
}

/** So many cells wide is the front of a group that attacks one victim. */
const FRONT = 24

/** Who attacks a victim together stops row behind row: the nearest go in so far that all rows behind them come into range too. */
export function placeAttackers(units: readonly Object[], victim: Object): void {
  const pathfinder = G.TheAI!.pathfinder()!
  const { x, y } = victim.getPosition()!
  const list = units.map((unit, number) => {
    const pos = unit.getPosition()!
    return { unit, distance: (pos.x - x) * (pos.x - x) + (pos.y - y) * (pos.y - y), number }
  }).sort((a, b) => a.distance - b.distance || a.number - b.number)
  let depth = 0
  let room = FRONT
  for (const { unit } of list.reverse()) {
    pathfinder.getRadiusAndCenter(unit, outRadius, outCenter)
    const width = 2 * outRadius.value + (outCenter.value ? 1 : 0)
    if (room < width) {
      depth += width
      room = FRONT
    }
    room -= width
    const order = new LargeOrder()
    order.victim = victim.getID()
    order.depth = depth
    unit.getAIUpdateInterface()!.m_largeOrder = order
  }
}

/** Rows from front to back, and in each row from one side to the other */
function inRows(list: { along: number; across: number; number: number }[], inRow: number): void {
  list.sort((a, b) => b.along - a.along || a.number - b.number)
  for (let i = 0; i < list.length; i += inRow) {
    const row = list.slice(i, i + inRow).sort((a, b) => a.across - b.across || a.number - b.number)
    for (let j = 0; j < row.length; j++) list[i + j] = row[j]!
  }
}

/** Changes two places as long as the ways get shorter by it (the sum of their squares): so a small group arrives in the order in which it stands, wherever it goes. */
function keepOrder(units: readonly { along: number; across: number }[], places: Place[]): void {
  for (let isBetter = true; isBetter;) {
    isBetter = false
    for (let i = 1; i < places.length; i++) {
      for (let j = 0; j < i; j++) {
        const gain = (units[j]!.along - units[i]!.along) * (places[i]!.along - places[j]!.along) + (units[j]!.across - units[i]!.across) * (places[i]!.across - places[j]!.across)
        if (gain <= 1) continue
        const place = places[i]!
        places[i] = places[j]!
        places[j] = place
        isBetter = true
      }
    }
  }
}

/** Goes outward from the goal in steps as wide as a unit, by the shortest way, and takes what is free. */
function findPlaces(first: Object, count: number, width: number, { ground, isCenter, start, goal: middle, inX: aheadX, inY: aheadY }: Approach): Place[] {
  const pathfinder = G.TheAI!.pathfinder()!
  const { radius } = ground
  const sheet = ground.map.sheetOf(middle)
  const { height, firstCell } = sheet
  const middleX = ((middle - firstCell) / height) | 0
  const middleY = middle - firstCell - middleX * height
  // A step ahead is dearer than one to the side, and so the block is wider than deep.
  const steps = STEP_X.map((x, i) => {
    const along = (x * aheadX + STEP_Y[i]! * aheadY) * WIDE
    const across = (STEP_Y[i]! * aheadX - x * aheadY) * DEEP
    return Math.round(100 * Math.sqrt(along * along + across * across))
  })
  const places: Place[] = []
  const distances = new Map<number, number>([[middle, 0]])
  // A heap, the lowest distance first and among equals the one that was found first. A cell stands in it again each time that a shorter way to it is found.
  interface Entry { cell: number; distance: number; number: number }
  const heap: Entry[] = [{ cell: middle, distance: 0, number: 0 }]
  const isBefore = (a: Entry, b: Entry): boolean => a.distance < b.distance || a.distance === b.distance && a.number < b.number
  let number = 0
  while (heap.length > 0 && places.length < count) {
    const { cell, distance } = heap[0]!
    const last = heap.pop()!
    if (heap.length > 0) {
      let at = 0
      for (;;) {
        let below = 2 * at + 1
        if (below >= heap.length) break
        if (below + 1 < heap.length && isBefore(heap[below + 1]!, heap[below]!)) ++below
        if (!isBefore(heap[below]!, last)) break
        heap[at] = heap[below]!
        at = below
      }
      heap[at] = last
    }
    if (distance !== distances.get(cell)) continue
    const x = ((cell - firstCell) / height) | 0
    const y = cell - firstCell - x * height
    // Beside a wall only who was sent right there, or goes alone
    if ((cell === middle || count === 1 ? ground.cells[cell]! < SITE : ground.cells[cell]! === 1) && pathfinder.checkDestination(first, x + sheet.x, y + sheet.y, sheet.layer, radius, isCenter)) {
      const pos = placeOfCell(ground, cell, isCenter, new Coord3D())
      places.push({ pos, along: wayCost(ground, cell, start), across: STEP_STRAIGHT * ((y - middleY) * aheadX - (x - middleX) * aheadY), number: places.length })
    }
    for (let i = 0; i < 8; i++) {
      const dx = STEP_X[i]! * width
      const dy = STEP_Y[i]! * width
      if (x + dx < 0 || y + dy < 0 || x + dx >= sheet.width || y + dy >= height) continue
      const to = cell + dx * height + dy
      const all = distance + steps[i]!
      if (all >= (distances.get(to) ?? Infinity) || !isOpenBetween(ground, height, cell, dx, dy)) continue
      distances.set(to, all)
      const entry = { cell: to, distance: all, number: ++number }
      let at = heap.push(entry) - 1
      while (at > 0 && isBefore(entry, heap[(at - 1) >> 1]!)) {
        heap[at] = heap[(at - 1) >> 1]!
        at = (at - 1) >> 1
      }
      heap[at] = entry
    }
  }
  return places
}
