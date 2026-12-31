// The textures that the plans use. They are only named here: the pictures lie in the player's own copy of the game. The colours are ours, for the small picture of a map.

export type Colour = readonly [number, number, number]

export interface Ground { name: string; tiles: number; colour: Colour }
const ground = (name: string, tiles: number, ...colour: [number, number, number]): Ground => ({ name, tiles, colour })

export const GROUNDS = {
  bedDark: ground('DirtMediumType1', 4, 58, 62, 58), bedSand: ground('SandMediumType2', 4, 150, 128, 88), mud: ground('DirtMediumType5', 4, 118, 108, 92),
  ash: ground('DirtMediumType14', 4, 104, 100, 104), ashSmooth: ground('DirtMediumType7', 4, 138, 138, 146), ashSand: ground('SandMediumType1', 4, 130, 124, 116), cinders: ground('RocksType4', 2, 88, 94, 86), cindersRust: ground('DirtType3', 2, 104, 76, 58),
  heath: ground('GrassMediumType4', 4, 98, 92, 82), heathBrown: ground('GrassMediumType9', 4, 104, 84, 62), heathGreen: ground('GrassMediumType3', 4, 84, 94, 64), moss: ground('GrassMediumType37d', 4, 92, 84, 48),
  lava: ground('CliffMediumType23', 4, 88, 84, 80), lavaBlue: ground('CliffMediumType10', 4, 86, 88, 96), lavaTop: ground('CliffMediumType12', 4, 82, 84, 92),
  snow: ground('SnowLargeType1', 6, 226, 228, 232), snowRough: ground('SnowType6', 4, 214, 216, 220), snowStones: ground('SnowType4', 2, 200, 204, 210), snowGrass: ground('SnowType7c', 4, 204, 208, 186), snowMeadow: ground('SnowType7b', 4, 184, 190, 146),
  snowDirt: ground('DirtSnowType1', 4, 196, 190, 188), snowRocks: ground('RocksMediumType1Snow', 4, 186, 188, 192), ice: ground('SandMediumType9blue4', 4, 206, 224, 232), iceBlue: ground('SandMediumType9blue3', 4, 158, 180, 194),
  snowCliff: ground('CliffMediumType17bsnowy', 4, 158, 152, 152), snowPeak: ground('CliffMediumType22', 4, 210, 210, 212), snowPaved: ground('ConcreteMediumType1Snow', 4, 178, 180, 182),
  grass: ground('GrassMediumType22', 4, 124, 134, 80), grassLight: ground('GrassMediumType13Light', 4, 134, 152, 92), grassDeep: ground('GrassMediumType7', 4, 84, 116, 44), grassFlowers: ground('GrassMediumType33', 4, 98, 132, 62), grassDry: ground('GrassMediumType5', 4, 146, 138, 104),
  grassMown: ground('GrassMediumType37f', 4, 128, 142, 58), grassDark: ground('GrassMediumType12', 4, 98, 110, 70), grassStones: ground('GrassMediumType15', 4, 128, 140, 96), grassOlive: ground('GrassMediumType21', 4, 122, 118, 62), leaves: ground('GrassMediumType17', 4, 118, 116, 72),
  crops: ground('CropsType1', 4, 126, 130, 72), stubble: ground('GrassMediumType29', 4, 188, 164, 112), earth: ground('DirtMediumType3', 4, 170, 150, 126), plough: ground('GrassMediumType11b', 4, 112, 94, 72),
  greenCliff: ground('CliffMediumType15b', 4, 122, 116, 92), greyCliff: ground('CliffMediumType9b', 4, 148, 138, 114), greenScree: ground('GrassMediumType16', 4, 132, 130, 108),
  sand: ground('SandLargeType3', 6, 214, 180, 124), sandRocky: ground('SandMediumType10', 4, 204, 170, 114), sandGold: ground('SandMediumType11', 4, 210, 158, 70), sandPale: ground('SandLargeType3Light', 6, 226, 208, 152), sandWaves: ground('SandType3wavy', 2, 200, 154, 80),
  sandCracked: ground('SandMediumType5', 4, 222, 200, 150), sandGrass: ground('SandMediumType12Grassy', 4, 178, 158, 98), sandBush: ground('SandMediumType8', 4, 184, 160, 104), sandStones: ground('SandMediumType7Rocky', 4, 206, 178, 130), sandWet: ground('SandType3wet', 2, 144, 114, 64), salt: ground('SandMediumType14light', 4, 240, 234, 208),
  sandScree: ground('RocksMediumType1', 4, 196, 166, 116), sandCliff: ground('CliffLargeType11', 10, 190, 154, 90), sandCliffPale: ground('CliffMediumType20', 4, 200, 164, 110), sandTop: ground('CliffLargeType12', 10, 176, 140, 86), tar: ground('DirtMediumType2', 4, 60, 58, 46),
  asphalt: ground('AsphaltType1', 2, 104, 100, 92), asphaltDark: ground('AsphaltType3', 2, 84, 88, 90), concrete: ground('ConcreteMediumType1', 4, 152, 152, 152), concreteWorn: ground('ConcreteType4', 2, 150, 144, 134), slabs: ground('RocksType7', 2, 146, 142, 136), cobbles: ground('Cobble01', 4, 140, 120, 96), cobblesRound: ground('CobblestoneType1', 2, 122, 112, 92),
} as const satisfies Record<string, Ground>
export type GroundName = keyof typeof GROUNDS
