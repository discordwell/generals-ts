// The ground of a map while it is made: a height for each corner of a cell, in the steps of the file (a sixteenth of a cell). 16 steps from one corner to the next are a cliff that nobody drives over.

import { type Point, type Turn, isInside, noise, turned } from './shape.ts'

export const CLIFF_STEPS = 16

/** Called for each corner near a shape: its place in the arrays, how far away the shape is (below 0 inside an outline), and how much of the line lies before the nearest point, in cells. */
export type Visit = (k: number, distance: number, by: number) => void

export class Land {
  /** Cells of the part that is played on, and of the border around it. */
  declare readonly size: number
  declare readonly border: number
  /** Corners of a row, with the border. */
  declare readonly width: number
  declare readonly turns: readonly Turn[]
  declare readonly seed: number
  declare readonly heights: Float32Array
  private declare readonly near: Float32Array
  private declare readonly by: Float32Array
  private readonly fields = new Map<string, Float32Array>()

  constructor(size: number, border: number, turns: readonly Turn[], seed: number, height: number) {
    this.size = size
    this.border = border
    this.width = size + 2 * border
    this.turns = turns
    this.seed = seed
    this.heights = new Float32Array(this.width ** 2).fill(height)
    this.near = new Float32Array(this.width ** 2).fill(Infinity)
    this.by = new Float32Array(this.width ** 2)
  }

  /** The place of the corner that is nearest to a point. */
  index([x, y]: Point): number {
    const at = (value: number): number => Math.min(this.width - 1, Math.max(0, Math.round(value + this.size / 2 + this.border)))
    return at(y) * this.width + at(x)
  }
  point(k: number): Point {
    const middle = this.size / 2 + this.border
    return [(k % this.width) - middle, Math.floor(k / this.width) - middle]
  }
  /** The height at a point, between the corners too. */
  height([x, y]: Point): number {
    const middle = this.size / 2 + this.border, last = this.width - 2
    const fx = Math.min(last, Math.max(0, x + middle)), fy = Math.min(last, Math.max(0, y + middle)), i = Math.floor(fx), j = Math.floor(fy), k = j * this.width + i
    const { heights } = this, u = fx - i, v = fy - j
    return (heights[k]! * (1 - u) + heights[k + 1]! * u) * (1 - v) + (heights[k + this.width]! * (1 - u) + heights[k + this.width + 1]! * u) * v
  }

  /** Noise that is the same after each turn of the map. `octaves` adds finer ones, each half as strong. It stays between about -1 and 1. */
  field(size: number, octaves = 1, salt = 0): Float32Array {
    const key = `${size} ${octaves} ${salt}`
    let field = this.fields.get(key)
    if (field) return field
    const { width, turns } = this
    field = new Float32Array(width ** 2).fill(NaN)
    const scale = 1.4 / Math.sqrt(turns.length)
    for (let k = 0; k < field.length; k++) {
      if (!Number.isNaN(field[k]!)) continue
      const p = this.point(k), all = turns.map(turn => turned(turn, p))
      let sum = 0
      for (let octave = 0, part = 1; octave < octaves; octave++, part /= 2) for (const [x, y] of all) sum += part * noise(x + 1000, y + 1000, size / 2 ** octave, this.seed * 31 + salt * 7 + octave)
      for (const q of all) field[this.index(q)] = sum * scale
      field[k] = sum * scale
    }
    this.fields.set(key, field)
    return field
  }

  /** All corners up to `reach` from a line and from its copies, each once, with the nearest of them. A line of one point is a disc. */
  nearLine(line: readonly Point[], reach: number, visit: Visit): void {
    const { near, by, width } = this, middle = this.size / 2 + this.border, touched: number[] = []
    for (const turn of this.turns) {
      const points = line.map(p => turned(turn, p))
      let before = 0
      for (let s = 0; s < Math.max(1, points.length - 1); s++) {
        const [px, py] = points[s]!, [qx, qy] = points[Math.min(s + 1, points.length - 1)]!
        const dx = qx - px, dy = qy - py, length = Math.hypot(dx, dy)
        const left = Math.max(0, Math.ceil(Math.min(px, qx) - reach + middle)), right = Math.min(width - 1, Math.floor(Math.max(px, qx) + reach + middle))
        const low = Math.max(0, Math.ceil(Math.min(py, qy) - reach + middle)), high = Math.min(width - 1, Math.floor(Math.max(py, qy) + reach + middle))
        for (let j = low; j <= high; j++) {
          for (let i = left; i <= right; i++) {
            const x = i - middle - px, y = j - middle - py
            const t = length ? Math.min(1, Math.max(0, (x * dx + y * dy) / (length * length))) : 0
            const d = Math.hypot(x - t * dx, y - t * dy), k = j * width + i
            if (d > reach || d >= near[k]!) continue
            if (near[k] === Infinity) touched.push(k)
            near[k] = d
            by[k] = before + t * length
          }
        }
        before += length
      }
    }
    for (const k of touched) {
      const d = near[k]!
      near[k] = Infinity
      visit(k, d, by[k]!)
    }
  }

  /** All corners inside an outline and up to `reach` outside of it, and the same for its copies. */
  nearArea(outline: readonly Point[], reach: number, visit: Visit): void {
    const xs = outline.map(p => p[0]), ys = outline.map(p => p[1])
    const wide = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 + 1
    const copies = this.turns.map(turn => outline.map(p => turned(turn, p)))
    this.nearLine([...outline, outline[0]!], Math.max(reach, wide), (k, d, by) => {
      const p = this.point(k)
      if (copies.some(copy => isInside(copy, p))) visit(k, -d, by)
      else if (d <= reach) visit(k, d, by)
    })
  }

  /** Makes the ground softer where `isSoft` allows it. */
  soften(times: number, isSoft: (k: number) => boolean): void {
    const { heights, width } = this
    for (let time = 0; time < times; time++) {
      const old = heights.slice()
      for (let j = 1; j < width - 1; j++) {
        for (let i = 1; i < width - 1; i++) {
          const k = j * width + i
          if (isSoft(k)) heights[k] = (4 * old[k]! + old[k - 1]! + old[k + 1]! + old[k - width]! + old[k + width]!) / 8
        }
      }
    }
  }

  /** The heights as the file has them, whole numbers from 0 to 255. */
  bytes(): Uint8Array {
    return Uint8Array.from(this.heights, height => Math.min(255, Math.max(0, Math.round(height))))
  }
}
