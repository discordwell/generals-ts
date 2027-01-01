// The Last Pass, for the tower defence in packs/towers: high ground for two, and through it one deep road in three long legs from the gate to the last house. Who walks down there cannot come up, and who builds up here cannot bar the way.
//   node tools/maps.ts tools/maps/packs/the-last-pass.ts --to packs/towers/maps

import { MEADOWS } from '../looks.ts'
import type { MapPlan } from '../maker.ts'
import type { Point } from '../shape.ts'

/** The middle of the road. packs/towers/events names its bends. */
const ROAD: readonly Point[] = [[-36, 38], [-10, 38], [18, 38], [32, 35], [37, 19], [32, 4], [18, 0], [-18, 0], [-32, -4], [-37, -19], [-32, -35], [-18, -38], [10, -38], [36, -38]]

export const plan: MapPlan = {
  name: 'The Last Pass', players: 2, hasComputers: false, size: 120, seed: 7, symmetry: 'none', look: MEADOWS, ground: 104, teams: { 2: [[1], [2]] },
  build(map) {
    map.waves(5, 50)
    // Mountains all around, so that nobody asks what lies behind
    for (const line of [[[-62, 64], [0, 66], [62, 64]], [[-62, -64], [0, -66], [62, -64]], [[-65, 64], [-66, 0], [-65, -64]], [[65, 64], [66, 0], [65, -64]]] as Point[][]) map.range(line, { width: 9, height: 90 })
    // As deep as a wall has to be that nobody climbs, and no deeper: behind a higher one a tower in the middle between two legs sees nobody on the road.
    map.way(ROAD, { width: 9, heights: [66, 66] })
    map.paint('worn', ROAD, 7)
    map.apart.push(ROAD[0]!)
    // No tree grows on it.
    map.land.nearLine(ROAD, 6, k => { map.taken[k]! |= 1 })
    // Between the legs, on the same height as all that can be built on
    map.starts.push({ number: 1, at: [0, 19], front: [0, 38] }, { number: 2, at: [0, -19], front: [0, -38] })
    for (const at of [[0, 19], [0, -19]] as const) map.paint('yard', [at], 9)
    map.put('FarmHouse', [46, -38], Math.PI, { room: 5 })
    for (const at of [[-50, 44], [-44, 12], [52, 48], [46, -12], [-50, -44], [22, -51], [-20, 51]] as const) map.rocks(at)
    map.wood([[-54, 54], [-20, 55], [-24, 50], [-52, 48]], { density: 0.2 })
    map.wood([[50, 54], [55, 10], [51, 12], [48, 42]], { density: 0.2 })
    map.wood([[-54, -52], [30, -55], [30, -50], [-52, -46]], { density: 0.16 })
    map.scatter({ density: 0.004 })
  },
}
