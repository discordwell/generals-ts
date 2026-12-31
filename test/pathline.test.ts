import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Pathfinder, PathfindCell } from '../src/engine/all.ts'

// Behind many houses the cost of a way comes near 65535, the most that a cell can hold. Then the number that says "closed" was taken for a cheap cell, whose cost nobody had written down.
test('a straight line of the path finder ends at a closed cell, whatever the way has cost so far', () => {
  const LINE_BLOCKED = 0x10000, lineBase = 2 * LINE_BLOCKED
  const block = { m_onLine: new Int32Array(16) }
  const cells = Array.from({ length: 16 }, (_, i) => ({ m_block: block, getXIndex: () => i >> 2, getYIndex: () => i & 3, getCostSoFar: () => 65533 }) as unknown as PathfindCell)
  block.m_onLine[1] = lineBase + LINE_BLOCKED
  const pathfinder = Object.assign(Object.create(Pathfinder.prototype), { m_extent: { lo: { x: 0, y: 0 }, hi: { x: 3, y: 3 } }, m_blockOfMapCells: cells })
  let asked = 0
  Pathfinder.examineCellsCallback = () => { asked++; return 0 }
  pathfinder.examineCellsOnGround(cells[0], cells[3], { lineBase })
  assert.equal(asked, 0)

  block.m_onLine[1] = lineBase + 65535
  pathfinder.examineCellsOnGround(cells[0], cells[3], { lineBase })
  assert.equal(asked, 2)
})
