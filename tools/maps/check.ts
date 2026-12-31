// Is a map fair, and can it be played? For each start: how far it is to supplies, oil and neighbours by land, how much room there is to build, and how high it lies.

import type { Made } from './finish.ts'
import { distance, type Point } from './shape.ts'
import { Grid } from './ways.ts'

/** How far a start may be from the middle of all: a part of the whole. */
const LIMIT = 0.12

interface Row { start: number; [what: string]: number }

/** Prints a table, and says whether every start is worth about the same. */
export function check({ file, maker }: Made): boolean {
  const { plan, starts } = maker, grid = new Grid(maker, file.heights), half = plan.size / 2
  const all = (name: RegExp): Point[] => file.things.filter(thing => name.test(thing.name)).map(({ x, y }) => [x / 10 - half, y / 10 - half])
  const docks = all(/^SupplyDock$/), piles = all(/^SupplyPile/), oil = all(/^TechOilDerrick$/), tech = all(/^Tech(?!OilDerrick)/), houses = file.things.filter(thing => plan.look.houses.some(({ name }) => name === thing.name)).length
  const problems: string[] = []
  const rows = [...starts].sort((p, q) => p.number - q.number).map(({ number, at }): Row => {
    const { far } = grid.distances(at)
    // The square below a building may lie in a bank of the ground, so its neighbours count too.
    const to = (p: Point): number => Math.min(...[[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]].map(([x, y]) => far[grid.square([p[0] + x!, p[1] + y!])]!))
    const nearest = (places: readonly Point[]): number[] => places.map(to).sort((p, q) => p - q)
    const others = nearest(starts.filter(other => other.number !== number).map(other => other.at))
    if (others.includes(Infinity)) problems.push(`from start ${number} not every other start can be reached by land`)
    for (const [what, places] of Object.entries({ docks, piles, oil, tech })) if (places.some(p => to(p) === Infinity)) problems.push(`some ${what} cannot be reached from start ${number}`)
    let room = 0, height = 0
    for (let k = 0; k < grid.isFree.length; k++) if (far[k]! < 85 && distance(grid.point(k), at) < 65) room += 16
    height = file.heights[maker.land.index(at)]!
    const [dock = 0, dock2 = 0] = nearest(docks), [oil1 = 0, oil2 = 0] = nearest(oil), [one = 0, two = 0, three = 0] = others
    return {
      start: number, room, height, dock, dock2, docks200: docks.filter(p => to(p) < 200).length, pile: nearest(piles)[0] ?? 0, oil: oil1, oil2, oil200: oil.filter(p => to(p) < 200).length,
      tech: nearest(tech)[0] ?? 0, near1: one, near2: two, near3: three, middle: to([0, 0]),
    }
  })
  const names = Object.keys(rows[0]!).filter(name => name !== 'start')
  console.log(['start', ...names].map(name => name.padStart(8)).join(''))
  for (const row of rows) console.log(['start', ...names].map(name => String(Math.round(row[name]!)).padStart(8)).join(''))
  const spreads = names.map(name => {
    const list = rows.map(row => row[name]!), mean = list.reduce((sum, value) => sum + value, 0) / list.length
    return mean ? Math.max(...list.map(value => Math.abs(value - mean))) / mean : 0
  })
  console.log(['off by %', ...spreads.map(value => String(Math.round(value * 100)))].map(text => text.padStart(8)).join(''))
  names.forEach((name, n) => {
    if (spreads[n]! > LIMIT && !name.endsWith('200')) problems.push(`${name} differs by ${Math.round(spreads[n]! * 100)} % from start to start`)
  })
  const trees = file.things.filter(({ name }) => /^(Tree|Bush)/.test(name)).length
  console.log(`${docks.length} docks, ${piles.length} piles, ${oil.length} derricks, ${tech.length} other tech buildings, ${houses} houses, ${trees} trees, ${file.things.length} things; ${Math.round((grid.isFree.reduce((sum, free) => sum + free, 0) / grid.isFree.length) * 100)} % of the ground can be driven on`)
  for (const problem of new Set(problems)) console.log(`NOT FAIR: ${problem}`)
  return problems.length === 0
}
