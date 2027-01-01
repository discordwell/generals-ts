// What stands on the land: roads with their bridges, houses along streets, goods, woods. All places here are those of the map, in units of the world from its lower left corner, border included.

import type { MapThing, Value } from '../mapfile.ts'
import { supplySide } from '../shape.ts'
import type { GroundName } from './grounds.ts'
import { CELL } from './land.ts'
import { Making } from './making.ts'
import { between, clamp, type Line, nearest, type Noise, noise, pieces, type Place, polar, simple } from './shape.ts'

/** What takes a cell. */
export const Taken = { road: 1, house: 2, base: 4, wet: 8, goods: 16, field: 32 } as const

/** `long` and `deep` are half of what it takes along the street and away from it. */
export interface House { name: string; long: number; deep: number; turn?: number }
export interface Trees { kinds: readonly string[]; density: Noise; apart?: number }

/** `JOIN`: where such an end meets no road of its own kind it fades out, into another road or into the ground. */
const POINT1 = 2, POINT2 = 4, ANGLED = 8, BRIDGE1 = 16, BRIDGE2 = 32, JOIN = 128

interface Lane { kind: string; points: Place[]; isAngled: boolean }

export class Scene extends Making {
  readonly taken = new Uint8Array(this.land.across * this.land.up)
  /** What the plan has painted, by the names in grounds.ts. */
  readonly painted: (GroundName | undefined)[] = []
  private readonly lanes: Lane[] = []
  private readonly fine: Noise = noise(this.seed + 77, 60)

  // ----------------------------------------------------------- things

  thing(name: string, [x, y]: Place, angle = 0, properties: Record<string, Value> = {}, owner = 'teamPlyrCivilian', flags = 0): MapThing {
    const thing: MapThing = {
      name, x: x - this.border * CELL, y: y - this.border * CELL, angle: Math.atan2(Math.sin(angle), Math.cos(angle)), flags,
      properties: {
        objectInitialHealth: 100, objectEnabled: true, objectIndestructible: false, objectUnsellable: false, objectPowered: true, objectRecruitableAI: true, objectTargetable: false, originalOwner: owner, uniqueID: `${name} ${this.things.length}`, objectLayer: '',
        ...properties,
      },
    }
    this.things.push(thing)
    return thing
  }

  /** The corners of cells under something that is turned. */
  under([x, y]: Place, angle: number, long: number, deep: number): number[] {
    const { land } = this, c = Math.cos(angle), s = Math.sin(angle), reach = Math.hypot(long, deep), all: number[] = []
    for (let j = Math.max(0, Math.ceil((y - reach) / CELL)); j <= Math.min(land.up - 1, (y + reach) / CELL); j++) {
      for (let i = Math.max(0, Math.ceil((x - reach) / CELL)); i <= Math.min(land.across - 1, (x + reach) / CELL); i++) {
        const dx = i * CELL - x, dy = j * CELL - y
        if (Math.abs(dx * c + dy * s) <= long && Math.abs(dy * c - dx * s) <= deep) all.push(j * land.across + i)
      }
    }
    return all
  }
  claim(places: readonly number[], what: number): void { for (const at of places) this.taken[at] = this.taken[at]! | what }
  isFree(places: readonly number[], what = 255): boolean { return places.every(at => (this.taken[at]! & what) === 0 && this.land.water[at]! < 0) }

  /** Something that is built: on flat ground, where nothing else is. Says whether there was room. */
  build(name: string, place: Place, angle: number, long: number, deep: number, { what = Taken.house, but = 255, margin = 6, slope = 26 }: { what?: number; but?: number; margin?: number; slope?: number } = {}): boolean {
    const { land } = this, below = this.under(place, angle, long + margin, deep + margin)
    if (below.length === 0 || !this.isFree(below, but)) return false
    let low = Infinity, high = -Infinity, sum = 0
    for (const at of below) {
      const h = land.height[at]!
      low = Math.min(low, h)
      high = Math.max(high, h)
      sum += h
    }
    if (high - low > slope || below.some(at => land.far[at]! > 0 || land.room[at]! < 30 || land.shore[at]! < 10)) return false
    for (const at of below) land.height[at] = sum / below.length
    this.claim(below, what)
    this.thing(name, place, angle)
    return true
  }

