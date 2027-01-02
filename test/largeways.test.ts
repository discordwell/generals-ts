import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AICommandType, AIPathfind, AIUpdateInterface, type Bridge, ClosestPointOnPathInfo, CommandSourceType, Coord3D, G, ICoord2D, Large, LargeMap, LargeOrder, LocomotorSurfaceType, type Object, type ObjectID, type LocomotorSet, PathfindCellInfo, PathfindCell_CellType, Pathfinder, PathfindLayerEnum, Pro, Relationship, SpecialAbilityUpdate, type Weapon, largeFindAttackPath, largeFindPath, largeGroupPlaces, largePointOnPath } from '../src/engine/all.ts'
import { Flow, findTrace, goneAfter, trace } from '../src/engine/largetrace.ts'

const SIZE = 100
const GROUND = LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND
let seed = 5
const random = (below: number): number => (seed = seed * 48271 % 2147483647) % below

/** A flat map with walls of any length, and a unit that is three cells wide */
function walled(order: LargeOrder | null = null, size = SIZE): { pathfinder: Pathfinder; unit: Object; locomotors: LocomotorSet; wall: () => void } {
  const flat = { getLayerHeight: () => 0, getLayerForDestination: () => PathfindLayerEnum.LAYER_GROUND, getMaximumPathfindExtent: (extent: { hi: Coord3D }) => { extent.hi.x = extent.hi.y = size * 10 }, getExtent: (extent: { hi: Coord3D }) => { extent.hi.x = extent.hi.y = size * 10 } }
  G.TheTerrainLogic = { ...flat, isCliffCell: () => false, areCornersUnderwater: (_x: number, _y: number, width: number, height: number) => new Uint8Array(width * height) } as unknown as typeof G.TheTerrainLogic
  G.TheGameLogic = { getFirstObject: () => null, findObjectByID: () => null, getFrame: () => 1 } as unknown as typeof G.TheGameLogic
  G.TheAI = { getAiData: () => ({ m_wallHeight: 0 }) } as unknown as typeof G.TheAI
  const pathfinder = new Pathfinder()
  G.TheAI!.pathfinder = () => pathfinder
  pathfinder.newMap()
  pathfinder.m_logicalExtent.set(pathfinder.m_extent)
  const unit = {
    getGeometryInfo: () => ({ getBoundingCircleRadius: () => 14 }), getCrusherLevel: () => 0, getControllingPlayer: () => null, getLayer: () => PathfindLayerEnum.LAYER_GROUND, getAIUpdateInterface: () => ({ m_largeOrder: order, isBlockedAndStuck: () => false }), getID: () => 1,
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

test('a unit that is walled in goes as near to its goal as it can get', () => {
  const { pathfinder, unit, locomotors } = walled()
  // All of it inside of one tile, so that not even a gate can be reached
  for (let i = 0; i < 12; i++) for (const j of [0, 1, 10, 11]) for (const [x, y] of [[34 + i, 34 + j], [34 + j, 34 + i]]) pathfinder.getCell(PathfindLayerEnum.LAYER_GROUND, x!, y!)!.setType(PathfindCell_CellType.CELL_IMPASSABLE)
  const end = largeFindPath(pathfinder, unit, locomotors, new Coord3D(385, 385, 0), new Coord3D(805, 385, 0))?.getLastNode()!.getPosition()
  assert.deepEqual([end?.x, end?.y], [435, 385])
})

test('in a group each goes as near to the goal as it can get itself, and one alone to the very place, also beside a wall', () => {
  const { pathfinder, unit, locomotors } = walled()
  for (let y = 0; y < SIZE; y++) for (let x = 48; x < 52; x++) pathfinder.getCell(PathfindLayerEnum.LAYER_GROUND, x, y)!.setType(PathfindCell_CellType.CELL_CLIFF)
  pathfinder.checkDestination = () => true
  pathfinder.updateGoal = () => {}
  const climbs = { getValidSurfaces: () => GROUND | LocomotorSurfaceType.LOCOMOTORSURFACE_CLIFF } as unknown as LocomotorSet
  const at = (x: number, y: number, id: number, locomotorSet: LocomotorSet): Object => {
    const ai = { m_largeOrder: null, isBlockedAndStuck: () => false, getLocomotorSet: () => locomotorSet, getCurLocomotorSpeed: () => 1 }
    return { ...unit, getPosition: () => new Coord3D(x, y, 0), getID: () => id, getAIUpdateInterface: () => ai, isKindOf: () => false, getGeometryInfo: () => ({ getBoundingCircleRadius: () => 14, getMajorRadius: () => 10 }) } as unknown as Object
  }
  const goal = new Coord3D(705, 505, 0)
  const places = largeGroupPlaces([at(205, 505, 1, locomotors), at(245, 505, 2, climbs), at(205, 545, 3, climbs)], goal)
  const far = new Map(places.map(({ unit, pos }) => [unit.getID() as number, Math.hypot(pos.x - goal.x, pos.y - goal.y)]))
  assert.ok(far.get(1)! > 200 && far.get(2)! < 50 && far.get(3)! < 50, [...far].join(' '))
  const beside = new Coord3D(465, 305, 0)
  assert.deepEqual(largeGroupPlaces([at(205, 305, 4, locomotors)], beside).map(({ pos }) => [pos.x, pos.y]), [[465, 305]])
})

test('the lanes of a group end at the edge of the map', () => {
  const order = new LargeOrder()
  order.width = 60
  const { pathfinder, unit, locomotors, wall } = walled(order)
  for (let i = 0; i < 60; i++) wall()
  let corners = 0
  for (let i = 0; i < 600; i++) {
    const [x, y, toX, toY] = [random(SIZE), random(SIZE), random(SIZE), random(SIZE)]
    if (!isOpen(pathfinder, x, y) || !isOpen(pathfinder, toX, toY)) continue
    order.x = order.groupX = toX * 10 + 5
    order.y = order.groupY = toY * 10 + 5
    const path = largeFindPath(pathfinder, unit, locomotors, new Coord3D(x * 10 + 5, y * 10 + 5, 0), new Coord3D(order.x, order.y, 0))
    for (let node = path?.getFirstNode(); node; node = node.getNextOptimized(), corners++) {
      const { x, y } = node.getPosition()
      assert.ok(isOpen(pathfinder, Math.floor(x / 10), Math.floor(y / 10)), `a corner at ${x},${y}`)
    }
  }
  assert.ok(corners > 500)
})

test('the front of a group that attacks goes in as deep as those behind it need, and does not stop at the edge of its range when that place is taken', () => {
  const order = new LargeOrder()
  const { pathfinder, unit, locomotors } = walled(order)
  const [from, to] = [new Coord3D(105, 505, 0), new Coord3D(805, 505, 0)]
  const victim = { getPosition: () => to, getID: () => 2, isSignificantlyAboveTerrain: () => false } as unknown as Object
  const far = ({ x, y }: { x: number; y: number }): number => Math.hypot(x - to.x, y - to.y)
  const weapon = { getAttackDistance: () => 300, isGoalPosWithinAttackRange: (_: Object, pos: Coord3D) => far(pos) <= 300 } as unknown as Weapon
  pathfinder.isAttackViewBlockedByObstacle = () => false
  let taken = 0
  pathfinder.checkDestination = (_, x, y) => far({ x: x * 10 + 5, y: y * 10 + 5 }) >= taken
  unit.getPosition = () => from
  const stops = (depth: number): number => {
    order.victim = 2
    order.depth = depth
    const path = largeFindAttackPath(pathfinder, unit, locomotors, victim, to, weapon)
    assert.ok(path && path !== 'stays')
    return far(path.getLastNode()!.getPosition())
  }
  assert.ok(stops(0) >= 280)
  for (const depth of [9, 15, 18, 21]) assert.ok(stops(depth) <= 310 - 10 * depth, `${depth} cells deep`)
  taken = 200
  assert.ok(stops(21) <= 220)
})

test('who comes around a corner in a large battle is sent on along his path, and not back to the corner', () => {
  const { pathfinder, unit, locomotors, wall } = walled()
  for (let i = 0; i < 60; i++) wall()
  const out = new ClosestPointOnPathInfo()
  let count = 0
  for (let i = 0; i < 2000; i++) {
    const [x, y, toX, toY] = [random(SIZE), random(SIZE), random(SIZE), random(SIZE)]
    if (!isOpen(pathfinder, x, y) || !isOpen(pathfinder, toX, toY)) continue
    const path = largeFindPath(pathfinder, unit, locomotors, new Coord3D(x * 10 + 5, y * 10 + 5, 0), new Coord3D(toX * 10 + 5, toY * 10 + 5, 0))
    const corner = path?.getFirstNode()?.getNextOptimized(), next = corner?.getNextOptimized()
    if (!path || !corner || !next || Math.hypot(next.getPosition().x - corner.getPosition().x, next.getPosition().y - corner.getPosition().y) < 60) continue
    const pos = corner.getPosition().clone()
    pos.x += random(7) - 3
    pos.y += random(7) - 3
    largePointOnPath(path, unit, locomotors, pos, out)
    assert.ok(Math.hypot(out.posOnPath.x - pos.x, out.posOnPath.y - pos.y) > 4, `from ${x},${y} to ${toX},${toY} it is sent from ${pos.x},${pos.y} to ${out.posOnPath.x},${out.posOnPath.y}`)
    count++
  }
  assert.ok(count > 100)
})

test('the ground of a large battle that is renewed in parts is the same as a new one', () => {
  const { pathfinder, wall } = walled()
  const ground = (map: LargeMap): unknown => {
    const { cells, fields, tileFirst, tileGates, gatePart, gateTile, gateSlot } = map.ground(GROUND, false, 1, true)
    // Without the ground that each of them knows
    const ways = fields.map(({ gate, step, cost, between, part }) => ({ gate, step, cost, between, part }))
    return { cells, ways, tileFirst, tileGates, gatePart, gateTile, gateSlot }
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

test('a player who clicks twice in a row does not make his units wait', () => {
  walled()
  let frame = 100
  const queued: number[] = []
  G.TheGameLogic = { getFrame: () => frame } as unknown as typeof G.TheGameLogic
  G.TheAI = { pathfinder: () => ({ queueForPath: (id: number) => queued.push(id) }) } as unknown as typeof G.TheAI
  const ai: AIUpdateInterface = globalThis.Object.assign(globalThis.Object.create(AIUpdateInterface.prototype), {
    m_requestedDestination: new Coord3D(), m_pathTimestamp: 99, m_queueForPathFrame: 0, isAllowedToRespondToAiCommands: () => true, canComputeQuickPath: () => false,
    getObject: () => ({ getID: () => 7, isKindOf: () => false }), getWakeFrame: () => 0, privateMoveToPosition(pos: Coord3D) { ai.requestPath(pos, true) },
  })
  Large.on = true
  try {
    ai.requestPath(new Coord3D(1, 1, 0), true)
    assert.deepEqual([queued, ai.m_queueForPathFrame], [[], 130], 'who asks again by itself waits')
    frame++
    ai.aiDoCommand({ m_cmd: AICommandType.AICMD_MOVE_TO_POSITION, m_cmdSource: CommandSourceType.CMD_FROM_PLAYER, m_pos: new Coord3D(2, 2, 0) } as unknown as Parameters<typeof ai.aiDoCommand>[0])
    assert.equal(queued.at(-1), 7)
    assert.equal(ai.m_queueForPathFrame, 0)
  } finally { Large.on = false }
})

test('a soldier goes up to a building far behind a wall, where the search into it gives up', () => {
  const { pathfinder, unit, locomotors } = walled(null, 900), map = pathfinder.m_blockOfMapCells!, from = new Coord3D(225, 1800, 0)
  for (let x = 0; x < 890; x++) for (const y of [200, 201]) map.at(x, y).setType(PathfindCell_CellType.CELL_IMPASSABLE)
  for (let x = 20; x < 24; x++) for (let y = 220; y < 224; y++) {
    map.at(x, y).setType(PathfindCell_CellType.CELL_OBSTACLE)
    map.m_obstacleID[map.at(x, y).m_index] = 5
  }
  pathfinder.m_zoneManager.calculateZones(map, pathfinder.m_layers, pathfinder.m_extent)
  const was = AIPathfind.s_useFixedPathfinding
  Large.on = AIPathfind.s_useFixedPathfinding = true
  try {
    pathfinder.setIgnoreObstacleID(5)
    const ai = { getIgnoredObstacleID: () => 5, isAircraftThatAdjustsDestination: () => false, canPathThroughUnits: () => false, isBlockedAndStuck: () => false, m_largeOrder: null }
    const soldier = { ...unit, getPosition: () => from, getAI: () => ai, getAIUpdateInterface: () => ai, isKindOf: () => false, getCrusherLevel: () => 0 } as unknown as Object
    const end = pathfinder.findPath(soldier, { ...locomotors, isDownhillOnly: () => false } as unknown as LocomotorSet, from, new Coord3D(225, 2225, 0))?.getLastNode()!.getPosition()
    assert.ok(end && Math.hypot(end.x - 225, end.y - 2225) < 60, `he ends at ${end?.x}, ${end?.y}`)
  } finally {
    Large.on = false
    AIPathfind.s_useFixedPathfinding = was
  }
})

test('a map full of houses leaves room for searches, and where one falls the ground is open again', () => {
  const was = AIPathfind.s_useFixedPathfinding
  Large.on = true
  try {
    const { pathfinder } = walled(null, 300), map = pathfinder.m_blockOfMapCells!, place = new ICoord2D()
    const house = { getID: () => 5, getBodyModule: () => null, isKindOf: () => false } as unknown as Object
    for (let cell = 0; cell < 40000; cell++) map.at(place.x = Math.floor(cell / 300), place.y = cell % 300).setTypeAsObstacle(house, false, place)
    assert.ok(PathfindCellInfo.s_firstFree > 0)
    for (let cell = 0; cell < 40000; cell++) map.at(Math.floor(cell / 300), cell % 300).removeObstacle(house)
    assert.ok(map.m_type.every(type => type === PathfindCell_CellType.CELL_CLEAR))
  } finally {
    Large.on = false
    AIPathfind.s_useFixedPathfinding = was
  }
})

test('who has come near enough to a building to capture it begins, however near that is', () => {
  const derrick = {}
  let away = 0
  G.TheGameLogic = { findObjectByID: () => derrick } as unknown as typeof G.TheGameLogic
  G.ThePartitionManager = {
    getDistanceSquared: () => away * away,
    iterateObjectsInRange: (_: unknown, range: number) => ({ first: () => (away <= range ? derrick : null), next: () => null, destroy: () => {} }),
  } as unknown as typeof G.ThePartitionManager
  const capture: SpecialAbilityUpdate = globalThis.Object.assign(globalThis.Object.create(SpecialAbilityUpdate.prototype), {
    m_targetID: 7, m_withinStartAbilityRange: false, getObject: () => ({}), getSpecialAbilityUpdateModuleData: () => ({ m_startAbilityRange: 5, m_approachRequiresLOS: true }),
  })
  Large.on = true
  try {
    for (away of [0, 2, 3.5, 5]) assert.equal(capture.isWithinStartAbilityRange(), true, `${away} away`)
    away = 5.5
    assert.equal(capture.isWithinStartAbilityRange(), false)
  } finally { Large.on = false }
})

test('whoever goes alone does not turn aside for an enemy whom he can drive over, and does for everybody else', () => {
  Large.on = true
  try {
    const { pathfinder, unit, locomotors } = walled(), at = new ICoord2D(50, 50), cell = pathfinder.getCell(PathfindLayerEnum.LAYER_GROUND, at.x, at.y)!, soldier = { getAIUpdateInterface: () => null }
    cell.setGoalUnit(2 as ObjectID, at)
    cell.setPosUnit(2 as ObjectID, at)
    G.TheGameLogic = { ...G.TheGameLogic, findObjectByID: (id: number) => (id === 2 ? soldier : null) } as unknown as typeof G.TheGameLogic
    /** How far his way leads past the soldier */
    const aside = (repairs: number, relationship: Relationship, canCrush: boolean): number => {
      Pro.repairs = repairs
      const tank = { ...unit, getRelationship: () => relationship, canCrushOrSquish: () => canCrush } as unknown as Object
      let most = 0
      for (let node = largeFindPath(pathfinder, tank, locomotors, new Coord3D(355, 505, 0), new Coord3D(605, 505, 0))!.getFirstNode(); node; node = node.getNext()) most = Math.max(most, Math.abs(node.getPosition()!.y - 505))
      return most
    }
    assert.equal(aside(6, Relationship.ENEMIES, true), 0)
    assert.ok(aside(6, Relationship.ENEMIES, false) > 10, 'another tank')
    assert.ok(aside(6, Relationship.NEUTRAL, true) > 10 && aside(6, Relationship.ALLIES, true) > 10, 'one of his own, or somebody who plays no part')
    assert.ok(aside(5, Relationship.ENEMIES, true) > 10, 'an old recording goes on as it was')
  } finally {
    Large.on = false
    Pro.repairs = 0
  }
})

test('every bridge of a map can be driven over in a large battle, not only the first thirteen', () => {
  const { pathfinder } = walled()
  const bridges = Array.from({ length: 40 }, () => ({}) as unknown as Bridge)
  Large.on = true
  try {
    const layers = bridges.map(bridge => pathfinder.addBridge(bridge))
    assert.equal(new Set(layers).size, 40)
    for (const [i, layer] of layers.entries()) {
      assert.ok(layer > PathfindLayerEnum.LAYER_GROUND && layer !== PathfindLayerEnum.LAYER_WALL)
      assert.equal(pathfinder.m_layers[layer]!.m_bridge, bridges[i])
    }
    pathfinder.reset()
    assert.equal(pathfinder.addBridge(bridges[0]!), layers[0], 'the next map begins anew')
  } finally { Large.on = false }
})

test('where another engine has the units the cells keep nothing but the ground, and whoever asks for a way all the same gets the same one', t => {
  const was = Large.on
  t.after(() => void (Large.on = was))
  Large.on = true
  const { pathfinder, unit, locomotors, wall } = walled()
  for (let i = 0; i < 40; i++) wall()
  const ways = Array.from({ length: 40 }, () => [random(SIZE), random(SIZE), random(SIZE), random(SIZE)] as const)
  const all = (): (number[] | null)[] => ways.map(([x, y, toX, toY]) => {
    const path = largeFindPath(pathfinder, unit, locomotors, new Coord3D(x * 10 + 5, y * 10 + 5, 0), new Coord3D(toX * 10 + 5, toY * 10 + 5, 0)), places: number[] = []
    for (let node = path?.getFirstNode(); node; node = node.getNext()) places.push(node.getPosition().x, node.getPosition().y)
    return path && places
  })
  const ground = (): boolean[] => Array.from({ length: SIZE * SIZE }, (_, i) => isOpen(pathfinder, Math.floor(i / SIZE), i % SIZE))
  const weight = (): number => globalThis.Object.values(pathfinder.m_blockOfMapCells!).reduce((sum, field) => sum + (ArrayBuffer.isView(field) ? field.byteLength : Array.isArray(field) ? 4 * globalThis.Object.keys(field).length : 0), 0) / (SIZE * SIZE)
  for (const field of ['m_posUnit', 'm_goalUnit', 'm_known', 'm_onLine'] as const) assert.equal(pathfinder.m_blockOfMapCells![field]!.length, SIZE * SIZE)
  const [waysBefore, groundBefore] = [all(), ground()]
  assert.ok(weight() > 32)
  pathfinder.letUnitsGo()
  assert.ok(weight() < 18, `${weight()} bytes a cell`)
  assert.deepEqual(ground(), groundBefore)
  assert.deepEqual(all(), waysBefore)
})

test('a line in a large battle ends where it is thought to end, to the left as to the right, so nobody at the edge looks beside the map', () => {
  for (let dx = -30; dx <= 30; dx++) for (let dy = -30; dy <= 30; dy++) {
    const long = Math.max(Math.abs(dx), Math.abs(dy)), short = Math.min(Math.abs(dx), Math.abs(dy))
    // As lineCost goes
    for (let step = 1, aside = 0, part = long >> 1; step <= long; step++) {
      part += short
      if (part >= long) { part -= long; aside++ }
      const [x, y] = Math.abs(dx) >= Math.abs(dy) ? [step, aside] : [aside, step]
      assert.ok(goneAfter(step, dx, long) === x * Math.sign(dx) && goneAfter(step, dy, long) === y * Math.sign(dy), `${step} steps of ${dx} ${dy}`)
    }
  }
})
