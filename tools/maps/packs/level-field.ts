// Level Field: grass without a stone, for the fight of two rows of units (src/packs/rows.ts). No menu shows it.
//   node tools/maps.ts tools/maps/packs/level-field.ts --to maps/hidden

import { MEADOWS } from '../looks.ts'
import type { MapPlan } from '../maker.ts'

export const plan: MapPlan = {
  name: 'Level Field', players: 3, hasComputers: false, size: 160, seed: 5, symmetry: 'none', look: MEADOWS, ground: 48,
  build(map) {
    // Whoever looks on sees the middle. The two whose rows they are begin in the west and in the east.
    map.starts.push({ number: 1, at: [0, -6], front: [0, 0] }, { number: 2, at: [-50, 0], front: [0, 0] }, { number: 3, at: [50, 0], front: [0, 0] })
  },
}
