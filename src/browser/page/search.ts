// Looks for the two games in what the player has chosen, which may be a whole disk: likely places first, the nearest first. It opens a file only where a game may be.

import type { GameFile } from './folders.ts'

/** What lies in a folder: a file, which `read` opens, or a folder, which `list` looks into. A disk is one of them by whichever way the browser gives it. */
export interface Entry {
  readonly name: string
  read?(): Promise<Omit<GameFile, 'path'>>
  /** The entries in portions, as the browser reads them. */
  list?(): AsyncIterable<Entry[]>
}

/** Hears all files of a folder in which a game may be, in which of the chosen ones that lies, by its number (null: they are its parts), and the way from there. */
export type Found = (files: GameFile[], chosen: number | null, way: string[]) => void

/** So many folders are looked into at the same time. */
const AT_ONCE = 16
/** No game lies deeper. Links make circles on some disks. */
const DEEPEST = 24
/** Of a choice as small as this all files are handed over: it may be a folder with saved games. */
const FEW = 1000
/** What the game keeps in the player's documents is handed over from a larger one too: packs of maps have thousands of files. */
const KEPT = /(^|\/)(maps\/[^/]+\/[^/]+\.(map|tga|ini|str|txt|wak)|save\/[^/]+\.sav|replays\/[^/]+\.rep)$/i
const MANY = 50_000

/** Names of folders on the way to a game: of the shops, the publisher, the games and what runs programs of Windows elsewhere. */
const LIKELY = new RegExp(`^(${[
  '.*generals.*', '.*command.*conquer.*', '.*zero.?hour.*', '.*first.decade.*', 'c&c.*', 'program files.*', 'ea( .*)?', 'electronic arts', 'origin( games)?', '(my )?games',
  '.?steam.*', 'com\\.valvesoftware\\.steam', 'common', 'content', 'app_\\d+', 'depot_\\d+', 'compatdata', 'pfx', 'contents', 'macos',
  'library', 'application support', 'containers', 'crossover.*', '.*whisky.*', '.*bottles.*', '.*wine.*', 'prefixes', 'drive_c', 'lutris', '.*heroic.*', '.*parallels.*',
  'users', 'home', '\\.local', 'share', '\\.var', 'app', 'snap', 'volumes', 'mnt', 'media',
].join('|')})$`, 'i')
const CLOSED = new Set([
  'node_modules', '.git', '.hg', '.svn', '__pycache__', 'site-packages', '.cache', 'cache', 'caches', '.npm', '.cargo', '.rustup', '.gradle', '.m2',
  '$recycle.bin', 'system volume information', 'windowsapps', 'winsxs', '.trash', '.trashes', '.spotlight-v100', '.fseventsd', '.documentrevisions-v100', 'backups.backupdb',
  'proc', 'sys', 'dosdevices',
])
const PACKAGE = /\.(app|framework|bundle|plugin|kext|photoslibrary|musiclibrary|tvlibrary|imovielibrary|fcpbundle|xcodeproj|xcassets|sparsebundle)$/i
export const canHoldGame = (name: string): boolean => !CLOSED.has(name.toLowerCase()) && (!PACKAGE.test(name) || LIKELY.test(name.replace(PACKAGE, '')))

/** The rules of a game lie in one of these archives. */
const MARKS = new Set(['ini.big', 'inizh.big'])

interface Place {
  entry: Entry
  /** From what was chosen, with / at the end. */
  path: string
  depth: number
  /** How many folders on the way have no likely name. */
  cost: number
  within: Place | null
  /** The number of the chosen folder in which it lies. */
  chosen: number | null
}

/** A timer sleeps for a second in a tab that nobody sees, and a message goes before the pictures of one that somebody sees. */
const pause = (): Promise<void> => new Promise(resolve => {
  if (!globalThis.document?.hidden) return void setTimeout(resolve)
  const { port1, port2 } = new MessageChannel()
  port1.onmessage = () => {
    port1.close()
    resolve()
  }
  port2.postMessage(null)
})

/** Lets the page draw and hear the player after each hundredth of a second of work. All that goes on at the same time waits together. */
function takingTurns(): () => Promise<void> {
  let since = performance.now()
  let waiting: Promise<void> | null = null
  return async () => {
    if (performance.now() - since < 10) return
    waiting ??= pause().then(() => {
      since = performance.now()
      waiting = null
    })
    await waiting
  }
}

/**
 * Tells `found` all files of each folder in which a game may be, as soon as they are read, and ends when everything is looked through or `signal` is aborted. A folder that cannot be read is passed over.
 * Returns the files of a small choice in which there was none, and of a larger one those that the game keeps in the player's documents.
 */
