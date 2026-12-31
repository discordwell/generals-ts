// From what a plan has built to the file: whole heights, a texture for each corner, the ways for computer players.

import type { Role } from './looks.ts'
import { Maker, type MapPlan } from './maker.ts'
import type { MapFile, MapStart } from './mapfile.ts'
import { chooseTextures } from './ground.ts'
import { turned } from './shape.ts'
import { waysFor } from './ways.ts'

/** The original draws no more trees than this (MAX_TREES of W3DTreeBuffer.h). */
const MAX_TREES = 4000
/** Of 4,000 pieces of road (MaxRoadSegments of the game's files) each corner and each crossing takes some more. */
const MAX_ROADS = 2500

export function make(plan: MapPlan): MapFile {
  if (plan.size % 2) throw new Error('the size of a map is an even number of cells')
  const maker = new Maker(plan), { land, trees, things, water } = maker
  plan.build(maker)

  const numbers = maker.starts.map(start => start.number).sort((p, q) => p - q)
  if (numbers.length !== plan.players || numbers.some((number, i) => number !== i + 1)) throw new Error(`${plan.players} players, but the starts are ${numbers.join(', ')}`)

  // The same to the last bit at each copy.
  for (let k = 0; k < land.heights.length; k++) {
    const p = land.point(k)
    for (const turn of maker.turns) land.heights[land.index(turned(turn, p))] = land.heights[k]!
  }
  const heights = land.bytes()

  while (trees.length > MAX_TREES) trees[Math.floor(maker.chance.next() * trees.length)] = trees.pop()!
  const roads = things.filter(thing => thing.flags & 2).length
  if (roads > MAX_ROADS) throw new Error(`${roads} pieces of road, and the original has room for about ${MAX_ROADS}`)
  if (maker.hasWater) {
    const far = 70 * 10, end = plan.size * 10 + far, z = water * 0.625
    maker.areas.push({ name: '', isWater: true, points: [[-far, -far, z], [end, -far, z], [end, end, z], [-far, end, z]] })
  }
  const { look } = plan, roles = look.layers.map(({ role }) => role), kinds = chooseTextures(maker, heights, (role: Role) => roles.indexOf(role)), { width, border } = land
  const starts = maker.starts.map(({ number, at, front }): MapStart => ({ number, at: maker.units(at), front: maker.units(front) }))
  const ways = waysFor({ width, height: width, border, heights, areas: maker.areas, things, starts })
  const teams = Object.entries(plan.teams ?? {}).map(([count, sides]) => [`teams${count}`, sides.map(side => side.join(' ')).join(', ')])
  return {
    width, height: width, border, heights, kinds, textures: look.layers, things: [...ways.things, ...things, ...trees], areas: [...maker.areas, ...ways.areas], links: ways.links, starts,
    world: { weather: look.isSnowing ? 1 : 0, compression: 1, ...Object.fromEntries(teams) },
    timeOfDay: look.timeOfDay, lights: [look.lights, look.lights, look.lights, look.lights], shadow: 0x7fa0a0a0,
  }
}
