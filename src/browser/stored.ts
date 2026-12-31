// What the game writes (saved games, recordings, options, maps) lies in the browser's private storage for this page and is in memory while the game runs.

import { StoredFiles, pathKey } from '../engine/storedfiles.ts'

declare global {
  interface FileSystemFileHandle {
    /** Only in a worker. */
    createSyncAccessHandle(): Promise<{ truncate(size: number): void; write(content: Uint8Array, options: { at: number }): number; flush(): void; close(): void }>
  }
}

/** A name of the storage may not have a backslash or a colon. Each file lies in one folder, with its whole path as its name. */
const encode = (name: string): string => encodeURIComponent(name).replaceAll('.', '%2E')

export class KeptFiles extends StoredFiles {
  #folder: FileSystemDirectoryHandle | null = null
  /** The last word on each file that is not in the storage yet. `null` takes it away. */
  readonly #waiting = new Map<string, Uint8Array | null>()
  #writing: Promise<void> | null = null

  /** Before the engine starts. Without a storage, as in some private windows, the files live as long as the page. Says whether they are kept. */
  async open(): Promise<boolean> {
    try {
      const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle('files', { create: true })
      for await (const [name, entry] of folder.entries()) {
        const file = await (entry as FileSystemFileHandle).getFile()
        const path = decodeURIComponent(name)
        super.set(path, new Uint8Array(await file.arrayBuffer()))
        this.entries.get(pathKey(path))!.time = file.lastModified
      }
      this.#folder = folder
    } catch (error) {
      console.warn('The browser keeps no files for this page.', error)
    }
    return this.#folder !== null
  }

  override set(name: string, content: Uint8Array): void {
    super.set(name, content)
    this.#later(this.entries.get(pathKey(name))!.name, content)
  }

  override delete(name: string): boolean {
    const entry = this.entries.get(pathKey(name))
    if (entry?.content) this.#later(entry.name, null)
    return super.delete(name)
  }

  #later(name: string, content: Uint8Array | null): void {
    this.#waiting.set(name, content)
    this.#writing ??= this.#write().finally(() => void (this.#writing = null))
  }

  /** When all that was written is in the storage. */
  async settled(): Promise<void> {
    await this.#writing
  }

  async #write(): Promise<void> {
    const folder = this.#folder
    if (folder === null) return
    // The engine opens a file, writes and closes it in one go. When it is done with its frame, the last state is what counts.
    await Promise.resolve()
    for (const [name, content] of this.#waiting) {
      this.#waiting.delete(name)
      try {
        if (content === null) await folder.removeEntry(encode(name))
        else {
          const handle = await (await folder.getFileHandle(encode(name), { create: true })).createSyncAccessHandle()
          try {
            handle.truncate(0)
            handle.write(content, { at: 0 })
            handle.flush()
          } finally {
            handle.close() // Or nobody could write this file again.
          }
        }
      } catch (error) {
        console.warn(`${name} is not kept.`, error)
      }
    }
  }
}
