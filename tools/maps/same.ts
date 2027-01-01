// node tools/maps/same.ts FOLDER... : reads each map in these folders (also those inside .big files), writes it again, and says whether that is the same to the byte; and that a small change changes nothing else. It prints no names but those of maps that differ.

import { type Dirent, closeSync, openSync, readFileSync, readSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { readBigEntries } from '../../src/formats/big.ts'
import { type GameMap, readMap, unpacked, writeMap } from '../../src/formats/map.ts'

function* mapsIn(folder: string): Generator<[name: string, file: Uint8Array]> {
  for (const entry of readdirSync(folder, { withFileTypes: true }) as Dirent[]) {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) yield* mapsIn(path)
    else if (/\.map$/i.test(entry.name)) yield [path, readFileSync(path)]
    else if (/\.big$/i.test(entry.name)) {
      const file = openSync(path, 'r')
      const read = (at: number, length: number): Uint8Array => {
        const bytes = new Uint8Array(length)
        return bytes.subarray(0, readSync(file, bytes, 0, length, at))
      }
      for (const { name, offset, size } of readBigEntries(read) ?? []) if (/\.map$/i.test(name)) yield [`${path}: ${name}`, read(offset, size)]
      closeSync(file)
    }
  }
}

const isSame = (a: Uint8Array, b: Uint8Array): boolean => Buffer.compare(a, b) === 0
const versions = new Map<string, number>()
let maps = 0, same = 0, seconds = 0
for (const folder of process.argv.slice(2)) for (const [name, file] of mapsIn(folder)) {
  maps++
  try {
    const from = performance.now(), map = readMap(file), plain = writeMap(map)
    seconds += (performance.now() - from) / 1000
    for (const [part, version] of Object.entries(map.file.versions)) versions.set(`${part} ${version}`, (versions.get(`${part} ${version}`) ?? 0) + 1)
    if (!isSame(plain, unpacked(file))) throw new Error('is not the same when it is written again')
    const changed: GameMap = { ...map, things: map.things.map((thing, n) => n === 0 ? { ...thing, x: thing.x + 10 } : thing) }
    const again = readMap(writeMap(changed))
    if (!isSame(writeMap({ ...again, things: map.things }), plain)) throw new Error('is another one after a change')
    same++
  } catch (error) { console.log(`${name}: ${(error as Error).message}`) }
}
console.log(`${same} of ${maps} maps are the same to the byte when they are written again; ${seconds.toFixed(1)} s to read and write them all`)
console.log([...versions].sort().map(([part, many]) => `${part}: ${many}`).join(', '))
if (same !== maps) process.exitCode = 1
