// How the ground rises where nobody can go.

import { type Rise, TOP } from './land.ts'
import { crests, layers, soft } from './shape.ts'

/** Mountains with sharp crests over a steep foot. `high` says how high they are at a place, 0 to 1. */
export function alps(seed: number, { size = 1000, wall = 34, reach = 260, high = () => 1 }: { size?: number; wall?: number; reach?: number; high?: (x: number, y: number) => number } = {}): Rise {
  const crest = crests(seed, size, 5)
  return (x, y, far, foot) => {
    const low = foot + wall * soft(0, 28, far)
    return Math.min(TOP - 0.5, low + (TOP - low) * (0.12 + 1.05 * crest(x, y)) * soft(10, reach, far) * high(x, y))
  }
}

/** Table lands: steps of rock with ledges, and a flat top. */
export function tables(seed: number, { top = 118, steps = 3, ledge = 46 }: { top?: number; steps?: number; ledge?: number } = {}): Rise {
  const wide = layers(seed, 1500, 2), fine = layers(seed + 9, 210, 3)
  return (x, y, far, foot) => {
    const goal = top + 26 * wide(x, y)
    if (goal <= foot + 12) return foot + 34 * soft(0, 28, far)
    const each = (goal - foot) / steps, moved = far + 24 * fine(x, y)
    let height = foot
    for (let k = 0; k < steps; k++) {
      const at = k * ledge * (1 + 0.35 * fine(x + 5000 * k, y))
      height += each * (0.86 * soft(at, at + 24, k === 0 ? far : moved) + 0.14 * soft(at + 24, at + 24 + ledge, moved))
    }
    return Math.min(TOP - 0.5, height + 5 * fine(x, y) * soft(60, 200, far))
  }
}

/** Low rough ground: old lava, heaps of stones, wooded knolls. */
export function rough(seed: number, { wall = 34, more = 44, slow = 0.4, size = 280 }: { wall?: number; more?: number; slow?: number; size?: number } = {}): Rise {
  const fine = crests(seed, size, 4)
  return (x, y, far, foot) => Math.min(TOP - 0.5, foot + wall * soft(0, 28, far) + Math.min(more, far * slow) * (0.3 + 1.1 * fine(x, y)))
}
