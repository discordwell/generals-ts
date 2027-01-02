// A new map with something on it already, out of a few choices: a river, a road that crosses it, a village, woods, ambushes along the way. Each is a stroke (strokes.ts) or a pattern (patterns.ts) that one could have made by hand, and can be changed as if one had.

import { Chance, noise } from '../../tools/maps/shape.ts'
import { countryIn } from './countries.ts'
import { say, THEN, WHEN } from './blanks.ts'
import { type Change, inOrder, MapDoc } from './doc.ts'
import { GroundWork } from './ground.ts'
import type { MapData, Side, Spot, Thing } from './map.ts'
import { newMap, type NewMap } from './newmap.ts'
import { NEW, PATTERNS } from './patterns.ts'
import { nameOf, playerOf, setCount } from './people.ts'
import { river, road, type Stroke, Taken, village, waterAt, wood } from './strokes.ts'

export interface Start extends NewMap {
  readonly river: boolean
  readonly road: boolean
  /** So many blocks long, 0 for none */
  readonly village: number
  /** From 0 to 1 */
  readonly woods: number
  readonly ambushes: number
}
/** What has to be asked of the game */
export interface OfGame { knows(thing: string): boolean; soldierOf(side: Side, map: MapData): string; roomOf(thing: Thing): number; widthOf(road: string): number }

export function startMap(wish: Start, game: OfGame): MapData {
  const map = newMap(wish), doc = new MapDoc(map), country = countryIn(wish.country, game.knows), chance = new Chance(wish.seed), far = wish.size * 10, civil = 'teamPlyrCivilian'
  const stroke = (draw: (stroke: Stroke) => Change[]): void => {
    const work = new GroundWork(map.ground), all = draw({ map, work, newId: () => doc.newId() })
    doc.do('', [...work.changes(), ...all])
  }
  /** A line across the map from south to north, and one from west to east, which meet somewhere in the middle */
  const bend = (): number => chance.from(-0.09, 0.09) * far, across = (at: number, isUp: boolean): Spot[] => [-0.12, 0.15, 0.38, 0.62, 0.85, 1.12].map((t, i): Spot => { const side = at * far + (i === 0 || i === 5 ? 0 : bend()); return isUp ? [side, t * far] : [t * far, side] })
  const stream = across(chance.from(0.42, 0.58), true), way = across(chance.from(0.42, 0.58), false)
  // The road goes straight on where it meets the river, so that its bridge lies square to it.
  if (wish.river) stroke(all => river(all, stream, 9 + Math.round(wish.size / 30)))
  if (wish.road) stroke(all => road(all, way, country.road, country.bridge, game.widthOf(country.road)))
  const taken = new Taken(map, game.roomOf), home = way[4]!
  if (wish.village > 0) stroke(all => {
    // Beside the road, on the far bank
    const [x, y] = home, side = y > far / 2 ? -1 : 1, off = wish.road ? 170 + Math.max(0, wish.village - 2) * 110 : 0
    return village(all, [Math.min(far - 300, x), y + side * off], 0, wish.village, country, civil, taken, chance)
  })
  if (wish.woods > 0) stroke(all => {
    const made: Change[] = [], count = Math.round(wish.woods * wish.size / 7)
    for (let n = 0; n < count; n++) {
      const from: Spot = [chance.from(0.02, 0.98) * far, chance.from(0.02, 0.98) * far]
      if (noise(from[0], from[1], 400, wish.seed + 9) < -0.35) continue
      made.push(...wood(all, [from, [from[0] + chance.from(-150, 150), from[1] + chance.from(-150, 150)]], chance.from(6, 13), chance.from(0.3, 0.7), country.trees, civil, taken, chance))
    }
    return made
  })
  // You begin in the west, and they wait beside the road.
  const begins = way[1]!, work = new GroundWork(map.ground)
  doc.do('', [...map.things.values()].filter(({ props }) => props.waypointName === 'InitialCameraPosition').map((was): Change => ({ in: 'things', was, is: { ...was, x: begins[0], y: begins[1] } })))
  // Somebody has to be there who sees something, or all is black.
  const you = playerOf(map)
  if (you) doc.do('', setCount(map, () => doc.newId(), `team${nameOf(you)}`, game.soldierOf(you, map), 8, begins, way[2]))
  // Without a command center there is no radar, and who begins with a handful of men would not know where anything lies.
  if (you) doc.do('', [{ in: 'scripts', was: null, is: { ...NEW, name: 'Radar', when: [[say(WHEN, 'CONDITION_TRUE')]], then: [say(THEN, 'RADAR_FORCE_ENABLE')], id: doc.newId(), side: you.id, folder: 0, at: inOrder(map.scripts).length } }])
  const ground = { map, newId: (): number => doc.newId(), soldierOf: (who: Side): string => game.soldierOf(who, map) }
  for (let n = 0; n < wish.ambushes; n++) {
    const t = 0.38 + 0.5 * (n + 0.5) / wish.ambushes, i = Math.min(4, Math.floor(t * 5)), [a, b] = [way[i]!, way[i + 1]!], part = t * 5 - i, at: Spot = [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part], side = n % 2 ? 1 : -1
    const hide = [260, 320, 200, 380].map((off): Spot => [at[0] + chance.from(-60, 60), at[1] + side * off]).find(spot => waterAt(map, work, spot) === null && !taken.has(spot, 20))
    if (hide && waterAt(map, work, at) === null) doc.do('', PATTERNS.ambush.make(ground, [hide, at]).changes)
  }
  // With somebody in the way it is a mission already: to the other end.
  if (wish.ambushes > 0) {
    doc.do('', PATTERNS.reached.make(ground, [way[4]!]).changes)
    doc.do('', PATTERNS.lost.make(ground, []).changes)
  }
  return map
}
