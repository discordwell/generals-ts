// The ground of a map. A plan says where one can go: basins, ways, terraces, each with its height. What lies between them rises as mountains, table lands or woods,
// so it is always clear where somebody can go and where not. Then water cuts in, wind and rain wear the slopes, and roads are laid.

import { between, clamp, type Dice, type Line, type Noise, type Place, pieces, soft } from './shape.ts'

export const CELL = 10
/** The heights of the file are whole numbers, each so high. */
export const STEP = 0.625
export const TOP = 255 * STEP

export interface Floor {
  /** What is flat: a place with its radius, or a line with its width. */
  line: Line
  width: number | ((way: number) => number)
  /** One height, or how high it is after so much of the way. */
  level: number | ((way: number) => number)
  /** Over how much this height goes over into that of its neighbours. */
  blend?: number
  /** How much this one counts against its neighbours. */
  firm?: number
  /** Only sets heights, opens nothing. */
  isShut?: boolean
}

/** Heights at places along a way, in between evenly: levels([0, 20], [600, 45]) */
export const levels = (...steps: [way: number, level: number][]) => (way: number): number => {
  if (way <= steps[0]![0]) return steps[0]![1]
  for (let i = 1; i < steps.length; i++) {
    const [a, la] = steps[i - 1]!, [b, lb] = steps[i]!
    if (way <= b) return la + (lb - la) * soft(a, b, way)
  }
  return steps.at(-1)![1]
}

export type Rise = (x: number, y: number, far: number, foot: number) => number

export class Land {
  readonly across: number
  readonly up: number
  readonly height: Float32Array
  /** How far it is to where one can go, 0 there. */
  far: Float32Array
  /** How far it is from there to the next slope, 0 on slopes. */
  room: Float32Array
  /** The height of the water over each place, or -1. */
  readonly water: Float32Array
  /** How far it is to the water, less than 0 inside. */
  readonly shore: Float32Array
  /** How far it is to the middle of the next road, within its reach. */
  readonly road: Float32Array
  private readonly open: Float32Array
  private readonly level: Float32Array
  private readonly weight: Float32Array
  private readonly nearest: Float32Array
  private readonly way: Float32Array

  /** So many cells. The corners of the cells have the heights. */
  constructor(across: number, up: number) {
    this.across = across + 1
    this.up = up + 1
    const n = this.across * this.up
    this.height = new Float32Array(n)
    this.far = new Float32Array(n)
    this.room = new Float32Array(n)
    this.water = new Float32Array(n).fill(-1)
    this.shore = new Float32Array(n).fill(1e6)
    this.road = new Float32Array(n).fill(1e6)
    this.open = new Float32Array(n).fill(-1e6)
    this.level = new Float32Array(n)
    this.weight = new Float32Array(n)
    this.nearest = new Float32Array(n).fill(1e9)
    this.way = new Float32Array(n)
  }

  index(x: number, y: number): number {
    return clamp(Math.round(y / CELL), 0, this.up - 1) * this.across + clamp(Math.round(x / CELL), 0, this.across - 1)
  }

  /** The height at a place between the corners. */
  at(x: number, y: number, field: Float32Array = this.height): number {
    const fx = clamp(x / CELL, 0, this.across - 1.001), fy = clamp(y / CELL, 0, this.up - 1.001), i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, k = j * this.across + i
    return (field[k]! * (1 - u) + field[k + 1]! * u) * (1 - v) + (field[k + this.across]! * (1 - u) + field[k + this.across + 1]! * u) * v
  }

