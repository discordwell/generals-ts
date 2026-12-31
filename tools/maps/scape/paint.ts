// Which texture lies where: by how steep it is, how near rocks, water and roads are, and by patches that no plain lacks.

import { settle } from '../tiles.ts'
import { type Ground, type GroundName, GROUNDS } from './grounds.ts'
import { CELL } from './land.ts'
import type { Scene } from './scene.ts'
import { layers, type Noise, noise } from './shape.ts'

/** The textures of one kind of country. */
export interface Palette {
  ground: GroundName
  /** Patches of others in it: how large, and how much of the ground they take, 0 to 1. The later ones lie on top. */
  patches: readonly { ground: GroundName; size: number; share: number; where?: (at: number) => boolean }[]
  bed: GroundName
  shore: GroundName
  /** Behind the shore. */
  bank: GroundName
  /** At the foot of rocks. */
  scree: GroundName
  cliff: GroundName
  /** Where nobody goes and it is not steep. */
  wild: GroundName
  /** High up. */
  top: GroundName
  high: number
  /** Where many drive, and around houses. */
  worn: GroundName
  yard: GroundName
}

export function paint(scene: Scene, order: readonly GroundName[], palette: (at: number, x: number, y: number) => Palette): { kinds: Uint8Array; grounds: Ground[] } {
  const { land, seed } = scene, { across, up } = land, kinds = new Uint8Array(across * up)
  const number = new Map(order.map((name, k) => [name, k])), rag = noise(seed + 41, 55), fine = noise(seed + 42, 23), rough = layers(seed + 43, 420, 3)
  const patches = new Map<string, Noise>()
  const patch = (size: number, k: number): Noise => {
    const key = `${size} ${k}`
    let found = patches.get(key)
    if (!found) patches.set(key, found = layers(seed + 200 + k * 17 + size, size, 4))
    return found
  }
  const of = (name: GroundName): number => {
    const k = number.get(name)
    if (k === undefined) throw new Error(`the order of the grounds lacks ${name}`)
    return k
  }
  for (let j = 0, at = 0; j < up; j++) {
    for (let i = 0; i < across; i++, at++) {
      const x = i * CELL, y = j * CELL, look = palette(at, x, y), r = rag(x, y), f = fine(x, y), slope = land.slope(at), shore = land.shore[at]!, height = land.height[at]!
      const pick = (): GroundName => {
        const painted = scene.painted[at]
        if (slope > 0.72 + 0.12 * f && shore > 4) return height > look.high + 14 * r ? look.top : look.cliff
        if (painted) return painted
        if (shore < -8 + 5 * f) return look.bed
        if (shore < 10 + 9 * r) return look.shore
        if (land.far[at]! > 0) return height > look.high + 14 * r ? look.top : slope > 0.42 + 0.1 * r ? look.scree : look.wild
        const role = scene.roles.get(at)
        if (role) return look[role]
        if (land.room[at]! < 24 + 34 * rough(x, y) + 8 * f || slope > 0.42 + 0.1 * r) return look.scree
        if (shore < 34 + 40 * rough(x + 999, y) + 9 * r) return look.bank
        for (let k = look.patches.length - 1; k >= 0; k--) {
          const { ground, size, share, where } = look.patches[k]!
          if (where && !where(at)) continue
          // Of a noise like this about so much lies above.
          if (patch(size, k)(x, y) + 0.12 * r + 0.06 * f > 0.62 - 1.15 * share) return ground
        }
        return look.ground
      }
      kinds[at] = of(pick())
    }
  }
  settle(kinds, across, up)
  return { kinds, grounds: order.map(name => GROUNDS[name]) }
}
