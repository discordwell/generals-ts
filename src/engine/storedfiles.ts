import { startsWithNoCase, toLower } from './asciistring.ts'
import { Clock } from './clock.ts'

/**
 * One way to write a path, as GetFullPathName of Windows gives it: one backslash between two names, and no . or .. in it. Its first part is the drive, `\` for the root of the drive that is
 * not named, or `.` for the working directory. No .. leads out of that.
 */
export function normalizePath(path: string): string {
  const [root, drive, separators] = /^([a-z]:)?([\\/]*)/i.exec(path)!
  const names: string[] = []
  for (const name of path.slice(root.length).split(/[\\/]+/)) {
    if (name === '..') names.pop()
    else if (name !== '' && name !== '.') names.push(name)
  }
  return [drive ?? (separators ? '\\' : '.'), ...names].join('\\')
}

/** The same for all paths that Windows takes for one: upper and lower case don't matter. */
export const pathKey = (path: string): string => toLower(normalizePath(path))

/** Of a normalized path or a key. Empty for the first part of a path. */
export const parentPath = (path: string): string => path.slice(0, Math.max(0, path.lastIndexOf('\\')))

/** Does the path stay in the folder when each .. in it is followed? FileSystem::isPathInDirectory of the reference. */
export const isPathInDirectory = (testPath: string, basePath: string): boolean => startsWithNoCase(normalizePath(testPath), `${normalizePath(basePath)}\\`)

export interface StoredEntry {
  name: string
  /** `null` for a folder */
  content: Uint8Array | null
  /** When it was written, in milliseconds since 1970. */
  time: number
}

/** The files that the game writes: saved games, recordings, options. They are gone at the end. Whoever keeps them takes an heir of this class whose set() and delete() write them elsewhere too. */
export class StoredFiles {
  /** By pathKey. */
  readonly entries = new Map<string, StoredEntry>()

  get(name: string): Uint8Array | undefined {
    return this.entries.get(pathKey(name))?.content ?? undefined
  }

  set(name: string, content: Uint8Array): void {
    const key = pathKey(name)
    this.createDirectory(parentPath(normalizePath(name)))
    this.entries.set(key, { name: this.entries.get(key)?.name ?? name, content, time: Clock.now().getTime() })
  }

  /** The names of the files, each as it was written first. */
  keys(): string[] {
    return [...this.entries.values()].filter(entry => entry.content).map(entry => entry.name)
  }

  delete(name: string): boolean {
    return this.entries.delete(pathKey(name))
  }

  /** Makes the folders above it too when they are missing. */
  createDirectory(path: string): void {
    for (let name = normalizePath(path); name !== '' && !this.entries.has(toLower(name)); name = parentPath(name)) {
      this.entries.set(toLower(name), { name, content: null, time: Clock.now().getTime() })
    }
  }
}