  /** Calls `touch` once for each corner within `reach` of a line, with how far it is and after how much of the way. */
  brush(line: Line, reach: number, touch: (i: number, far: number, way: number, x: number, y: number) => void): void {
    const { nearest, way, across, up } = this
    const touched: number[] = []
    let before = 0
    for (let k = 0; k < Math.max(1, line.length - 1); k++) {
      const [ax, ay] = line[k]!, [bx, by] = line[k + 1] ?? line[k]!
      const dx = bx - ax, dy = by - ay, length = Math.hypot(dx, dy), square = length * length || 1
      const left = Math.max(0, Math.ceil((Math.min(ax, bx) - reach) / CELL)), right = Math.min(across - 1, Math.floor((Math.max(ax, bx) + reach) / CELL))
      const low = Math.max(0, Math.ceil((Math.min(ay, by) - reach) / CELL)), high = Math.min(up - 1, Math.floor((Math.max(ay, by) + reach) / CELL))
      for (let j = low; j <= high; j++) {
        for (let i = left; i <= right; i++) {
          const px = i * CELL - ax, py = j * CELL - ay, t = clamp((px * dx + py * dy) / square)
          const far = Math.hypot(px - dx * t, py - dy * t)
          if (far > reach) continue
          const at = j * across + i
          if (nearest[at] === 1e9) touched.push(at)
          if (far < nearest[at]!) {
            nearest[at] = far
            way[at] = before + t * length
          }
        }
      }
      before += length
    }
    for (const at of touched) {
      const far = nearest[at]!
      nearest[at] = 1e9
      touch(at, far, way[at]!, (at % across) * CELL, Math.floor(at / across) * CELL)
    }
  }

  floor({ line, width, level, blend = 60, firm = 1, isShut = false }: Floor): void {
    let widest = typeof width === 'number' ? width : 0
    if (typeof width !== 'number') {
      let length = 0
      for (let k = 1; k < line.length; k++) length += between(line[k - 1]!, line[k]!)
      for (let k = 0; k <= 50; k++) widest = Math.max(widest, width((length * k) / 50))
    }
    this.brush(line, widest / 2 + 2 * blend, (at, far, way) => {
      const inside = (typeof width === 'number' ? width : width(way)) / 2 - far
      if (!isShut && inside > this.open[at]!) this.open[at] = inside
      const share = firm * soft(-2 * blend, blend * 0.5, inside)
      if (share <= 0) return
      this.level[at] = this.level[at]! + share * (typeof level === 'number' ? level : level(way))
      this.weight[at] = this.weight[at]! + share
    })
  }

  basin(place: Place, radius: number, level: number, more: Partial<Floor> = {}): void {
    this.floor({ line: [place], width: 2 * radius, level, blend: 80, firm: 4, ...more })
  }

  /** Open wherever `inside`, the distance to its edge, is more than 0. */
  field(inside: Noise, level: Noise, { blend = 60, firm = 1 }: { blend?: number; firm?: number } = {}): void {
    for (let j = 0, at = 0; j < this.up; j++) {
      for (let i = 0; i < this.across; i++, at++) {
        const x = i * CELL, y = j * CELL, in_ = inside(x, y)
        if (in_ < -2 * blend) continue
        this.open[at] = Math.max(this.open[at]!, in_)
        const share = firm * soft(-2 * blend, blend * 0.5, in_)
        this.level[at] = this.level[at]! + share * level(x, y)
        this.weight[at] = this.weight[at]! + share
      }
    }
  }

  /** A ridge through what was open until now. Ways that come later go through it. */
  ridge(line: Line, width: number | ((way: number) => number)): void {
    const wide = typeof width === 'number' ? () => width : width
    this.brush(line, Math.max(...Array.from({ length: 200 }, (_, k) => wide(k * 50))) / 2 + 200, (at, far, way) => { this.open[at] = Math.min(this.open[at]!, far - wide(way) / 2) })
  }

  /** Makes the heights: flat where one can go, and what `rise` says elsewhere. `edge` moves the line between both, so that it is not drawn with a ruler. */
  raise(edge: Noise, rise: Rise): void {
    const { across, up, open, level, weight, height } = this, n = across * up
    const isOpen = new Uint8Array(n)
    for (let at = 0; at < n; at++) if (open[at]! > -1e5 && open[at]! + edge((at % across) * CELL, Math.floor(at / across) * CELL) > 0 && weight[at]! > 0) isOpen[at] = 1
    const { far, from } = distances(isOpen, across, up)
    this.far = far
    const foot = new Float32Array(n)
    for (let at = 0; at < n; at++) foot[at] = level[from[at]!]! / (weight[from[at]!]! || 1)
    blur(foot, across, up, 2, at => far[at]! > 0)
    for (let at = 0; at < n; at++) height[at] = far[at] === 0 ? level[at]! / weight[at]! : rise((at % across) * CELL, Math.floor(at / across) * CELL, far[at]!, foot[at]!)
    const isShut = isOpen.map(is => 1 - is)
    this.room = distances(isShut, across, up).far
  }

