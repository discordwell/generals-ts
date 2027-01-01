import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ICoord2D, LocomotorSurfaceType, PathfindCell_CellType, type PathfindCell, PathfindCellBlock, PathfindCellInfo, PathfindCellList, Pathfinder, PathfindOpenList } from '../src/engine/all.ts'

// Behind many houses the cost of a way comes near 65535, the most that a cell can hold. Then the number that says "closed" was taken for a cheap cell, whose cost nobody had written down.
test('a straight line of the path finder ends at a closed cell, whatever the way has cost so far', () => {
  PathfindCellInfo.allocateCellInfos()
  const extent = { lo: { x: 0, y: 0 }, hi: { x: 3, y: 3 } }
  const cells = new PathfindCellBlock(4, 4)
  const [start, closed, behind, goal] = [cells.at(0, 0), cells.at(0, 1), cells.at(0, 2), cells.at(0, 3)]
  closed.setType(PathfindCell_CellType.CELL_CLIFF)
  start.allocateInfo(new ICoord2D(0, 0))
  start.setCostSoFar(65533)
  goal.allocateInfo(new ICoord2D(0, 3))
  const pathfinder = Object.assign(Object.create(Pathfinder.prototype), {
    m_extent: extent, m_logicalExtent: extent, m_blockOfMapCells: cells, m_zoneManager: { isPassable: () => true }, m_openList: new PathfindOpenList(), m_closedList: new PathfindCellList(), m_isTunneling: false,
  })
  const unit = { search: 1, lineBase: 0x20000, obj: null, radius: 0, centerInCell: true, acceptableSurfaces: LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND, goalCell: goal }
  // The first line looks at the closed cell, the second one remembers it.
  for (let i = 0; i < 2; i++) pathfinder.examineCellsOnGround(0, 0, goal, unit)
  assert.equal(behind.hasInfo(), false)
  assert.equal(pathfinder.m_openList.empty(), true)

  closed.setType(PathfindCell_CellType.CELL_CLEAR)
  pathfinder.examineCellsOnGround(0, 0, goal, { ...unit, search: 2, lineBase: 0 })
  assert.equal(behind.hasInfo(), true)
})

// A search that has run out of infos is swept away in its middle. What stood on its open list then stayed at the head of the list, and the next search took it from there for ever.
test('the open list of the path finder is empty after a search was swept away, and the next one uses it', () => {
  PathfindCellInfo.allocateCellInfos()
  const cells = new PathfindCellBlock(3, 1)
  const open = (x: number): PathfindCell => {
    const cell = cells.at(x, 0)
    cell.allocateInfo(new ICoord2D(x, 0))
    cell.setTotalCost(7)
    cell.putOnSortedOpenList(list)
    return cell
  }
  const list = new PathfindOpenList()
  const pathfinder = Object.assign(Object.create(Pathfinder.prototype), { m_extent: { lo: { x: 0, y: 0 }, hi: { x: 2, y: 0 } }, m_blockOfMapCells: cells, m_openList: list, m_closedList: new PathfindCellList() })
  for (let x = 0; x < 3; x++) open(x)
  pathfinder.forceCleanCells()
  assert.ok(list.empty())

  const next = open(1)
  assert.equal(list.getHead(), next)
  next.removeFromOpenList(list)
  assert.ok(list.empty())
})

// A search that finds no info for another cell breaks off and leaves its cells in the open list.
test('what a search has left in the open list is gone when the next one begins, also when it begins in one of those cells', () => {
  PathfindCellInfo.allocateCellInfos()
  const block = new PathfindCellBlock(1, 3), cells = [0, 1, 2].map(y => block.at(0, y))
  const list = new PathfindOpenList()
  cells.forEach((cell, y) => {
    cell.allocateInfo(new ICoord2D(0, y))
    cell.setTotalCost(7)
    cell.putOnSortedOpenList(list)
  })
  const start = cells[0]!
  start.startPathfind(null)
  list.reset(start)
  const taken = []
  for (const next of [null, cells[2]!]) {
    next?.putOnSortedOpenList(list)
    for (let head = list.getHead(); head; head = list.getHead()) {
      taken.push(cells.indexOf(head))
      if (taken.length > 9) break
      head.removeFromOpenList(list)
    }
  }
  assert.deepEqual(taken, [0, 2])
})