export async function search(chosen: readonly Entry[], found: Found, signal: AbortSignal): Promise<GameFile[]> {
  const turn = takingTurns()
  const waiting: { places: Place[]; next: number }[] = []
  const add = (place: Place): void => void (waiting[place.cost] ??= { places: [], next: 0 }).places.push(place)
  const take = (): Place | undefined => {
    const line = waiting.find(line => line !== undefined && line.next < line.places.length)
    return line?.places[line.next++]
  }
  const inside = async (entry: Entry): Promise<Entry[]> => {
    const all: Entry[] = []
    for await (const some of entry.list!()) {
      all.push(...some)
      await turn()
      if (signal.aborted) break
    }
    return all
  }
  /** All files below. A file that the browser may not open, such as a dead link, is as good as none. */
  const readAll = async (entry: Entry, path: string, depth = 0): Promise<GameFile[]> => {
    const read = async (entry: Entry): Promise<GameFile[]> => {
      if (entry.read) return [{ path: path + entry.name, ...(await entry.read()) }]
      return depth < DEEPEST ? readAll(entry, `${path}${entry.name}/`, depth + 1) : []
    }
    return (await Promise.all((await inside(entry)).map(entry => read(entry).catch(() => [])))).flat()
  }

  /** Null once a game was found. */
  let kept: { entry: Entry; path: string }[] | null = []
  const few: { entry: Entry; path: string }[] = []
  const isRead = new Set<Place>()
  const look = async (place: Place): Promise<void> => {
    if (place.within && isRead.has(place.within)) return
    const entries = await inside(place.entry)
    const names = new Set(entries.map(({ name }) => name.toLowerCase()))
    if ([...MARKS].some(mark => names.has(mark))) {
      kept = null
      const whole = /^depot_\d+$/i.test(place.entry.name) && place.within ? place.within : place
      if (isRead.has(whole)) return
      isRead.add(whole)
      const files = await readAll(whole.entry, whole.path)
      if (!signal.aborted) found(files, whole.chosen, whole.path.split('/').slice(1, -1))
      return
    }
    for (const entry of kept ? entries : []) {
      const path = place.path + entry.name, list = KEPT.test(path) ? kept! : few
      if (entry.read && list.length <= (list === kept ? MANY : FEW)) list.push({ entry, path })
    }
    if (names.has('system32') || place.depth === DEEPEST) return // Windows itself.
    for (const entry of entries) {
      if (!entry.list || (place.within && !canHoldGame(entry.name))) continue
      add({ entry, path: `${place.path}${entry.name}/`, depth: place.depth + 1, cost: place.cost + (LIKELY.test(entry.name) ? 0 : 1), within: place, chosen: place.within ? place.chosen : chosen.indexOf(entry) })
    }
  }

  // As if all that was chosen lay in one folder.
  add({ entry: { name: '', async *list() { yield [...chosen] } }, path: '', depth: 0, cost: 0, within: null, chosen: null })
  await new Promise<void>(resolve => {
    let open = 0
    const goOn = (): void => {
      while (open < AT_ONCE && !signal.aborted) {
        const place = take()
        if (!place) break
        open++
        void look(place).catch(console.warn).finally(() => {
          open--
          goOn()
        })
      }
      if (open === 0) resolve()
    }
    signal.addEventListener('abort', () => resolve()) // A disk of the network may never answer.
    goOn()
  })
  if (signal.aborted || kept === null) return []
  const rest = [...kept, ...(few.length > FEW ? [] : few)]
  return (await Promise.all(rest.map(({ entry, path }) => entry.read!().then(file => [{ path, ...file }], () => [])))).flat()
}

const contentOf = (file: File): Omit<GameFile, 'path'> => ({ size: file.size, time: file.lastModified, source: file })
const fileOf = (path: string, file: File): GameFile => ({ path, ...contentOf(file) })
const PORTION = 256

const isFolder = (handle: FileSystemHandle): handle is FileSystemDirectoryHandle => handle.kind === 'directory'

export function entryOfHandle(handle: FileSystemHandle): Entry {
  const { name } = handle
  if (!isFolder(handle)) {
    return { name, read: async () => contentOf(await (handle as FileSystemFileHandle).getFile()) }
  }
  return {
    name,
    async *list() {
      let some: Entry[] = []
      for await (const entry of handle.values()) {
        some.push(entryOfHandle(entry))
        if (some.length < PORTION) continue
        yield some
        some = []
      }
      yield some
    },
  }
}

/** What was dropped where a browser gives no handles. */
export function entryOfDropped(entry: FileSystemEntry): Entry {
  const { name } = entry
  if (entry.isFile) return { name, read: async () => contentOf(await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject))) }
  return {
    name,
    async *list() {
      const reader = (entry as FileSystemDirectoryEntry).createReader()
      for (;;) {
        const some = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject)) // Chromium gives a hundred at a time.
        if (some.length === 0) return
        yield some.map(entryOfDropped)
      }
    },
  }
}

const pathOf = (file: File): string => file.webkitRelativePath || file.name
export const filesOfInput = (list: FileList): GameFile[] => [...list].map(file => fileOf(pathOf(file), file))

/** The same for a folder that the browser has read by itself: all its files are in one list. */
export async function searchList(list: FileList, found: Found, signal: AbortSignal): Promise<GameFile[]> {
  const turn = takingTurns()
  const each = async (act: (file: File) => void): Promise<void> => {
    for (let i = 0; i < list.length && !signal.aborted; i++) {
      act(list[i]!)
      if (i % PORTION === 0) await turn()
    }
  }
  const folders = new Set<string>()
  await each(file => {
    if (MARKS.has(file.name.toLowerCase())) folders.add(pathOf(file).slice(0, -file.name.length).replace(/(^|\/)depot_\d+\/$/i, '$1'))
  })
  if (folders.size === 0) {
    const kept = [...list].map(file => fileOf(pathOf(file), file)).filter(({ path }) => list.length <= FEW || KEPT.test(path))
    return signal.aborted ? [] : kept.slice(0, MANY)
  }
  const files: GameFile[] = []
  await each(file => {
    const path = pathOf(file)
    for (const folder of folders) if (path.startsWith(folder)) return void files.push(fileOf(path, file))
  })
  if (!signal.aborted) found(files, null, [])
  return []
}
