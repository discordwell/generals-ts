// This is ours and not translated: the places of a group in a large battle. docs/large-battles.md has the whole.

import { type LargeGround } from './largeground.ts'
import { isOpenBetween, largeCellOf, largeGroundOf, partOf, placeOfCell } from './largeway.ts'
import { Coord3D, G, type Object, ObjectID, intRef, ref, refTo, type Xfer } from './all.ts'

/** The block is so much wider than deep: WIDE to DEEP */
const WIDE = 3
const DEEP = 2
/** From so many units on each one takes its own way, and the lanes are as wide as the block. */
const CROWDED = 40

/** So many columns side by side a group that is not crowded forms on its way. */
const COLUMNS = 3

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
  /** Of 255, from right to left. -1 in a crowd, where the turn itself says who passes where: see takeLane in largeway.ts. */
  rank = -1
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
    xfer.xferObjectID(refTo(this, 'victim'))
    xfer.xferInt(refTo(this, 'depth'))
  }
}

interface Place { readonly pos: Coord3D; readonly along: number; readonly across: number; readonly number: number }

const outRadius = intRef()
const outCenter = ref(false)

/**
 * A place of its own for each of these units around `goal`, in a block that looks the way they come, over open ground that hangs together. Who is in front gets a place in front, who is on the left one on the left.
 * Returns them in the order in which they should set off, the front first.
 */
export function largeGroupPlaces(units: readonly Object[], goal: Coord3D): { unit: Object; pos: Coord3D }[] {
  const pathfinder = G.TheAI!.pathfinder()!
  let x = 0
  let y = 0
  for (const unit of units) {
    x += unit.getPosition()!.x
    y += unit.getPosition()!.y
  }
  let aheadX = goal.x - x / units.length
  let aheadY = goal.y - y / units.length
  const length = Math.sqrt(aheadX * aheadX + aheadY * aheadY)
  if (length < 1) aheadX = 1, aheadY = 0
  else aheadX /= length, aheadY /= length

  // The widest ones first: the others find room around them.
  const widths = new Map<number, Object[]>()
  for (const unit of units) {
    pathfinder.getRadiusAndCenter(unit, outRadius, outCenter)
    const width = 2 * outRadius.value + (outCenter.value ? 1 : 0)
    const same = widths.get(width)
    if (same) same.push(unit)
    else widths.set(width, [unit])
  }
  const all: { unit: Object; pos: Coord3D }[] = []
  for (const width of [...widths.keys()].sort((a, b) => b - a)) {
    const same = widths.get(width)!
    const places = findPlaces(same, width, goal, aheadX, aheadY)
    const inRow = Math.max(1, Math.round(Math.sqrt(same.length * WIDE / DEEP)))
    const movers = same.map((unit, number) => {
      const pos = unit.getPosition()!
      return { unit, along: pos.x * aheadX + pos.y * aheadY, across: pos.y * aheadX - pos.x * aheadY, number }
    })
    const isCrowded = units.length >= CROWDED
    const columns = Math.min(COLUMNS, same.length)
    const ranks = new Map<Object, number>()
    movers.sort((a, b) => a.across - b.across || a.number - b.number).forEach(({ unit }, i) => ranks.set(unit, columns < 2 ? 0 : Math.round(255 * Math.floor(i * columns / same.length) / (columns - 1))))
    inRows(movers, inRow)
    inRows(places, inRow)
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
      unit.getAIUpdateInterface()!.m_largeOrder = units.length > 1 ? order : null
      if (places[i]) pathfinder.updateGoal(unit, pos, G.TheTerrainLogic!.getLayerForDestination(pos))
      all.push({ unit, pos })
    })
  }
  return all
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

const STEP_X = [1, -1, 0, 0, 1, 1, -1, -1]
const STEP_Y = [0, 0, 1, -1, 1, -1, 1, -1]

/** Goes outward from the goal in steps as wide as a unit, by the shortest way, and takes what is free. */
function findPlaces(units: readonly Object[], width: number, goal: Coord3D, aheadX: number, aheadY: number): Place[] {
  const pathfinder = G.TheAI!.pathfinder()!
  const [first] = units
  const ai = first!.getAIUpdateInterface()!
  const ground: LargeGround = largeGroundOf(pathfinder, first!, ai.getLocomotorSet())
  pathfinder.getRadiusAndCenter(first!, outRadius, outCenter)
  const isCenter = outCenter.value
  const radius = outRadius.value
  const middle = largeCellOf(ground, G.TheTerrainLogic!.getLayerForDestination(goal), goal, isCenter, partOf(ground, largeCellOf(ground, first!.getLayer(), first!.getPosition()!, isCenter, -1)))
  if (middle < 0) return []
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
  while (heap.length > 0 && places.length < units.length) {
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
    if (ground.cells[cell]! === 1 && pathfinder.checkDestination(first!, x + sheet.x, y + sheet.y, sheet.layer, radius, isCenter)) {
      const pos = placeOfCell(ground, cell, isCenter, new Coord3D())
      places.push({ pos, along: (x - middleX) * aheadX + (y - middleY) * aheadY, across: (y - middleY) * aheadX - (x - middleX) * aheadY, number: places.length })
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
