// What a plan builds a map with. Each part comes once for each turn of the map's symmetry. Lengths are cells from the middle of the map, heights are steps of a sixteenth of a cell, and angles are the
// game's: 0 to the east, against the clock. The order of the calls counts: the ground first, then water, then starts, roads and towns, and woods at the end.

import { Land } from './land.ts'
import type { House, Look, Role } from './looks.ts'
import type { MapArea, MapFile, MapThing, Value } from './mapfile.ts'
import { Chance, type Point, SYMMETRIES, type Symmetry, type Turn, ahead, along, angleTo, between, clamp, curve, distance, lengths, pieces, smooth, supplySide, turned, turnedAngle } from './shape.ts'

/** The game's units in a cell. */
export const CELL = 10

const FLAG_ROAD_POINT1 = 2, FLAG_ROAD_POINT2 = 4, FLAG_ROAD_CORNER_ANGLED = 8, FLAG_BRIDGE_POINT1 = 16, FLAG_BRIDGE_POINT2 = 32, FLAG_ROAD_JOIN = 128

export interface MapPlan {
  name: string
  players: number
  /** False: no computer player will find his way here, and none of the areas that he would ask for lies over those of the map's own events. */
  hasComputers?: boolean
  /** Cells in a row of the part that is played on. An even number. */
  size: number
  seed: number
  symmetry: Symmetry
  look: Look
  /** Height of the plain and of the water. */
  ground?: number
  water?: number
  teams?: NonNullable<MapFile['teams']>
  build(map: Maker): void
}

interface Start { number: number; at: Point; front: Point }

/** What a corner is needed for, so that no tree grows there. */
const Taken = { Way: 1, House: 2, Base: 4, Wet: 8 } as const

/** How far the ground beside a flat place may be above or below it: soft for three cells, then a wall. */
const slack = (over: number): number => 5 * Math.min(over, 3) + 28 * Math.max(0, over - 3)

export class Maker {
  declare readonly plan: MapPlan
  declare readonly land: Land
  declare readonly turns: readonly Turn[]
  declare readonly chance: Chance
  declare readonly water: number
  /** The ground without the mountains on it. */
  declare readonly floor: Float32Array
  declare readonly taken: Uint8Array
  /** A texture that a plan has put somewhere, by its role. */
  readonly painted = new Map<number, Role>()
  readonly things: MapThing[] = []
  readonly trees: MapThing[] = []
  readonly areas: MapArea[] = []
  readonly starts: Start[] = []
  /** Places where somebody goes though no way leads there from a start (MapFile.apart) */
  readonly apart: Point[] = []
  hasWater = false

  constructor(plan: MapPlan) {
    this.plan = plan
    this.turns = SYMMETRIES[plan.symmetry]
    this.land = new Land(plan.size, 60, this.turns, plan.seed, plan.ground ?? 48)
    this.floor = this.land.heights.slice()
    this.taken = new Uint8Array(this.floor.length)
    this.chance = new Chance(plan.seed)
    this.water = plan.water ?? 24
  }

  // ----------------------------------------------------------- the ground

  /** Soft ups and downs of the whole plain. */
  waves(height = 8, size = 90): void {
    const field = this.land.field(size, 3, 1)
    for (let k = 0; k < field.length; k++) this.lift(k, field[k]! * height)
  }

  private lift(k: number, by: number): void {
    this.floor[k]! += by
    this.land.heights[k]! += by
  }

  hill(at: Point, radius: number, height: number): void {
    const warp = this.land.field(radius, 2, 2)
    this.land.nearLine([at], radius * 1.3, (k, d) => this.lift(k, height * smooth(radius * (1 + 0.3 * warp[k]!), 0, d)))
  }

  /** High ground with a cliff around it. Ramps lead up to it. */
  plateau(outline: readonly Point[], { height = 44, ragged = 5 } = {}): void {
    const warp = this.land.field(18, 2, 3)
    this.land.nearArea(curve(outline, 4, true), ragged + 4, (k, d) => this.lift(k, height * smooth(1.4, -1.4, d + warp[k]! * ragged)))
  }