  // ----------------------------------------------------------- goods

  /**
   * Docks stand at a slant by the compass, as all that a computer player builds: then his supply center fits close to one on every side. From a dock that faces a base straight north of it it has to keep two fifths farther away than from
   * one at a slant, and the GLA earned 5 % less there and 5 % more here.
   */
  slantsDocks = false
  /** `front`: where trucks come from. */
  dock(place: Place, front: Place): void {
    const facing = Math.atan2(front[1] - place[1], front[0] - place[0]), quarter = Math.PI / 2
    // Of two slants that are as near it is always the same one, whatever the last bit says.
    const angle = this.slantsDocks ? quarter * (Math.round((facing + 0.05) / quarter - 0.5) + 0.5) : facing
    this.land.flat(place, 85, 40)
    this.claim(this.under(place, angle, 75, 75), Taken.goods)
    this.spread(place, 95, 'yard')
    this.thing('SupplyDock', place, angle)
  }
  /** On which side of every base its first supplies lie, by the compass: one where all of them have room. The heaps lie a third of the way around from there. */
  suppliesSide = -45
  supplies([x, y]: Place, front: number, far = 410, isBehind = false): void {
    const side = isBehind ? front + Math.PI : supplySide(front, (this.suppliesSide * Math.PI) / 180), [heaps, to] = isBehind ? [side + 0.66, far] : [side + (2 * Math.PI) / 3, far - 20]
    this.dock([x + far * Math.cos(side), y + far * Math.sin(side)], [x, y])
    this.piles([x + to * Math.cos(heaps), y + to * Math.sin(heaps)])
  }
  /** Where water or other goods are in the way they lie a little beside the place. */
  piles([x, y]: Place, count = 4): void {
    const beside = Array.from({ length: 25 }, (_, k): Place => { const [dx, dy] = polar(60 * Math.ceil(k / 8), k * 45); return [x + dx, y + dy] })
    const place = beside.find(p => this.near([p], 75).every(at => this.land.shore[at]! > 12 && (this.taken[at]! & Taken.goods) === 0)) ?? [x, y]
    this.land.flat(place, 60, 30)
    const first = this.dice.from(0, 6)
    for (let k = 0; k < count; k++) {
      const p: Place = [place[0] + 38 * Math.cos(first + (k * 2 * Math.PI) / count), place[1] + 38 * Math.sin(first + (k * 2 * Math.PI) / count)]
      this.thing('SupplyPileSmall', p, this.dice.from(0, 6))
    }
    this.claim(this.under(place, 0, 65, 65), Taken.goods)
  }
  /** A building that serves whom it belongs to, on a flat place. */
  tech(name: string, place: Place, angle: number, long = 45, deep = 45): void {
    this.land.flat(place, Math.max(long, deep) + 25, 45)
    this.claim(this.under(place, angle, long + 20, deep + 20), Taken.goods)
    this.spread(place, Math.max(long, deep) + 30, 'yard')
    this.thing(name, place, angle)
  }
  derrick(place: Place, angle = this.dice.from(0, 6.28)): void { this.tech('TechOilDerrick', place, angle, 26, 26) }

  /**
   * What each base has: a flat place, and beside it supplies and small heaps, on the same side of each (supplySide says why). `front` is where its enemies come from, and `side`, 1 or -1, says which copy is mirrored.
   * `isBehind`: its first supplies and the heaps lie behind it, side by side. Where bases stand in rings that is fair among people, since nobody's supplies lie nearer to an enemy than another one's, and then `dock` should be 450 or more:
   * computer players build within 400, the same by the compass at every start, and what lies in their way there made them 5 % richer in the east of a ring than in the west.
   * Gives a function for places seen from the base, so far ahead and so far to its left.
   */
  base(start: Place, front: Place, side: number, { room = 470, dock = 410, isBehind = false }: { room?: number; dock?: number; isBehind?: boolean } = {}): (ahead: number, left: number) => Place {
    const [x, y] = this.place(start), [fx, fy] = this.place(front), a = Math.atan2(fy - y, fx - x), c = Math.cos(a), s = Math.sin(a)
    const at = (ahead: number, left: number): Place => [x + ahead * c - left * side * s, y + ahead * s + left * side * c]
    this.supplies([x, y], a, dock, isBehind)
    this.claim(this.near([at(0, 0)], room), Taken.base)
    this.spread(at(0, 0), 150, 'worn', 0.8)
    return at
  }

