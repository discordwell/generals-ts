// Two relays for one evening. The first one has the rooms. What it writes down of them (shelf.ts) goes to the second one as well, over a line of their own, and that one keeps it aside. Nobody gets into these rooms there as long as it
// hears from the first. When that one is silent and more than half of those who were there knock, the rooms stand again at the second one, as after a crash. A first one that comes again asks before it does anything, and gives way.
//
// So it is with the two machines that play a match for all (docs/hosted.md), and for the same reason: who is where the guests decide, so that no room goes on at two places.

import { createHash, timingSafeEqual } from 'node:crypto'
import { blob, fromBytes, list, Malformed, message, record, text, toBytes, uint, type ValueOf } from '../../src/net/bytes.ts'
import type { Beside, Relay } from '../../src/net/relay.ts'
import type { Shelf } from '../../src/net/shelf.ts'
import type { Disk } from './shelf.ts'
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
/** So long the first one waits at its start for what the second one says, before it takes it for dead. */
const ANSWER = 3000
const AGAIN = 1000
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
  /** So many people are in each room. */
  here: { rooms: list(record({ code: name, people: uint }), 0xFFFF) },
})
type ToSecond = ValueOf<typeof toSecond>
/** To the first one: the codes of all rooms that are at the second one now, with those that they had before. */
const toFirst = names

/** The room to which a file belongs: states have its code before the first -. */
const codeOf = (name: string): string => name.split('-')[0]!
const isSame = (a: Uint8Array, b: Uint8Array): boolean => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest())

/** The first relay's end, in the place of its disk. */
export class First implements Shelf, Beside {
  /** The second one has said which rooms it has, or is not there. */
  readonly begins: Promise<void>
  private isBegun = false
  private isStanding = false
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
    socket.binaryType = 'arraybuffer'
    socket.onopen = () => socket.send(new TextEncoder().encode(this.key))
    socket.onmessage = ({ data }) => {
      let codes: string[]
      try {
        codes = fromBytes(toFirst, new Uint8Array(data as ArrayBuffer))
      } catch {
        return socket.close()
      }
      for (const code of codes) this.away.add(code)
      this.relay.giveAway(codes)
      for (const name of this.disk.names()) if (this.away.has(codeOf(name))) this.disk.remove(name)
      answered()
      if (this.isStanding) this.tellAll()
    }
    socket.onclose = () => void setTimeout(() => this.isClosed || this.open(), AGAIN).unref()
    socket.onerror = () => {}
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
    if (socket?.readyState !== WebSocket.OPEN) return
    if (socket.bufferedAmount > WAITING) return socket.close()
    this.tell({ kind: 'here', rooms: this.relay.here })
    if (this.isStanding) for (const name of this.disk.names()) if (socket.bufferedAmount < FREE && !this.told.has(name)) this.tellFile(name)
  }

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
interface Aside { tokens: Set<string>; people: number }

/** The second relay's end. */
export class Second implements Beside {
  static readonly LARGEST = LARGEST
  private readonly disk: Disk
  /** What the first one has. */
  private readonly aside: Disk
  private readonly relay: Relay
  private readonly key: string
  private readonly now: () => number
  private line: WebSocketLine | null = null
  private heardAt: number
  private people = new Map<string, number>()
  /** By all codes that they have or had. They are read when somebody asks for the first time since the first one is silent. */
  private rooms: Map<string, Aside> | null = null
  private readonly knocks = new Map<string, number>()

  constructor(disk: Disk, aside: Disk, relay: Relay, key: string, now: () => number) {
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
        return line.send(toBytes(toFirst, this.relay.allCodes))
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
  private hear(what: ToSecond): void {
    const { aside } = this
    this.heardAt = this.now()
    this.rooms = null
    this.knocks.clear()
    if (what.kind === 'here') return void (this.people = new Map(what.rooms.map(({ code, people }) => [code, people])))
    if (what.kind === 'all') {
      const all = new Set(what.names)
      for (const name of aside.names()) if (!all.has(name)) aside.remove(name)
    } else if (this.relay.allCodes.includes(codeOf(what.name))) return // It does not know yet that the room is here now.
    else if (what.kind === 'remove') aside.remove(what.name)
    else aside[what.kind](what.name, what.bytes)
  }

  knows(code: string): boolean { return this.now() - this.heardAt >= SILENT && this.read().has(code) }
  private read(): Map<string, Aside> {
    return this.rooms ??= new Map(this.aside.rooms().flatMap(({ code, before, members }) => {
      const room = { tokens: new Set(members.map(({ token }) => token)), people: this.people.get(code) ?? members.filter(({ hasLeft }) => !hasLeft).length }
      return [code, ...before].map((code): [string, Aside] => [code, room])
    }))
  }
  ask(code: string, token: string): 'here' | 'wait' | 'elsewhere' | 'none' {
    const now = this.now(), silence = now - this.heardAt
    if (silence < LATE) return this.aside.names().includes(code) ? 'elsewhere' : 'none'
    const room = this.read().get(code)
    if (!room) return 'none'
    if (room.tokens.has(token)) this.knocks.set(token, now)
    const count = [...this.knocks].filter(([token, at]) => now - at < KNOCKS && room.tokens.has(token)).length
    if (silence < SILENT || count === 0 || (count * 2 <= room.people && silence < LONG)) return 'wait'
    this.takeOver()
    return 'here'
  }
  /** All rooms of the first one stand here from now on. */
  private takeOver(): void {
    this.disk.take(this.aside)
    const count = this.disk.bringBack(this.relay, this.now(), { isWhole: false })
    this.rooms = null
    this.knocks.clear()
    console.log(`The first relay is silent. ${count} of its rooms go on here.`)
    this.line?.send(toBytes(toFirst, this.relay.allCodes))
  }
}