  /** Small waves of the open ground, less near slopes and where `calm` says so. */
  ripple(wave: Noise, calm: (at: number) => number = () => 1): void {
    const { across, height, far } = this
    for (let at = 0; at < height.length; at++) if (far[at] === 0) height[at] = height[at]! + wave((at % across) * CELL, Math.floor(at / across) * CELL) * calm(at)
  }

  /** Rain: drops run down, take ground along where they are fast and leave it where they are slow. Only on slopes, so nothing that costs or gives something changes. */
  wear(dice: Dice, drops: number, where: (at: number) => boolean, strength = 0.35): void {
    const { across, up, height } = this
    const places: number[] = []
    for (let at = 0; at < height.length; at++) if (where(at)) places.push(at)
    if (places.length === 0) return
    for (let k = 0; k < drops; k++) {
      const begin = places[Math.floor(dice.next() * places.length)]!
      let x = (begin % across) + dice.next() - 0.5, y = Math.floor(begin / across) + dice.next() - 0.5
      let dx = 0, dy = 0, speed = 1, water = 1, carried = 0
      for (let step = 0; step < 48; step++) {
        const i = Math.floor(x), j = Math.floor(y)
        if (i < 1 || j < 1 || i >= across - 2 || j >= up - 2) break
        const at = j * across + i, u = x - i, v = y - j
        if (!where(at)) break
        const a = height[at]!, b = height[at + 1]!, c = height[at + across]!, d = height[at + across + 1]!
        const gx = (b - a) * (1 - v) + (d - c) * v, gy = (c - a) * (1 - u) + (d - b) * u
        dx = dx * 0.3 - gx * 0.7
        dy = dy * 0.3 - gy * 0.7
        const length = Math.hypot(dx, dy)
        if (length < 1e-4) break
        dx /= length
        dy /= length
        const now = a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v
        x += dx
        y += dy
        const ni = Math.floor(x), nj = Math.floor(y)
        if (ni < 1 || nj < 1 || ni >= across - 2 || nj >= up - 2) break
        const nu = x - ni, nv = y - nj, nat = nj * across + ni
        const then = height[nat]! * (1 - nu) * (1 - nv) + height[nat + 1]! * nu * (1 - nv) + height[nat + across]! * (1 - nu) * nv + height[nat + across + 1]! * nu * nv
        const fall = then - now
        const room = Math.max(-fall, 0.05) * speed * water * 3
        const give = fall > 0 ? Math.min(fall, carried) : carried > room ? (carried - room) * 0.3 : -Math.min((room - carried) * strength, -fall)
        carried -= give
        height[at] = height[at]! + give * (1 - u) * (1 - v)
        height[at + 1] = height[at + 1]! + give * u * (1 - v)
        height[at + across] = height[at + across]! + give * (1 - u) * v
        height[at + across + 1] = height[at + across + 1]! + give * u * v
        speed = Math.sqrt(Math.max(0.01, speed * speed - fall * 0.5))
        water *= 0.97
      }
    }
  }

  /** A river or a lake: water at one height between banks. `inside` says how far a place is from the shore, and less than 0 is dry. */
  flood(line: Line, width: number | ((way: number) => number), level: number, { deep = 14, bank = 45, beach = 5, edge = () => 0 }: { deep?: number; bank?: number; beach?: number; edge?: Noise } = {}): void {
    const widest = typeof width === 'number' ? width : Math.max(...Array.from({ length: 400 }, (_, k) => width(k * 40)))
    this.brush(line, widest / 2 + bank + 60, (at, far, way, x, y) => this.wet(at, far - (typeof width === 'number' ? width : width(way)) / 2 + edge(x, y), level, deep, bank, beach))
  }