  // ----------------------------------------------------------- paint

  /** `worn` and `yard` are roles of the palette of the place, everything else is a name in grounds.ts. */
  readonly roles = new Map<number, 'worn' | 'yard'>()
  spread(place: Place, radius: number, role: 'worn' | 'yard' | GroundName, ragged = 0.4): void {
    this.land.brush([place], radius * (1 + ragged), (at, far, _, x, y) => {
      if (far < radius * (1 + ragged * this.fine(x, y))) this.colour(at, role)
    })
  }
  stripe(line: Line, width: number, role: 'worn' | 'yard' | GroundName, ragged = 0.3): void {
    this.land.brush(line, (width / 2) * (1 + ragged), (at, far, _, x, y) => {
      if (far < (width / 2) * (1 + ragged * this.fine(x, y))) this.colour(at, role)
    })
  }
  colour(at: number, role: 'worn' | 'yard' | GroundName): void {
    if (role === 'worn' || role === 'yard') {
      if (!this.painted[at]) this.roles.set(at, role)
    } else this.painted[at] = role
  }

  // ----------------------------------------------------------- roads

  /** A road along a line, with a bridge wherever it crosses water. Where the line ends in water the road ends on the bank, and at supplies and tech buildings it ends too and goes on behind them. `width` is that of what can be driven on. */
  road(kind: string, line: Line, { width = 40, bridge = 'EuropeanBridgeWide', shoulder = 8, worn = 'worn', isAngled = false, side = 50, off = 3.5, nodes = [] }:
  { width?: number; bridge?: string; shoulder?: number; worn?: 'worn' | 'yard' | GroundName | null; isAngled?: boolean; side?: number; off?: number; nodes?: readonly Place[] } = {}): void {
    const { land, taken } = this
    const isWetAt = ([x, y]: Place): boolean => land.water[land.index(x, y)]! >= 0 || land.shore[land.index(x, y)]! < 6
    const isGoods = ([x, y]: Place): boolean => (taken[land.index(x, y)]! & Taken.goods) !== 0
    let all = pieces(line, 10)
    if (between(all[0]!, all.at(-1)!) < 1 && isWetAt(all[0]!)) {
      // A ring begins on land, else its first bridge would be two halves.
      const round = all.slice(1), dry = round.findIndex((_, k) => round.slice(k, k + 8).every(p => !isWetAt(p) && !isGoods(p)))
      if (dry >= 0) all = [...round.slice(dry), ...round.slice(0, dry + 1)]
    }
    // Six points in a row, so that a bar of sand is no bank.
    const bank = (points: Place[]): number => (isWetAt(points[0]!) ? points.findIndex((_, k) => points.slice(k, k + 6).every(p => !isWetAt(p))) : 0)
    const near = bank(all), far = bank(all.toReversed()), last = all.length - 1 - near - far
    if (near < 0 || far < 0 || last < 3) return
    all = all.slice(near, near + last + 1)
    // Where other roads meet this one it has a corner.
    const corners: number[] = []
    for (const node of nodes) {
      let best = 0
      for (let k = 1; k <= last; k++) if (between(all[k]!, node) < between(all[best]!, node)) best = k
      if (between(all[best]!, node) > 30) continue
      all[best] = node
      corners.push(best)
    }
    const isWet = all.map(isWetAt)
    /** Where there is no road: over water, with the height of the bridge, and at goods. */
    const gaps: { from: number; to: number; deck: number | null }[] = []
    for (let k = 0; k <= last; k++) {
      let end = k
      if (isWet[k]) {
        for (let n = k; n <= last && n < end + 12; n++) if (isWet[n]) end = n
        const from = Math.max(0, k - 3), to = Math.min(last, end + 3)
        const level = Math.max(...all.slice(k, end + 1).map(([x, y]) => land.water[land.index(x, y)]!))
        gaps.push({ from, to, deck: clamp(Math.max(land.at(...all[from]!), land.at(...all[to]!)), level + 14, level + 100) })
        k = end + 4
      } else if (isGoods(all[k]!)) {
        while (end < last && isGoods(all[end + 1]!)) end++
        gaps.push({ from: k, to: end, deck: null })
        k = end
      }
    }
    let from = 0, start: number | null = null
    for (const gap of [...gaps, { from: last, to: last, deck: null }]) {
      if (gap.from - from >= 3) {
        const part = all.slice(from, gap.from + 1)
        land.pave(part, width, { ends: [start, gap.deck], side })
        this.lanes.push({ kind, points: simple(part, off, 65, corners.filter(k => k >= from && k <= gap.from).map(k => k - from)), isAngled })
        for (const at of this.near(part, width / 2 + 6)) taken[at] = taken[at]! | Taken.road
        if (worn) this.stripe(part, width + 2 * shoulder, worn)
      }
      // A street that only grazes the bank needs none.
      if (gap.deck !== null && between(all[gap.from]!, all[gap.to]!) > 140 && !this.isBridged(all[gap.from]!, all[gap.to]!)) {
        const p = all[gap.from]!, q = all[gap.to]!
        this.bridges.push({ kind: bridge, from: p, to: q })
        for (const at of this.near([p, q], width / 2 + 20)) taken[at] = taken[at]! | Taken.road
      }
      from = gap.to
      start = gap.deck
    }
  }
  /** Whether a bridge from p to q would lie across or upon one that is there. Then the road ends on both banks. */
  private isBridged(p: Place, q: Place): boolean {
    const line = pieces([p, q], 20)
    return this.bridges.some(({ from, to }) => line.some(place => nearest([from, to], place).far < 80))
  }
  /** A strip beside a street, which ends where it meets water or another street. */
  pavement(line: Line, kind: string): void {
    const { land, lanes } = this, all = pieces(line, 10)
    let part: Place[] = []
    const others = lanes.filter(lane => !lane.kind.startsWith('Side'))
    const end = (): void => {
      if (part.length > 6) lanes.push({ kind, points: simple(part, 4), isAngled: true })
      part = []
    }
    for (const p of all) {
      if (land.shore[land.index(...p)]! < 45 || others.some(lane => between(lane.points[0]!, p) < 2500 && nearest(lane.points, p).far < 25)) end()
      else part.push(p)
    }
    end()
  }
  near(line: Line, reach: number): number[] {
    const all: number[] = []
    this.land.brush(line, reach, at => all.push(at))
    return all
  }

