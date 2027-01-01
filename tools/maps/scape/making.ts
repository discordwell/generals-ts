// What all plans need: the middle of the map, the bend that takes the ruler out of it, the lists of what is placed.

import type { MapThing } from '../mapfile.ts'
import type { Look } from './finish.ts'
import { CELL, type Floor, Land } from './land.ts'
import type { Scene } from './scene.ts'
import { Dice, layers, type Line, type Noise, noise, type Place } from './shape.ts'

export interface Water { name: string; points: Line; level: number }
export interface Bridge { kind: string; from: Place; to: Place }
/** `approaches`: ways into the base, from about 1500 away to its middle. */
export interface Start { x: number; y: number; approaches: Line[] }
export interface Plan {
  /** The name of the map, also of its folder. */
  name: string
  players: number
  /**
   * The starts that get the numbers 1 to 8, by the order in which they are made, from 1 on. A game for eight plays there, so they have to be worth the same without the others: eight neighbours of a ring would be an arc
   * with two ends. The others follow in their order. Without it the first eight are the first.
   */
  first?: readonly number[]
  make: () => Scene
  look: (scene: Scene) => Look
}

export interface Size {
  /** Units of the world that are played on. */
  across: number
  up: number
  /** Cells around it that are only seen. */
  border?: number
}

export class Making {
  readonly across: number
  readonly up: number
  readonly border: number
  readonly middle: Place
  readonly land: Land
  /** For what is the same in each copy, and for what differs everywhere. */
  readonly dice: Dice
  readonly seed: number
  readonly waters: Water[] = []
  readonly bridges: Bridge[] = []
  readonly things: MapThing[] = []
  readonly starts: Start[] = []
  private bendX: Noise
  private bendY: Noise

  /** `bend`: by how much places are moved, softly and everywhere otherwise, so that turned copies do not look like copies. Ways change by a few of a hundred. */
  constructor(seed: number, { across, up, border = 50 }: Size, bend = 170, wave = 4200) {
    this.seed = seed
    this.border = border
    this.across = across + 2 * border * CELL
    this.up = up + 2 * border * CELL
    this.middle = [this.across / 2, this.up / 2]
    this.land = new Land(this.across / CELL, this.up / CELL)
    this.dice = new Dice(seed)
    const x = noise(seed + 11, wave), y = noise(seed + 23, wave)
    this.bendX = (a, b) => bend * x(a, b)
    this.bendY = (a, b) => bend * y(a, b)
  }

  /**
   * These places of the plan, which lie more than `reach` apart, stay where the plan has them: the land is bent only between them. So neighbours on a ring are as far from each other as the plan says. Computer players go for the nearest
   * enemy, and another one who is after him already counts as some 40 units: with more between two neighbours the same start is hunted by two in every game, and another one by nobody.
   */
  still(places: readonly Place[], reach = 900): void {
    const near = (p: Place, q: Place): number => Math.exp(-(((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2) / reach ** 2)), at = places.map(([x, y]): Place => [x + this.middle[0], y + this.middle[1]])
    const straightened = (bend: Noise): Noise => {
      const wanted = at.map(([x, y]) => bend(x, y)), parts = [...wanted]
      for (let round = 0; round < 60; round++) at.forEach((p, i) => { parts[i] = wanted[i]! - at.reduce((sum, q, j) => (j === i ? sum : sum + parts[j]! * near(p, q)), 0) })
      return (x, y) => at.reduce((sum, q, j) => (Math.abs(q[0] - x) > 3 * reach || Math.abs(q[1] - y) > 3 * reach ? sum : sum - parts[j]! * near([x, y], q)), bend(x, y))
    }
    ;[this.bendX, this.bendY] = [straightened(this.bendX), straightened(this.bendY)]
  }

  /** From the plan, whose middle is 0,0, to the map. */
  place = ([x, y]: Place): Place => {
    const px = x + this.middle[0], py = y + this.middle[1]
    return [px + this.bendX(px, py), py + this.bendY(px, py)]
  }
  line = (points: Line): Place[] => points.map(this.place)
  /** A floor by the places of the plan. */
  floor(line: Line, more: Omit<Floor, 'line'>): void { this.land.floor({ line: this.line(line), ...more }) }
  ridge(line: Line, width: number | ((way: number) => number)): void { this.land.ridge(this.line(line), width) }
  start(place: Place, approaches: Line[] = []): void {
    const [x, y] = this.place(place)
    this.starts.push({ x, y, approaches: approaches.map(this.line) })
  }
  /** How far a place of the map is from a place of the plan. */
  from(place: Place): Noise {
    const [px, py] = this.place(place)
    return (x, y) => Math.hypot(x - px, y - py)
  }
  layers(offset: number, size: number, count: number): Noise { return layers(this.seed + offset, size, count) }
}
