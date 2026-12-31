// Which texture lies where: by height, slope and wetness, with patches of other grass or sand so that no plain is all the same, and what the plan has painted.

import type { Role } from './looks.ts'
import type { Maker } from './maker.ts'
import { settle } from './tiles.ts'

export function chooseTextures(maker: Maker, heights: Uint8Array, number: (role: Role) => number): Uint8Array {
  const { land, water, hasWater, painted, plan } = maker, { width } = land, kinds = new Uint8Array(heights.length)
  const patches = land.field(70, 4, 20), dry = land.field(46, 4, 21), fine = land.field(7, 2, 22), plain = plan.ground ?? 48
  const [bed, shore, ground, lush, dryGround, stones, cliff, top] = (['bed', 'shore', 'ground', 'lush', 'dry', 'stones', 'cliff', 'top'] as const).map(number) as [number, number, number, number, number, number, number, number]
  for (let j = 0; j < width; j++) {
    for (let i = 0; i < width; i++) {
      const k = j * width + i, h = heights[k]!, over = h - water
      let steep = 0
      for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const) {
        if (i + x >= 0 && i + x < width && j + y >= 0 && j + y < width) steep = Math.max(steep, Math.abs(heights[k + y * width + x]! - h) / (x && y ? 1.3 : 1))
      }
      const wet = hasWater ? over + 3 * fine[k]! : Infinity
      const role = painted.get(k)
      kinds[k] = steep >= 13 + 3 * fine[k]! ? (h > plain + plan.look.top + 14 * fine[k]! ? top : cliff)
        : wet < -1 ? bed
        : wet < 6 ? shore
        : h > plain + plan.look.top + 14 * fine[k]! ? top
        : steep >= 8 + 2 * fine[k]! || h > plain + 62 + 12 * fine[k]! ? stones
        : role ? number(role)
        : wet < 15 || patches[k]! + 0.15 * fine[k]! > 0.42 ? lush
        : dry[k]! + 0.15 * fine[k]! > 0.45 ? dryGround
        : ground
    }
  }
  settle(kinds, width, width)
  return kinds
}