  /** Joins the ends of roads to the roads that they meet, and makes the pieces that the game knows. */
  layRoads(): void {
    const { lanes } = this
    for (const lane of lanes) {
      for (const end of [0, lane.points.length - 1]) {
        const p = lane.points[end]!
        for (const other of lanes) {
          if (other === lane || other.kind !== lane.kind) continue
          const near = nearest(other.points, p)
          if (near.far > 45) continue
          // Two that run beside each other lie over each other: the game has no piece for a join so flat.
          const q = lane.points[end === 0 ? 1 : end - 1]!, a = other.points[near.after]!, b = other.points[near.after + 1] ?? a
          if (Math.abs((q[0] - p[0]) * (b[1] - a[1]) - (q[1] - p[1]) * (b[0] - a[0])) < 0.5 * between(p, q) * between(a, b)) continue
          const corner = other.points.findIndex(q => between(q, near.place) < 40)
          if (corner >= 0) lane.points[end] = other.points[corner]!
          else {
            lane.points[end] = near.place
            other.points.splice(near.after + 1, 0, near.place)
          }
          break
        }
      }
    }
    for (const { kind, points, isAngled } of lanes) {
      const more = isAngled ? ANGLED : 0
      for (let k = 1; k < points.length; k++) {
        if (between(points[k - 1]!, points[k]!) < 1) continue
        this.thing(kind, points[k - 1]!, 0, {}, 'team', POINT1 | more | (k === 1 ? JOIN : 0))
        this.thing(kind, points[k]!, 0, {}, 'team', POINT2 | more | (k === points.length - 1 ? JOIN : 0))
      }
    }
    for (const { kind, from, to } of this.bridges) {
      this.thing(kind, from, 0, {}, 'team', BRIDGE1)
      this.thing(kind, to, 0, {}, 'team', BRIDGE2)
    }
  }

