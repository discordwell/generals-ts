// A level map with a field for each ground of ours and each that lies beside it on the maps of this repository, in the light of four times of the day: for tools/draw/outline.ts. Written anew each time, and never part of the game.

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { writeCache } from '../maps/cache.ts'
import { type MapFile, writeMap } from '../maps/mapfile.ts'
import { GROUNDS, type GroundName } from '../maps/scape/grounds.ts'
import { day } from '../maps/scape/lights.ts'
import { waysFor } from '../maps/ways.ts'

/** The light of our maps, a low sun for the morning, and the number of the time of the day in a map's file */
const LOOKS = {
  morning: { timeOfDay: 1, light: day([1, 0.92, 0.72], [0.55, 0.52, 0.46], [-0.84, -0.39, -0.37]) },
  day: { timeOfDay: 2, light: day([1, 0.95, 0.84], [0.35, 0.34, 0.35], [-0.82, 0.3, -0.52]) },
  evening: { timeOfDay: 3, light: day([1, 0.72, 0.46], [0.38, 0.33, 0.42], [-0.8, -0.24, -0.55], [0.24, 0.22, 0.34]) },
  night: { timeOfDay: 4, light: day([0.42, 0.44, 0.66], [0.26, 0.27, 0.44], [-0.5, 0.4, -0.76], [0.14, 0.14, 0.26], [0.1, 0.09, 0.1]) },
}
export type Time = keyof typeof LOOKS
export const TIMES = Object.keys(LOOKS) as Time[]

/** All that are drawn by ourselves (src/browser/owngrounds.ts), some of a kind where the game has lighter and darker ones */
export const FIELDS = ['grass', 'grassLight', 'grassDeep', 'grassDry', 'grassMown', 'grassOlive', 'sandGrass', 'sand', 'sandPale', 'sandWaves', 'earth', 'mud', 'sandStones', 'cinders', 'snow', 'snowRough', 'asphalt', 'concrete',
  'grassDark', 'grassFlowers', 'grassStones', 'leaves', 'moss', 'heath', 'heathGreen', 'heathBrown', 'stubble', 'plough', 'crops', 'greenScree'] as const satisfies GroundName[]
export type Field = (typeof FIELDS)[number]

/** Cells of a field, and fields beside each other */
const [WIDE, HIGH, ACROSS] = [72, 60, 6], BORDER = 30, CELL = 10

/** Where the middle of a field is, in the game's units */
export function middleOf(field: Field): { x: number; y: number } {
  const i = FIELDS.indexOf(field)
  return { x: (i % ACROSS + 0.5) * WIDE * CELL, y: (Math.floor(i / ACROSS) + 0.5) * HIGH * CELL }
}

/** Writes the map into `folder`, as --maps of tools/play.ts takes it. Its name */
export function writeGrounds(folder: string, time: Time): string {
  const name = `Grounds by ${time}`, [columns, rows] = [WIDE * ACROSS, HIGH * Math.ceil(FIELDS.length / ACROSS)], [width, height] = [columns + 2 * BORDER + 1, rows + 2 * BORDER + 1]
  const within = (k: number, most: number): number => Math.min(most - 1, Math.max(0, k - BORDER))
  const kinds = Uint8Array.from({ length: width * height }, (_, k) => Math.min(FIELDS.length - 1, Math.floor(within(Math.floor(k / width), rows) / HIGH) * ACROSS + Math.floor(within(k % width, columns) / WIDE)))
  const starts = [[0.02, 0.02], [0.98, 0.98]].map(([x, y], i) => ({ number: i + 1, at: [x! * columns * CELL, y! * rows * CELL] as const, front: [columns * CELL / 2, rows * CELL / 2] as const }))
  const { timeOfDay, light } = LOOKS[time]
  const map: MapFile = {
    width, height, border: BORDER, heights: new Uint8Array(width * height).fill(48), kinds, textures: FIELDS.map(field => GROUNDS[field]), things: [], areas: [], starts, links: [],
    world: { weather: 0, compression: 1 }, timeOfDay, lights: [light, light, light, light], shadow: 0x7fa0a0a0,
  }
  Object.assign(map, waysFor(map))
  const file = writeMap(map)
  mkdirSync(join(folder, name), { recursive: true })
  writeFileSync(join(folder, name, `${name}.map`), file)
  writeFileSync(join(folder, name, 'MapCache.ini'), writeCache(name, map, file))
  return name
}
