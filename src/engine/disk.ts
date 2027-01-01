// What Windows does for the original: it finds a file by its name in upper or lower case, lists a folder, and reads from a file.
//
// The player's folders are only read. Whoever runs the engine gives them before the start, Zero Hour's and that of Generals:
//   mountFolder('', zeroHour)
//   mountFolder('C:\\Generals\\', generals)
//   setStringInRegistry('HKEY_LOCAL_MACHINE', GENERALS_REGISTRY_PATH, 'InstallPath', 'C:\\Generals\\')
// The first is the working directory, in which every relative path begins. The name of the second is free, but has to end in a backslash.
// What the game writes goes into XferDisk.files and hides a file of the same name in the folders.

import { CommandLineFile, LocalDisk, type LocalFileHandle, XferDisk, _O_RDWR, _O_WRONLY, compare, parentPath, pathKey, toLower, translate_UnicodeString } from './all.ts'

export interface DiskEntry {
  name: string
  isDirectory: boolean
  /** 0 for a folder */
  size: number
  /** The last change, in milliseconds since 1970. */
  time: number
}

/**
 * A folder on the player's disk. Node fills it from a folder (judge/disk.ts), the page in a worker. Both functions answer at once, since the C++ waits for nothing.
 * A path begins in this folder, is '' for the folder itself, and has / between its names, which are spelled as list() gives them.
 */
export interface DiskFolder {
  /** The files and folders that lie in the folder itself, in any order. */
  list(path: string): DiskEntry[]
  /** Fills the buffer with what stands in the file from `offset` on. Returns the number of bytes. */
  read(path: string, offset: number, buffer: Uint8Array): number
  /** These pieces are read next, and what was expected before is not any more. For whoever reads many at once faster than one after the other. */
  expect?(pieces: readonly DiskPiece[]): void
  /** What is read from now on until the end belongs to this: a map that is loaded. Whoever has kept which pieces it was the last time reads them together now. */
  begin?(what: string): void
  end?(): void
}
export interface DiskPiece {
  path: string
  offset: number
  size: number
}

/** A file or folder of the player. A folder is listed once: these files stay as they are while the game runs. */
class DiskNode {
  declare readonly folder: DiskFolder
  declare readonly path: string
  declare readonly entry: DiskEntry
  m_children: Map<string, DiskNode> | null = null

  constructor(folder: DiskFolder, path: string, entry: DiskEntry) {
    this.folder = folder
    this.path = path
    this.entry = entry
  }

  /** By names in lower case. Of two names that differ in nothing else, which Windows does not allow, the first one counts. */
  children(): Map<string, DiskNode> {
    if (this.m_children === null) {
      this.m_children = new Map()
      const entries = this.entry.isDirectory ? this.folder.list(this.path).toSorted((a, b) => compare(a.name, b.name)) : []
      for (const entry of entries) {
        const name = translate_UnicodeString(entry.name)
        const path = this.path === '' ? entry.name : `${this.path}/${entry.name}`
        if (!this.m_children.has(toLower(name))) this.m_children.set(toLower(name), new DiskNode(this.folder, path, { ...entry, name }))
      }
    }
    return this.m_children
  }
}

const mounted = new Map<string, DiskNode>()

/** Puts a folder of the player's disk where the engine finds it under `path`. */
export function mountFolder(path: string, folder: DiskFolder): void {
  mounted.set(pathKey(path), new DiskNode(folder, '', { name: '', isDirectory: true, size: 0, time: 0 }))
}

/** What the player's folders have under this key. */
function findNode(key: string): DiskNode | null {
  let start = key
  while (start !== '' && !mounted.has(start)) start = parentPath(start)
  let node = mounted.get(start)
  for (const name of key.slice(start.length).split('\\').slice(1)) node = node?.children().get(name)
  return node ?? null
}

/** Where a file of the player lies, for a library that reads it by itself, as Miles does with a stream. */
export function findDiskFile(path: string): { folder: DiskFolder; path: string; entry: DiskEntry } | null {
  if (XferDisk.files.entries.has(pathKey(path))) return null
  const node = findNode(pathKey(path))
  return node && !node.entry.isDirectory ? node : null
}

/** Tells each of the player's folders what is read next. */
export function expectPieces(pieces: ReadonlyMap<DiskFolder, readonly DiskPiece[]>): void {
  for (const { folder } of mounted.values()) folder.expect?.(pieces.get(folder) ?? [])
}

/** What is read until endReading belongs to this. */
export function beginReading(what: string): void {
  for (const { folder } of mounted.values()) folder.begin?.(what)
}
export function endReading(): void {
  for (const { folder } of mounted.values()) folder.end?.()
}

/** With mode 0: is there a file or a folder? */
export function _access(path: string, _mode: 0): 0 | -1 {
  return path !== '' && (XferDisk.files.entries.has(pathKey(path)) || findNode(pathKey(path))) ? 0 : -1
}

