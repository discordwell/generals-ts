// What the game wants to know of a map before it opens it: size, checksum, starts and supplies, as in the MapCache.ini of the game's files (MapCache::writeCacheINI).

import { CRC } from '../../src/engine/crc.ts'
import { AsciiStringToQuotedPrintable } from '../../src/engine/quotedprintable.ts'
import type { MapFile } from './mapfile.ts'
import type { Point } from './shape.ts'

const keyOf = (name: string): string => `MapCache ${AsciiStringToQuotedPrintable(`maps\\${name}\\${name}.map`.toLowerCase())}`
const sumOf = (bytes: Uint8Array): number => {
  const sum = new CRC()
  sum.computeCRC(bytes, bytes.length)
  return sum.get()
}

export function writeCache(name: string, { width, height, border, starts, things }: MapFile, bytes: Uint8Array): string {
  const place = ([x, y]: Point): string => `X:${x.toFixed(2)} Y:${y.toFixed(2)} Z:0.00`
  const lines = [
    keyOf(name), `fileSize = ${bytes.length}`, `fileCRC = ${sumOf(bytes)}`, 'timestampLo = 0', 'timestampHi = 0', 'isOfficial = yes',
    'isMultiplayer = yes', `numPlayers = ${starts.length}`, `extentMin = ${place([0, 0])}`, `extentMax = ${place([(width - 2 * border) * 10, (height - 2 * border) * 10])}`,
  ]
  for (const { number, at } of [...starts].sort((p, q) => p.number - q.number)) lines.push(`Player_${number}_Start = ${place(at)}`)
  for (const thing of things) {
    if (thing.name === 'SupplyDock') lines.push(`supplyPosition = ${place([thing.x, thing.y])}`)
    else if (/^Tech/.test(thing.name)) lines.push(`techPosition = ${place([thing.x, thing.y])}`)
  }
  return `${lines.join('\n  ')}\nEND\n`
}

/** Under which name an earlier file of a map is kept, and what the game wants to know of it: fileOfGame in src/engine/maputil.ts finds it there for a recording that was made on it. Not official: no room deals it out by chance. */
export function oldOne(name: string, bytes: Uint8Array, cache: string, until: Date): { name: string; cache: string } {
  const old = `${name} ${until.toISOString().slice(0, 13)} ${sumOf(bytes).toString(16).toUpperCase().padStart(8, '0')}`
  return { name: old, cache: cache.replace(/^.*/, keyOf(old)).replace('isOfficial = yes', 'isOfficial = no') }
}
