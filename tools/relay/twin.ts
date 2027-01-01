// Two relays for one evening. The first one has the rooms. What it writes down of them (shelf.ts) goes to the second one as well, over a line of their own, and that one keeps it aside. Nobody gets into these rooms there as long as the
// first one has its people. When it is silent, or says itself that it has lost them, as when only the door before it is dead, and more than half of those who were there knock, the rooms stand again at the second one, as after a
// crash. A first one that lives hears that and gives way, and one that comes again asks before it does anything.
//
// Each of the two is the first one for the rooms that it has, and the second one for those of the other. So when a room has gone over, and the relay that had it is there again, it stands by for it from then on, and the room can come back.
// Each time a number goes up by one that belongs to the room, and where both have a room the one with the higher number is right.
//
// So it is with the two machines that play a match for all (docs/hosted.md), and for the same reason: who is where the guests decide, so that no room goes on at two places.

import { createHash, timingSafeEqual } from 'node:crypto'
import { blob, fromBytes, list, Malformed, message, record, text, toBytes, uint, type ValueOf } from '../../src/net/bytes.ts'
import type { Beside, Relay } from '../../src/net/relay.ts'
import type { Shelf } from '../../src/net/shelf.ts'
import { codeOf, Disk } from './shelf.ts'
import type { WebSocketLine } from './websocket.ts'

/** Milliseconds. The first one says something each second. */
const SAYS = 1000
const SILENT = 3000
/** It has missed a word: whoever knocks now may stay at the door. */
const LATE = 1500
/** Who has knocked within so long still stands at the door. */
const KNOCKS = 8000
/** After so long one of them is enough: the others may have gone to bed. */
const LONG = 20_000
/** So long it is remembered how many were there. */
const WERE_THERE = 30_000
/** What is kept aside is not read more often, however many knock. */
const READS = 2000
/** So long the first one waits at its start for what the second one says, before it takes it for dead. */
const ANSWER = 3000
const AGAIN = 1000
/** The second one answers each word of the first. So long without one, and the line is dead. */
const DEAF = 5000
/** Bytes that go at once, and that may wait for a slow line: beyond that all of it goes anew, later. */
const PIECE = 1 << 18
const WAITING = 64 << 20
/** States of engines go when no more than this waits before them. */
const FREE = 1 << 20
const LARGEST = PIECE + 1000

const name = text(200)
const names = list(name, 0xFFFF)
/** To the second one. The first thing is the key that both have. */
const toSecond = message({
  /** It has these, and no others. All of them come now. */
  all: { names },
  begin: { name, bytes: blob(PIECE) },
  add: { name, bytes: blob(PIECE) },
  remove: { name },
  /** So many people are in each room, and so often it has gone over. */
  here: { rooms: list(record({ code: name, people: uint, turns: uint }), 0xFFFF) },
})
type ToSecond = ValueOf<typeof toSecond>
/** To the first one: the codes of all rooms that are at the second one now, with those that they had before, and how often each has gone over. */
const toFirst = list(record({ code: name, turns: uint }), 0xFFFF)

const isSame = (a: Uint8Array, b: Uint8Array): boolean => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest())

/** The first relay's end, in the place of its disk. */
export class First implements Shelf, Beside {
  /** The second one has said which rooms it has, or is not there. */
  readonly begins: Promise<void>
  private isBegun = false
  private isStanding = false
  /** When the second one was last heard over this line, or null. */
  private heardAt: number | null = null
  private openedAt: number = 0
  private readonly disk: Disk
  private readonly relay: Relay
  private readonly address: URL
  private readonly key: string
  private socket: WebSocket | null = null
  private readonly timer: NodeJS.Timeout
  private isClosed = false
  /** Of these the second one has all that is here. */
  private readonly told = new Set<string>()
  private readonly away = new Set<string>()
  /** What the other one had by its last word. */
  private listed: ReadonlySet<string> = new Set()