  /** Mountains along a line, with cliffs all around. */
  range(line: readonly Point[], { width = 24, height = 110, ragged = 1 } = {}): void {
    const ridge = curve(line), total = lengths(ridge).at(-1)!, warp = this.land.field(26, 3, 4), rough = this.land.field(11, 3, 5), { heights } = this.land
    this.land.nearLine(ridge, width * 1.5, (k, d, by) => {
      const wide = width * (0.6 + 0.4 * smooth(0, width, Math.min(by, total - by)))
      const inside = wide * (1 + 0.35 * ragged * warp[k]!) - d
      if (inside <= 0) return
      const top = smooth(0, 1, inside / wide) * (1 + 0.45 * ragged * rough[k]!)
      heights[k] = Math.max(heights[k]!, this.floor[k]! + height * (0.42 * smooth(0, 2.4, inside) + 0.58 * top))
    })
  }

  /** Makes the ground flat along a line, up or down from the height at one end to that at the other: a pass through mountains, or a ramp to high ground. */
  way(line: readonly Point[], { width = 14, heights }: { width?: number; heights?: readonly [number, number] } = {}): void {
    const path = curve(line, 3), total = lengths(path).at(-1)!
    const [from, to] = heights ?? [this.floorAt(path[0]!), this.floorAt(path.at(-1)!)]
    this.level(path, width / 2, by => from + (to - from) * (total ? smooth(0, 1, by / total) : 0))
  }

  floorAt(p: Point): number { return this.floor[this.land.index(p)]! }

  /** Flat up to `half` from a line, and what is beside it comes down or up to it. */
  private level(path: readonly Point[], half: number, height: (by: number) => number | null, mark = 0): void {
    const { heights } = this.land
    this.land.nearLine(path, half + 9, (k, d, by) => {
      const at = height(by)
      if (at === null) return
      const by1 = slack(Math.max(0, d - half))
      heights[k] = clamp(heights[k]!, at - by1, at + by1)
      this.floor[k] = clamp(this.floor[k]!, at - by1, at + by1)
      if (mark && d <= half) this.taken[k]! |= mark
    })
  }

  // ----------------------------------------------------------- water

  private wet(k: number, limit: number): void {
    this.land.heights[k] = Math.min(this.land.heights[k]!, limit)
    this.floor[k] = Math.min(this.floor[k]!, limit)
    this.taken[k]! |= Taken.Wet
  }
  /** `out` is how far outside the water's edge a corner lies. The banks are soft enough to walk down to the water. */
  private bank(k: number, out: number, depth: number): void {
    this.hasWater = true
    if (out > 0) this.wet(k, this.water + 1.5 + 5 * Math.min(out, 5) + 25 * Math.max(0, out - 5))
    else this.wet(k, this.water - depth * smooth(0, 5, -out) - 1)
  }

  river(line: readonly Point[], { width = 14, depth = 14 } = {}): void {
    const warp = this.land.field(20, 2, 6)
    this.land.nearLine(curve(line), width + 12, (k, d) => this.bank(k, d - (width / 2) * (1 + 0.35 * warp[k]!), depth))
  }

  lake(outline: readonly Point[], { depth = 18, ragged = 5 } = {}): void {
    const warp = this.land.field(20, 2, 7)
    this.land.nearArea(curve(outline, 4, true), 12 + ragged, (k, d) => this.bank(k, d + warp[k]! * ragged, depth))
  }

  /** A shallow place in a river, dry enough for wheels. */
  ford(from: Point, to: Point, width = 14): void {
    const { heights } = this.land
    this.land.nearLine([from, to], width / 2 + 6, (k, d) => {
      const bed = this.water + 2 - 3 * Math.max(0, d - width / 2)
      heights[k] = Math.max(heights[k]!, bed)
      this.floor[k] = Math.max(this.floor[k]!, bed)
    })
  }

