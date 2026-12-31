import { closeSync, openSync, readSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DiskFolder } from '../src/engine/disk.ts'

/** A folder of this machine for the engine: mountFolder('', nodeFolder(path)). */
export const nodeFolder = (root: string): DiskFolder => ({
  list: path => readdirSync(join(root, path)).flatMap(name => {
    const stats = statSync(join(root, path, name), { throwIfNoEntry: false })
    return stats ? [{ name, isDirectory: stats.isDirectory(), size: stats.isFile() ? stats.size : 0, time: stats.mtimeMs }] : []
  }),
  read(path, offset, buffer) {
    const file = openSync(join(root, path), 'r')
    try {
      return readSync(file, buffer, 0, buffer.length, offset)
    } finally {
      closeSync(file)
    }
  },
})

/** A new file that grows by what it is given. */
export function textFile(path: string): (text: string) => void {
  const file = openSync(path, 'w')
  return text => writeFileSync(file, text)
}
