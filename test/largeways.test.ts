import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Coord3D, G, LargeMap, LocomotorSurfaceType, type Object, type LocomotorSet, PathfindCell_CellType, Pathfinder, PathfindLayerEnum, largeFindPath } from '../src/engine/all.ts'
import { Flow, findTrace, trace } from '../src/engine/largetrace.ts'

const SIZE = 100
const GROUND = LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND
let seed = 5
const random = (below: number): number => (seed = seed * 48271 % 2147483647) % below

/** A flat map with walls of any length, and a unit that is three cells wide */
function walled(): { pathfinder: Pathfinder; unit: Object; locomotors: LocomotorSet; wall: () => void } {
  const flat = { getLayerHeight: () => 0, getLayerForDestination: () => PathfindLayerEnum.LAYER_GROUND, getMaximumPathfindExtent: (extent: { hi: Coord3D }) => { extent.hi.x = extent.hi.y = SIZE * 10 } }
  G.TheTerrainLogic = { ...flat, isCliffCell: () => false, isUnderwater: () => false } as unknown as typeof G.TheTerrainLogic
  G.TheGameLogic = { getFirstObject: () => null, getFrame: () => 1 } as unknown as typeof G.TheGameLogic
  G.TheAI = { getAiData: () => ({ m_wallHeight: 0 }) } as unknown as typeof G.TheAI
  const pathfinder = new Pathfinder()
  G.TheAI!.pathfinder = () => pathfinder
  pathfinder.newMap()
  pathfinder.m_logicalExtent.set(pathfinder.m_extent)
  const unit = {
    getGeometryInfo: () => ({ getBoundingCircleRadius: () => 14 }), getCrusherLevel: () => 0, getControllingPlayer: () => null, getLayer: () => PathfindLayerEnum.LAYER_GROUND, getAIUpdateInterface: () => null, getID: () => 1,
  } as unknown as Object
  const wall = (): void => {
    const x = random(SIZE), y = random(SIZE), length = 5 + random(30), isAlong = random(2) === 0, type = random(4) === 0 ? PathfindCell_CellType.CELL_CLEAR : PathfindCell_CellType.CELL_IMPASSABLE
    for (let i = 0; i < length; i++) for (let j = 0; j < 2; j++) pathfinder.getCell(PathfindLayerEnum.LAYER_GROUND, x + (isAlong ? i : j), y + (isAlong ? j : i))?.setType(type)
  }
  return { pathfinder, unit, locomotors: { getValidSurfaces: () => GROUND } as unknown as LocomotorSet, wall }
}
const isOpen = (pathfinder: Pathfinder, x: number, y: number): boolean => pathfinder.getCell(PathfindLayerEnum.LAYER_GROUND, x, y)?.getType() === PathfindCell_CellType.CELL_CLEAR

/** How far it is from a cell to all others, in steps of 10 and 14, but not between or around closed corners */
function distances(pathfinder: Pathfinder, fromX: number, fromY: number): Float64Array {
  const all = new Float64Array(SIZE * SIZE).fill(Infinity)
  all[fromX * SIZE + fromY] = 0
  for (let list = [[fromX, fromY]]; list.length > 0;) {
    const next = new Set<number>()
    for (const [x, y] of list as [number, number][]) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      if (!isOpen(pathfinder, x + dx, y + dy) || !isOpen(pathfinder, x + dx, y) || !isOpen(pathfinder, x, y + dy)) continue
      const to = (x + dx) * SIZE + y + dy, distance = all[x * SIZE + y]! + (dx && dy ? 14 : 10)
      if (distance >= all[to]!) continue
      all[to] = distance
      next.add(to)
    }
    list = [...next].map(cell => [Math.floor(cell / SIZE), cell % SIZE])
  }
  return all
}

