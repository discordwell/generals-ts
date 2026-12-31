// A flat and empty map of ours, made in memory and put beside those of the game's files.
import { MapUtilFile, mountFolder } from '../../src/engine/all.ts'
import { writeCache } from '../../tools/maps/cache.ts'
import { DAYLIGHT } from '../../tools/maps/looks.ts'
import { type MapFile, writeMap } from '../../tools/maps/mapfile.ts'

const BORDER = 10
/** Of the ground, in the steps of the file. */
const LEVEL = 32

export const flatName = (width: number): string => `Flat ${width}`

/** `width` in units of the world. Before the engine is made. */
export function mountFlat(widths: readonly number[]): void {
  for (const width of widths) {
    const corners = width / 10 + 2 * BORDER, size = corners * corners, name = flatName(width)
    const start = (number: number, x: number, y: number) => ({ number, at: [x, y] as const, front: [width / 2, width / 2] as const })
    // Both bases stand at the left edge, so that the rest is free.
    const starts = [start(1, 200, 200), start(2, 200, width - 200)]
    const map: MapFile = {
      width: corners, height: corners, border: BORDER, heights: new Uint8Array(size).fill(LEVEL), kinds: new Uint8Array(size), textures: [{ name: 'GrassMediumType1', tiles: 4 }], areas: [], starts, links: [],
      things: starts.map(({ number, at: [x, y] }) => ({ name: '*Waypoints/Waypoint', x, y, angle: 0, flags: 0, properties: { waypointID: number, waypointName: `Player_${number}_Start`, waypointPathLabel1: '', waypointPathLabel2: '', waypointPathLabel3: '', waypointPathBiDirectional: false } })),
      world: { weather: 0, compression: 1 }, timeOfDay: 2, lights: [DAYLIGHT, DAYLIGHT, DAYLIGHT, DAYLIGHT], shadow: 0x7fa0a0a0,
    }
    const bytes = writeMap(map), files = new Map([[`${name}.map`, bytes], ['MapCache.ini', new TextEncoder().encode(writeCache(name, map, bytes))]])
    mountFolder(`Maps\\${name}`, {
      list: path => (path === '' ? [...files].map(([name, { length }]) => ({ name, isDirectory: false, size: length, time: 0 })) : []),
      read(path, offset, buffer) {
        const part = files.get(path)!.subarray(offset, offset + buffer.length)
        buffer.set(part)
        return part.length
      },
    })
  }
  MapUtilFile.m_ownMaps = widths.map(flatName)
}
