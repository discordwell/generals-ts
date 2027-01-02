// What the editor draws with one stroke: a river, a road with its bridges, a wood, a village. Each works as the part of the same name in our map maker (tools/maps/maker.ts), but on a map that is there already, and what it leaves is ordinary ground and ordinary things.

import { ahead, along, angleTo, Chance, clamp, curve, distance, isInside, lengths, smooth } from '../../tools/maps/shape.ts'
import type { Country, House } from './countries.ts'
import { freeName, nextArea, placeNames } from './deeds.ts'
import type { Change } from './doc.ts'
import { CELL, type GroundWork, STEP } from './ground.ts'
import { type Area, FLAG, isRoadEnd, isWayPoint, type MapData, type Props, type Spot, type Thing } from './map.ts'
import { USUAL } from './people.ts'

export interface Stroke { readonly map: MapData; readonly work: GroundWork; newId(): number }
const STEEPEST = 9

/** Places in cells, as the map maker counts, and back */
const cells = ([x, y]: Spot): Spot => [x / CELL, y / CELL]
const units = ([x, y]: Spot): Spot => [x * CELL, y * CELL]
const thing = (newId: () => number, name: string, [x, y]: Spot, angle: number, props: Props, flags = 0): Thing => ({ id: newId(), name, x, y, z: 0, angle, flags, props })
const put = (is: Thing): Change => ({ in: 'things', was: null, is })

/** How high the water stands at a place, in steps of the heights, or null where there is none above the ground */
export function waterAt(map: MapData, work: GroundWork, at: Spot): number | null {
  let level: number | null = null
  for (const { isWater, points } of map.areas.values()) if (isWater && points[0] && isInside(points.map(({ x, y }): Spot => [x, y]), at)) level = Math.max(level ?? 0, points[0].z / STEP)
  return level !== null && level > work.heightAt(at) ? level : null
}

/** Corners that are neither wet nor the bank of something wet: whoever makes ground level leaves those as they are. */
function dry(map: MapData, work: GroundWork): (k: number) => boolean {
  const { width, border } = work.from, all = [...map.areas.values()].filter(({ isWater, points }) => isWater && points[0]).map(({ points }) => ({ points: points.map(({ x, y }): Spot => [x, y]), level: points[0]!.z / STEP + 1 })), known = new Map<number, boolean>()
  const isWet = (k: number): boolean => {
    let is = known.get(k)
    if (is === undefined) known.set(k, is = all.some(({ points, level }) => work.heights[k]! < level && isInside(points, [(k % width - border) * CELL, (Math.floor(k / width) - border) * CELL])))
    return is
  }
  return k => all.length === 0 || ![k, k - 1, k + 1, k - width, k + width].some(isWet)
}

// ---- Water

/** `width` is in cells. The water lies a little below the lowest ground on its way, so it never stands over its banks. */
export function river({ map, work, newId }: Stroke, line: readonly Spot[], width: number, depth = 12): Change[] {
  const path = curve(line.map(cells), 3).map(units), level = Math.max(2, Math.floor(Math.min(...path.map(at => work.heightAt(at))) - 2)), half = width / 2, warp = new Chance(Math.round(line[0]![0] + line[0]![1]))
  const sway = Array.from({ length: 64 }, () => warp.from(-0.18, 0.18)), wide = (by: number): number => { const at = by / 6, i = Math.floor(at); return half * (1 + sway[i % 64]! + (sway[(i + 1) % 64]! - sway[i % 64]!) * (at - i)) }
  // So far from the bed the water's area ends where the river is narrowest. To there the bank holds.
  const bank = Math.max(5, half * 0.38 + 3)
  work.form(path, half * 1.2 + bank + 4, (height, far, by) => {
    const out = far - wide(by)
    if (out <= 0) return Math.min(height, level - depth * smooth(0, Math.min(5, half), -out) - 1)
    // Soft enough to walk down to it, and where the country lies lower than the water a dam holds it.
    return Math.max(level + 2 - 4 * Math.max(0, out - bank), Math.min(height, level + 1.5 + 5 * Math.min(out, 4) + 25 * Math.max(0, out - 4)))
  })
  const sides = [1, -1].map(side => path.map((at, i) => {
    const before = path[Math.max(0, i - 1)]!, next = path[Math.min(path.length - 1, i + 1)]!
    return ahead(at, angleTo(before, next), 0, side * (half * 1.2 + 1.5) * CELL)
  })) as [Spot[], Spot[]]
  // Against the stream on the left bank, and with it on the right: the two between which it begins lie beside each other.
  const points = [...sides[0].toReversed(), ...sides[1]].map(([x, y]) => ({ x: Math.round(x), y: Math.round(y), z: Math.round(level * STEP) }))
  const area: Area = { id: newId(), name: freeName(placeNames(map), 'River 1'), layer: '', number: nextArea(map), isWater: true, isRiver: true, riverStart: path.length - 1, points }
  return [{ in: 'areas', was: null, is: area }]
}

