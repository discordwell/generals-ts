// Where one can drive, how far it is, and the way points and areas that the game's scripts for computer players ask for: Center, Flank and Backdoor lead into each base, and Inner- and OuterPerimeter
// lie around it, each with the number of the start.

import type { Maker, Start } from './maker.ts'
import { isCliff } from './mapfile.ts'
import { type Point, ahead, angleTo, distance, turned } from './shape.ts'

/** Cells in a row of one square here. */
const STEP = 4

/** The map in squares of a few cells, each free for tanks or not. */
export class Grid {
  declare readonly wide: number
  declare readonly size: number
  declare readonly isFree: Uint8Array

  constructor(maker: Maker, heights: Uint8Array) {
    const { land, plan, water, hasWater } = maker
    this.size = plan.size
    this.wide = plan.size / STEP | 0
    this.isFree = new Uint8Array(this.wide ** 2)
    for (let j = 0; j < this.wide; j++) {
      for (let i = 0; i < this.wide; i++) {
        let free = 0
        for (let y = 0; y < STEP; y++) for (let x = 0; x < STEP; x++) {
          const k = (j * STEP + y + land.border) * land.width + i * STEP + x + land.border
          if (!isCliff(heights, land.width, k) && !(hasWater && Math.min(heights[k]!, heights[k + 1]!, heights[k + land.width]!, heights[k + land.width + 1]!) < water)) free++
        }
        this.isFree[j * this.wide + i] = Number(free === STEP * STEP)
      }
    }
  }
  square([x, y]: Point): number {
    const at = (value: number): number => Math.min(this.wide - 1, Math.max(0, Math.floor((value + this.size / 2) / STEP)))
    return at(y) * this.wide + at(x)
  }
  point(square: number): Point {
    return [((square % this.wide) + 0.5) * STEP - this.size / 2, (Math.floor(square / this.wide) + 0.5) * STEP - this.size / 2]
  }

  /** How far every square is from a place by land, in cells, and Infinity where nobody gets. `before` has for each the next square on the way back. */
  distances(from: Point): { far: Float32Array; before: Int32Array } {
    const { wide, isFree } = this, far = new Float32Array(isFree.length).fill(Infinity), before = new Int32Array(isFree.length).fill(-1)
    const buckets: number[][] = [[this.square(from)]]
    far[buckets[0]![0]!] = 0
    for (let b = 0; b < buckets.length; b++) {
      for (const square of buckets[b] ?? []) {
        if (Math.floor(far[square]! / STEP) !== b) continue
        const i = square % wide, j = Math.floor(square / wide)
        for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
          const next = square + y * wide + x
          if ((!x && !y) || i + x < 0 || i + x >= wide || j + y < 0 || j + y >= wide || !isFree[next]) continue
          if (x && y && !(isFree[square + x] && isFree[square + y * wide])) continue
          const length = far[square]! + STEP * (x && y ? Math.SQRT2 : 1)
          if (length >= far[next]! - 1e-3) continue
          far[next] = length
          before[next] = square
          ;(buckets[Math.floor(length / STEP)] ??= []).push(next)
        }
      }
    }
    return { far, before }
  }

  /** The way from the place that `before` belongs to. */
  route(before: Int32Array, to: Point): Point[] {
    const line: Point[] = []
    for (let square = this.square(to); square >= 0; square = before[square]!) line.push(this.point(square))
    return line.reverse()
  }
}

/** Where a way passes these distances from its beginning, as the crow flies. */
const stops = (route: readonly Point[], from: Point, at: readonly number[]): Point[] => at.map(far => route.find(p => distance(p, from) >= far)).filter(p => p !== undefined)

export function addWays(maker: Maker, heights: Uint8Array): [number, number][] {
  const { starts, plan, turns } = maker, links: [number, number][] = [], grid = new Grid(maker, heights)
  let id = 1
  const waypoint = (name: string, p: Point, label = ''): number => {
    const [x, y] = maker.units(p)
    maker.things.unshift({
      name: '*Waypoints/Waypoint', x, y, angle: 0, flags: 0,
      properties: {
        objectInitialHealth: 100, objectEnabled: true, objectIndestructible: false, objectUnsellable: false, objectPowered: true, objectRecruitableAI: true, objectTargetable: false, originalOwner: 'team',
        uniqueID: name, objectLayer: '', waypointID: id, waypointName: name, waypointPathLabel1: label, waypointPathLabel2: '', waypointPathLabel3: '', waypointPathBiDirectional: false,
      },
    })
    return id++
  }
  // One of all copies of a start is looked at, and its ways are turned to the others.
  const ways = new Map<Start, Record<string, Point[]>>()
  for (const start of starts.filter(({ turn }) => turn === 0)) {
    const { before, far } = grid.distances(start.at)
    const others = starts.filter(other => other !== start && far[grid.square(other.at)]! < Infinity).sort((p, q) => far[grid.square(p.at)]! - far[grid.square(q.at)]!)
    const routes = [stops(grid.route(before, start.front), start.at, [58, 82, 110])]
    for (const other of others) {
      if (routes.length === 3) break
      const route = stops(grid.route(before, other.at), start.at, [58, 82, 110])
      const way = angleTo(start.at, route[0] ?? other.at)
      if (routes.every(([first]) => !first || Math.abs(Math.atan2(Math.sin(way - angleTo(start.at, first)), Math.cos(way - angleTo(start.at, first)))) > 0.7)) routes.push(route)
    }
    // Who can be reached by one side only has all three ways there.
    while (routes.length < 3) routes.push(routes[0]!)
    ways.set(start, { Center: routes[0]!, Flank: routes[1]!, Backdoor: routes[2]! })
  }
  const ring = (at: Point, radius: number): Point[] => Array.from({ length: 8 }, (_, n) => ahead(at, ((n + 0.5) / 4) * Math.PI, radius))
  const orbit = [...ways.keys()]
  starts.forEach((start, n) => {
    const own = ways.get(orbit[Math.floor(n / turns.length)]!)!
    for (const [name, points] of Object.entries(own)) {
      const ids = points.map((p, i) => waypoint(`${name}${start.number}_${i + 1}`, turned(turns[start.turn]!, p), `${name}${start.number}`))
      for (let i = ids.length - 1; i > 0; i--) links.push([ids[i]!, ids[i - 1]!])
    }
    maker.area(`InnerPerimeter${start.number}`, ring(start.at, 50))
    maker.area(`OuterPerimeter${start.number}`, ring(start.at, 80))
  })
  maker.area('CombatZone', ring([0, 0], plan.size * 0.12))
  for (const start of [...starts].sort((p, q) => q.number - p.number)) waypoint(`Player_${start.number}_Start`, start.at)
  return links
}
