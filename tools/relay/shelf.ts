// The rooms of a relay on the disk of whoever runs it: a file for each of them, which grows with its game and is deleted when the room ends, and one for each state of an engine from which that game can go on. After a crash, or when the
// machine was started again, the rooms stand again out of these files. src/net/shelf.ts says what is in them.

import { appendFileSync, closeSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync, statSync, truncateSync, writeFileSync, writeSync } from 'node:fs'
import { uptime } from 'node:os'
import { join } from 'node:path'
import type { Relay } from '../../src/net/relay.ts'
import { fromEntries, type KeptRoom, type Shelf } from '../../src/net/shelf.ts'

/** Milliseconds. Nobody comes back to an older game, nor to a room in which none was running. */
const OLD = 24 * 3600_000
const OLD_ROOM = 3600_000
const NAME = /^([a-z0-9]+)\.room$/
const STATE = /^([a-z0-9]+-[0-9-]+)\.state$/
const TURNS = /^([a-z0-9]+)\.turns$/
/** A file of this name says that the others here are a copy of those of a relay that is gone, some seconds old: the players have more than that (tools/evening-side.ts replace). */
export const COPIED = 'copied'
/** All states together have so many bytes at most. Anybody can say that his engine has one, so the room that has the most of them gives one up for another room. */
const STATES = 4 * 2 ** 30

/** The room to which a file belongs: the name of a state has its code before the first -. */
export const codeOf = (name: string): string => name.split('-')[0]!
const namesIn = (folder: string): string[] => {
  try {
    return readdirSync(folder)
  } catch {
    return []
  }
}
/** Without the path, in which the code of the room stands. */
const whyNot = (error: unknown): string => `Nothing of a room can be written down: ${(error as NodeJS.ErrnoException).code ?? 'there are too many states'}`
export const hasRooms = (folder: string): boolean => namesIn(folder).some(name => NAME.test(name))

export class Disk implements Shelf {
  private readonly folder: string
  /** Of the rooms, which are written to all the time. */
  private readonly files = new Map<string, number>()
  /** The bytes of each state. */
  private readonly states = new Map<string, number>()
  /** What was read or written of `turnsOf`. */
  private readonly turns = new Map<string, number>()
  private readonly most: number