// ---- Roads

/** A pair of ends, one behind the other */
const pair = (newId: () => number, name: string, from: Spot, to: Spot, first: number, second: number): Change[] => [put(thing(newId, name, from, 0, { originalOwner: 'team' }, first)), put(thing(newId, name, to, 0, { originalOwner: 'team' }, second))]
/** So near to a road of its kind an end goes to it. */
const SNAP = 4 * CELL

/** So many cells before the water a bridge begins, and so far the ground below it falls softly. Of a cliff the two cells beside it are closed too, so from a high bank nobody would come onto the bridge. */
const SHORE = 8

/** `width` is that of the road in the game's units. Where it meets water it has a bridge, and the ground below it becomes soft enough to drive on. */
export function road({ map, work, newId }: Stroke, line: readonly Spot[], kind: string, bridge: string, width: number): Change[] {
  const ends = [...map.things.values()].filter(one => isRoadEnd(one) && one.name === kind), snap = (at: Spot): Spot => {
    const near = ends.reduce<Thing | null>((best, end) => (distance([end.x, end.y], at) < (best ? distance([best.x, best.y], at) : SNAP) ? end : best), null)
    return near ? [near.x, near.y] : at
  }
  const given = line.map((at, i) => (i === 0 || i === line.length - 1 ? snap(at) : at)), path = curve(given.map(cells), 2).map(units), far = lengths(path.map(cells)), half = width / CELL / 2 + 1
  const wet = path.map(at => waterAt(map, work, at)), crossings: [from: number, to: number][] = []
  for (let i = 0; i < path.length; i++) {
    if (wet[i] === null) continue
    let last = i
    while (last + 1 < path.length && wet.slice(last + 1, last + 5).some(water => water !== null)) last++
    let [from, to] = [i - 1, last + 1]
    while (from > 0 && far[i]! - far[from]! < SHORE) from--
    while (to < path.length - 1 && far[to]! - far[last]! < SHORE) to++
    crossings.push([Math.max(0, from), Math.min(path.length - 1, to)])
    i = to
  }
  const heights = path.map((_, i) => {
    const some = path.slice(Math.max(0, i - 5), i + 6).filter((_, n) => wet[Math.max(0, i - 5) + n] === null).map(at => work.heightAt(at))
    return some.length > 0 ? some.reduce((sum, height) => sum + height, 0) / some.length : 0
  })
  // Both ends of a bridge are as high, and the road comes up to them.
  for (const [from, to] of crossings) {
    const water = Math.max(...wet.slice(from, to + 1).map(level => level ?? 0)), deck = Math.max(water + 12, heights[from]!, heights[to]!)
    heights.forEach((height, i) => {
      const off = i < from ? far[from]! - far[i]! : i > to ? far[i]! - far[to]! : 0
      heights[i] = clamp(height, deck - 3 * off, deck + 3 * off)
    })
  }
  const may = dry(map, work)
  work.level(path, half, by => {
    let i = 1
    while (i < far.length - 1 && far[i]! < by) i++
    for (const [from, to] of crossings) {
      const inside = Math.min(by - far[from]!, far[to]! - by)
      if (inside > 0) return inside < SHORE ? heights[from]! - 4 * inside : null
    }
    return heights[i - 1]! + (heights[i]! - heights[i - 1]!) * clamp((by - far[i - 1]!) / (far[i]! - far[i - 1]! || 1), 0, 1)
  }, may)
  const all: Change[] = []
  let from = 0
  for (const [low, high] of [...crossings, [path.length - 1, path.length - 1] as const]) {
    all.push(...straights(newId, path.slice(from, low + 1), kind))
    if (low < high) all.push(...pair(newId, bridge, path[low]!, path[high]!, FLAG.bridgeFrom, FLAG.bridgeTo))
    from = high
  }
  return all
}
/** The road itself, in straight pieces whose corners the game makes round */
function straights(newId: () => number, path: readonly Spot[], kind: string): Change[] {
  const total = lengths(path).at(-1) ?? 0
  if (path.length < 2 || total < 2 * CELL) return []
  const count = Math.max(1, Math.round(total / (14 * CELL))), all = Array.from({ length: count + 1 }, (_, i) => (i === count ? path.at(-1)! : along(path, total * i / count).at)), stops = all.slice(0, 1)
  // No corner where the road goes straight on: the game joins two pieces where their edges cross, and those of two that lie almost in one line cross far away.
  for (let i = 1; i <= count; i++) {
    const bend = i < count ? angleTo(all[i]!, all[i + 1]!) - angleTo(stops.at(-1)!, all[i]!) : 1
    if (Math.abs(Math.atan2(Math.sin(bend), Math.cos(bend))) > 0.02) stops.push(all[i]!)
  }
  return stops.slice(1).flatMap((to, i) => pair(newId, kind, stops[i]!, to, FLAG.roadFrom | (i === 0 ? FLAG.roadJoin : 0), FLAG.roadTo | (i === stops.length - 2 ? FLAG.roadJoin : 0)))
}

