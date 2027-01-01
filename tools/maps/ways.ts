// Where one can drive, how far it is, and the way points and areas that the game's scripts for computer players ask for: Center, Flank and Backdoor lead into each base, and Inner- and OuterPerimeter
// lie around it, each with the number of the start.

import { type MapArea, type MapFile, type MapStart, type MapThing, isCliff } from './mapfile.ts'
import { type Point, ahead, angleTo, between, distance, isInside } from './shape.ts'

export const FLAG_BRIDGE_POINT1 = 16

/** Cells in a row of one square here, and its length in the game's units. */
const STEP = 4, LONG = STEP * 10

export type Ground = Pick<MapFile, 'width' | 'height' | 'border' | 'heights' | 'areas' | 'things'>

/** The map in squares of a few cells, each free for tanks or not. Places and lengths are in the game's units. */
export class Grid {
  declare readonly across: number
  declare readonly up: number
  declare readonly isFree: Uint8Array

  constructor({ width, height, border, heights, areas, things }: Ground) {
    this.across = Math.floor((width - 2 * border) / STEP)
    this.up = Math.floor((height - 2 * border) / STEP)
    this.isFree = new Uint8Array(this.across * this.up)
    const waters = areas.filter(({ isWater }) => isWater).map(({ points }) => ({ outline: points.map(([x, y]): Point => [x, y]), level: Math.max(...points.map(([, , z]) => z)) }))
    for (let j = 0; j < this.up; j++) {
      for (let i = 0; i < this.across; i++) {
        const square = j * this.across + i, middle = this.point(square)
        let low = 255, isFlat = true
        for (let y = 0; y < STEP; y++) for (let x = 0; x < STEP; x++) {
          const k = (j * STEP + y + border) * width + i * STEP + x + border
          isFlat &&= !isCliff(heights, width, k)
          low = Math.min(low, heights[k]!, heights[k + 1]!, heights[k + width]!, heights[k + width + 1]!)
        }
        this.isFree[square] = Number(isFlat && !waters.some(({ outline, level }) => low * 0.625 < level && isInside(outline, middle)))
      }
    }
    things.forEach((thing, n) => {
      const end = things[n + 1]
      if (!(thing.flags & FLAG_BRIDGE_POINT1) || !end) return
      const from: Point = [thing.x, thing.y], to: Point = [end.x, end.y], steps = Math.ceil(distance(from, to) / 10)
      // A step in x and y at once needs both squares beside it.
      for (let s = 0; s <= steps; s++) for (const [x, y] of [[0, 0], [15, 0], [-15, 0], [0, 15], [0, -15]] as const) {
        const [px, py] = between(from, to, s / steps)
        this.isFree[this.square([px + x, py + y])] = 1
      }
    })
  }
  square([x, y]: Point): number {
    const at = (value: number, count: number): number => Math.min(count - 1, Math.max(0, Math.floor(value / LONG)))
    return at(y, this.up) * this.across + at(x, this.across)
  }
  point(square: number): Point { return [((square % this.across) + 0.5) * LONG, (Math.floor(square / this.across) + 0.5) * LONG] }

  /** How far every square is from a place by land, and Infinity where nobody gets. `before` has for each the next square on the way back. */
  distances(from: Point): { far: Float32Array; before: Int32Array } {
    const { across, up, isFree } = this, far = new Float32Array(isFree.length).fill(Infinity), before = new Int32Array(isFree.length).fill(-1)
    const buckets: number[][] = [[this.square(from)]]
    far[buckets[0]![0]!] = 0
    for (let b = 0; b < buckets.length; b++) {
      for (const square of buckets[b] ?? []) {
        if (Math.floor(far[square]! / LONG) !== b) continue
        const i = square % across, j = Math.floor(square / across)
        for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
          const next = square + y * across + x
          if ((!x && !y) || i + x < 0 || i + x >= across || j + y < 0 || j + y >= up || !isFree[next]) continue
          if (x && y && !(isFree[square + x] && isFree[square + y * across])) continue
          const length = far[square]! + LONG * (x && y ? Math.SQRT2 : 1)
          if (length >= far[next]! - 1e-2) continue
          far[next] = length
          before[next] = square
          ;(buckets[Math.floor(length / LONG)] ??= []).push(next)
        }
      }
    }
    return { far, before }
  }

  /** The way from the place that `before` belongs to, straight wherever the ground allows it. */
  route(before: Int32Array, to: Point): Point[] {
    const line: Point[] = []
    for (let square = this.square(to); square >= 0; square = before[square]!) line.push(this.point(square))
    line.reverse()
    const taut = line.slice(0, 1)
    for (let i = 0; i < line.length - 1;) {
      let next = line.length - 1
      while (next > i + 1 && !this.isOpen(line[i]!, line[next]!)) next = i + Math.ceil((next - i) / 2) < next ? next - Math.max(1, Math.floor((next - i) / 16)) : next - 1
      taut.push(line[next]!)
      i = next
    }
    return taut
  }
  /** The nearest square to a place, up to five away, that is free with all its neighbours, where one gets to and where nothing stands. */
  clearing(place: Point, far: Float32Array, isBuilt: Uint8Array): Point | null {
    const { across, up } = this, i = Math.floor(place[0] / LONG), j = Math.floor(place[1] / LONG)
    let best: Point | null = null
    for (let y = Math.max(1, j - 5); y <= Math.min(up - 2, j + 5); y++) for (let x = Math.max(1, i - 5); x <= Math.min(across - 2, i + 5); x++) {
      const square = y * across + x, p = this.point(square)
      if (isBuilt[square] || far[square] === Infinity || (best && distance(p, place) >= distance(best, place))) continue
      if ([-across - 1, -across, -across + 1, -1, 0, 1, across - 1, across, across + 1].every(by => this.isFree[square + by])) best = p
    }
    return best
  }
  private isOpen(p: Point, q: Point): boolean {
    const steps = Math.ceil(distance(p, q) / (LONG / 3))
    for (let s = 0; s <= steps; s++) if (!this.isFree[this.square(between(p, q, s / steps))]) return false
    return true
  }
}