  constructor(folder: string, most = STATES) {
    this.folder = folder
    this.most = most
  }
  /** Where another relay's rooms lie. Nothing else may be written by this one. */
  get aside(): string { return join(this.folder, 'first') }
  /** Of all rooms and states that lie here. */
  names(): string[] { return namesIn(this.folder).flatMap(name => (NAME.exec(name) ?? STATE.exec(name))?.[1] ?? []) }
  /** How often this room has gone over from one of two relays to the other (twin.ts). Of two that both have it the one is right that has the higher number. */
  turnsOf(code: string): number {
    const known = this.turns.get(code)
    if (known !== undefined) return known
    let turns = 0
    try {
      turns = Number(readFileSync(join(this.folder, `${code}.turns`), 'utf8')) || 0
    } catch {} // It has never gone over.
    this.turns.set(code, turns)
    return turns
  }
  setTurns(code: string, turns: number): void {
    if (this.turnsOf(code) === turns) return
    this.turns.set(code, turns)
    try {
      mkdirSync(this.folder, { recursive: true })
      writeFileSync(join(this.folder, `${code}.turns`), String(turns), { mode: 0o600 })
    } catch (error) {
      console.error(whyNot(error)) // A full disk: as long as this program runs it is known.
    }
  }
  /** What is known of the rooms that lie here. */
  rooms(isWanted: (code: string) => boolean): { code: string; before: readonly string[]; members: KeptRoom['members'] }[] {
    return this.names().filter(name => !name.includes('-') && isWanted(name)).flatMap(code => {
      const kept = fromEntries(this.read(code) ?? new Uint8Array(0))?.kept
      return kept ? [{ code, before: kept.before, members: kept.members }] : []
    })
  }
  /** What lies in the other one under such names is here afterwards, to be brought back. */
  take(other: Disk, isWanted: (name: string) => boolean): void {
    mkdirSync(this.folder, { recursive: true })
    for (const name of other.names().filter(isWanted)) {
      other.close(name)
      other.states.delete(name)
      renameSync(other.pathOf(name), this.pathOf(name))
      if (!name.includes('-')) {
        this.setTurns(name, other.turnsOf(name) + 1)
        other.forgetTurns(name)
      }
    }
  }
  /**
   * At the start, before anybody comes, and when rooms have been taken from another one. Says how many rooms stand again. Only when the machine itself has ended since the last frame was written the system may have lost some.
   * `isWhole`: that is known already.
   */
  bringBack(relay: Relay, now: number, { isWhole }: { isWhole?: boolean } = {}): number {
    const names = namesIn(this.folder).filter(name => !this.has(name))
    const isCopy = names.includes(COPIED)
    if (isCopy) rmSync(join(this.folder, COPIED))
    const rooms = names.filter(name => NAME.test(name)).map(name => ({ code: NAME.exec(name)![1]!, path: join(this.folder, name), time: statSync(join(this.folder, name)).mtimeMs }))
    let count = 0
    // The newest first: there may be more than have room.
    for (const { code, path, time } of rooms.sort((a, b) => b.time - a.time)) {
      try {
        const bytes = readFileSync(path)
        const age = Date.now() - time
        const size = age > OLD ? null : relay.again(bytes, now, { isWhole: isWhole ?? (!isCopy && age < uptime() * 1000), isOld: age > OLD_ROOM })
        if (size === null) rmSync(path)
        else {
          if (size < bytes.length) truncateSync(path, size)
          this.files.set(code, openSync(path, 'a'))
          if (isCopy) this.setTurns(code, this.turnsOf(code) + 1) // The relay that had it may be there again later, with what it had then.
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
      else if (state !== undefined || name.endsWith('.new') || !this.files.has(TURNS.exec(name)?.[1] ?? '') && TURNS.test(name)) rmSync(join(this.folder, name), { force: true })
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
    while ([...this.states.values()].reduce((sum, size) => sum + size, bytes.length) > this.most) this.giveUp(codeOf(name))
    appendFileSync(this.pathOf(name), bytes)
    this.states.set(name, this.states.get(name)! + bytes.length)
  }
  /** The oldest state of the room that has the most. Its game finds that out when somebody needs it. */
  private giveUp(code: string): void {
    const sums = new Map<string, number>()
    for (const [name, size] of this.states) sums.set(codeOf(name), (sums.get(codeOf(name)) ?? 0) + size)
    const most = Math.max(...sums.values())
    if (sums.get(code)! === most) throw new Error('There are too many states of games.')
    this.remove([...this.states.keys()].find(name => sums.get(codeOf(name)) === most)!)
  }
  read(name: string): Uint8Array | null {
    try {
      return readFileSync(this.pathOf(name))
    } catch {
      return null
    }
  }
  private forgetTurns(code: string): void {
    this.turns.delete(code)
    rmSync(join(this.folder, `${code}.turns`), { force: true })
  }
  remove(name: string): void {
    this.drop(name)
    if (!name.includes('-')) this.forgetTurns(name)
  }
  /** Its file alone. */
  private drop(name: string): void {
    this.states.delete(name)
    try {
      this.close(name)
      rmSync(this.pathOf(name), { force: true })
    } catch (error) {
      console.error(error)
    }
  }
  /** Whether this file is being written to, or belongs to a room that stands. */
  private has(file: string): boolean {
    const name = (NAME.exec(file) ?? STATE.exec(file))?.[1]
    return name !== undefined && (this.files.has(name) || this.states.has(name))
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
      console.error(whyNot(error))
      this.drop(name)
      return false
    }
  }
}