  /** `address`: wss://... of the second one. */
  constructor(disk: Disk, relay: Relay, address: URL, key: string) {
    this.disk = disk
    this.relay = relay
    this.address = address
    this.key = key
    this.begins = new Promise(resolve => {
      const begin = (): void => {
        this.isBegun = true
        resolve()
      }
      setTimeout(begin, ANSWER)
      this.open(begin)
    })
    this.timer = setInterval(() => this.look(), SAYS)
  }
  close(): void {
    this.isClosed = true
    clearInterval(this.timer)
    this.socket?.close()
  }
  private open(answered = (): void => {}): void {
    const socket = this.socket = new WebSocket(this.address)
    this.heardAt = null
    this.openedAt = performance.now()
    socket.binaryType = 'arraybuffer'
    socket.onopen = () => socket.send(new TextEncoder().encode(this.key))
    socket.onmessage = ({ data }) => {
      if (this.socket !== socket) return
      let theirs: Map<string, number>
      try {
        theirs = new Map(fromBytes(toFirst, new Uint8Array(data as ArrayBuffer)).map(({ code, turns }) => [code, turns]))
      } catch {
        return socket.close()
      }
      const isFirst = this.heardAt === null
      this.heardAt = performance.now()
      this.giveWay(theirs)
      answered()
      if (isFirst && this.isStanding) this.tellAll()
    }
    socket.onclose = () => this.end(socket)
    socket.onerror = () => {}
  }
  /** What the other one has of ours, and has got later, is there from now on. */
  private giveWay(theirs: ReadonlyMap<string, number>): void {
    const ours = new Map(this.relay.codesOfRooms.flatMap(codes => codes.map(code => [code, codes[0]!])))
    const gone = [...theirs].filter(([code, turns]) => ours.has(code) ? turns > this.disk.turnsOf(ours.get(code)!) : !this.away.has(code) && turns >= this.disk.turnsOf(code)).map(([code]) => code)
    for (const code of gone) this.away.add(code)
    this.relay.giveAway(gone)
    for (const name of this.disk.names()) if (gone.includes(codeOf(name))) this.disk.remove(name)
    // As long as it had them too it has taken nothing of them.
    const isFree = (code: string): boolean => ours.has(code) && this.listed.has(code) && !theirs.has(code)
    for (const name of this.disk.names()) if (isFree(codeOf(name))) this.told.delete(name)
    this.listed = new Set(theirs.keys())
  }
  /** These are here now, and the other one has to hear all of them. */
  tookOver(codes: readonly string[]): void {
    for (const code of codes) this.away.delete(code)
    for (const name of this.told) if (codes.includes(codeOf(name))) this.told.delete(name)
  }
  private end(socket: WebSocket): void {
    if (this.socket !== socket) return
    this.socket = null
    socket.close()
    setTimeout(() => this.isClosed || this.open(), AGAIN).unref()
  }
  private tell(what: ToSecond): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(toBytes(toSecond, what) as Uint8Array<ArrayBuffer>)
  }
  /** All that is there has been looked through, and what was too old is gone. Until then the second one keeps what it has. */
  stands(): void {
    this.isStanding = true
    this.tellAll()
  }
  /** The rooms at once. States are large and follow one by one. */
  private tellAll(): void {
    const all = this.disk.names()
    this.told.clear()
    this.tell({ kind: 'all', names: all })
    for (const name of all) if (name === codeOf(name)) this.tellFile(name)
    this.look()
  }
  private tellFile(name: string): void {
    this.told.add(name)
    this.tellBytes('begin', name, this.disk.read(name) ?? new Uint8Array(0))
  }
  private tellBytes(kind: 'begin' | 'add', name: string, bytes: Uint8Array): void {
    for (let at = 0; at === 0 || at < bytes.length; at += PIECE) this.tell({ kind: at === 0 ? kind : 'add', name, bytes: bytes.subarray(at, at + PIECE) })
  }
  private look(): void {
    const { socket } = this
    if (!socket) return
    if (performance.now() - (this.heardAt ?? this.openedAt) > DEAF || socket.bufferedAmount > WAITING) return this.end(socket)
    if (socket.readyState !== WebSocket.OPEN) return
    this.tell({ kind: 'here', rooms: this.relay.here.map(({ code, people }) => ({ code, people, turns: this.disk.turnsOf(code) })) })
    if (this.isStanding) for (const name of this.disk.names()) if (socket.bufferedAmount < FREE && !this.told.has(name)) this.tellFile(name)
  }

  get isSure(): boolean { return this.heardAt !== null && this.socket?.readyState === WebSocket.OPEN }
  knows(code: string): boolean { return !this.isBegun || this.away.has(code) }
  ask(code: string): 'wait' | 'elsewhere' | 'none' { return !this.isBegun ? 'wait' : this.away.has(code) ? 'elsewhere' : 'none' }

  begin(name: string, bytes: Uint8Array): boolean {
    this.told.add(name)
    this.tellBytes('begin', name, bytes)
    return this.disk.begin(name, bytes)
  }
  add(name: string, bytes: Uint8Array): boolean {
    if (this.told.has(name)) this.tellBytes('add', name, bytes)
    return this.disk.add(name, bytes)
  }
  read(name: string): Uint8Array | null { return this.disk.read(name) }
  remove(name: string): void {
    this.told.delete(name)
    this.tell({ kind: 'remove', name })
    this.disk.remove(name)
  }
}

