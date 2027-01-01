import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { MapUtilFile, mountFolder } from '../src/engine/all.ts'
import { nodeFolder } from './disk.ts'

/** Puts the maps of tools/maps.ts from a folder of this machine beside those of the game's files. */
export function mountMaps(root: string): void {
  const mount = (root: string): string[] => {
    const names = existsSync(root) ? readdirSync(root).filter(name => existsSync(join(root, name, `${name}.map`))) : []
    for (const name of names) mountFolder(`Maps\\${name}`, nodeFolder(join(root, name)))
    return names
  }
  MapUtilFile.m_ownMaps = mount(root)
  MapUtilFile.m_oldMaps = mount(join(root, '../old-maps'))
}