  // ----------------------------------------------------------- things

  /** A thing at each copy of a place. `owner` is the team that it belongs to: the civilians', or nobody's. */
  put(name: string, at: Point, angle = 0, { owner = 'teamPlyrCivilian', room = 0 } = {}): void {
    const before: Point[] = []
    for (const turn of this.turns) {
      const p = turned(turn, at)
      if (before.some(q => distance(p, q) < 0.5)) continue
      before.push(p)
      this.putOne(name, p, turnedAngle(turn, angle), owner)
    }
    if (room) this.land.nearLine([at], room, k => { this.taken[k]! |= Taken.House })
  }
  private putOne(name: string, p: Point, angle: number, owner: string, flags = 0, more: Record<string, Value> = {}, list = this.things): void {
    const [x, y] = this.units(p)
    list.push({
      name, x, y, angle, flags,
      properties: {
        objectInitialHealth: 100, objectEnabled: true, objectIndestructible: false, objectUnsellable: false, objectPowered: true, objectRecruitableAI: true, objectTargetable: false, originalOwner: owner,
        uniqueID: `${name} ${this.things.length + this.trees.length}`, objectLayer: '', ...more,
      },
    })
  }
  /** A place in the game's own units, from the lower left corner of what is played on. */
  units([x, y]: Point): Point { return [(x + this.plan.size / 2) * CELL, (y + this.plan.size / 2) * CELL] }

  supply(at: Point): void { this.tech('SupplyDock', at, angleTo(at, [0, 0]), 10) }
  /** A few small heaps of supplies. */
  piles(at: Point, count = 4): void {
    for (let n = 0; n < count; n++) this.put('SupplyPileSmall', ahead(at, (n / count) * 2 * Math.PI, 3.2), 0, { room: 3 })
  }
  oil(at: Point): void { this.tech('TechOilDerrick', at, angleTo(at, [0, 0]), 5) }
  /** A building that gives something to whom it belongs, such as TechHospital. The ground below it becomes flat. */
  tech(name: string, at: Point, angle = angleTo(at, [0, 0]), room = 8): void {
    this.level([at], room, () => this.floorAt(at))
    this.put(name, at, angle, { room })
  }

  /**
   * The places where players begin: flat ground for a whole base, with supplies. `numbers` says which start is at which copy. `oil` has the angle from the front and the distance of each well. One of them has to be clearly the
   * nearest: of two that are about as near computer players take both at once, and earn a quarter more.
   */
  start(at: Point, numbers: readonly number[], { front = [0, 0] as Point, radius = 46, oil = [[-0.75, 54]] as readonly Point[] } = {}): void {
    if (numbers.length !== this.turns.length) throw new Error(`the start at ${at} has ${this.turns.length} copies and ${numbers.length} numbers`)
    const height = Math.max(this.floorAt(at), this.water + 14), warp = this.land.field(22, 2, 8), { heights } = this.land
    this.land.nearLine([at], radius * 1.25, (k, d) => {
      const by = slack(Math.max(0, d - radius * (1 + 0.12 * warp[k]!)))
      heights[k] = clamp(heights[k]!, height - by, height + by)
      this.floor[k] = clamp(this.floor[k]!, height - by, height + by)
      if (d < radius * 0.85) this.taken[k]! |= Taken.Base
      if (d < 13 * (1 + 0.5 * warp[k]!)) this.painted.set(k, 'worn')
    })
    this.turns.forEach((turn, n) => this.starts.push({ number: numbers[n]!, at: turned(turn, at), front: turned(turn, front) }))
    const way = angleTo(at, front)
    for (const turn of this.turns) {
      const middle = turned(turn, at), side = supplySide(angleTo(middle, turned(turn, front)))
      this.putOne('SupplyDock', ahead(middle, side, 32), side + Math.PI, 'teamPlyrCivilian')
    }
    this.supply(ahead(at, way - 1.9, 50))
    for (const [turn, far] of oil) this.oil(ahead(at, way + turn, far))
  }

