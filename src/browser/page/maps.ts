// Maps of the player's own. As in the original each lies in a folder of its name below Maps in the folder of the user's documents, and that is in the browser's storage (stored.ts).

import { linkTo } from '../link.ts'
import type { GameFile } from './folders.ts'

export interface OwnFile {
  /** Where the game looks for it. */
  path: string
  source: File
}

const DOCUMENTS = 'C:\\Documents\\Command and Conquer Generals Zero Hour Data\\Maps\\'

/** NAME/NAME.map with the files beside it that the game may ask for. */
export function findMaps(files: readonly GameFile[]): { count: number; files: OwnFile[] } {
  const parts = files.map(({ path, source }) => ({ folder: path.split('/').slice(0, -1).join('/'), name: path.split('/').at(-1)!, map: path.split('/').at(-2) ?? '', source }))
  const folders = new Set(parts.filter(({ name, map }) => map !== '' && name.toLowerCase() === `${map.toLowerCase()}.map`).map(({ folder }) => folder))
  return {
    count: folders.size,
    files: parts.flatMap(({ folder, name, map, source }) =>
      folders.has(folder) && source instanceof File && /^[^\\._][^\\]*\.(map|tga|ini|str|txt|wak)$/i.test(name) ? [{ path: `${DOCUMENTS}${map.replaceAll('\\', '')}\\${name}`, source }] : []),
  }
}

/** A worker writes them, since only there every browser can write files. */
export function keepMaps(files: OwnFile[]): Promise<void> {
  const worker = new Worker(new URL('worker.js', document.baseURI), { type: 'module' })
  const link = linkTo(worker)
  return new Promise<void>((resolve, reject) => {
    link.on<string | null>('kept', error => (error === null ? resolve() : reject(new Error(error))))
    worker.addEventListener('error', () => reject(new Error('the page is not complete')))
    link.send('keep', files)
  }).finally(() => worker.terminate())
}

async function* storedMaps(): AsyncGenerator<{ folder: FileSystemDirectoryHandle; name: string; path: string }> {
  const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle('files', { create: true })
  for await (const name of folder.keys()) {
    const path = decodeURIComponent(name)
    if (path.startsWith(DOCUMENTS)) yield { folder, name, path }
  }
}

/** The names of those that are there. */
export async function ownMaps(): Promise<string[]> {
  const names: string[] = []
  for await (const { path } of storedMaps()) if (/\.map$/i.test(path)) names.push(path.slice(path.lastIndexOf('\\') + 1, -4))
  return names.sort((a, b) => a.localeCompare(b))
}

export async function removeMaps(): Promise<void> {
  const found: { folder: FileSystemDirectoryHandle; name: string }[] = []
  for await (const file of storedMaps()) found.push(file)
  for (const { folder, name } of found) await folder.removeEntry(name)
}