/** Of a room that is kept aside. */
interface Aside { code: string; tokens: Set<string>; members: number }
/** So many are there now, by the first one's word, and so many were at this time. */
interface People { now: number; were: number; at: number }

/** The second relay's end. */
export class Second implements Pick<Beside, 'ask' | 'knows'> {
  static readonly LARGEST = LARGEST
  private readonly disk: Disk
  /** What the first one has. */
  private readonly aside: Disk
  private readonly relay: Relay
  private readonly key: string
  private readonly now: () => number
  private readonly tookOver: (codes: readonly string[]) => void
  private line: WebSocketLine | null = null
  private heardAt: number
  private people = new Map<string, People>()
  /** Rooms as they were when somebody knocked for them. */
  private readonly rooms = new Map<string, { at: number; room: Aside }>()
  /** All of them, by all codes that they have or had, since the first one is silent. */
  private all: Map<string, Aside> | null = null
  private readonly knocks = new Map<string, number>()

  /** `tookOver` hears which rooms have come here. */
  constructor(disk: Disk, aside: Disk, relay: Relay, key: string, now: () => number, tookOver: (codes: readonly string[]) => void = () => {}) {
    this.tookOver = tookOver
    this.disk = disk
    this.aside = aside
    this.relay = relay
    this.key = key
    this.now = now
    this.heardAt = now()
  }

  /** The line of a first one, if it has the key. */
  take(line: WebSocketLine): void {
    let isKnown = false
    line.onMessage = bytes => {
      if (!isKnown) {
        if (!isSame(bytes, new TextEncoder().encode(this.key))) return line.close()
        isKnown = line.isOurs = true
        this.line?.close()
        this.line = line
        return this.answer()
      }
      try {
        this.hear(fromBytes(toSecond, bytes))
      } catch (error) {
        if (!(error instanceof Malformed)) throw error
        line.close()
      }
    }
    const { onGone } = line
    line.onGone = () => {
      onGone()
      if (this.line === line) this.line = null
    }
  }
  private answer(): void { this.line?.send(toBytes(toFirst, this.relay.codesOfRooms.flatMap(codes => codes.map(code => ({ code, turns: this.disk.turnsOf(codes[0]!) }))))) }
  private hear(what: ToSecond): void {
    const { aside } = this
    const now = this.heardAt = this.now()
    this.all = null
    if (what.kind === 'here') {
      for (const { code, turns } of what.rooms) aside.setTurns(code, turns)
      this.people = new Map(what.rooms.map(({ code, people }) => {
        const before = this.people.get(code)
        return [code, before && people < before.were && now - before.at < WERE_THERE ? { ...before, now: people } : { now: people, were: people, at: now }]
      }))
      return this.answer()
    }
    if (what.kind === 'all') {
      const all = new Set(what.names)
      for (const name of aside.names()) if (!all.has(name)) aside.remove(name)
    } else if (this.relay.allCodes.includes(codeOf(what.name))) return // It does not know yet that the room is here now.
    else if (what.kind === 'remove') aside.remove(what.name)
    else aside[what.kind](what.name, what.bytes)
  }

