// What a new map and the strokes of the editor (strokes.ts) take for each kind of country: textures, trees, houses, roads and light. All of it is only named: it lies in the player's own copy of the game. The lists are those of our map maker (tools/maps).

import { MEADOWS } from '../../tools/maps/looks.ts'
import { GROUNDS, type GroundName } from '../../tools/maps/scape/grounds.ts'
import { HOUSES, STONES, TREES } from '../../tools/maps/scape/kinds.ts'
import { day } from '../../tools/maps/scape/lights.ts'

type Light = readonly number[]
export interface House { readonly name: string; /** Half of its length and depth */ readonly long: number; readonly deep: number }
export type Use = 'bed' | 'shore' | 'ground' | 'lush' | 'dry' | 'worn' | 'yard' | 'cliff'
export interface Country {
  readonly title: string
  /** The later ones lie over the earlier ones where they meet. */
  readonly textures: readonly { readonly use: Use; readonly name: string; readonly wide: number }[]
  readonly trees: readonly string[]
  readonly rocks: readonly string[]
  readonly houses: readonly House[]
  readonly road: string
  readonly street: string
  readonly bridge: string
  /** `weather` of a map: 1 is snow. */
  readonly weather: number
  readonly lights: Lit
}
type Lit = ReturnType<typeof day>

const of = (...uses: readonly (readonly [Use, GroundName])[]): Country['textures'] => uses.map(([use, name]) => ({ use, name: GROUNDS[name].name, wide: GROUNDS[name].tiles }))
const common = { road: MEADOWS.road, street: MEADOWS.street, bridge: MEADOWS.bridge, weather: 0 }
export const COUNTRIES = {
  green: {
    ...common, title: 'Green', textures: of(['bed', 'bedDark'], ['shore', 'mud'], ['ground', 'grass'], ['lush', 'grassFlowers'], ['dry', 'grassDry'], ['worn', 'earth'], ['yard', 'grassOlive'], ['cliff', 'greenCliff']),
    trees: [...TREES.green, ...TREES.bushes], rocks: STONES.grey, houses: HOUSES.village, lights: day([1, 0.98, 0.88], [0.24, 0.23, 0.22], [-0.82, 0.3, -0.48]),
  },
  autumn: {
    ...common, title: 'Autumn', textures: of(['bed', 'bedDark'], ['shore', 'mud'], ['ground', 'grassOlive'], ['lush', 'leaves'], ['dry', 'stubble'], ['worn', 'earth'], ['yard', 'grassDry'], ['cliff', 'greyCliff']),
    trees: TREES.autumn, rocks: STONES.grey, houses: HOUSES.village, lights: day([1, 0.72, 0.46], [0.38, 0.33, 0.42], [-0.8, -0.24, -0.55], [0.24, 0.22, 0.34]),
  },
  desert: {
    ...common, title: 'Desert', textures: of(['bed', 'bedSand'], ['shore', 'sandWet'], ['ground', 'sand'], ['lush', 'sandGrass'], ['dry', 'sandRocky'], ['worn', 'sandPale'], ['yard', 'sandStones'], ['cliff', 'sandCliff']),
    trees: TREES.dry, rocks: STONES.brown, houses: HOUSES.mud, lights: day([1, 0.95, 0.84], [0.35, 0.34, 0.35], [-0.82, 0.3, -0.52]),
  },
  winter: {
    ...common, title: 'Winter', textures: of(['bed', 'iceBlue'], ['shore', 'ice'], ['ground', 'snow'], ['lush', 'snowRough'], ['dry', 'snowGrass'], ['worn', 'snowDirt'], ['yard', 'snowPaved'], ['cliff', 'snowCliff']),
    trees: TREES.snow, rocks: STONES.snow, houses: HOUSES.alpine, weather: 1, lights: day([1, 0.96, 0.88], [0.5, 0.53, 0.62], [-0.72, 0.4, -0.6], [0.24, 0.28, 0.36]),
  },
} as const satisfies Record<string, Country>
export type CountryName = keyof typeof COUNTRIES
/** With what this game knows: some houses came with Zero Hour. */
export function countryIn(name: CountryName, knows: (thing: string) => boolean): Country {
  const country: Country = COUNTRIES[name]
  return { ...country, trees: country.trees.filter(knows), rocks: country.rocks.filter(knows), houses: country.houses.filter(({ name }) => knows(name)) }
}
export const isCountry = (name: string): name is CountryName => name in COUNTRIES

/** The light of a night, for every country */
export const NIGHT = day([0.42, 0.44, 0.66], [0.26, 0.27, 0.44], [-0.5, 0.4, -0.76], [0.14, 0.14, 0.26], [0.1, 0.09, 0.1])
/** As a map's file has them for one hour: one for the ground, three for things, and two more for the ground */
export function lightsOf({ ground, things }: Lit): readonly Light[] {
  const plain = ({ ambient, diffuse, towards }: Lit['ground'][number]): Light => [...ambient, ...diffuse, ...towards]
  return [plain(ground[0]), ...things.map(plain), plain(ground[1]), plain(ground[2])]
}
/** The country that a map looks most like, by the textures that lie on it */
export function countryOf(textures: readonly { readonly name: string }[]): CountryName {
  const names = new Set(textures.map(({ name }) => name)), count = (country: Country): number => country.textures.filter(({ name }) => names.has(name)).length
  const best = (Object.keys(COUNTRIES) as CountryName[]).reduce((a, b) => (count(COUNTRIES[b]) > count(COUNTRIES[a]) ? b : a))
  if (count(COUNTRIES[best]) > 1) return best
  const has = (word: RegExp): number => textures.filter(({ name }) => word.test(name)).length, sand = has(/sand|desert/i), snow = has(/snow|ice/i), grass = has(/grass/i)
  return snow > Math.max(sand, grass) ? 'winter' : sand > grass ? 'desert' : 'green'
}
