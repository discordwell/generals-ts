// A map as it lies in the game, with what lies beside it: its texts, its picture, rules of its own. In the worker of the engine.

import { File_access, G } from '../../engine/all.ts'

export interface MapFolder { bytes: Uint8Array; beside: { name: string; bytes: Uint8Array }[] }

/** Null when there is none */
export function readMapFolder(path: string): MapFolder | null {
  const folder = path.slice(0, path.lastIndexOf('\\') + 1), leaf = path.slice(folder.length).toLowerCase(), names: string[] = [], read = (path: string): Uint8Array | null => G.TheFileSystem!.openFile(path, File_access.READ | File_access.BINARY)?.readEntireAndClose().slice() ?? null
  const bytes = read(path)
  if (!bytes) return null
  G.TheFileSystem!.getFileListInDirectory(folder, '*.*', names, false)
  const beside = new Map<string, Uint8Array>()
  for (const file of names) {
    const name = file.slice(file.lastIndexOf('\\') + 1), content = name.toLowerCase() === leaf || beside.has(name) ? null : read(file)
    if (content) beside.set(name, content)
  }
  return { bytes, beside: [...beside].map(([name, bytes]) => ({ name, bytes })) }
}
