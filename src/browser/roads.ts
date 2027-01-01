// Where roads lie on the map, as the engine has built them

import { G, MAP_XY_FACTOR, type W3DRoadBuffer } from '../engine/all.ts'
import { Lies } from './trail.ts'

/** Which squares of the map have a road on them */
export class Roads {
  private static readonly SQUARE = 5
  private readonly left: number
  private readonly below: number
  private readonly columns: number
  private readonly kinds: Uint8Array
  constructor(roads: W3DRoadBuffer) {
    const { SQUARE } = Roads, map = G.TheTerrainRenderObject!.getMap()!, border = map.getBorderSizeInline() * MAP_XY_FACTOR
    this.left = this.below = -border
    this.columns = Math.ceil((map.getXExtent() * MAP_XY_FACTOR) / SQUARE)
    this.kinds = new Uint8Array(this.columns * Math.ceil((map.getYExtent() * MAP_XY_FACTOR) / SQUARE))
    for (const { m_vb, m_ib, m_numVertex, m_uniqueID } of roads.m_roads?.slice(0, roads.m_numRoads) ?? []) {
      if (!m_vb || !m_ib) continue
      const path = roads.m_roadTypes.find(road => road.getUniqueID() === m_uniqueID)?.getPath() ?? '', kind = /dirt|mud|sand|snow|gravel|path|trail/i.test(path) ? Lies.DIRT_ROAD : Lies.ROAD, step = m_vb.f32.length / m_numVertex
      for (let i = 0; i < m_ib.length; i += 3) this.fill([0, 1, 2].map(k => [m_vb.f32[m_ib[i + k]! * step]!, m_vb.f32[m_ib[i + k]! * step + 1]!] as const), kind)
    }
  }
  /** All squares whose middle lies in this triangle */
  private fill(corners: (readonly [number, number])[], kind: number): void {
    const { SQUARE } = Roads, [[ax, ay], [bx, by], [cx, cy]] = corners as [readonly [number, number], readonly [number, number], readonly [number, number]]
    const first = (k: 0 | 1, from: number): number => Math.max(0, Math.ceil((Math.min(...corners.map(corner => corner[k])) - from) / SQUARE - 0.5))
    const last = (k: 0 | 1, from: number): number => Math.floor((Math.max(...corners.map(corner => corner[k])) - from) / SQUARE - 0.5)
    for (let row = first(1, this.below); row <= last(1, this.below); row++) for (let column = first(0, this.left); column <= Math.min(this.columns - 1, last(0, this.left)); column++) {
      const x = this.left + (column + 0.5) * SQUARE, y = this.below + (row + 0.5) * SQUARE
      const sides = [(bx - ax) * (y - ay) - (by - ay) * (x - ax), (cx - bx) * (y - by) - (cy - by) * (x - bx), (ax - cx) * (y - cy) - (ay - cy) * (x - cx)]
      if (sides.every(side => side >= -0.01) || sides.every(side => side <= 0.01)) this.kinds[row * this.columns + column] = kind
    }
  }
  /** Those with a road, for rust/draw/src/enhance_roads.rs: `kind`, how many, and for each four of them that are a cell of the map its column, its row in the upper half, and a bit for each of the four, and above them another one for each that is paved. */
  words(kind: number): Uint32Array {
    const words = [kind, 0], rows = this.kinds.length / this.columns
    for (let row = 0; row < rows; row += 2) {
      for (let column = 0; column < this.columns; column += 2) {
        let bits = 0
        for (let k = 0; k < 4; k++) {
          const kind = this.kinds[(row + (k >> 1)) * this.columns + column + (k & 1)]
          if (kind) bits |= (kind === Lies.ROAD ? 0x11 : 1) << k
        }
        if (bits) words.push(column / 2 | row / 2 << 16, bits)
      }
    }
    words[1] = words.length / 2 - 1
    return Uint32Array.from(words)
  }
  at(x: number, y: number): number {
    const column = Math.floor((x - this.left) / Roads.SQUARE), row = Math.floor((y - this.below) / Roads.SQUARE)
    return column >= 0 && column < this.columns ? this.kinds[row * this.columns + column] ?? Lies.GROUND : Lies.GROUND
  }
}
