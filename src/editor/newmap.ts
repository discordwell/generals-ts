// A new map: ground of one country, level or with hills, and the people of a mission: you, an enemy and civilians.

import { noise } from '../../tools/maps/shape.ts'
import { COUNTRIES, type CountryName, lightsOf, NIGHT, type Use } from './countries.ts'
import { change, MapDoc } from './doc.ts'
import { GroundWork } from './ground.ts'
import type { Ground, MapData } from './map.ts'
import { newSide } from './people.ts'

/** Cells around what is played on, which one sees and nobody enters */
const BORDER = 30
/** How high the ground lies before anything is done to it: there is room below for rivers. */
const LEVEL = 48

export interface NewMap {
  /** Cells on each side, without the border */
  readonly size: number
  readonly country: CountryName
  /** From 0, level, to 1 */
  readonly hills: number
  /** 1 morning, 2 afternoon, 3 evening, 4 night */
  readonly hour: number
  /** As FactionAmerica */
  readonly you: string
  readonly enemy: string
  readonly seed: number
}

export function newMap({ size, country: name, hills, hour, you, enemy, seed }: NewMap): MapData {
  const country = COUNTRIES[name], width = size + 2 * BORDER + 1, cells = width * width, heights = new Uint8Array(cells).fill(LEVEL)
  if (hills > 0) for (let k = 0; k < cells; k++) {
    const x = k % width, y = Math.floor(k / width)
    heights[k] = Math.round(Math.min(200, Math.max(30, LEVEL + 10 + hills * (26 * noise(x, y, 60, seed) + 12 * noise(x, y, 27, seed + 1)))))
  }
  const ground: Ground = {
    width, height: width, border: BORDER, sizes: [{ x: size, y: size }], heights, tiles: new Int16Array(cells), blends: new Int16Array(cells), thirds: new Int16Array(cells), cliffs: new Uint16Array(cells), closed: new Uint8Array(width * ((width + 7) >> 3)),
    textures: [], edgeTextures: [], blendKinds: [], cliffKinds: [],
  }
  const day = lightsOf(country.lights), map: MapData = {
    ground, world: { weather: country.weather, compression: 1 }, lights: { hour, lights: [...day, ...day, ...day, ...lightsOf(NIGHT)], shadow: 0x7fa0a0a0 },
    things: new Map(), areas: new Map(), links: new Map(), sides: new Map(), teams: new Map(), folders: new Map(), scripts: new Map(), texts: new Map(),
    rest: { file: { words: [], parts: [{ name: 'HeightMapData' }, { name: 'BlendTileData' }], versions: {} }, tileCount: 0, edgeCount: 0, noCliffs: 1, closed: ground.closed, wide: ground.closed, blendKinds: ground.blendKinds, cliffKinds: ground.cliffKinds },
  }
  // All textures of the country lie ready, so that one can paint with them at once. Here and there the ground is lush, or dry.
  const work = new GroundWork(ground), of = Object.fromEntries(country.textures.map(({ use, name, wide }) => [use, work.texture(name, wide)!])) as Record<Use, number>
  work.cover(k => {
    const grown = noise(k % width, Math.floor(k / width), 22, seed + 2)
    return grown > 0.34 ? of.lush : grown < -0.42 ? of.dry : of.ground
  })
  change(map, work.changes())
  const doc = new MapDoc(map), newId = (): number => doc.newId(), does = (changes: Parameters<MapDoc['do']>[1]): void => doc.do('', changes)
  does([{ in: 'sides', was: null, is: { id: newId(), props: { playerName: '', playerIsHuman: false, playerDisplayName: { text: 'Neutral' }, playerFaction: '', playerAllies: '', playerEnemies: '' }, builds: [] } }, { in: 'teams', was: null, is: { id: newId(), props: { teamName: 'team', teamOwner: '', teamIsSingleton: true } } }])
  does(newSide(map, newId, 'PlyrCivilian', 'Civilians', 'FactionCivilian', false))
  does(newSide(map, newId, 'You', 'You', you, true))
  does(newSide(map, newId, 'Enemy', 'Enemy', enemy, false))
  const middle = size * 5
  does([{ in: 'things', was: null, is: { id: newId(), name: '*Waypoints/Waypoint', x: middle, y: middle, z: 0, angle: 0, flags: 0, props: { waypointID: 1, waypointName: 'InitialCameraPosition', originalOwner: 'team' } } }])
  return map
}
