// The games that run at a relay, on the disk of whoever runs it: a file for each room, which grows with its game and is deleted when that is over. After a crash, or when the machine was started again, the rooms stand again out of these files.
// src/net/shelf.ts says what is in them.

import { closeSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, statSync, truncateSync, writeSync } from 'node:fs'
import { uptime } from 'node:os'
import { join } from 'node:path'
import type { Relay } from '../../src/net/relay.ts'
import type { Shelf } from '../../src/net/shelf.ts'

/** Milliseconds. Nobody comes back to an older game. */
const OLD = 24 * 3600_000
const NAME = /^([a-z0-9]+)\.room$/

const namesIn = (folder: string): string[] => {
  try {
    return readdirSync(folder).filter(name => NAME.test(name))
  } catch {
    return []
  }
}
export const hasRooms = (folder: string): boolean => namesIn(folder).length > 0

export class Disk implements Shelf {
  private readonly folder: string
  private readonly files = new Map<string, number>()

  constructor(folder: string) {
    this.folder = folder
  }
  /** At the start, before anybody comes. Says how many rooms stand again. Only when the machine itself has ended since the last frame was written the system may have lost some. */
  bringBack(relay: Relay, now: number): number {
    const rooms = namesIn(this.folder).map(name => ({ code: NAME.exec(name)![1]!, path: join(this.folder, name), time: statSync(join(this.folder, name)).mtimeMs }))
    let count = 0
    // The newest first: there may be more than have room.
    for (const { code, path, time } of rooms.sort((a, b) => b.time - a.time)) {
      try {
        const bytes = readFileSync(path)
        const size = Date.now() - time > OLD ? null : relay.again(bytes, now, time > Date.now() - uptime() * 1000)
        if (size === null) rmSync(path)
        else {
          if (size < bytes.length) truncateSync(path, size)
          this.files.set(code, openSync(path, 'a'))
          ++count
        }
      } catch (error) {
        console.error(error) // With one room that fails the others stand all the same.
        rmSync(path, { force: true })
      }
    }
    return count
  }

  begin(code: string, bytes: Uint8Array): boolean {
    this.remove(code)
    return this.attempt(code, () => {
      mkdirSync(this.folder, { recursive: true })
      // There are names of players in it, and the words with which they come back to their places.
      this.files.set(code, openSync(this.pathOf(code), 'w', 0o600))
      this.write(code, bytes)
    })
  }
  add(code: string, bytes: Uint8Array): boolean {
    return this.attempt(code, () => this.write(code, bytes))
  }
  remove(code: string): void {
    const file = this.files.get(code)
    this.files.delete(code)
    try {
      if (file !== undefined) closeSync(file)
      rmSync(this.pathOf(code), { force: true })
    } catch (error) {
      console.error(error)
    }
  }
  /** Nobody shall come back. */
  clear(): void {
    for (const code of [...this.files.keys()]) this.remove(code)
  }
  private pathOf(code: string): string {
    return join(this.folder, `${code}.room`)
  }
  private write(code: string, bytes: Uint8Array): void {
    for (let at = 0; at < bytes.length;) at += writeSync(this.files.get(code)!, bytes, at)
  }
  /** A file with a hole in it is of no use, and where the disk is full others need the room. */
  private attempt(code: string, write: () => void): boolean {
    try {
      write()
      return true
    } catch (error) {
      console.error(error instanceof Error ? error.message : error)
      this.remove(code)
      return false
    }
  }
}
