// The rooms of a relay on the disk of whoever runs it: a file for each of them, which grows with its game and is deleted when the room ends, and one for each state of an engine from which that game can go on. After a crash, or when the
// machine was started again, the rooms stand again out of these files. src/net/shelf.ts says what is in them.

import { appendFileSync, closeSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync, statSync, truncateSync, writeFileSync, writeSync } from 'node:fs'
import { uptime } from 'node:os'
import { join } from 'node:path'
import type { Relay } from '../../src/net/relay.ts'
import type { Shelf } from '../../src/net/shelf.ts'

/** Milliseconds. Nobody comes back to an older game, nor to a room in which none was running. */
const OLD = 24 * 3600_000
const OLD_ROOM = 3600_000
const NAME = /^([a-z0-9]+)\.room$/
const STATE = /^([a-z0-9]+-[0-9-]+)\.state$/
/** All states together have so many bytes at most: anybody can say that his engine has one. */
const STATES = 4 * 2 ** 30

const namesIn = (folder: string): string[] => {
  try {
    return readdirSync(folder)
  } catch {
    return []
  }
}
export const hasRooms = (folder: string): boolean => namesIn(folder).some(name => NAME.test(name))

export class Disk implements Shelf {
  private readonly folder: string
  /** Of the rooms, which are written to all the time. */
  private readonly files = new Map<string, number>()
  /** The bytes of each state. */
  private readonly states = new Map<string, number>()

  constructor(folder: string) {
    this.folder = folder
  }
  /** At the start, before anybody comes. Says how many rooms stand again. Only when the machine itself has ended since the last frame was written the system may have lost some. */
  bringBack(relay: Relay, now: number): number {
    const names = namesIn(this.folder)
    const rooms = names.filter(name => NAME.test(name)).map(name => ({ code: NAME.exec(name)![1]!, path: join(this.folder, name), time: statSync(join(this.folder, name)).mtimeMs }))
    let count = 0
    // The newest first: there may be more than have room.
    for (const { code, path, time } of rooms.sort((a, b) => b.time - a.time)) {
      try {
        const bytes = readFileSync(path)
        const age = Date.now() - time
        const size = age > OLD ? null : relay.again(bytes, now, { isWhole: age < uptime() * 1000, isOld: age > OLD_ROOM })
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
    for (const name of names) {
      const state = STATE.exec(name)?.[1]
      if (state !== undefined && relay.saved.has(state)) this.states.set(state, statSync(join(this.folder, name)).size)
      else if (state !== undefined || name.endsWith('.new')) rmSync(join(this.folder, name), { force: true })
    }
    return count
  }

  begin(name: string, bytes: Uint8Array): boolean {
    if (name.includes('-')) {
      this.states.set(name, 0)
      return this.attempt(name, () => {
        mkdirSync(this.folder, { recursive: true })
        writeFileSync(this.pathOf(name), '', { mode: 0o600 })
        this.addState(name, bytes)
      })
    }
    return this.attempt(name, () => {
      mkdirSync(this.folder, { recursive: true })
      // There are names of players in it, and the words with which they come back to their places. What was there before is good until all of this is written.
      const path = this.pathOf(name)
      writeFileSync(`${path}.new`, bytes, { mode: 0o600 })
      this.close(name)
      renameSync(`${path}.new`, path)
      this.files.set(name, openSync(path, 'a'))
    })
  }
  add(name: string, bytes: Uint8Array): boolean {
    return this.attempt(name, () => {
      if (this.states.has(name)) return this.addState(name, bytes)
      for (let at = 0; at < bytes.length;) at += writeSync(this.files.get(name)!, bytes, at)
    })
  }
  private addState(name: string, bytes: Uint8Array): void {
    if ([...this.states.values()].reduce((sum, size) => sum + size, bytes.length) > STATES) throw new Error('There are too many states of games.')
    appendFileSync(this.pathOf(name), bytes)
    this.states.set(name, this.states.get(name)! + bytes.length)
  }
  read(name: string): Uint8Array | null {
    try {
      return readFileSync(this.pathOf(name))
    } catch {
      return null
    }
  }
  remove(name: string): void {
    this.states.delete(name)
    try {
      this.close(name)
      rmSync(this.pathOf(name), { force: true })
    } catch (error) {
      console.error(error)
    }
  }
  private close(name: string): void {
    const file = this.files.get(name)
    this.files.delete(name)
    if (file !== undefined) closeSync(file)
  }
  /** Nobody shall come back. */
  clear(): void {
    for (const name of [...this.files.keys(), ...this.states.keys()]) this.remove(name)
  }
  private pathOf(name: string): string {
    return join(this.folder, name.includes('-') ? `${name}.state` : `${name}.room`)
  }
  /** A file with a hole in it is of no use, and where the disk is full others need the room. */
  private attempt(name: string, write: () => void): boolean {
    try {
      write()
      return true
    } catch (error) {
      console.error(error instanceof Error ? error.message : error)
      this.remove(name)
      return false
    }
  }
}
