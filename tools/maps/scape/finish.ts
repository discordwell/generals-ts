// From a scene to the file: whole heights, textures, water, light, and the way points that the game's scripts for computer players ask for.

import type { Lights, MapFile } from '../mapfile.ts'
import { waysFor } from '../ways.ts'
import type { GroundName } from './grounds.ts'
import { CELL } from './land.ts'
import type { Plan } from './making.ts'
import { paint, type Palette } from './paint.ts'
import { along, lengthOf, type Place } from './shape.ts'

export interface Look {
  /** From the lowest to the uppermost, where they meet. */
  order: readonly GroundName[]
  palette: (at: number, x: number, y: number) => Palette
  /** 1 morning, 2 afternoon, 3 evening, 4 night */
  time: 1 | 2 | 3 | 4
  lights: Lights
  isSnowing?: boolean
}

export function makeScape(plan: Plan): MapFile {
  const scene = plan.make(), look = plan.look(scene), { land, border, waters, starts } = scene, off = border * CELL
  scene.layRoads()
  const { kinds, grounds } = paint(scene, look.order, look.palette)
  const inside = ([x, y]: Place): Place => [x - off, y - off]
  const first = plan.first ?? [], order = [...first, ...starts.map((_, k) => k + 1).filter(k => !first.includes(k))], numberOf = (k: number): number => order.indexOf(k + 1) + 1
  /** Who stands beside each other is a team, whatever their numbers are. */
  const teams: NonNullable<MapFile['teams']> = {}
  for (let count = 2; count * 2 <= starts.length; count *= 2) teams[count] = Array.from({ length: count }, (_, n) => starts.map((_, k) => k).filter(k => Math.floor((k * count) / starts.length) === n).map(numberOf).sort((p, q) => p - q))
  const { across, up } = land
  // The file has as many corners as cells: of the last row and column only the first are there.
  const cut = (all: Uint8Array): Uint8Array => {
    const out = new Uint8Array((across - 1) * (up - 1))
    for (let j = 0; j < up - 1; j++) out.set(all.subarray(j * across, j * across + across - 1), j * (across - 1))
    return out
  }
  const file: MapFile = {
    width: across - 1, height: up - 1, border, heights: cut(land.bytes()), kinds: cut(kinds), textures: grounds, things: scene.things, links: [],
    areas: waters.map(({ name, points, level }) => ({ name, isWater: true, points: points.map(point => [...inside(point), level] as const) })),
    teams, starts: starts.map(({ x, y }, k) => ({ number: numberOf(k), at: inside([x, y]), front: inside(scene.middle) })),
    world: { weather: look.isSnowing ? 1 : 0, compression: 1 }, timeOfDay: look.time, lights: [look.lights, look.lights, look.lights, look.lights], shadow: 0x7fa0a0a0,
  }
  const ways = waysFor(file, ({ number }) => starts[order[number - 1]! - 1]!.approaches.map(line => {
    // From the edge of the base outward.
    const long = lengthOf(line), count = Math.max(2, Math.min(5, Math.round(long / 350))), first = Math.max(150, long - 480)
    return Array.from({ length: count }, (_, k) => inside(along(line, first * (1 - k / (count - 1))).place))
  }))
  return { ...file, things: [...ways.things, ...file.things], areas: [...file.areas, ...ways.areas], links: ways.links }
}
