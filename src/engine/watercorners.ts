// This is ours and not translated: how high the water stands on all corners of the ground at once. The C++ asks every area of water about every corner, four times for each cell.

import { PolygonTrigger } from './all.ts'

const fround = Math.fround

/**
 * What TerrainLogic::getWaterHandle and WaterRenderObjClass::getWaterHeight find at the corners (x + i) * step, (y + j) * step, at i + j * width: the height of the highest water there, or 0.
 * Not the water that moves in a grid. Like them it brings the bounds of each area up to date, which are saved with the logic.
 */
export function waterAtCorners(x: number, y: number, width: number, height: number, step: number): Float32Array {
  const heights = new Float32Array(width * height)
  const crossings: number[] = []
  for (const area of PolygonTrigger.getWaterAreas()) {
    if (area.m_boundsNeedsUpdate) area.updateBounds()
    if (area.m_numPoints === 0) continue // There are such in maps of the game.
    const { m_bounds: { lo, hi }, m_points: points, m_numPoints: count } = area
    const z = fround(area.getPoint(0)!.z)
    if (z < 0) continue
    const first = Math.max(0, Math.ceil(lo.x / step) - x), last = Math.min(width - 1, Math.floor(hi.x / step) - x)
    for (let j = Math.max(0, Math.ceil(lo.y / step) - y); j < height && (y + j) * step <= hi.y; j++) {
      // As in PolygonTrigger::pointInTrigger: a point is inside when an odd number of edges cross its row behind it. Here up to which place each edge counts.
      const row = (y + j) * step
      crossings.length = 0
      for (let i = 0; i < count; i++) {
        const pt1 = points![i]!, pt2 = points![i === count - 1 ? 0 : i + 1]!
        if ((pt1.y < row) === (pt2.y < row)) continue
        const crossing = fround(fround(pt1.x) + fround(fround(Math.imul(pt2.x - pt1.x, row - pt1.y)) / fround((pt2.y - pt1.y) | 0)))
        crossings.push(Math.min(crossing, Math.max(pt1.x, pt2.x)))
      }
      crossings.sort((a, b) => b - a)
      for (let k = 0; k < crossings.length; k += 2) {
        const end = Math.min(last, Math.floor(crossings[k]! / step) - x)
        const begin = k + 1 < crossings.length ? Math.max(first, Math.floor(crossings[k + 1]! / step) + 1 - x) : first
        for (let i = begin, at = j * width + begin; i <= end; i++, at++) if (z >= heights[at]!) heights[at] = z
      }
    }
  }
  return heights
}
