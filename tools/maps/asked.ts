// What the game's scripts for computer players ask of a map, start by start: the names of areas and ways, tech buildings near enough, second supplies. Read out of the player's SkirmishScripts.scb, where all twelve armies ask the same.

import type { MapArea, MapFile } from './mapfile.ts'
import { type Point, distance, isInside } from './shape.ts'
import { circle, type Grid } from './ways.ts'

/** The engine keeps for each thing so many of the areas that it is in, Object::MAX_TRIGGER_AREA_INFOS. Of a sixth one it knows nothing. */
const MOST_AREAS = 5
/** So far from the edge of the inner perimeter the scripts look for a tech building, once. Who has none there never sends anybody to take one. */
const TECH = 500
/** What lies farther than this by land, or nearer to somebody else, is no second base. */
const SECOND = 2000

const outline = ({ points }: MapArea): Point[] => points.map(([x, y]) => [x, y])
/** What is missing, in words: nothing when the scripts find all that they ask for. */
export function asked({ areas, things, links, starts }: Pick<MapFile, 'areas' | 'things' | 'links' | 'starts'>, grid: Grid): string[] {
  const missing: string[] = [], area = (name: string): MapArea | undefined => areas.find(it => it.name === name)
  const places = (name: RegExp): Point[] => things.filter(it => name.test(it.name)).map(({ x, y }) => [x, y]), tech = places(/^Tech/), docks = places(/^SupplyDock$/)
  const points = things.filter(({ properties }) => properties?.waypointID !== undefined), idOf = ({ properties }: typeof points[number]): number => properties!.waypointID as number
  for (const { number, at } of starts) {
    const lacks = (what: string): void => { missing.push(`start ${number}: ${what}`) }, { far } = grid.distances(at), by = (p: Point): number => far[grid.square(p)]!
    if (!points.some(({ properties }) => properties!.waypointName === `Player_${number}_Start`)) lacks(`no way point Player_${number}_Start`)
    const nearest = [...tech].sort((p, q) => distance(p, at) - distance(q, at))[0], [inner, outer, zone] = ['InnerPerimeter', 'OuterPerimeter', 'CombatZone'].map(name => area(`${name}${number}`))
    for (const [name, it] of [['InnerPerimeter', inner], ['OuterPerimeter', outer]] as const) if (!it || !isInside(outline(it), at)) lacks(`no ${name}${number} around it`)
    if (!zone) lacks(`no CombatZone${number}`)
    else {
      if (by(circle(zone.points).middle) === Infinity) lacks(`the middle of CombatZone${number}, where its guards stand, cannot be reached`)
      if (isInside(outline(zone), at)) lacks(`CombatZone${number} lies over the base itself`)
      if (nearest && !isInside(outline(zone), nearest)) lacks(`CombatZone${number} does not hold the nearest tech building, so nobody takes it`)
    }
    if (inner && nearest && distance(circle(inner.points).middle, nearest) > circle(inner.points).radius + TECH) lacks('no tech building is near enough for the scripts')
    for (const name of ['Center', 'Flank', 'Backdoor']) {
      const way = points.filter(({ properties }) => properties!.waypointPathLabel1 === `${name}${number}`), ends = way.filter(point => !links.some(([from]) => from === idOf(point)))
      if (!way.length) lacks(`no way ${name}${number}`)
      else if (ends.length !== 1 || way.some(({ x, y }) => distance([x, y], at) < distance([ends[0]!.x, ends[0]!.y], at))) lacks(`the way ${name}${number} does not lead into the base`)
      if (way.some(({ x, y }) => by([x, y]) === Infinity)) lacks(`a point of the way ${name}${number} cannot be reached`)
    }
    if (docks.filter(p => starts.every(other => distance(p, at) <= distance(p, other.at))).filter(p => [[0, 0], [60, 0], [-60, 0], [0, 60], [0, -60]].some(([dx, dy]) => by([p[0] + dx!, p[1] + dy!]) < SECOND)).length < 2) lacks('no second supplies near by')
    const most = Math.max(...Array.from({ length: 17 * 17 }, (_, n): Point => [at[0] + ((n % 17) - 8) * 100, at[1] + (Math.floor(n / 17) - 8) * 100]).filter(p => distance(p, at) <= 800).map(p => areas.filter(it => it.points.length > 2 && isInside(outline(it), p)).length))
    if (most > MOST_AREAS) lacks(`${most} areas lie over each other near by, and the game knows of ${MOST_AREAS}`)
  }
  return missing
}