  /** The same for each corner, where a plan knows how far the shore is. */
  sea(shore: Noise, level: number, { deep = 20, bank = 70, beach = 4 }: { deep?: number; bank?: number; beach?: number } = {}): void {
    for (let at = 0; at < this.height.length; at++) {
      const far = shore((at % this.across) * CELL, Math.floor(at / this.across) * CELL)
      if (far < bank) this.wet(at, far, level, deep, bank, beach)
    }
  }

  /** A bar of gravel through water, dry enough for wheels. */
  ford(line: Line, width: number, level: number): void {
    this.brush(line, width / 2 + 60, (at, far) => {
      if (this.water[at]! < 0) return
      const high = level + 2.5 - 9 * soft(width / 2 - 20, width / 2 + 50, far)
      this.height[at] = Math.max(this.height[at]!, high)
      if (this.height[at]! > level + 1) {
        this.water[at] = -1
        this.shore[at] = 4
      }
    })
  }

  wet(at: number, far: number, level: number, deep: number, bank: number, beach: number): void {
    if (far < this.shore[at]!) this.shore[at] = far
    if (far <= 0) {
      this.water[at] = Math.max(this.water[at]!, level)
      this.height[at] = Math.min(this.height[at]!, level - deep * soft(0, 60, -far) - 0.7)
    } else if (far < bank) {
      const dry = level + beach * Math.min(1, far / 12)
      this.height[at] = Math.min(this.height[at]!, dry + Math.max(0, this.height[at]! - dry) * soft(8, bank, far))
    }
  }

  /** Lays a road: even across, and never steeper along than one can drive. `ends`: heights that it has to have there, such as those of a bridge. */
  pave(line: Line, width: number, { steep = 0.3, side = 50, ends = [null, null] }: { steep?: number; side?: number; ends?: [number | null, number | null] } = {}): void {
    const each = 20
    const all = pieces(line, each)
    const heights = all.map(([x, y]) => this.at(x, y)), last = heights.length - 1
    for (let pass = 0; pass < 12; pass++) for (let k = 1; k < last; k++) heights[k] = (heights[k - 1]! + 2 * heights[k]! + heights[k + 1]!) / 4
    for (let k = 0; k <= last; k++) for (const [end, away] of [[ends[0], k], [ends[1], last - k]] as const) if (end !== null) heights[k] = clamp(heights[k]!, end - steep * each * away, end + steep * each * away)
    for (let k = 1; k <= last; k++) heights[k] = clamp(heights[k]!, heights[k - 1]! - steep * each, heights[k - 1]! + steep * each)
    for (let k = last - 1; k >= 0; k--) heights[k] = clamp(heights[k]!, heights[k + 1]! - steep * each, heights[k + 1]! + steep * each)
    const starts = [0]
    for (let k = 1; k < all.length; k++) starts.push(starts[k - 1]! + between(all[k - 1]!, all[k]!))
    const total = starts.at(-1)! || 1
    this.brush(all, width / 2 + side, (at, far, way) => {
      if (far < this.road[at]!) this.road[at] = far
      let k = Math.min(last - 1, Math.floor((way / total) * last))
      while (k > 0 && starts[k]! > way) k--
      while (k < last - 1 && starts[k + 1]! < way) k++
      const even = last === 0 ? heights[0]! : heights[k]! + (heights[k + 1]! - heights[k]!) * clamp((way - starts[k]!) / (starts[k + 1]! - starts[k]! || 1))
      const share = 1 - soft(width / 2 + 5, width / 2 + side, far)
      if (this.water[at]! >= 0) {
        // The bank under the end of a bridge.
        if (far < width / 2 + 12 && (way < 1 || way > total - 1) && this.shore[at]! > -25) this.height[at] = Math.max(this.height[at]!, even - 2 * Math.max(0, far - width / 2))
        return
      }
      this.height[at] = even * share + this.height[at]! * (1 - share)
    })
  }

