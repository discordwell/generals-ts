// What the program beside the relay (tools/host/plays.ts) has written down of the match that it plays, on the disk. It ends with the relay, in the same process, and no page of a player has the match: out of this it goes on when both have begun anew. Each file here has the name that the program has given it, with PACKED behind it where
// it is packed.

import { closeSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync, truncateSync, writeFileSync, writeSync } from 'node:fs'
import { basename, join } from 'node:path'

export interface Kept { isPacked: boolean; pieces: Uint8Array[]; size: number }

const PACKED = '.packed', NEW = '.new', MAP = 'map.txt'
/** Others the program does not make. */
const NAME = /^\w[\w-]*$/

/** The matches that lie in this folder */
export function playedIn(folder: string): Played[] {
  try {
    return readdirSync(folder).map(name => new Played(join(folder, name)))
  } catch {
    return []
  }
}

export class Played {
  readonly match: string
  private readonly folder: string
  /** Of what grows with the match */
  private readonly open = new Map<string, number>()
  private isLost = false

  constructor(folder: string) {
    this.folder = folder
    this.match = basename(folder)
  }
  /** From now on it lies here, and so much there is of it already. */
  begin(map: string, files: ReadonlyMap<string, Kept>): void {
    this.attempt(() => {
      mkdirSync(this.folder, { recursive: true })
      writeFileSync(join(this.folder, MAP), map, { mode: 0o600 })
    })
    for (const [name, file] of files) this.put(name, file)
  }
  /** Null: nothing of use lies here. */
  read(): { map: string; files: Map<string, Kept> } | null {
    try {
      const files = new Map<string, Kept>()
      for (const file of readdirSync(this.folder)) {
        const isPacked = file.endsWith(PACKED), name = isPacked ? file.slice(0, -PACKED.length) : file
        if (!NAME.test(name)) continue
        const bytes = readFileSync(join(this.folder, file))
        files.set(name, { isPacked, pieces: [bytes], size: bytes.length })
      }
      return files.has('match') ? { map: readFileSync(join(this.folder, MAP), 'utf8'), files } : null
    } catch {
      return null
    }
  }
  /** The whole file. What was there before is good until all of this is written. */
  put(name: string, { isPacked, pieces }: Kept): void {
    if (!NAME.test(name)) return
    this.attempt(() => {
      const path = join(this.folder, name)
      writeFileSync(path + NEW, Buffer.concat(pieces), { mode: 0o600 })
      this.close(name)
      renameSync(path + NEW, isPacked ? path + PACKED : path)
      rmSync(isPacked ? path : path + PACKED, { force: true })
    })
  }
  add(name: string, bytes: Uint8Array): void {
    if (!NAME.test(name)) return
    this.attempt(() => {
      const file = this.open.get(name) ?? openSync(join(this.folder, name), 'a')
      this.open.set(name, file)
      for (let at = 0; at < bytes.length;) at += writeSync(file, bytes, at)
    })
  }
  cut(name: string, size: number): void {
    if (NAME.test(name)) this.attempt(() => truncateSync(join(this.folder, name), size))
  }
  remove(name: string): void {
    if (!NAME.test(name)) return
    this.attempt(() => {
      this.close(name)
      for (const end of ['', PACKED]) rmSync(join(this.folder, name + end), { force: true })
    })
  }
  /** Nobody goes on with it. */
  clear(): void {
    this.isLost = true
    for (const name of [...this.open.keys()]) this.close(name)
    try {
      rmSync(this.folder, { recursive: true, force: true })
    } catch (error) {
      console.error(error)
    }
  }
  private close(name: string): void {
    const file = this.open.get(name)
    this.open.delete(name)
    if (file !== undefined) closeSync(file)
  }
  /** What has a hole in it is of no use, and where the disk is full others need the room. The match itself goes on. */
  private attempt(write: () => void): void {
    if (this.isLost) return
    try {
      write()
    } catch (error) {
      console.error(`Nothing of a match can be written down: ${(error as NodeJS.ErrnoException).code}`)
      this.clear()
    }
  }
}
