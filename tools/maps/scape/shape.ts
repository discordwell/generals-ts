// Lines, turns and chance: what the plans of maps are written with. A place is in units of the world, ten for a cell of the ground, x to the right and y up as the game has it.

export type Place = readonly [x: number, y: number]
export type Line = readonly Place[]

const TURN = Math.PI / 180
/** A place by its distance and its direction from the middle, in degrees: 0 is right, 90 is up. */
export const polar = (distance: number, degrees: number): Place => [distance * Math.cos(degrees * TURN), distance * Math.sin(degrees * TURN)]
export const between = (a: Place, b: Place): number => Math.hypot(a[0] - b[0], a[1] - b[1])
export const mix = (a: Place, b: Place, part: number): Place => [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part]
export const clamp = (x: number, low = 0, high = 1): number => (x < low ? low : x > high ? high : x)
/** 0 below a, 1 above b, soft in between. */
export const soft = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export const turn = (degrees: number, isMirrored = false) => {
  const c = Math.cos(degrees * TURN), s = Math.sin(degrees * TURN)
  return ([x, y]: Place): Place => {
    const v = isMirrored ? -y : y
    return [x * c - v * s, x * s + v * c]
  }
}

/** A curve through all points, with a point about every `step`. */
export function curve(points: Line, step = 40, isClosed = false): Place[] {
  const n = points.length
  if (n < 2) return [...points]
  const at = (i: number): Place => (isClosed ? points[((i % n) + n) % n]! : points[clamp(i, 0, n - 1)]!)
  const out: Place[] = []
  for (let i = 0; i < (isClosed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    const pieces = Math.max(1, Math.round(between(b, c) / step))
    for (let k = 0; k < pieces; k++) {
      const t = k / pieces, t2 = t * t, t3 = t2 * t
      const of = (q: 0 | 1): number => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)
      out.push([of(0), of(1)])
    }
  }
  out.push(isClosed ? out[0]! : points[n - 1]!)
  return out
}

export function lengthOf(line: Line): number {
  let sum = 0
  for (let i = 1; i < line.length; i++) sum += between(line[i - 1]!, line[i]!)
  return sum
}

/** The same line with a point about every `step`. */
export function pieces(line: Line, step: number): Place[] {
  const all: Place[] = []
  for (let k = 1; k < line.length; k++) {
    const a = line[k - 1]!, b = line[k]!, count = Math.max(1, Math.round(between(a, b) / step))
    for (let i = 0; i < count; i++) all.push(mix(a, b, i / count))
  }
  all.push(line.at(-1)!)
  return all
}

/** The same line with as few points as it needs to stay within `off` of what it was, and none nearer to each other than `apart`. Those at `nodes` stay in any case. */
export function simple(line: Line, off = 5, apart = 90, nodes: readonly number[] = []): Place[] {
  const keep = new Set([0, line.length - 1]), isNode = new Set([0, line.length - 1, ...nodes])
  const split = (a: number, b: number): void => {
    const p = line[a]!, q = line[b]!, long = between(p, q) || 1
    let worst = 0, at = -1
    for (let k = a + 1; k < b; k++) {
      const [x, y] = line[k]!, t = clamp(((x - p[0]) * (q[0] - p[0]) + (y - p[1]) * (q[1] - p[1])) / (long * long)), away = between([x, y], mix(p, q, t))
      if (away > worst) [worst, at] = [away, k]
    }
    if (worst <= off) return
    keep.add(at)
    split(a, at)
    split(at, b)
  }
  const ends = [...isNode].sort((a, b) => a - b)
  for (let k = 1; k < ends.length; k++) split(ends[k - 1]!, ends[k]!)
  for (const k of nodes) keep.add(k)
  const out: Place[] = []
  for (const k of [...keep].sort((a, b) => a - b)) {
    const p = line[k]!, next = ends.find(end => end > k)
    if (isNode.has(k) || (between(p, out.at(-1)!) >= apart && between(p, line[next!]!) >= apart)) out.push(p)
  }
  return out
}