  /** The ground around a place becomes flat, and goes over softly into what is around it. */
  flat(place: Place, radius: number, side = 40, level = this.at(...place)): void {
    this.brush([place], radius + side, (at, far) => {
      if (this.water[at]! < 0) this.height[at] = level + (this.height[at]! - level) * soft(radius, radius + side, far)
    })
  }

  /** How steep it is: 1 is as much up as along. */
  slope(at: number): number {
    const { across, up, height } = this, i = at % across, j = Math.floor(at / across)
    if (i === 0 || j === 0 || i === across - 1 || j === up - 1) return 0
    return Math.hypot(height[at + 1]! - height[at - 1]!, height[at + across]! - height[at - across]!) / (2 * CELL)
  }

  /** Whole numbers for the file. */
  bytes(): Uint8Array { return Uint8Array.from(this.height, h => clamp(Math.round(h / STEP), 0, 255)) }
}

/** For each corner how far the next one is that is set, and which. */
export function distances(isSet: Uint8Array, across: number, up: number): { far: Float32Array; from: Int32Array } {
  const n = across * up, dx = new Int16Array(n).fill(16000), dy = new Int16Array(n).fill(16000), far = new Float32Array(n), from = new Int32Array(n)
  for (let at = 0; at < n; at++) if (isSet[at]) dx[at] = dy[at] = 0
  const look = (at: number, other: number, ox: number, oy: number): void => {
    const x = dx[other]! + ox, y = dy[other]! + oy
    if (x * x + y * y < dx[at]! * dx[at]! + dy[at]! * dy[at]!) {
      dx[at] = x
      dy[at] = y
    }
  }
  for (let j = 0; j < up; j++) {
    for (let i = 0; i < across; i++) {
      const at = j * across + i
      if (i > 0) look(at, at - 1, -1, 0)
      if (j > 0) look(at, at - across, 0, -1)
      if (i > 0 && j > 0) look(at, at - across - 1, -1, -1)
      if (i < across - 1 && j > 0) look(at, at - across + 1, 1, -1)
    }
    for (let i = across - 2; i >= 0; i--) look(j * across + i, j * across + i + 1, 1, 0)
  }
  for (let j = up - 1; j >= 0; j--) {
    for (let i = across - 1; i >= 0; i--) {
      const at = j * across + i
      if (i < across - 1) look(at, at + 1, 1, 0)
      if (j < up - 1) look(at, at + across, 0, 1)
      if (i < across - 1 && j < up - 1) look(at, at + across + 1, 1, 1)
      if (i > 0 && j < up - 1) look(at, at + across - 1, -1, 1)
    }
    for (let i = 1; i < across; i++) look(j * across + i, j * across + i - 1, -1, 0)
  }
  for (let at = 0; at < n; at++) {
    far[at] = Math.min(1e6, CELL * Math.hypot(dx[at]!, dy[at]!))
    const i = clamp((at % across) + dx[at]!, 0, across - 1), j = clamp(Math.floor(at / across) + dy[at]!, 0, up - 1)
    from[at] = j * across + i
  }
  return { far, from }
}

/** Each number becomes the middle of those around it, `size` cells to each side, where `where` holds. */
export function blur(field: Float32Array, across: number, up: number, size: number, where: (at: number) => boolean = () => true): void {
  const line = new Float32Array(Math.max(across, up))
  const pass = (begin: number, step: number, count: number): void => {
    let sum = 0
    const value = (k: number): number => field[begin + clamp(k, 0, count - 1) * step]!
    for (let k = -size; k <= size; k++) sum += value(k)
    for (let k = 0; k < count; k++) {
      line[k] = sum / (2 * size + 1)
      sum += value(k + size + 1) - value(k - size)
    }
    for (let k = 0; k < count; k++) if (where(begin + k * step)) field[begin + k * step] = line[k]!
  }
  for (let round = 0; round < 2; round++) {
    for (let j = 0; j < up; j++) pass(j * across, 1, across)
    for (let i = 0; i < across; i++) pass(i, across, up)
  }
}
