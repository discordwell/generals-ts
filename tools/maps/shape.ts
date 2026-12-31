// Points, turning and mirroring, chance and noise for the program that makes maps. All lengths are cells, counted from the middle of the map: x to the east, y to the north.

export type Point = readonly [x: number, y: number]

/** x becomes a x + b y, y becomes c x + d y. */
export type Turn = readonly [a: number, b: number, c: number, d: number]

const I: Turn = [1, 0, 0, 1], R90: Turn = [0, -1, 1, 0], R180: Turn = [-1, 0, 0, -1], R270: Turn = [0, 1, -1, 0]
const X: Turn = [-1, 0, 0, 1], Y: Turn = [1, 0, 0, -1], D1: Turn = [0, 1, 1, 0], D2: Turn = [0, -1, -1, 0]

/** What a map looks like the same after. Everything that a plan puts on it comes as often as there are turns. */
export const SYMMETRIES = {
  none: [I],
  turn2: [I, R180],
  turn4: [I, R90, R180, R270],
  mirror2: [I, X],
  mirror4: [I, X, R180, Y],
  mirror8: [I, R90, R180, R270, X, Y, D1, D2],
} as const satisfies Record<string, readonly Turn[]>
export type Symmetry = keyof typeof SYMMETRIES

export const turned = ([a, b, c, d]: Turn, [x, y]: Point): Point => [a * x + b * y, c * x + d * y]
/** The way something looks after a turn. Angles are as the game has them: 0 to the east, against the clock. */
export const turnedAngle = (turn: Turn, angle: number): number => {
  const [x, y] = turned(turn, [Math.cos(angle), Math.sin(angle)])
  return Math.atan2(y, x)
}

/**
 * The side of a base on which its first supplies lie, the same by the compass for every base of a map, but for a little where its front is. All buildings of the game stand at the same angle to the camera, and computer players
 * look for a free place from the south-west on. So their trucks have another way when the supplies lie on another side, and bases that are only turned would earn 5 % more or less. All are angles.
 */
export function supplySide(front: number, side = -Math.PI / 4): number {
  const away = (angle: number): number => Math.abs(Math.atan2(Math.sin(angle - front), Math.cos(angle - front)))
  return [0, 0.2, -0.2, 0.4, -0.4].map(by => side + by).find(angle => away(angle) > 0.3)!
}

export const distance = (p: Point, q: Point): number => Math.hypot(p[0] - q[0], p[1] - q[1])
export const angleTo = (p: Point, q: Point): number => Math.atan2(q[1] - p[1], q[0] - p[0])
export const ahead = (p: Point, angle: number, by: number, left = 0): Point =>
  [p[0] + Math.cos(angle) * by - Math.sin(angle) * left, p[1] + Math.sin(angle) * by + Math.cos(angle) * left]
export const between = (p: Point, q: Point, t: number): Point => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
export const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value))
/** 0 up to `from`, 1 from `to` on, and soft at both ends. `from` may be the larger one. */
export const smooth = (from: number, to: number, value: number): number => {
  const t = clamp((value - from) / (to - from), 0, 1)
  return t * t * (3 - 2 * t)
}

/** A soft line through the points, with a new one each `step` cells. */
export function curve(points: readonly Point[], step = 4, isClosed = false): Point[] {
  const n = points.length
  if (n < 3) return n < 2 ? [...points] : pieces(points[0]!, points[1]!, step)
  const at = (i: number): Point => isClosed ? points[(i + n) % n]! : points[clamp(i, 0, n - 1)]!
  const line: Point[] = []
  for (let i = 0; i < (isClosed ? n : n - 1); i++) {
    const [p, q, r, s] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    const parts = Math.max(1, Math.round(distance(q, r) / step))
    for (let j = 0; j < parts; j++) {
      const t = j / parts
      const f = (k: 0 | 1): number => 0.5 * (2 * q[k] + (r[k] - p[k]) * t + (2 * p[k] - 5 * q[k] + 4 * r[k] - s[k]) * t * t + (3 * q[k] - p[k] - 3 * r[k] + s[k]) * t * t * t)
      line.push([f(0), f(1)])
    }
  }
  if (!isClosed) line.push(points[n - 1]!)
  return line
}

/** A straight line in pieces of about `step` cells. */
export function pieces(p: Point, q: Point, step = 4): Point[] {
  const parts = Math.max(1, Math.round(distance(p, q) / step))
  return Array.from({ length: parts + 1 }, (_, i) => between(p, q, i / parts))
}

/** How long a line is up to each of its points. */
export function lengths(line: readonly Point[]): number[] {
  let sum = 0
  return line.map((p, i) => (sum += i ? distance(line[i - 1]!, p) : 0))
}

/** The point after so many cells of a line, and the way it leads there. */
export function along(line: readonly Point[], by: number): { at: Point; angle: number } {
  let left = by
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1]!, line[i]!]
    const length = distance(p, q)
    if (left <= length || i === line.length - 1) return { at: between(p, q, length ? left / length : 0), angle: angleTo(p, q) }
    left -= length
  }
  return { at: line[0]!, angle: 0 }
}

export function isInside(outline: readonly Point[], [x, y]: Point): boolean {
  let inside = false
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [[px, py], [qx, qy]] = [outline[i]!, outline[j]!]
    if (py > y !== qy > y && x < ((qx - px) * (y - py)) / (qy - py) + px) inside = !inside
  }
  return inside
}

/** Numbers from 0 to 1, always the same after the same seed (mulberry32). */
export class Chance {
  private declare state: number
  constructor(seed: number) { this.state = seed >>> 0 }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0
    let t = this.state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  from(low: number, high: number): number { return low + this.next() * (high - low) }
  one<T>(list: readonly T[]): T { return list[Math.floor(this.next() * list.length)]! }
}

function corner(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iy, 0x165667b1) ^ Math.imul(seed, 0x9e3779b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296 * 2 - 1
}

/** Soft hills and dales between -1 and 1, one of them in about `size` cells. */
export function noise(x: number, y: number, size: number, seed: number): number {
  const fx = x / size, fy = y / size, ix = Math.floor(fx), iy = Math.floor(fy)
  const u = smooth(0, 1, fx - ix), v = smooth(0, 1, fy - iy)
  const low = corner(ix, iy, seed) * (1 - u) + corner(ix + 1, iy, seed) * u
  const high = corner(ix, iy + 1, seed) * (1 - u) + corner(ix + 1, iy + 1, seed) * u
  return low * (1 - v) + high * v
}
