// Is a map fair, and can it be played? For each start: how far it is to supplies, oil and neighbours by land, how much room there is to build, and how high it lies. Lengths are the game's units.

import { asked } from './asked.ts'
import type { MapFile } from './mapfile.ts'
import { type Point, ahead, angleTo, distance } from './shape.ts'
import { FLAG_BRIDGE_POINT1, Grid } from './ways.ts'

/** How far a start may be from the middle of all: a part of the whole, and of a length at least two squares of the grid that measures it. */
const LIMIT = 0.12, LEAST = 80

type Row = Record<string, number>

/** So far from his base somebody looks for more. */
const NEAR = 2000
/** What lies near a start and nearer to it than to any other one, as the crow flies: wells, and places for a supply center. Computers among many take nothing else, and people take it first. Two wells more before one gate of a country made its starts a tenth richer than those at the next gate. */
export function nearestTo(at: Point, { things, starts }: Pick<MapFile, 'things' | 'starts'>): { wells: number; sources: number } {
  const all = (name: RegExp): Point[] => things.filter(thing => name.test(thing.name)).map(({ x, y }) => [x, y]), isMine = (p: Point): boolean => distance(p, at) < NEAR && starts.every(other => distance(p, at) <= distance(p, other.at) + 1)
  // Small heaps lie in groups, and one supply center serves a group.
  const heaps = all(/^SupplyPile/).reduce<Point[]>((groups, p) => (groups.some(q => distance(p, q) < 150) ? groups : [...groups, p]), [])
  return { wells: all(/^TechOilDerrick$/).filter(isMine).length, sources: [...all(/^SupplyDock$/), ...heaps].filter(isMine).length }
}

/** Prints a table, and says whether every start is worth about the same. On a map for more than eight the first eight are looked at once more without the others, as a game for eight has them. */
export function check(file: MapFile): boolean {
  const grid = new Grid(file), missing = asked(file, grid), isGood = [bridges(file, grid), table(file, grid, file.starts), missing.length === 0].every(Boolean)
  for (const what of missing) console.log(`THE SCRIPTS LACK: ${what}`)
  if (file.starts.length <= 8) return isGood
  console.log('\nthe first eight alone')
  return table(file, grid, file.starts.filter(({ number }) => number <= 8)) && isGood
}

/** Whether one can drive on behind both ends of every bridge, and no bridge lies across another one. */
function bridges({ things, width, height, border }: MapFile, grid: Grid): boolean {
  const isOutside = ([x, y]: Point): boolean => x < 0 || y < 0 || x > (width - 2 * border) * 10 || y > (height - 2 * border) * 10
  const bad = things.flatMap(({ name, flags, x, y }, n) => {
    if (!(flags & FLAG_BRIDGE_POINT1)) return []
    const p: Point = [x, y], q: Point = [things[n + 1]!.x, things[n + 1]!.y]
    // Straight on, or by a road that turns off to one side.
    const leadsOn = (from: Point, to: Point): boolean => [0, 0.8, -0.8].map(turn => ahead(to, angleTo(from, to) + turn, 70)).some(behind => isOutside(behind) || grid.isFree[grid.square(behind)])
    return leadsOn(p, q) && leadsOn(q, p) ? [] : [`${name} at ${Math.round(x)}, ${Math.round(y)}`]
  })
  for (const which of bad) console.log(`LEADS NOWHERE: ${which}`)
  const all = things.flatMap(({ flags, x, y }, n) => flags & FLAG_BRIDGE_POINT1 ? [[[x, y], [things[n + 1]!.x, things[n + 1]!.y]] as const] : [])
  const side = ([px, py]: readonly number[], [qx, qy]: readonly number[], [x, y]: readonly number[]): number => Math.sign((qx! - px!) * (y! - py!) - (qy! - py!) * (x! - px!))
  const across = all.flatMap(([p, q], n) => all.slice(0, n).filter(([r, t]) => side(p, q, r) !== side(p, q, t) && side(r, t, p) !== side(r, t, q)).map(() => `${Math.round(p[0]!)}, ${Math.round(p[1]!)}`))
  for (const which of across) console.log(`LIES ACROSS ANOTHER BRIDGE: ${which}`)
  return bad.length + across.length === 0
}