  // ----------------------------------------------------------- roads and towns

  /** A road that goes over the ground as it is and gets a bridge where it meets water. */
  road(line: readonly Point[], { kind = this.plan.look.road, width = 5, bridge = this.plan.look.bridge, isCurved = true } = {}): void {
    const path = isCurved ? curve(line, 2) : line.slice(1).flatMap((p, i) => pieces(line[i]!, p, 2).slice(i ? 1 : 0)), far = lengths(path), { land, water } = this
    const wet = path.map(p => land.height(p) < water + 4)
    const crossings: [number, number][] = []
    for (let i = 0; i < path.length; i++) {
      if (!wet[i]) continue
      let last = i
      while (last + 1 < path.length && wet.slice(last + 1, last + 5).includes(true)) last++
      crossings.push([Math.max(0, i - 2), Math.min(path.length - 1, last + 2)])
      i = last + 2
    }
    const heights = path.map((_, i) => {
      const window = path.slice(Math.max(0, i - 5), i + 6).map(p => this.floorAt(p))
      return Math.max(water + 6, window.reduce((sum, height) => sum + height, 0) / window.length)
    })
    // Both ends of a bridge are as high, and the road comes up to them.
    for (const [from, to] of crossings) {
      const deck = Math.max(water + 16, heights[from]!, heights[to]!)
      heights.forEach((height, i) => {
        const off = i < from ? far[from]! - far[i]! : i > to ? far[i]! - far[to]! : 0
        heights[i] = clamp(height, deck - 3 * off, deck + 3 * off)
      })
    }
    const over = (by: number): number => {
      let i = 1
      while (i < far.length - 1 && far[i]! < by) i++
      return i
    }
    this.level(path, width / 2 + 1, by => {
      const i = over(by), t = clamp((by - far[i - 1]!) / (far[i]! - far[i - 1]! || 1), 0, 1)
      return crossings.some(([from, to]) => by > far[from]! + 0.5 && by < far[to]! - 0.5) ? null : heights[i - 1]! + (heights[i]! - heights[i - 1]!) * t
    }, Taken.Way)
    let from = 0
    for (const [low, high] of [...crossings, [path.length - 1, path.length - 1] as const]) {
      this.segments(path.slice(from, low + 1), kind, isCurved)
      if (low < high) this.pair(bridge, path[low]!, path[high]!, FLAG_BRIDGE_POINT1, FLAG_BRIDGE_POINT2)
      from = high
    }
  }
  /** The road itself, in straight pieces whose corners the game makes round. */
  private segments(path: readonly Point[], kind: string, isCurved: boolean): void {
    if (path.length < 2) return
    const far = lengths(path), total = far.at(-1)!, count = isCurved ? Math.max(1, Math.round(total / 14)) : 1
    if (total < 2) return
    const all = Array.from({ length: count + 1 }, (_, i) => along(path, (total * i) / count).at), stops = all.slice(0, 1)
    // No corner where the road goes straight on: the game joins two pieces where their edges cross, and those of two that lie almost in one line cross far away. Then the road is as wide as the map.
    for (let i = 1; i <= count; i++) {
      const bend = i < count ? angleTo(all[i]!, all[i + 1]!) - angleTo(stops.at(-1)!, all[i]!) : 1
      if (Math.abs(Math.atan2(Math.sin(bend), Math.cos(bend))) > 0.02) stops.push(all[i]!)
    }
    // One copy after the other, since the game strings the pieces together in the order of the file.
    const before: Point[] = []
    for (const turn of this.turns) {
      const middle = turned(turn, along(path, total / 2).at)
      if (before.some(other => distance(other, middle) < 0.5)) continue
      before.push(middle)
      for (let i = 1; i < stops.length; i++) {
        // Where its end meets no road of its own kind it fades out.
        this.putOne(kind, turned(turn, stops[i - 1]!), 0, 'team', FLAG_ROAD_POINT1 | (i === 1 ? FLAG_ROAD_JOIN : 0))
        this.putOne(kind, turned(turn, stops[i]!), 0, 'team', FLAG_ROAD_POINT2 | (i === stops.length - 1 ? FLAG_ROAD_JOIN : 0))
      }
    }
  }
  private pair(name: string, p: Point, q: Point, first: number, second: number): void {
    const before: Point[] = []
    for (const turn of this.turns) {
      // A piece that lies on the middle or on an axis comes back at the same place.
      const middle = turned(turn, between(p, q, 0.5))
      if (before.some(other => distance(other, middle) < 0.5)) continue
      before.push(middle)
      this.putOne(name, turned(turn, p), 0, 'team', first)
      this.putOne(name, turned(turn, q), 0, 'team', second)
    }
  }

