// What the player has given: folders with everything in them, wherever the two games lie inside. Only the lists are read here.

/** A file with its path from the folder that was chosen, with / between the names. */
export interface GameFile {
  readonly path: string
  readonly size: number
  readonly time: number
  /** Where its bytes are: on the player's disk, or at an address of the server that a test runs. */
  readonly source: File | string
}

export interface Games {
  zeroHour: GameFile[] | null
  generals: GameFile[] | null
}

/** Archives without which the game has no rules, models, maps or windows, and the last two, without which it ends at once as the original does (GameEngine::init). It plays without those that only sound or speak. */
const ZERO_HOUR = ['inizh.big', 'windowzh.big', 'w3dzh.big', 'textureszh.big', 'terrainzh.big', 'mapszh.big', 'genseczh.big', 'musiczh.big']
const GENERALS = ['ini.big', 'window.big', 'w3d.big', 'textures.big', 'terrain.big', 'maps.big', 'gensec.big', 'music.big']

const leafOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1)
const folderOf = (path: string): string => path.slice(0, path.length - leafOf(path).length)

/** All folders in which `mark` lies, the least deep one first. */
function foldersWith(files: readonly GameFile[], mark: string): string[] {
  return files.filter(({ path }) => leafOf(path).toLowerCase() === mark).map(({ path }) => folderOf(path)).sort((a, b) => a.split('/').length - b.split('/').length)
}

const under = (files: readonly GameFile[], folder: string): GameFile[] =>
  files.filter(({ path }) => path.startsWith(folder)).map(file => ({ ...file, path: file.path.slice(folder.length) }))

const namesIn = (files: readonly GameFile[]): Set<string> => new Set(files.filter(({ path }) => !path.includes('/')).map(({ path }) => path.toLowerCase()))

/** Finds both games among the files. Zero Hour has archives whose names end in ZH, and one edition has a second INIZH.big in Data\INI, which is no game. */
export function findGames(files: readonly GameFile[]): Games {
  // macOS writes a file of its own beside each one on a foreign disk.
  const real = files.filter(({ path }) => !leafOf(path).startsWith('._'))
  const best = (mark: string, wanted: readonly string[]): string | undefined => {
    const count = (folder: string): number => {
      const names = namesIn(under(real, folder))
      return wanted.filter(name => names.has(name)).length
    }
    return foldersWith(real, mark).map(folder => [folder, count(folder)] as const).reduce<readonly [string, number] | undefined>((a, b) => (a && a[1] >= b[1] ? a : b), undefined)?.[0]
  }
  const zeroHour = best('inizh.big', ZERO_HOUR)
  const generals = best('ini.big', GENERALS)
  const own = zeroHour === undefined ? null : under(real, zeroHour)
  return {
    // A folder of Generals inside of Zero Hour's is mounted by itself, or its archives would be opened twice.
    zeroHour: own && generals !== undefined && generals !== zeroHour && generals.startsWith(zeroHour!) ? own.filter(({ path }) => !path.startsWith(generals.slice(zeroHour!.length))) : own,
    generals: generals === undefined ? null : under(real, generals),
  }
}

/** The archives that a game lacks. */
export function missingArchives(game: 'zeroHour' | 'generals', files: readonly GameFile[]): string[] {
  const names = namesIn(files)
  return (game === 'zeroHour' ? ZERO_HOUR : GENERALS).filter(name => !names.has(name))
}

const fileOf = (path: string, file: File): GameFile => ({ path, size: file.size, time: file.lastModified, source: file })

export const filesOfInput = (list: FileList): GameFile[] => [...list].map(file => fileOf(file.webkitRelativePath || file.name, file))

declare global {
  interface FileSystemDirectoryHandle {
    queryPermission?(options: { mode: 'read' }): Promise<PermissionState>
    requestPermission?(options: { mode: 'read' }): Promise<PermissionState>
  }
  interface Window {
    /** Only Chromium has it. */
    showDirectoryPicker?(options: { id: string }): Promise<FileSystemDirectoryHandle>
  }
  interface DataTransferItem {
    getAsFileSystemHandle?(): Promise<FileSystemFileHandle | FileSystemDirectoryHandle | null>
  }
}

export async function filesOfHandle(folder: FileSystemDirectoryHandle, before = `${folder.name}/`): Promise<GameFile[]> {
  const files: Promise<GameFile[]>[] = []
  for await (const entry of folder.values()) {
    const path = before + entry.name
    // A file that the browser may not open, such as a dead link, is as good as none.
    files.push(entry instanceof FileSystemDirectoryHandle ? filesOfHandle(entry, `${path}/`) : (entry as FileSystemFileHandle).getFile().then(file => [fileOf(path, file)], () => []))
  }
  return (await Promise.all(files)).flat()
}

/** What was dropped where a browser gives no handles. */
export async function filesOfEntry(entry: FileSystemEntry): Promise<GameFile[]> {
  const path = entry.fullPath.slice(1)
  if (entry.isFile) return [fileOf(path, await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject)))]
  const reader = (entry as FileSystemDirectoryEntry).createReader()
  const entries: FileSystemEntry[] = []
  for (;;) {
    const some = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject)) // Chromium gives a hundred at a time.
    if (some.length === 0) break
    entries.push(...some)
  }
  return (await Promise.all(entries.map(filesOfEntry))).flat()
}
