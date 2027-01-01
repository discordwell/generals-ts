// All maps in a folder and below it, also those inside of .big files.

import { type Dirent, closeSync, openSync, readFileSync, readSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { readBigEntries } from '../../src/formats/big.ts'

export function* mapsIn(folder: string): Generator<[name: string, file: Uint8Array]> {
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
