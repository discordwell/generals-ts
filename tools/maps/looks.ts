// How a map of tools/maps/maker.ts looks: which textures lie where, which trees, rocks and houses stand there, and the light. All of it is named only. It lies in the player's own copy of the game.

import type { Light, Lights } from './mapfile.ts'

/** What a texture is for. The later ones in a look lie over the earlier ones where they meet. */
export type Role = 'bed' | 'shore' | 'ground' | 'lush' | 'dry' | 'worn' | 'yard' | 'crops' | 'stones' | 'cliff' | 'top'

/** The name in Terrain.ini, how many tiles of 64 pixels the picture is wide, and a colour for the small picture of the map. */
export interface Layer { role: Role; name: string; tiles: number; colour: readonly [number, number, number] }

/** `long` and `deep` are half of its length and depth in the game's units. */
export interface House { name: string; long: number; deep: number }

export interface Look {
  layers: readonly Layer[]
  trees: readonly string[]
  rocks: readonly string[]
  houses: readonly House[]
  landmarks: readonly House[]
  road: string
  street: string
  bridge: string
  /** 1 morning, 2 afternoon, 3 evening, 4 night. */
  timeOfDay: 1 | 2 | 3 | 4
  isSnowing?: boolean
  /** The height, above the plain, from which the mountains are white or bare. */
  top: number
  lights: Lights
}

type Colour = readonly [number, number, number]
const light = (ambient: Colour, diffuse: Colour, towards: Colour): Light => ({ ambient, diffuse, towards })
const none: Colour = [0, 0, 0]
/** The sun, its light from the ground and from the sky. */
const day = (sun: Colour, shade: Colour, towards: Colour, sky: Colour = [0.22, 0.23, 0.3], back: Colour = [0.11, 0.11, 0.12]): Lights => {
  const lights = [light(shade, sun, towards), light(none, sky, [0.78, 0.6, -0.15]), light(none, back, [0.8, -0.5, -0.33])] as const
  return { ground: lights, things: lights }
}

export const DAYLIGHT = day([1, 0.98, 0.88], [0.24, 0.23, 0.22], [-0.82, 0.3, -0.48])

const GERMAN: readonly House[] = [
  { name: 'GermanTownHouse1', long: 25, deep: 16 }, { name: 'GermanTownHouse2', long: 27, deep: 16 }, { name: 'GermanCotage01', long: 39, deep: 37 }, { name: 'GermanPub02', long: 29, deep: 19 },
  { name: 'GermanPub01', long: 16, deep: 19 }, { name: 'Chalet', long: 25, deep: 55 }, { name: 'FarmHouse', long: 25, deep: 16 },
]
export const MEADOWS: Look = {
  layers: [
    { role: 'bed', name: 'DirtMediumType1', tiles: 4, colour: [70, 72, 62] },
    { role: 'shore', name: 'DirtMediumType5', tiles: 4, colour: [138, 130, 112] },
    { role: 'ground', name: 'GrassMediumType22', tiles: 4, colour: [120, 130, 76] },
    { role: 'lush', name: 'GrassMediumType33', tiles: 4, colour: [106, 130, 58] },
    { role: 'dry', name: 'GrassMediumType5', tiles: 4, colour: [148, 141, 104] },
    { role: 'worn', name: 'DirtMediumType3', tiles: 4, colour: [170, 152, 128] },
    { role: 'yard', name: 'GrassMediumType21', tiles: 4, colour: [126, 122, 70] },
    { role: 'crops', name: 'CropsType1', tiles: 4, colour: [140, 138, 70] },
    { role: 'stones', name: 'GrassMediumType16', tiles: 4, colour: [130, 128, 102] },
    { role: 'cliff', name: 'CliffMediumType15b', tiles: 4, colour: [118, 112, 90] },
    { role: 'top', name: 'CliffLargeType8', tiles: 6, colour: [146, 146, 138] },
  ],
  trees: ['TreeDogwood1', 'TreeDogwood2', 'TreeDogwood7', 'TreeBirch01', 'TreeBirch02', 'TreePine', 'TreePine2', 'TreeMaple1', 'Bush02'],
  rocks: ['RockClusterLarge01', 'RockClusterMedium01', 'RockClusterSmall01'],
  houses: GERMAN,
  landmarks: [{ name: 'GermanTownHall', long: 35, deep: 49 }, { name: 'BarnShed', long: 22, deep: 26 }],
  road: 'DirtRoad5', street: 'Cobblestone', bridge: 'EuropeanBridge',
  timeOfDay: 2, top: 110, lights: DAYLIGHT,
}