/** Where a way passes these distances from its beginning, as the crow flies. */
function stops(route: readonly Point[], at: readonly number[]): Point[] {
  const from = route[0]!, fine = route.slice(1).flatMap((q, i) => Array.from({ length: Math.ceil(distance(route[i]!, q) / 20) }, (_, n, all = Math.ceil(distance(route[i]!, q) / 20)) => between(route[i]!, q, (n + 1) / all)))
  return at.map(far => fine.find(p => distance(p, from) >= far)).filter(p => p !== undefined)
}

/** What stands in nobody's way. */
const GROWS = /^(\*|Tree|Bush|Hedge|Amb|Scorch|DesertShrub|Grass|Cactus)/

const BASE = { objectInitialHealth: 100, objectEnabled: true, objectIndestructible: false, objectUnsellable: false, objectPowered: true, objectRecruitableAI: true, objectTargetable: false }

export interface Ways { things: MapThing[]; areas: MapArea[]; links: [from: number, to: number][] }

/**
 * All that a map needs so that computer players can play on it, for any map: it only asks for its ground, its water, its things and its starts. `own` gives a start its ways into the base, each from its inner
 * end to its outer one. Without it, and where a way of its own leads through water, mountains or off the map, they are looked for: to the front, and to the two nearest neighbours who are reached by other sides.
 */
export function waysFor(file: Ground & Pick<MapFile, 'starts'>, own: (start: MapStart) => readonly (readonly Point[])[] | null = () => null): Ways {
  const { starts } = file, grid = new Grid(file), ways: Ways = { things: [], areas: [], links: [] }
  const waypoint = (name: string, [x, y]: Point, label = ''): number => {
    const id = ways.things.length + 1
    ways.things.push({
      name: '*Waypoints/Waypoint', x, y, angle: 0, flags: 0,
      properties: {
        ...BASE, originalOwner: 'team', uniqueID: name, objectLayer: '', waypointID: id, waypointName: name, waypointPathLabel1: label, waypointPathLabel2: '', waypointPathLabel3: '', waypointPathBiDirectional: false,
      },
    })
    return id
  }
  const isBuilt = new Uint8Array(grid.isFree.length)
  for (const { name, x, y, flags } of file.things) {
    if (flags || GROWS.test(name)) continue
    const reach = /^(Supply|Tech)/.test(name) ? 90 : 45
    for (let dy = -reach; dy <= reach; dy += reach / 3) for (let dx = -reach; dx <= reach; dx += reach / 3) isBuilt[grid.square([x + dx, y + dy])] = 1
  }
  const find = (start: MapStart, { before, far }: ReturnType<Grid['distances']>): Point[][] => {
    const far1 = (p: Point): number => far[grid.square(p)]!
    const others = starts.filter(other => other !== start && far1(other.at) < Infinity).sort((p, q) => far1(p.at) - far1(q.at))
    const routes: Point[][] = []
    for (const place of [start.front, ...others.map(({ at }) => at)]) {
      if (routes.length === 3) break
      const route = stops(grid.route(before, place), [580, 820, 1100])
      const turn = (first: Point): number => Math.abs(Math.atan2(Math.sin(angleTo(start.at, route[0]!) - angleTo(start.at, first)), Math.cos(angleTo(start.at, route[0]!) - angleTo(start.at, first))))
      if (route.length && routes.every(([first]) => turn(first!) > 0.7)) routes.push(route)
    }
    return routes
  }
  const ring = (at: Point, radius: number): MapArea['points'] => Array.from({ length: 8 }, (_, n) => [...ahead(at, ((n + 0.5) / 4) * Math.PI, radius), 0] as const)
  for (const start of starts) {
    const reached = grid.distances(start.at)
    // Nobody finds his way to a point in a lake or in a house.
    const cleared = (line: readonly Point[]): Point[] => line.map(p => grid.clearing(p, reached.far, isBuilt)).filter((p, i, all): p is Point => p !== null && !all.slice(0, i).some(q => q && distance(p, q) < LONG))
    const planned = (own(start) ?? []).map(cleared), found = planned.length === 3 && planned.every(line => line.length > 1) ? [] : find(start, reached).map(cleared)
    ;['Center', 'Flank', 'Backdoor'].forEach((name, n) => {
      const line = (planned[n]?.length ?? 0) > 1 ? planned[n]! : found[n]
      // Who can be reached by one side only has all three ways there.
      const ids = (line ?? found[0] ?? planned[0] ?? []).map((p, i) => waypoint(`${name}${start.number}_${i + 1}`, p, `${name}${start.number}`))
      for (let i = ids.length - 1; i > 0; i--) ways.links.push([ids[i]!, ids[i - 1]!])
    })
    ways.areas.push({ name: `InnerPerimeter${start.number}`, isWater: false, points: ring(start.at, 500) }, { name: `OuterPerimeter${start.number}`, isWater: false, points: ring(start.at, 800) })
  }
  for (const { number, at } of [...starts].sort((p, q) => p.number - q.number)) waypoint(`Player_${number}_Start`, at)
  return ways
}