// ---- What is in the way

/** Where something stands or goes already. Places are asked for by the cell. */
export class Taken {
  private readonly cells = new Set<number>()
  private at(x: number, y: number): number { return Math.round(y / CELL) * 65536 + Math.round(x / CELL) + 32768 }
  /** `roomOf` is so much room a thing takes on the ground. */
  constructor(map: MapData, roomOf: (thing: Thing) => number) {
    let from: Thing | null = null
    for (const one of [...map.things.values()].sort((a, b) => a.id - b.id)) {
      if (isRoadEnd(one)) {
        if (from && one.flags & (FLAG.roadTo | FLAG.bridgeTo)) this.line([from.x, from.y], [one.x, one.y], 30)
        from = one.flags & (FLAG.roadFrom | FLAG.bridgeFrom) ? one : null
      } else if (!isWayPoint(one)) this.disc([one.x, one.y], roomOf(one))
    }
  }
  disc([x, y]: Spot, room: number): void { for (let dy = -room; dy <= room; dy += CELL) for (let dx = -room; dx <= room; dx += CELL) if (Math.hypot(dx, dy) <= room) this.cells.add(this.at(x + dx, y + dy)) }
  line(from: Spot, to: Spot, room: number): void { const count = Math.ceil(distance(from, to) / CELL); for (let i = 0; i <= count; i++) this.disc([from[0] + (to[0] - from[0]) * i / count, from[1] + (to[1] - from[1]) * i / count], room) }
  has([x, y]: Spot, room = 0): boolean {
    for (let dy = -room; dy <= room; dy += CELL) for (let dx = -room; dx <= room; dx += CELL) if (Math.hypot(dx, dy) <= room && this.cells.has(this.at(x + dx, y + dy))) return true
    return false
  }
}
const isSteep = (work: GroundWork, [x, y]: Spot): boolean => {
  const all = [[0, 0], [CELL, 0], [0, CELL], [CELL, CELL]].map(([dx, dy]) => work.heightAt([x + dx!, y + dy!]))
  return Math.max(...all) - Math.min(...all) > STEEPEST
}

/** Trees along the way of the brush: `thick` from 0 to 1. They stand in nobody's way, and not in water or on walls. */
export function wood({ map, work, newId }: Stroke, line: readonly Spot[], radius: number, thick: number, kinds: readonly string[], owner: string, taken: Taken, chance: Chance): Change[] {
  const all: Change[] = []
  work.near(line, radius, (k, far) => {
    if (chance.next() > (0.02 + 0.2 * thick) * smooth(radius, radius * 0.5, far)) return
    const { width, border } = work.from, at: Spot = [(k % width - border + chance.from(-0.5, 0.5)) * CELL, (Math.floor(k / width) - border + chance.from(-0.5, 0.5)) * CELL]
    if (taken.has(at) || isSteep(work, at) || waterAt(map, work, at) !== null) return
    taken.disc(at, 5)
    all.push(put(thing(newId, chance.one(kinds), at, chance.from(0, 6.28), { ...USUAL, originalOwner: owner })))
  })
  return all
}

