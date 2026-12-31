// Trees, stones and houses by the kind of country. They are only named here, by the names that they have in the player's own copy of the game.

import type { House } from './scene.ts'

export const TREES = {
  green: ['TreeDogwood1', 'TreeDogwood2', 'TreeDogwood3', 'TreeDogwood7', 'TreeDogwood8', 'TreeBirch01', 'TreeBirch02', 'TreeMaple1', 'TreeOak1'],
  water: ['TreeWillow01', 'TreeWillow02', 'TreeWillow03', 'TreeDogwood4', 'TreeBirch03', 'Bush01'],
  pines: ['TreePine', 'TreePine2', 'TreePine3', 'TreeSpruce', 'TreeSpruce2', 'TreeFir02', 'TreeFir04'],
  autumn: ['TreeOakFall1', 'TreeOakFall2', 'TreeOakFall3', 'TreeOakFall4', 'TreeOakFall6', 'TreeOakFall7', 'TreeMaple04', 'TreePine', 'TreePine2', 'TreeSpruce04'],
  snow: ['TreePineSnow', 'TreePine5snow2', 'TreePine3snow', 'TreeSpruceSnow', 'TreePine5snow', 'TreeFir01snow', 'TreeSpruce04Snow', 'TreePine4snow'],
  bareSnow: ['TreeDogwood1Snow', 'TreeOak01Snow', 'Bush13Snow', 'Bush12Snow', 'Bush14Snow'],
  palms: ['TreePalm1', 'TreePalm2', 'TreePalm03', 'TreePalm04', 'TreePalm1short', 'TreePalm2short'],
  dry: ['Bush11', 'Bush11', 'DesertShrub06', 'DesertShrub09', 'DesertShrub10', 'DesertShrub11', 'TreeDogwood8', 'Bush05'],
  south: ['TreeCypress01', 'TreeCypress02', 'TreeOak1', 'TreeOrangeTree01', 'TreeCypress01'],
  bushes: ['Bush01', 'Bush02', 'Bush03', 'Bush06'],
  dead: ['TreeBurnedStump', 'TreeOakStump', 'TreePineStump', 'Bush05', 'Bush07'],
} as const satisfies Record<string, readonly string[]>

export const STONES = {
  grey: ['RockClusterLarge01', 'RockClusterMedium01', 'RockClusterSmall01', 'Rocks1', 'Rocks2', 'Rocks3'],
  brown: ['Rocks1Brown', 'Rocks2Brown', 'Rocks3Brown'],
  snow: ['RockClusterLargeSnow01', 'RockClusterMediumSnow01', 'RockClusterSmallSnow01'],
} as const satisfies Record<string, readonly string[]>

const house = (name: string, long: number, deep: number): House => ({ name, long, deep })
export const HOUSES = {
  town: [house('GermanTownHouse1', 25, 16), house('GermanTownHouse2', 27, 16), house('GermanPub01', 16, 19), house('GermanPub02', 29, 19)],
  village: [house('GermanCotage01', 39, 37), house('FarmHouse', 25, 16), house('GermanTownHouse2', 27, 16), house('GermanTownHouse1', 25, 16), house('BarnShed', 22, 26)],
  huts: [house('RiverHouse01', 12, 16), house('RiverHouse02', 20, 32), house('Shack', 12, 16), house('GermanCotage01', 39, 37)],
  alpine: [house('Chalet', 25, 55), house('Chalet2', 25, 55), house('Chalet3', 25, 55), house('GermanTownHouse2', 27, 16), house('GermanCotage01', 39, 37)],
  mud: [house('MogadishuHouse01', 26, 21), house('MogadishuHouse02', 23, 32), house('MogadishuHouse05', 25, 28), house('MogadishuHouse06', 30, 21), house('MogadishuHouse10', 25, 28), house('MogadishuHouse11', 30, 21), house('MogadishuHouse15', 22, 32),
    house('MogadishuHouse17', 21, 24), house('MogadishuArchedHouse', 20, 16), house('MogadishuShop01', 20, 20), house('MogadishuShop02', 20, 20), house('MogadishuGarage', 20, 20)],
  dusty: [house('StanApartment02', 26, 22), house('StanConvenienceStore02', 20, 20), house('StanSmallRetail01', 18, 20), house('StanSmallRetail02', 24, 20), house('StanSmallRetail03', 18, 20), house('StanRestaurant01', 20, 25), house('StanRestaurant02', 20, 20), house('MogadishuHighrise02', 20, 32)],
  works: [house('IndustrialBuilding01', 72, 31), house('IndustrialBuilding02', 61, 33), house('WaterfrontWherehouse01', 40, 22), house('WaterfrontWherehouse02', 23, 29), house('VehicleHanger01', 23, 30)],
} as const satisfies Record<string, readonly House[]>
