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

/** A folder of a game with more maps than it has, as rust/files has it (withMaps): `maps` has a folder for each. */
export function withMaps(folder: DiskFolder, maps: DiskFolder): DiskFolder {
  const own = folder.list('').find(({ name, isDirectory }) => isDirectory && name.toLowerCase() === 'maps'), place = own?.name ?? 'Maps', names = new Set(maps.list('').map(({ name }) => name))
  /** The rest of a path that leads into one of these, or null */
  const within = (path: string): string | null => {
    const [first, map] = path.split('/')
    return first === place && map !== undefined && names.has(map) ? path.slice(place.length + 1) : null
  }
  return {
    ...folder,
    list(path) {
      const inside = within(path)
      if (inside !== null) return maps.list(inside)
      if (path === place) return [...own ? folder.list(path).filter(({ name }) => !names.has(name)) : [], ...maps.list('')]
      const all = folder.list(path)
      return path !== '' || own ? all : [...all, { name: place, isDirectory: true, size: 0, time: 0 }]
    },
    read(path, offset, buffer) {
      const inside = within(path)
      return inside === null ? folder.read(path, offset, buffer) : maps.read(inside, offset, buffer)
    },
  }
}

/** A new file that grows by what it is given. */
export function textFile(path: string): (text: string) => void {
  const file = openSync(path, 'w')
  return text => writeFileSync(file, text)
}