  knows(code: string): boolean { return this.hasLost(this.roomOf(code)) }
  private roomOf(code: string): Aside | undefined {
    const now = this.now(), last = this.rooms.get(code)
    if (now - this.heardAt >= LATE) return (this.all ??= this.read(() => true)).get(code)
    if (last && now - last.at < READS) return last.room
    const room = this.aside.names().includes(code) ? this.read(name => name === code).get(code) : undefined
    if (room) this.rooms.set(code, { at: now, room })
    else this.rooms.delete(code)
    return room
  }
  private read(isWanted: (code: string) => boolean): Map<string, Aside> {
    return new Map(this.aside.rooms(isWanted).flatMap(({ code, before, members }) => {
      const room = { code, tokens: new Set(members.map(({ token }) => token)), members: members.filter(({ hasLeft }) => !hasLeft).length }
      return [code, ...before].map((code): [string, Aside] => [code, room])
    }))
  }
  /** The first one is silent, or says that at least half of those who were in this room are gone. */
  private hasLost(room: Aside | undefined): boolean {
    if (!room) return false
    const people = this.people.get(room.code)
    return this.now() - this.heardAt >= LATE || (people !== undefined && people.now * 2 <= people.were)
  }
  ask(code: string, token: string): 'here' | 'wait' | 'elsewhere' | 'none' {
    const now = this.now(), silence = now - this.heardAt, room = this.roomOf(code)
    if (!room) return 'none'
    if (room.tokens.has(token)) this.knocks.set(token, now)
    if (!this.hasLost(room)) return 'elsewhere'
    const count = [...this.knocks].filter(([token, at]) => now - at < KNOCKS && room.tokens.has(token)).length
    if ((silence >= LATE && silence < SILENT) || count === 0 || (count * 2 <= (this.people.get(room.code)?.were ?? room.members) && silence < LONG)) return 'wait'
    // One that lives has the others, and whoever has a room of his own there could take them all away.
    this.takeOver(silence < SILENT ? room.code : null)
    return 'here'
  }
  /** This room, or all rooms of the first one, stand here from now on. */
  private takeOver(code: string | null): void {
    const before = new Set(this.relay.allCodes)
    this.disk.take(this.aside, name => code === null || codeOf(name) === code)
    const count = this.disk.bringBack(this.relay, this.now(), { isWhole: false })
    this.tookOver(this.relay.allCodes.filter(code => !before.has(code)))
    this.rooms.clear()
    this.all = null
    this.knocks.clear()
    console.log(`The first relay is silent, or has lost its people. ${count} of its rooms go on here.`)
    this.answer()
  }
}

/** What one of two relays is to the other: the first one for the rooms that it has, and the second one for the others. */
export class Twins implements Beside {
  readonly first: First
  readonly second: Second

  /** `address`: wss://... of the other one. The rooms that lie on the disk may be brought back when `first.begins` is over. */
  constructor(disk: Disk, relay: Relay, address: URL, key: string, now: () => number) {
    this.first = new First(disk, relay, address, key)
    this.second = new Second(disk, new Disk(disk.aside), relay, key, now, codes => this.first.tookOver(codes))
  }
  get isSure(): boolean { return this.first.isSure }
  knows(code: string): boolean { return this.second.knows(code) || this.first.knows(code) }
  ask(code: string, token: string): 'here' | 'wait' | 'elsewhere' | 'none' {
    const said = this.second.ask(code, token)
    return said === 'none' ? this.first.ask(code) : said
  }
}
