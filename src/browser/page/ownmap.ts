// A map of the host's own goes over the relay to those who lack it: the folder of the map, as a ZIP archive, and nothing else. What comes is looked at like a map that is dropped onto the page.

import { pathKey } from '../../engine/storedfiles.ts'
import { readZip, writeZip } from '../../formats/zip.ts'
import type { KeptFiles } from '../stored.ts'

/** The map itself, and what the game may ask for beside it. */
export const isOfMap = (name: string): boolean => /^[^\\/._][^\\/]*\.(map|tga|ini|str|txt|wak)$/i.test(name)

/** Bytes of a map with all that lies beside it, and how many files that may be: they stay with whoever has played on it. */
const LARGEST = 64 << 20, MOST_FILES = 50

const folderOf = (path: string): string => path.slice(0, path.lastIndexOf('\\') + 1)
const inFolder = (files: KeptFiles, map: string): string[] => files.keys().filter(path => pathKey(folderOf(path)) === pathKey(folderOf(map)))

/** `map` is the path of the file that ends in .map. */
export async function packMap(files: KeptFiles, map: string): Promise<Uint8Array> {
  const parts = inFolder(files, map).map(path => ({ path, name: path.slice(folderOf(map).length) })).filter(({ name }) => isOfMap(name))
  const archive = await writeZip(parts.map(({ path, name }) => ({ name, content: new Uint8Array(files.get(path)!), time: new Date() })))
  return new Uint8Array(await archive.arrayBuffer())
}

/** Puts it where it lies at the host. A map that this player has under the same name comes back with the next visit. */
export async function unpackMap(files: KeptFiles, map: string, archive: Uint8Array): Promise<void> {
  const parts = (await readZip(new Blob([archive as Uint8Array<ArrayBuffer>]), LARGEST)).filter(({ name }) => isOfMap(name))
  const folder = folderOf(map)
  if (parts.length > MOST_FILES) throw new Error(`a map does not have ${parts.length} files`)
  if (!parts.some(({ name }) => pathKey(folder + name) === pathKey(map))) throw new Error('the map is not in it')
  const others = inFolder(files, map)
  for (const path of others) files.entries.delete(pathKey(path))
  for (const { name, content } of parts) {
    if (others.length > 0) files.bring(folder + name, content)
    else files.set(folder + name, content)
  }
}