test('a way in a large battle leads through no wall, is there when there is one, and is hardly longer than the shortest', () => {
  const { pathfinder, unit, locomotors, wall } = walled()
  for (let i = 0; i < 60; i++) wall()
  let longer = 0, count = 0
  for (let i = 0; i < 300; i++) {
    const [x, y, toX, toY] = [random(SIZE), random(SIZE), random(SIZE), random(SIZE)]
    if (!isOpen(pathfinder, x, y) || !isOpen(pathfinder, toX, toY)) continue
    const shortest = distances(pathfinder, x, y)[toX * SIZE + toY]!
    const path = largeFindPath(pathfinder, unit, locomotors, new Coord3D(x * 10 + 5, y * 10 + 5, 0), new Coord3D(toX * 10 + 5, toY * 10 + 5, 0))
    const end = path?.getLastNode()!.getPosition()
    assert.equal(end !== undefined && end.x === toX * 10 + 5 && end.y === toY * 10 + 5, shortest < Infinity, `from ${x},${y} to ${toX},${toY}`)
    if (shortest === Infinity) continue
    let length = 0
    for (let node = path!.getFirstNode()!, next = node.getNextOptimized(); next; node = next, next = node.getNextOptimized()) {
      const from = node.getPosition(), to = next.getPosition(), far = Math.hypot(to.x - from.x, to.y - from.y)
      for (let at = 0; at <= far; at += 3) {
        const [cellX, cellY] = [from.x + (to.x - from.x) * at / far, from.y + (to.y - from.y) * at / far]
        // Rounded to a cell the line may touch the edge of the next one.
        const isNear = [-2, 0, 2].some(a => [-2, 0, 2].some(b => isOpen(pathfinder, Math.floor((cellX + a) / 10), Math.floor((cellY + b) / 10))))
        assert.ok(far === 0 || isNear, `from ${x},${y} to ${toX},${toY} through a wall at ${cellX},${cellY}`)
      }
      length += far
    }
    longer += length / Math.max(shortest, 1)
    count++
  }
  assert.ok(count > 100 && longer / count < 1.08, `${longer / count} times the shortest`)
})

test('the ground of a large battle that is renewed in parts is the same as a new one', () => {
  const { pathfinder, wall } = walled()
  const ground = (map: LargeMap): unknown => {
    const { cells, fields, tileFirst, tileGates, gatePart, gateTile, gateSlot } = map.ground(GROUND, false, 1, true)
    return { cells, fields, tileFirst, tileGates, gatePart, gateTile, gateSlot }
  }
  const map = new LargeMap(pathfinder)
  ground(map)
  for (let i = 0; i < 40; i++) {
    wall()
    ground(map)
  }
  const renewed = ground(map)
  assert.deepEqual(renewed, ground(new LargeMap(pathfinder)))
})

test('those of one order who go through gates of their own, as one kind swims and another does not, all get a way', () => {
  const { pathfinder, wall } = walled()
  for (let i = 0; i < 60; i++) wall()
  for (let x = 10; x < SIZE - 10; x++) for (let y = 40; y < 50; y++) pathfinder.getCell(PathfindLayerEnum.LAYER_GROUND, x, y)!.setType(PathfindCell_CellType.CELL_WATER)
  const map = new LargeMap(pathfinder)
  const grounds = [map.ground(GROUND, false, 1, true).forCrowd(), map.ground(GROUND | LocomotorSurfaceType.LOCOMOTORSURFACE_WATER, false, 1, true).forCrowd()]
  assert.notEqual(grounds[0]!.gateCount, grounds[1]!.gateCount)
  const flow = new Flow()
  let count = 0
  for (let i = 0; i < 200; i++) {
    const start = random(SIZE * SIZE), goal = random(SIZE * SIZE), ground = grounds[i % 2]!
    if (!ground.cells[start] || !ground.cells[goal] || !findTrace(ground, start, goal, 4, flow)) continue
    assert.deepEqual([trace.cells[0], trace.cells[trace.count - 1]], [start, goal])
    count++
  }
  assert.ok(count > 50)
})