/** What the C++ asks _stat() for. */
export function isDirectory(path: string): boolean {
  const stored = XferDisk.files.entries.get(pathKey(path))
  return stored ? stored.size === null : (findNode(pathKey(path))?.entry.isDirectory ?? false)
}

export function CreateDirectory(path: string): boolean {
  if (_access(path, 0) === 0) return false
  XferDisk.files.createDirectory(path)
  return true
}

let lastError = ''
/** FormatMessage() with GetLastError(): why one of the next three functions failed. */
export const lastErrorText = (): string => lastError

/** What lies in the player's folders stays: only a file that the game has written can go. */
export function DeleteFile(path: string): boolean {
  if (XferDisk.files.has(path)) return XferDisk.files.delete(path)
  lastError = findNode(pathKey(path)) ? 'Access is denied.' : 'The system cannot find the file specified.'
  return false
}

export function CopyFile(from: string, to: string, failIfExists: boolean): boolean {
  if (failIfExists && _access(to, 0) === 0) {
    lastError = 'The file exists.'
    return false
  }
  // A player gives names to his recordings.
  if (/[<>:"|?*\0-\x1f]/.test(leafName(to))) {
    lastError = 'The filename, directory name, or volume label syntax is incorrect.'
    return false
  }
  if (!isDirectory(parentPath(pathKey(to)))) {
    lastError = 'The system cannot find the path specified.'
    return false
  }
  const content = readWholeFile(from)
  if (content === null) return false
  XferDisk.files.set(to, content)
  return true
}

/** All of a file, wherever it lies. */
export function readWholeFile(path: string): Uint8Array | null {
  const stored = XferDisk.files.get(path)
  if (stored) return stored.slice()
  const node = findNode(pathKey(path))
  if (!node || node.entry.isDirectory) {
    lastError = 'The system cannot find the file specified.'
    return null
  }
  const content = new Uint8Array(node.entry.size)
  node.folder.read(node.path, 0, content)
  return content
}

/** `*.*` finds all names, and a pattern that ends in `*.` only those without a point. */
function matcher(pattern: string): (name: string) => boolean {
  const noPoint = pattern.endsWith('*.')
  const wanted = pattern === '*.*' ? '*' : noPoint ? pattern.slice(0, -1) : pattern
  const expression = toLower(wanted).replace(/[.+^${}()|[\]\\]/g, '\\$&').replaceAll('*', '.*').replaceAll('?', '.')
  const whole = new RegExp(`^${expression}$`, 's')
  return name => whole.test(toLower(name)) && !(noPoint && name.includes('.'))
}

const toUpper = (s: string): string => s.replace(/[a-z]+/g, letters => letters.toUpperCase())
const leafName = (path: string): string => path.slice(Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/')) + 1)

/** FindFirstFile and FindNextFile: what the pattern at the end of the path finds, in the order of NTFS, by names in upper case. Without . and .., which every caller leaves out. */
export function findFiles(search: string): DiskEntry[] {
  const pattern = leafName(search)
  const directory = pathKey(search.slice(0, search.length - pattern.length))
  const found = new Map<string, DiskEntry>()

  for (const [key, node] of findNode(directory)?.children() ?? []) found.set(key, node.entry)
  for (const [path, { name, size, time }] of XferDisk.files.entries) {
    const key = leafName(path)
    // A name that is there already keeps its upper and lower case.
    if (parentPath(path) === directory) found.set(key, { name: found.get(key)?.name ?? leafName(name), isDirectory: size === null, size: size ?? 0, time })
  }

  const matches = matcher(pattern)
  return [...found.values()].filter(entry => matches(entry.name)).sort((a, b) => compare(toUpper(a.name), toUpper(b.name)))
}

/** An open file of the player. Of an archive no more is read than the engine asks for. */
class DiskFile implements LocalFileHandle {
  declare readonly node: DiskNode
  position = 0

  constructor(node: DiskNode) {
    this.node = node
  }

  _read(buffer: Uint8Array, bytes: number): number {
    const { folder, path, entry } = this.node
    const count = Math.max(0, Math.min(bytes, entry.size - this.position))
    const read = count === 0 ? 0 : folder.read(path, this.position, buffer.subarray(0, count))
    this.position += read
    return read
  }

  _write(): number {
    return -1
  }

  _lseek(pos: number, origin: number): number {
    const position = pos + [0, this.position, this.node.entry.size][origin]!
    if (position < 0) return -1
    this.position = position
    return position
  }

  _flush(): void {}

  _close(): void {}
}

const openStored = LocalDisk._open

LocalDisk._open = (filename, flags) => {
  if (isDirectory(filename)) return null
  const node = XferDisk.files.has(filename) ? null : findNode(pathKey(filename))
  if (node && !(flags & (_O_WRONLY | _O_RDWR))) return new DiskFile(node)
  // The game writes into its own copy.
  if (node) XferDisk.files.set(filename, readWholeFile(filename)!)
  return openStored(filename, flags)
}

CommandLineFile.isDirectory = isDirectory
