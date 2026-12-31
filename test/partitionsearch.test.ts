import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CellAndObjectIntersection, Coord3D, DistanceCalculationType, MAX_PLAYER_COUNT, type Object, PartitionCell, PartitionData, PartitionFilter, PartitionManager } from '../src/engine/all.ts'

/** A row of three cells, ten wide, and what stands in them. */
function rowOf(...cellsOfEach: number[][]): { manager: PartitionManager, things: Object[] } {
  const manager = new PartitionManager()
  manager.m_cellSize = 10
  manager.m_cellSizeInv = Math.fround(0.1)
  manager.m_cellCountX = 3
  manager.m_cellCountY = 1
  manager.m_cellPlayers = new Uint32Array(3)
  manager.m_cellCounts = new Uint16Array(3 * manager.m_touching.length)
  manager.m_cellShrouds = new Uint8Array(3 * MAX_PLAYER_COUNT)
  manager.m_cells = Array.from({ length: 3 }, (_, i) => new PartitionCell(i, manager.m_cellPlayers, manager.m_cellCounts, manager.m_cellShrouds))
  manager.m_maxGcoRadius = 2
  manager.m_radiusVec = Int32Array.of(0, 0, -1, 0, 1, 0, -2, 0, 2, 0)
  manager.m_radiusEnd = Int32Array.of(1, 3, 5)
  manager.m_touching[MAX_PLAYER_COUNT] = cellsOfEach.length // they belong to nobody
  const things = cellsOfEach.map(cells => {
    const place = new Coord3D()
    place.x = cells[0]! * 10 + 5
    const thing = { getPosition: () => place } as unknown as Object
    const data = new PartitionData()
    data.m_object = thing
    for (const cell of cells) new CellAndObjectIntersection().addCoverage(manager.m_cells[cell]!, data)
    return thing
  })
  return { manager, things }
}

/** Searches from the first cell; the first thing that the search meets lets the filter search around `from` too. */
function meet(manager: PartitionManager, things: Object[], from: number, range: number): number[] {
  const met: number[] = []
  const start = new Coord3D()
  start.x = 5
  const around = new Coord3D()
  around.x = from
  class Asking extends PartitionFilter {
    override allow(thing: Object): boolean {
      met.push(things.indexOf(thing))
      if (met.length === 1) manager.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(around, range, DistanceCalculationType.FROM_CENTER_2D)
      return true
    }
  }
  manager.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(start, 30, DistanceCalculationType.FROM_CENTER_2D, [new Asking()])
  return met
}

// PartitionFilterPossibleToAttack asks a weapon that has to touch its victim whether it does, which is a search. All searches of the original share one flag.
test('a search passes by what a search of its filter has met, and meets again what it has met itself', () => {
  const near = rowOf([0], [1], [2])
  assert.deepEqual(meet(near.manager, near.things, 5, 9), [0, 2])

  const wide = rowOf([0, 1], [1], [2])
  assert.deepEqual(meet(wide.manager, wide.things, 25, 0), [0, 1, 0])
})
