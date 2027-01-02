// The browser's private storage for this page, for the page and for its workers.
//
// In `files` each file of the game lies with its whole path as its name. A tab writes into `running`, and what is complete moves to `files`, so that no file is ever half there and an old one
// stays when there is no room for the new one. The recording of a game, and the pieces of a fault file, lie in `running` as long as the game runs, so they are left when the tab closes or the
// browser crashes. Each tab holds a lock while it writes there: whoever starts next takes over what has none.

import { openNow } from './waits.ts'

declare global {
  interface FileSystemFileHandle {
    /** Only in a worker. */
    createSyncAccessHandle(): Promise<SyncHandle>
    /** Over a file that has the name already. */
    move(folder: FileSystemDirectoryHandle, name: string): Promise<void>
  }
}
export interface SyncHandle {
  truncate(size: number): void
  write(content: Uint8Array, options: { at: number }): number
  flush(): void
  close(): void
}

export interface Storage {
  files: FileSystemDirectoryHandle
  running: FileSystemDirectoryHandle
}

/** A name of the storage may not have a backslash or a colon, and in Safari no more than 255 bytes. So letters of other alphabets stay as they are. */
export const encodePath = (path: string): string => encodeURIComponent(path).replaceAll('.', '%2E').replace(/(%[89A-F][0-9A-F])+/g, letters => decodeURIComponent(letters))
export const decodePath = (name: string): string => decodeURIComponent(name)

/** In a private window Chromium forgets all files of a page as soon as nobody has asked for one for ten minutes, as in a mission in which nothing is saved: saved games, recordings, medals, options. (Tried with 161: after 8 minutes they are there, after 11 no longer.) */
const TOUCH = 4 * 60_000
let touches: ReturnType<typeof setInterval> | undefined

/** Nobody asks again when there is none. */
let isMissing = false
/** Null in some private windows, and where the page comes neither by https nor from this computer. */
export async function openStorage(isSecond = false): Promise<Storage | null> {
  if (isMissing) return null
  try {
    const root = await navigator.storage.getDirectory()
    touches ??= setInterval(() => void root.getDirectoryHandle('files').catch(() => {}), TOUCH)
    return { files: await root.getDirectoryHandle('files', { create: true }), running: await root.getDirectoryHandle('running', { create: true }) }
  } catch (error) {
    if (!isSecond) return new Promise(resolve => setTimeout(() => resolve(openStorage(true)), 300)) // Safari calls some reasons transient.
    console.warn('The browser keeps no files for this page.', error)
    isMissing = true
    return null
  }
}

/** Null when there is none, or another tab has just taken it away. */
export const fileIn = (folder: FileSystemDirectoryHandle, name: string): Promise<File | null> => folder.getFileHandle(name).then(handle => handle.getFile()).catch(() => null)

/** The names of all tabs hear which file is another one now. */
export const openNews = (): BroadcastChannel => new BroadcastChannel('generals-ts files')

// The name of a file in `running` is that of its tab, a point, a number, a space, and what it will be.
const LOCK = 'generals-ts '
/** Behind the name of a file that is worth nothing until it is complete. */
export const UNFINISHED = ' new'
/** What the pieces of a fault file are called there. */
export const JOURNAL = 'fault'

/** A name for this tab, which it holds until it goes away. */
export async function nameTab(): Promise<string> {
  const name = crypto.randomUUID().slice(0, 8)
  await new Promise<void>(resolve => void navigator.locks.request(LOCK + name, () => {
    resolve()
    return new Promise(() => {})
  }))
  return name
}

/** Takes over what other tabs have left: a recording comes to the files, unless a later one is there. Returns the latest journal of a game. One tab after the other: a browser that comes again opens all at once. */
export const takeOver = (storage: Storage): Promise<FileSystemFileHandle | null> => navigator.locks.request(`${LOCK}takes over`, () => takeWhatIsLeft(storage))

async function takeWhatIsLeft({ files, running }: Storage): Promise<FileSystemFileHandle | null> {
  const all: [string, FileSystemFileHandle][] = []
  for await (const entry of running.entries()) all.push(entry as [string, FileSystemFileHandle])
  // Asked behind the files: a tab has its lock before its first file.
  const held = new Set((await navigator.locks.query()).held!.map(({ name }) => name))
  const left: { name: string; path: string; handle: FileSystemFileHandle; file: File }[] = []
  for (const [name, handle] of all) {
    const [tab, ...path] = name.split(' ')
    const file = held.has(LOCK + tab!.split('.')[0]) ? null : await fileIn(running, name)
    if (file) left.push({ name, path: path.join(' '), handle, file })
  }
  let journal: FileSystemFileHandle | null = null
  for (const { name, path, handle, file } of left.sort((a, b) => b.file.lastModified - a.file.lastModified)) {
    if (path === JOURNAL && journal === null) journal = handle
    else {
      const there = await fileIn(files, path)
      if (path === JOURNAL || path.endsWith(UNFINISHED) || file.size === 0 || (there && there.lastModified > file.lastModified)) await running.removeEntry(name)
      else await handle.move(files, path)
    }
  }
  return journal
}

/** A file of the storage that is written from now on. */
export class RunningFile {
  static #count = 0
  readonly #handle: FileSystemFileHandle
  readonly #open: SyncHandle
  #length = 0

  private constructor(handle: FileSystemFileHandle, open: SyncHandle) {
    this.#handle = handle
    this.#open = open
  }

  static async open({ running }: Storage, tab: string, what: string): Promise<RunningFile> {
    const handle = await running.getFileHandle(`${tab}.${RunningFile.#count++} ${what}`, { create: true })
    return new RunningFile(handle, await openNow(handle))
  }

  /** What was behind it is gone. */
  write(content: Uint8Array, at = this.#length): void {
    const written = this.#open.write(content, { at })
    if (written !== content.length) throw new DOMException('There is no more room.', 'QuotaExceededError')
    if (at + written < this.#length) this.#open.truncate(at + written)
    this.#length = at + written
  }

  /** Puts it where it belongs, with nothing in it but this. */
  async finish(folder: FileSystemDirectoryHandle, name: string, content: Uint8Array): Promise<File> {
    this.write(content, 0)
    this.#open.truncate(content.length) // A write for which there was no room may have left a part.
    this.#open.flush() // Before the old one goes: the power may fail.
    this.#open.close()
    await this.#handle.move(folder, name)
    return (await folder.getFileHandle(name)).getFile()
  }

  async discard({ running }: Storage): Promise<void> {
    this.#open.close()
    await running.removeEntry(this.#handle.name)
  }
}