  // ----------------------------------------------------------- houses

  /** Houses on one side of a street, or on both, their fronts to it. */
  houses(line: Line, kinds: readonly House[], { sides = [1, -1], width = 40, back = 8, gap = [6, 30], empty = 0.12, ends = 30, garden = null }: { sides?: number[]; width?: number; back?: number; gap?: [number, number]; empty?: number; ends?: number; garden?: ((place: Place, angle: number, house: House) => void) | null } = {}): void {
    const all = pieces(line, 10), total = (all.length - 1) * 10
    for (const side of sides) {
      let at = ends
      while (at < total - ends) {
        const house = this.dice.pick(kinds)
        const middle = at + house.long
        if (middle + house.long > total - ends) break
        const k = Math.min(all.length - 2, Math.max(1, Math.round(middle / 10))), p = all[k]!, a = all[Math.max(0, k - 3)]!, b = all[Math.min(all.length - 1, k + 3)]!
        const way = Math.atan2(b[1] - a[1], b[0] - a[0]), out = width / 2 + back + house.deep + this.dice.from(0, 5)
        const place: Place = [p[0] - Math.sin(way) * out * side, p[1] + Math.cos(way) * out * side]
        const isBuilt = !this.dice.isTrue(empty) && this.build(house.name, place, way + (side > 0 ? Math.PI : 0) + (house.turn ?? 0), house.turn ? house.deep : house.long, house.turn ? house.long : house.deep, { margin: 3 })
        if (isBuilt && garden) garden(place, way + (side > 0 ? Math.PI : 0), house)
        at += isBuilt ? 2 * house.long + this.dice.from(...gap) : this.dice.from(20, 60)
      }
    }
  }

  // ----------------------------------------------------------- woods

  /** Trees by chance: `density` is how many of a hundred places that are `apart` from each other have one, 0 to 1. Nothing grows on roads, in water, on what is steep, and nothing in the way of who builds. */
  plant({ kinds, density, apart = 34 }: Trees, { slope = 0.7, but = 255 }: { slope?: number; but?: number } = {}): number {
    const { land, dice } = this
    let count = 0
    for (let y = apart / 2; y < this.up; y += apart) {
      for (let x = apart / 2; x < this.across; x += apart) {
        const p: Place = [x + dice.from(-0.45, 0.45) * apart, y + dice.from(-0.45, 0.45) * apart], chance = density(...p)
        if (chance <= 0 || dice.next() >= chance) continue
        const at = land.index(...p)
        if (this.taken[at]! & but || land.water[at]! >= 0 || land.shore[at]! < 12 || land.slope(at) > slope) continue
        this.thing(dice.pick(kinds), p, dice.from(0, 6.28))
        count++
      }
    }
    return count
  }
  /** One after another along a line, such as an avenue, a hedge or a fence. */
  row(line: Line, each: number, kinds: readonly string[], { by = 0, but = 255, turn = 0, loose = 0 }: { by?: number; but?: number; turn?: number; loose?: number } = {}): void {
    const all = pieces(line, each)
    for (let k = 0; k < all.length; k++) {
      const a = all[Math.max(0, k - 1)]!, b = all[Math.min(all.length - 1, k + 1)]!, way = Math.atan2(b[1] - a[1], b[0] - a[0]), p = all[k]!
      const place: Place = [p[0] - Math.sin(way) * by + this.dice.from(-loose, loose), p[1] + Math.cos(way) * by + this.dice.from(-loose, loose)]
      if (this.isFree([this.land.index(...place)], but) && this.land.shore[this.land.index(...place)]! > 10) this.thing(this.dice.pick(kinds), place, way + turn)
    }
  }
}
