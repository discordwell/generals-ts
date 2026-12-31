import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ICoord2D, LocomotorSurfaceType, PathfindCell_CellType, PathfindCellBlock, PathfindCellInfo, PathfindCellList, Pathfinder, PathfindOpenList } from '../src/engine/all.ts'

// Behind many houses the cost of a way comes near 65535, the most that a cell can hold. Then the number that says "closed" was taken for a cheap cell, whose cost nobody had written down.
test('a straight line of the path finder ends at a closed cell, whatever the way has cost so far', () => {
  PathfindCellInfo.allocateCellInfos()
  const extent = { lo: { x: 0, y: 0 }, hi: { x: 3, y: 3 } }
  const cells = new PathfindCellBlock(16).m_cells
  const [start, closed, behind, goal] = cells as [typeof cells[0], typeof cells[0], typeof cells[0], typeof cells[0]]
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
