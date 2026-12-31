// What the game wants to know of a map before it opens it: size, checksum, starts and supplies, as in the MapCache.ini of the game's files (MapCache::writeCacheINI).

import { CRC } from '../../src/engine/crc.ts'
import { AsciiStringToQuotedPrintable } from '../../src/engine/quotedprintable.ts'
import type { MapFile } from './mapfile.ts'
import type { Point } from './shape.ts'

/** MAX_SLOTS of the engine that reads it. */
const SLOTS = 8

export function writeCache(name: string, { width, height, border, starts, things }: MapFile, bytes: Uint8Array): string {
  const sum = new CRC(), place = ([x, y]: Point): string => `X:${x.toFixed(2)} Y:${y.toFixed(2)} Z:0.00`
  sum.computeCRC(bytes, bytes.length)
  const lines = [
    `MapCache ${AsciiStringToQuotedPrintable(`maps\\${name}\\${name}.map`.toLowerCase())}`, `fileSize = ${bytes.length}`, `fileCRC = ${sum.get()}`, 'timestampLo = 0', 'timestampHi = 0', 'isOfficial = yes',
    'isMultiplayer = yes', `numPlayers = ${starts.length}`, `extentMin = ${place([0, 0])}`, `extentMax = ${place([(width - 2 * border) * 10, (height - 2 * border) * 10])}`,
  ]
  for (const { number, at } of [...starts].sort((p, q) => p.number - q.number).slice(0, SLOTS)) lines.push(`Player_${number}_Start = ${place(at)}`)
  for (const thing of things) {
    if (thing.name === 'SupplyDock') lines.push(`supplyPosition = ${place([thing.x, thing.y])}`)
    else if (/^Tech/.test(thing.name)) lines.push(`techPosition = ${place([thing.x, thing.y])}`)
  }
  return `${lines.join('\n  ')}\nEND\n`
}
