// Snow Hill, for packs/hill: a round valley in winter with one hill in its middle, and eight places around it that are all as far from the top.
//   node tools/maps.ts tools/maps/packs/snow-hill.ts --to packs/hill/maps

import { type Look, MEADOWS, type Role } from '../looks.ts'
import { day } from '../scape/lights.ts'
import type { MapPlan } from '../maker.ts'
import { GROUNDS, type GroundName } from '../scape/grounds.ts'
import { STONES, TREES } from '../scape/kinds.ts'
import type { Point } from '../shape.ts'

const snow: readonly [Role, GroundName][] = [['bed', 'iceBlue'], ['shore', 'ice'], ['ground', 'snow'], ['lush', 'snowRough'], ['dry', 'snowRough'], ['worn', 'snowDirt'], ['yard', 'ice'], ['stones', 'snowRough'], ['cliff', 'snowCliff'], ['top', 'snowPeak']]
const WINTER: Look = { ...MEADOWS, layers: snow.map(([role, name]) => ({ role, ...GROUNDS[name] })), trees: TREES.snow, rocks: STONES.snow, houses: [], landmarks: [], timeOfDay: 2, isSnowing: true, lights: day([1, 0.96, 0.88], [0.5, 0.53, 0.62], [-0.72, 0.4, -0.6], [0.24, 0.28, 0.36]) }

export const plan: MapPlan = {
  name: 'Snow Hill', players: 8, hasComputers: false, size: 76, seed: 24, symmetry: 'mirror8', look: WINTER, ground: 48,
  teams: { 2: [[1, 2, 3, 4], [5, 6, 7, 8]], 4: [[1, 2], [3, 4], [5, 6], [7, 8]] },
  build(map) {
    map.waves(3, 30)
    // The hill: soft enough to walk up everywhere, and flat on top
    map.hill([0, 0], 24, 78)
    map.way([[0, 0]], { width: 6 })
    map.paint('yard', [[0, 0]], 11, 0.1)
    map.range([[-60, 47], [0, 47], [60, 47]], { width: 10, height: 80 })
    // To hide behind on the way up
    for (const at of [[17, 0], [14, 14]] as const) map.rocks(at, ['RockClusterMediumSnow01'])
    map.rocks([27, 20])
    // 1 and 2 face each other, so do 3 and 4, and so on: two people begin as far apart as one can
    const at: Point = [29, 12], turns = map.turns.map(([a, b, c, d]): Point => [a * at[0] + b * at[1], c * at[0] + d * at[1]]), round = [...turns].sort((p, q) => Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0]))
    for (const [i, number] of [1, 3, 5, 7, 2, 4, 6, 8].entries()) map.starts.push({ number, at: round[i]!, front: [0, 0] })
    for (const p of round) map.paint('worn', [p], 4)
    map.wood([[33, -4], [37, -4], [37, 4], [33, 4]], { density: 0.3 })
    map.wood([[32, 24], [37, 26], [30, 37], [24, 33]], { density: 0.3 })
    map.scatter({ density: 0.004, kinds: [...TREES.bareSnow] })
  },
}