function table(file: MapFile, grid: Grid, starts: MapFile['starts']): boolean {
  const { things, width, height, border } = file
  const all = (name: RegExp): Point[] => things.filter(thing => name.test(thing.name)).map(({ x, y }) => [x, y])
  const docks = all(/^SupplyDock$/), piles = all(/^SupplyPile/), oil = all(/^TechOilDerrick$/), tech = all(/^Tech(?!OilDerrick)/)
  const problems: string[] = [], middle: Point = [(width - 2 * border) * 5, (height - 2 * border) * 5]
  const rows = [...starts].sort((p, q) => p.number - q.number).map(({ number, at }): Row => {
    const { far } = grid.distances(at)
    // The square below a building may lie in a bank of the ground, so its neighbours count too.
    const to = ([x, y]: Point): number => Math.min(...[[0, 0], [40, 0], [-40, 0], [0, 40], [0, -40]].map(([dx, dy]) => far[grid.square([x + dx!, y + dy!])]!))
    const nearest = (places: readonly Point[]): number[] => places.map(to).sort((p, q) => p - q)
    const others = nearest(starts.filter(other => other.number !== number).map(other => other.at))
    if (others.includes(Infinity)) problems.push(`from start ${number} not every other start can be reached by land`)
    for (const [what, places] of Object.entries({ docks, piles, oil, tech })) if (places.some(p => to(p) === Infinity)) problems.push(`some ${what} cannot be reached from start ${number}`)
    let room = 0
    for (let k = 0; k < grid.isFree.length; k++) if (far[k]! < 850 && distance(grid.point(k), at) < 650) room += 16
    const [dock = 0, dock2 = 0] = nearest(docks), [oil1 = 0, oil2 = 0] = nearest(oil), [near1 = 0, near2 = 0, near3 = 0] = others
    const corner = (Math.round(at[1] / 10) + border) * width + Math.round(at[0] / 10) + border
    return {
      start: number, room, height: file.heights[corner]!, ...nearestTo(at, { things, starts }), dock, dock2, docks2000: docks.filter(p => to(p) < 2000).length, pile: nearest(piles)[0] ?? 0, oil: oil1, oil2, oil2000: oil.filter(p => to(p) < 2000).length,
      tech: nearest(tech)[0] ?? 0, near1, near2, near3, middle: to(middle),
    }
  })
  const names = Object.keys(rows[0]!), line = (words: readonly (string | number)[]): void => console.log(words.map(word => String(word).padStart(9)).join(''))
  line(names)
  for (const row of rows) line(names.map(name => Math.round(row[name]!)))
  const spreads = names.slice(1).map(name => {
    const list = rows.map(row => row[name]!), mean = list.reduce((sum, value) => sum + value, 0) / list.length
    return mean ? { most: Math.max(...list.map(value => Math.abs(value - mean))), mean } : { most: 0, mean: 1 }
  })
  line(['off by %', ...spreads.map(({ most, mean }) => Math.round((most / mean) * 100))])
  names.slice(1).forEach((name, n) => {
    const { most, mean } = spreads[n]!
    // How far the middle is says how a map is made, and not who has it better.
    if (most / mean > LIMIT && (most > LEAST || name === 'height') && !['wells', 'sources'].includes(name) && !name.endsWith('2000') && name !== 'middle') problems.push(`${name} differs by ${Math.round((most / mean) * 100)} % from start to start`)
  })
  for (const name of ['wells', 'sources']) {
    const list = rows.map(row => row[name]!), [least, most] = [Math.min(...list), Math.max(...list)]
    if (least !== most) problems.push(`${name} nearest to a start: ${least} to ${most}`)
  }
  const trees = things.filter(({ name }) => /^(Tree|Bush)/.test(name)).length, free = grid.isFree.reduce((sum, free) => sum + free, 0) / grid.isFree.length
  console.log(`${docks.length} docks, ${piles.length} piles, ${oil.length} derricks, ${tech.length} other tech buildings, ${trees} trees, ${things.length} things; ${Math.round(free * 100)} % of the ground can be driven on`)
  for (const problem of new Set(problems)) console.log(`NOT FAIR: ${problem}`)
  return problems.length === 0
}