/** The nearest place of a line, how far it is and after which of its points. */
export function nearest(line: Line, place: Place): { place: Place; far: number; after: number } {
  let best = { place: line[0]!, far: Infinity, after: 0 }
  for (let k = 1; k < line.length; k++) {
    const a = line[k - 1]!, b = line[k]!, square = between(a, b) ** 2 || 1
    const p = mix(a, b, clamp(((place[0] - a[0]) * (b[0] - a[0]) + (place[1] - a[1]) * (b[1] - a[1])) / square)), far = between(p, place)
    if (far < best.far) best = { place: p, far, after: k - 1 }
  }
  return best
}

/** The place after so much of the way, and the direction there. */
export function along(line: Line, distance: number): { place: Place; angle: number } {
  let left = Math.max(0, distance)
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!, b = line[i]!, d = between(a, b)
    if (left <= d || i === line.length - 1) return { place: mix(a, b, d === 0 ? 0 : Math.min(1, left / d)), angle: Math.atan2(b[1] - a[1], b[0] - a[0]) }
    left -= d
  }
  return { place: line[0]!, angle: 0 }
}

/** The same line further left, or right where `by` is less than 0. */
export function beside(line: Line, by: number | ((part: number) => number)): Place[] {
  return line.map((p, i) => {
    const a = line[Math.max(0, i - 1)]!, b = line[Math.min(line.length - 1, i + 1)]!, d = between(a, b) || 1
    const far = typeof by === 'number' ? by : by(i / (line.length - 1))
    return [p[0] - ((b[1] - a[1]) / d) * far, p[1] + ((b[0] - a[0]) / d) * far]
  })
}

export function isInside(area: Line, [x, y]: Place): boolean {
  let inside = false
  for (let i = 0, j = area.length - 1; i < area.length; j = i++) {
    const [ax, ay] = area[i]!, [bx, by] = area[j]!
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
  }
  return inside
}

/** Numbers by chance, the same ones for the same seed. */
export class Dice {
  private state: number
  constructor(seed: number) { this.state = (seed * 2654435761) >>> 0 }
  /** 0 to 1 */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0
    let t = this.state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  from(low: number, high: number): number { return low + (high - low) * this.next() }
  isTrue(part: number): boolean { return this.next() < part }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.next() * list.length)]! }
}

export type Noise = (x: number, y: number) => number

/** Soft hills between -1 and 1, one about every `size`. */
export function noise(seed: number, size: number): Noise {
  const hash = (x: number, y: number): number => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177)
    h = Math.imul(h ^ (h >>> 13), 1103515245)
    return (h ^ (h >>> 16)) >>> 0
  }
  const slope = (x: number, y: number, dx: number, dy: number): number => {
    const a = (hash(x, y) & 1023) * (Math.PI / 512)
    return Math.cos(a) * dx + Math.sin(a) * dy
  }
  return (px, py) => {
    const fx = px / size, fy = py / size, x = Math.floor(fx), y = Math.floor(fy), dx = fx - x, dy = fy - y
    const u = dx * dx * dx * (dx * (dx * 6 - 15) + 10), v = dy * dy * dy * (dy * (dy * 6 - 15) + 10)
    const a = slope(x, y, dx, dy), b = slope(x + 1, y, dx - 1, dy), c = slope(x, y + 1, dx, dy - 1), d = slope(x + 1, y + 1, dx - 1, dy - 1)
    return 1.5 * (a + u * (b - a) + v * (c - a + u * (a - b - c + d)))
  }
}

/** Several noises over each other, each half as large and half as strong as the one before. */
export function layers(seed: number, size: number, count: number): Noise {
  const all = Array.from({ length: count }, (_, i) => noise(seed + i * 101, size / 2 ** i))
  const total = 2 - 2 ** (1 - count)
  return (x, y) => all.reduce((sum, f, i) => sum + f(x, y) / 2 ** i, 0) / total
}

/** Sharp crests, 0 to 1. */
export function crests(seed: number, size: number, count: number): Noise {
  const all = Array.from({ length: count }, (_, i) => noise(seed + i * 131, size / 2 ** i))
  return (x, y) => {
    let sum = 0, weight = 1, total = 0, last = 1
    for (const f of all) {
      const crest = (1 - Math.min(1, Math.abs(f(x, y)) * 1.6)) ** 2
      sum += crest * weight * last
      total += weight
      last = 0.35 + 0.65 * crest
      weight *= 0.5
    }
    return sum / total
  }
}