/** Houses along streets that cross at right angles, on ground that is made level. `size` is how many blocks it is long; one less is how many streets lie beside each other. */
export function village({ map, work, newId }: Stroke, at: Spot, angle: number, size: number, country: Country, owner: string, taken: Taken, chance: Chance): Change[] {
  const block = 22 * CELL, [columns, rows] = [size + 1, Math.max(1, size - 1)], corner = (column: number, row: number): Spot => ahead(at, angle, (column - (columns - 1) / 2) * block, (row - (rows - 1) / 2) * block)
  const all: Change[] = [], long = Math.max(columns, rows) * block / 2, level = work.heightAt(at)
  // Level where houses will stand, and soft towards the country around it. Water stays water.
  const may = dry(map, work)
  for (let row = 0; row < rows; row++) work.level([corner(-0.3, row), corner(columns - 0.7, row)], rows > 1 ? 11 : 9, () => level, may)
  const yard = country.textures.find(({ use }) => use === 'yard'), texture = yard ? work.texture(yard.name, yard.wide) : null
  if (texture !== null) for (let row = 0; row < rows; row++) work.paint([corner(-0.2, row), corner(columns - 0.8, row)], 8, texture, 0.5, may)
  const angled = FLAG.roadAngled, street = (begin: Spot, end: Spot): void => {
    // As far as the ground is dry: a street has no bridge.
    const way = angleTo(begin, end), steps = Math.round(distance(begin, end) / CELL), runs: [from: number, to: number][] = []
    for (let n = 0; n <= steps; n++) {
      const last = runs.at(-1)
      if (waterAt(map, work, ahead(begin, way, n * CELL)) !== null) continue
      if (last?.[1] === n - 1) last[1] = n
      else runs.push([n, n])
    }
    const [a, b] = runs.reduce((most, run) => (run[1] - run[0] > most[1] - most[0] ? run : most), [0, 0])
    if (b - a < 5) return
    const from = a === 0 ? begin : ahead(begin, way, (a + 1) * CELL), to = b === steps ? end : ahead(begin, way, (b - 1) * CELL)
    all.push(...pair(newId, country.street, from, to, FLAG.roadFrom | angled, FLAG.roadTo | angled))
    taken.line(from, to, 25)
  }
  for (let column = 0; column < columns; column++) for (let row = 0; row < rows; row++) {
    if (column + 1 < columns) street(corner(column, row), corner(column + 1, row))
    if (row + 1 < rows) street(corner(column, row), corner(column, row + 1))
  }
  const houses = (from: Spot, to: Spot, side: number): void => {
    const way = angleTo(from, to), length = distance(from, to)
    for (let by = 40; by < length - 40;) {
      const house: House = chance.one(country.houses), wide = house.long * 2, deep = house.deep * 2
      if (by + wide > length - 35) break
      const place = ahead(from, way, by + wide / 2, side * (30 + deep / 2)), room = Math.min(wide, deep) / 2
      if (chance.next() > 0.15 && !taken.has(place, room) && waterAt(map, work, place) === null) {
        all.push(put(thing(newId, house.name, place, way + (side > 0 ? Math.PI : 0), { ...USUAL, originalOwner: owner })))
        taken.disc(place, Math.max(wide, deep) / 2)
      }
      by += wide + chance.from(8, 25)
    }
  }
  for (let row = 0; row < rows; row++) for (let column = 0; column + 1 < columns; column++) for (const side of [1, -1]) houses(corner(column, row), corner(column + 1, row), side)
  // A few trees between them
  for (let n = 0; n < size * size * 4; n++) {
    const place = ahead(at, chance.from(0, 6.28), chance.from(0.2, 1) * long)
    if (taken.has(place, 10) || isSteep(work, place) || waterAt(map, work, place) !== null) continue
    taken.disc(place, 5)
    all.push(put(thing(newId, chance.one(country.trees), place, chance.from(0, 6.28), { ...USUAL, originalOwner: owner })))
  }
  return all
}
