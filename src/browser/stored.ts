// What the game writes (saved games, recordings, options, maps) lies in the browser's storage for this page (storage.ts). What was written in this visit is also in memory until it is there.

import { type StoredEntry, StoredFiles, pathKey } from '../engine/storedfiles.ts'
import { type Storage, RunningFile, UNFINISHED, decodePath, encodePath, fileIn, nameTab, openNews, openStorage, takeOver } from './storage.ts'

/** Only a worker has it, and the types of a worker and of a page do not go together. */
declare class FileReaderSync {
  readAsArrayBuffer(blob: Blob): ArrayBuffer
}

/** A saved game has megabytes. So it is read when somebody asks for it. */
class KeptEntry implements StoredEntry {
  declare readonly name: string
  readonly #file: File

  constructor(name: string, file: File) {
    this.name = name
    this.#file = file
  }
  get size(): number { return this.#file.size }
  get time(): number { return this.#file.lastModified }
  get content(): Uint8Array {
    try {
      return new Uint8Array(new FileReaderSync().readAsArrayBuffer(this.#file))
    } catch (error) {
      console.warn(`${this.name} cannot be read.`, error)
      return new Uint8Array(0)
    }
  }
}

/** The map of a saved game while it is played. The next game deletes it, and another tab may play another one. */
const isScratch = (name: string): boolean => /\\Save\\[^\\]*\.map$/i.test(name)

/** So many milliseconds lie between two pieces of a recording, which grows with each frame by where the camera is. */
const PIECE = 1000

/** A file that the engine still writes. */
interface Growing {
  opening: Promise<RunningFile>
  file: RunningFile | null
  /** From here on the storage does not have it yet. */
  from: number
  content: Uint8Array
  time: number
}

export class KeptFiles extends StoredFiles {
  /** A file could not be kept, for whoever can hold it in memory. Without a reason the browser keeps nothing at all. Without content nobody has to hold it any longer. */
  onLost: (name: string, content: Uint8Array | null, reason: unknown) => void = () => {}
  /** Null when the browser keeps nothing. Before open() too. */
  storage: Storage | null = null
  tab = ''
  /** The last word on each file that is not in the storage yet. `null` takes it away. */
  readonly #waiting = new Map<string, Uint8Array | null>()
  readonly #growing = new Map<string, Growing>()
  /** What was last written to a file that is still open. */
  #latest: { name: string; content: Uint8Array } | null = null
  /** Those that somebody holds. */
  readonly #lost = new Set<string>()
  #writing: Promise<void> | null = null
  #news: BroadcastChannel | null = null

  /** Before the engine starts. Without a storage the files live as long as the page. */
  async open(): Promise<void> {
    const storage = await openStorage()
    if (storage === null) return
    this.tab = await nameTab()
    await takeOver(storage).catch(error => console.warn('What the last game has left is not taken over.', error))
    const names: string[] = []
    for await (const name of storage.files.keys()) names.push(name)
    await Promise.all(names.map(async name => {
      const file = await fileIn(storage.files, name)
      if (file) this.#take(decodePath(name), file)
    }))
    this.storage = storage
    this.#news = openNews()
    // Another tab has written this file, or taken it away.
    this.#news.onmessage = async ({ data: path }: MessageEvent<string>) => {
      const file = await fileIn(storage.files, encodePath(path))
      if (this.#waiting.has(path)) return
      if (file === null) super.delete(path)
      else this.#take(path, file)
    }
  }

  /** Behind open(): what was held since an earlier game. */
  bring(name: string, content: Uint8Array): void {
    super.set(name, content)
    this.#lost.add(name)
  }

  #take(name: string, file: File): void {
    this.createDirectory(name.slice(0, name.lastIndexOf('\\')))
    this.entries.set(pathKey(name), new KeptEntry(name, file))
  }

  override set(name: string, content: Uint8Array): void {
    super.set(name, content)
    // The engine has opened it to write. What the storage has of it stays until there is something else.
    if (content.length > 0) this.#later(this.entries.get(pathKey(name))!.name, content)
  }

  override delete(name: string): boolean {
    const entry = this.entries.get(pathKey(name))
    if (entry && entry.size !== null) this.#later(entry.name, null)
    return super.delete(name)
  }

  /** The recording lies in the storage up to its last second, whatever ends the game. */
  override grow(name: string, content: Uint8Array, from: number): void {
    this.#latest = { name: pathKey(name), content }
    if (this.storage === null) return
    name = this.entries.get(pathKey(name))?.name ?? name
    this.#waiting.delete(name) // Of the game before, which this one follows at once.
    let growing = this.#growing.get(name)
    if (growing === undefined) {
      const opening = RunningFile.open(this.storage, this.tab, encodePath(name))
      const begun: Growing = { opening, file: null, from: 0, content, time: -Infinity }
      this.#growing.set(name, (growing = begun))
      opening.then(file => void (begun.file = file), error => console.warn(`${name} is only kept at its end.`, error))
    }
    growing.from = Math.min(growing.from, from)
    growing.content = content
    const now = performance.now()
    if (growing.file === null || now - growing.time < PIECE) return
    growing.time = now
    try {
      growing.file.write(content.subarray(growing.from), growing.from)
      growing.from = content.length
    } catch (error) {
      console.warn(`${name} is only kept at its end.`, error)
      growing.file = null
    }
  }

  /** A file, also while it is written. */
  soFar(name: string): Uint8Array {
    const whole = this.get(name)
    return whole?.length ? whole : this.#latest?.name === pathKey(name) ? this.#latest.content : new Uint8Array(0)
  }

  #later(name: string, content: Uint8Array | null): void {
    if (isScratch(name)) return
    this.#waiting.set(name, content)
    this.#writing ??= this.#write().finally(() => void (this.#writing = null))
  }

  /** When all that was written is in the storage. */
  async settled(): Promise<void> {
    await this.#writing
  }

  /** The engine has stopped with an error: what it still wrote stays as far as it is. */
  async breakOff(): Promise<void> {
    await this.settled()
    for (const [name, { opening, content }] of this.#growing) {
      await opening.then(file => file.finish(this.storage!.files, encodePath(name), content)).then(() => this.#news!.postMessage(name), error => console.warn(`${name} is taken over later.`, error))
    }
  }

  async #write(): Promise<void> {
    // The engine opens a file, writes and closes it in one go. When it is done with its frame, the last state is what counts.
    await Promise.resolve()
    for (const [name, content] of this.#waiting) {
      this.#waiting.delete(name)
      if (this.storage === null) {
        this.onLost(name, content, null)
        continue
      }
      try {
        if (content === null) await this.storage.files.removeEntry(encodePath(name)).catch(() => {}) // Another tab was faster.
        else await this.#put(this.storage, name, content)
        this.#news!.postMessage(name)
        if (this.#lost.delete(name)) this.onLost(name, null, null)
      } catch (error) {
        console.warn(`${name} is not kept.`, error)
        if (content === null) continue
        this.#lost.add(name)
        this.onLost(name, content, error)
      }
    }
  }

  async #put(storage: Storage, name: string, content: Uint8Array): Promise<void> {
    const growing = this.#growing.get(name)
    this.#growing.delete(name)
    const running = await growing?.opening.catch(() => null) ?? await RunningFile.open(storage, this.tab, encodePath(name) + UNFINISHED)
    const file = await running.finish(storage.files, encodePath(name), content).catch(async error => {
      if (!growing) await running.discard(storage) // Or it would take the last room. What a recording has so far may stay.
      throw error
    })
    const entry = this.entries.get(pathKey(name))
    if (entry && !(entry instanceof KeptEntry) && entry.content === content) this.#take(name, file)
  }
}
