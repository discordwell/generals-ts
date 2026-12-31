// This is ours and not translated: the places of a group in a large battle. docs/large-battles.md has the whole.

import { type LargeGround } from './largeground.ts'
import { isOpenBetween, largeCellOf, largeGroundOf, partOf, placeOfCell } from './largeway.ts'
import { Coord3D, G, type Object, PathfindLayerEnum, intRef, ref } from './all.ts'

/** The block is so much wider than deep: WIDE to DEEP */
const WIDE = 3
const DEEP = 2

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
    inRows(movers, inRow)
    inRows(places, inRow)
    movers.forEach(({ unit }, i) => {
      const pos = places[i]?.pos ?? goal.clone()
      const ai = unit.getAIUpdateInterface()!
      ai.m_laneX = pos.x
      ai.m_laneY = pos.y
      ai.m_laneWidth = (Math.min(inRow, same.length) - 1) * width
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
    const ai = unit.getAIUpdateInterface()!
    ai.m_depthFor = victim.getID()
    ai.m_depth = depth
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

/** Goes outward from the goal in steps as wide as a unit, nearest first, and takes what is free. */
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
  const places: Place[] = []
  const seen = new Set<number>([middle])
  // A heap, the lowest distance first and among equals the one that was found first
  const heap: { cell: number; distance: number; number: number }[] = []
  const isBefore = (a: { distance: number; number: number }, b: { distance: number; number: number }): boolean => a.distance < b.distance || a.distance === b.distance && a.number < b.number
  const push = (cell: number, distance: number): void => {
    const entry = { cell, distance, number: seen.size }
    let at = heap.push(entry) - 1
    while (at > 0 && isBefore(entry, heap[(at - 1) >> 1]!)) {
      heap[at] = heap[(at - 1) >> 1]!
      at = (at - 1) >> 1
    }
    heap[at] = entry
  }
  const middleX = ((middle - firstCell) / height) | 0
  const middleY = middle - firstCell - middleX * height
  push(middle, 0)
  while (heap.length > 0 && places.length < units.length) {
    const { cell } = heap[0]!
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
    const x = ((cell - firstCell) / height) | 0
    const y = cell - firstCell - x * height
    if (ground.cells[cell]! === 1 && pathfinder.checkDestination(first!, x + sheet.x, y + sheet.y, sheet.layer, radius, isCenter)) {
      const pos = placeOfCell(ground, cell, isCenter, new Coord3D())
      places.push({ pos, along: (x - middleX) * aheadX + (y - middleY) * aheadY, across: (y - middleY) * aheadX - (x - middleX) * aheadY, number: places.length })
    }
    for (let i = 0; i < 4; i++) {
      const dx = i === 0 ? width : i === 1 ? -width : 0
      const dy = i === 2 ? width : i === 3 ? -width : 0
      if (x + dx < 0 || y + dy < 0 || x + dx >= sheet.width || y + dy >= height) continue
      const to = cell + dx * height + dy
      if (seen.has(to) || !isOpenBetween(ground, height, cell, dx, dy)) continue
      seen.add(to)
      const alongTo = (x + dx - middleX) * aheadX + (y + dy - middleY) * aheadY
      const acrossTo = (y + dy - middleY) * aheadX - (x + dx - middleX) * aheadY
      push(to, Math.max(Math.abs(alongTo) * WIDE, Math.abs(acrossTo) * DEEP))
    }
  }
  return places
}