  /**
   * Houses along streets that cross each other at right angles. Returns the crossings, by column and row, so that a road can end at one.
   */
  town(at: Point, { angle = 0, columns = 3, rows = 3, block = 22, houses = this.plan.look.houses, street = this.plan.look.street, big = this.plan.look.landmarks, empty = 0.15 } = {}): Point[][] {
    const corner = (column: number, row: number): Point => ahead(at, angle, (column - (columns - 1) / 2) * block, (row - (rows - 1) / 2) * block)
    const crossings = Array.from({ length: columns }, (_, column) => Array.from({ length: rows }, (_, row) => corner(column, row)))
    const height = Math.max(this.floorAt(at), this.water + 12)
    const outline = [corner(-0.6, -0.6), corner(columns - 0.4, -0.6), corner(columns - 0.4, rows - 0.4), corner(-0.6, rows - 0.4)]
    const { heights } = this.land, warp = this.land.field(12, 2, 9)
    this.land.nearArea(outline, 9, (k, d) => {
      if (this.taken[k]! & Taken.Wet) return // A river goes on through a town.
      const by = slack(Math.max(0, d))
      heights[k] = clamp(heights[k]!, height - by, height + by)
      this.floor[k] = clamp(this.floor[k]!, height - by, height + by)
      if (d < -3 + warp[k]! * 4) this.painted.set(k, 'yard')
    })
    for (let column = 0; column < columns; column++) for (let row = 0; row < rows; row++) {
      if (column + 1 < columns) this.pair(street, corner(column, row), corner(column + 1, row), FLAG_ROAD_POINT1 | FLAG_ROAD_CORNER_ANGLED, FLAG_ROAD_POINT2 | FLAG_ROAD_CORNER_ANGLED)
      if (row + 1 < rows) this.pair(street, corner(column, row), corner(column, row + 1), FLAG_ROAD_POINT1 | FLAG_ROAD_CORNER_ANGLED, FLAG_ROAD_POINT2 | FLAG_ROAD_CORNER_ANGLED)
      for (const line of [[corner(column, row), corner(Math.min(columns - 1, column + 1), row)], [corner(column, row), corner(column, Math.min(rows - 1, row + 1))]]) this.land.nearLine(line, 3, k => { this.taken[k]! |= Taken.Way })
    }
    // Along both sides of each street that leads from west to east, and in the gaps of the others.
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column + 1 < columns; column++) {
        for (const side of [1, -1]) this.houses(corner(column, row), corner(column + 1, row), side, houses, big, empty)
      }
    }
    return crossings
  }
  /** One side of a street full of houses. */
  private houses(from: Point, to: Point, side: number, houses: readonly House[], big: readonly House[], empty: number): void {
    const way = angleTo(from, to), length = distance(from, to)
    for (let by = 4; by < length - 4;) {
      const house = big.length && this.chance.next() < 0.12 ? this.chance.one(big) : this.chance.one(houses)
      const wide = (house.long * 2) / CELL, deep = (house.deep * 2) / CELL
      if (by + wide > length - 3.5) break
      const p = ahead(from, way, by + wide / 2, side * (3 + deep / 2))
      if (this.chance.next() >= empty) this.put(house.name, p, way + (side > 0 ? Math.PI : 0), { room: Math.max(wide, deep) / 2 + 0.5 })
      by += wide + this.chance.from(0.8, 2.5)
    }
  }

  // ----------------------------------------------------------- what grows and lies about

  /** Paints a line or a place with a texture of the look. */
  paint(role: Role, line: readonly Point[], width: number, ragged = 0.4): void {
    const warp = this.land.field(9, 2, 10)
    this.land.nearLine(line, width, (k, d) => {
      if (d < (width / 2) * (1 + ragged * warp[k]!)) this.painted.set(k, role)
    })
  }
  /** A field with crops, a rectangle. */
  crops(at: Point, angle: number, long = 26, wide = 16): void {
    const outline = [ahead(at, angle, -long / 2, -wide / 2), ahead(at, angle, long / 2, -wide / 2), ahead(at, angle, long / 2, wide / 2), ahead(at, angle, -long / 2, wide / 2)]
    this.land.nearArea(outline, 0, k => {
      this.painted.set(k, 'crops')
      this.taken[k]! |= Taken.House
    })
  }

  /** Trees inside an outline. Each copy of the wood has trees of its own: they stand in nobody's way. */
  wood(outline: readonly Point[], { density = 0.05, kinds = this.plan.look.trees } = {}): void {
    const { land } = this, thick = land.field(14, 2, 11)
    land.nearArea(curve(outline, 4, true), 0, (k, d) => {
      const chance = density * (0.5 + thick[k]!) * smooth(0, -6, d)
      if (this.chance.next() < chance) this.tree(k, kinds)
    })
  }
  /** Single trees all over the map, more of them where it is wet. */
  scatter({ density = 0.0012, kinds = this.plan.look.trees } = {}): void {
    const groups = this.land.field(34, 2, 12)
    for (let k = 0; k < groups.length; k++) if (this.chance.next() < density * Math.max(0, 0.4 + 2 * groups[k]!)) this.tree(k, kinds)
  }
  private tree(k: number, kinds: readonly string[]): void {
    const { heights, width, size } = this.land, p = this.land.point(k)
    if (Math.max(Math.abs(p[0]), Math.abs(p[1])) > size / 2 + 40 || this.taken[k]! & ~Taken.Wet || heights[k]! < this.water + 5) return
    if (Math.max(Math.abs(heights[k]! - heights[k + 1]!), Math.abs(heights[k]! - heights[k + width]!)) > 9) return
    this.putOne(this.chance.one(kinds), [p[0] + this.chance.from(-0.5, 0.5), p[1] + this.chance.from(-0.5, 0.5)], this.chance.from(0, 6.28), 'teamPlyrCivilian', 0, {}, this.trees)
  }
  /** A group of rocks, which are in the way of everybody. */
  rocks(at: Point, kinds = this.plan.look.rocks): void {
    this.put(this.chance.one(kinds), at, this.chance.from(0, 6.28), { room: 4 })
  }

  /** Where the ground is black from a fire. */
  scorch(at: Point, radius = 4): void {
    for (const turn of this.turns) this.putOne('Scorch', turned(turn, at), 0, 'team', 0, { scorchType: Math.floor(this.chance.next() * 4), objectRadius: { real: radius * CELL } })
  }

  /** A sound that belongs to a place, by its name in the game's files. */
  sound(name: string, at: Point): void { this.put(name, at) }

  area(name: string, points: readonly Point[]): void {
    this.areas.push({ name, isWater: false, points: points.map(p => [...this.units(p), 0] as const) })
  }
}
