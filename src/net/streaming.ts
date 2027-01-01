// The window of a stream, at the relay: an address of a room that only its host gets, for his streaming program. It shows who leads and where the armies are, without the game (docs/streaming.md). The machine that plays the match says each second of it at once, and here it waits
// for as long as the host wants, and never less than for those who watch. It is the time of the match that counts: in a pause, or when the match is slow, the window stands or is slow too, or it would catch up with it. So nobody reads his own map from the stream, and the end of a match comes as late as all the rest, also when the next one has begun.

import { blob, flag, fromBytes, list, Malformed, message, record, text, toBytes, uint, upTo, type ValueOf } from './bytes.ts'
import { MOST, SLOTS } from './protocol.ts'

/** One second of a match, and the ground with who takes part: rust/warmap writes both, and src/warmap/track.ts reads them. */
export const LARGEST_PIECE = 1_000_000
const names = list(record({ slot: upTo(SLOTS - 1), name: text(60) }), SLOTS)
/** To the window. */
export const toWindow = message({
  /** What the room is at, when the window comes and whenever it changes. */
  room: { isPlaying: flag, late: uint },
  /** Another match begins here, or the window has just come. */
  ground: { bytes: blob(LARGEST_PIECE) },
  /** `names`: of the people who play, as they are called now. */
  second: { names, bytes: blob(LARGEST_PIECE) },
})
export type ToWindow = ValueOf<typeof toWindow>
export type Names = ValueOf<typeof names>
export { names }

/** What a room wants of it. */
export interface Streamed {
  /** The match that a machine plays for it now, or null */
  match: string | null
  /** In seconds */
  late: number
}
/** Who plays: machines.ts */
export interface Streams {
  /** For a while it says each second of this match. `wantsGround`: with the ground first. Whoever wants more of it says so again. */
  stream(match: string, wantsGround: boolean): void
}
export interface Window { send(bytes: Uint8Array): void; close(): void }

/** Milliseconds: so often a machine is asked for more, and so long somebody may take to say which room he means */
const ASKS = 4000, UNKNOWN = 5000
/** So many windows a room has. One more, and the oldest goes: he has opened it anew. */
const WINDOWS = 4
/** So many bytes may wait for all rooms together, some forty wars of sixty-four that are three minutes late. Of those with the most the oldest go first. */
const WAITING = 256 << 20

/** `at`: so many seconds of its match had been played. */
interface Piece { match: string; at: number; bytes: Uint8Array; isGround: boolean }
/** How much of a match has been played since somebody listens, in seconds, also when it has gone back meanwhile. Only when it is over the time on the wall counts, or nobody would ever see its end. */
interface Played { seconds: number; overAt: number | null }
interface Room {
  windows: Window[]
  waiting: Piece[]
  /** What the windows show now */
  ground: Uint8Array | null
  second: Uint8Array | null
  /** Of each match of which something still waits, and of the one that runs */
  played: Map<string, Played>
  /** The match whose ground has come from the machine */
  has: string | null
  askedAt: number
  said: Uint8Array | null
}
/** CODE.KEY, as it stands behind the # of the address */
const WORD = /^([a-z0-9]{1,40})\.([0-9a-f]{32})$/

export class Streaming {
  /** By the key of each room, which stays the same when it gets another code. */
  private readonly rooms = new Map<string, Room>()
  private readonly unknown = new Map<Window, number>()
  private readonly machines: Streams
  private readonly all: () => ReadonlyMap<string, Streamed>
  private readonly find: (code: string, key: string) => boolean

  /** `all`: the rooms that have such an address now, by its key. `find`: whether the room with this code has this one. */
  constructor(machines: Streams, all: () => ReadonlyMap<string, Streamed>, find: (code: string, key: string) => boolean) {
    this.machines = machines
    this.all = all
    this.find = find
  }

  open(window: Window, now: number): void { this.unknown.set(window, now) }
  /** The first thing that it says is which room it is for. Nothing else that it says counts. */
  receive(window: Window, bytes: Uint8Array): void {
    if (!this.unknown.has(window)) return
    this.unknown.delete(window)
    const [, code, key] = (bytes.length < 100 && WORD.exec(new TextDecoder().decode(bytes))) || []
    if (!code || !key || !this.find(code, key)) return window.close()
    const room = this.roomOf(key)
    room.windows.push(window)
    if (room.windows.length > WINDOWS) room.windows.shift()!.close()
    for (const piece of [room.said, room.ground, room.second]) if (piece) window.send(piece)
  }
  closed(window: Window): void {
    this.unknown.delete(window)
    for (const room of this.rooms.values()) room.windows = room.windows.filter(other => other !== window)
  }
  private roomOf(key: string): Room {
    let room = this.rooms.get(key)
    if (!room) this.rooms.set(key, (room = { windows: [], waiting: [], played: new Map(), ground: null, second: null, has: null, askedAt: -Infinity, said: null }))
    return room
  }

  /** A machine has said something of this match. Each second of it comes once. */
  hear(match: string, what: { ground: Uint8Array } | { names: Names; second: Uint8Array }): void {
    for (const [key, { match: of }] of this.all()) {
      if (of !== match) continue
      const room = this.roomOf(key), isGround = 'ground' in what
      if (isGround) room.has = match
      else if (room.has !== match) continue // Nobody could read it without its ground.
      const played = room.played.get(match) ?? { seconds: 0, overAt: null }
      room.played.set(match, played)
      if (!isGround) played.seconds++
      room.waiting.push({ match, at: played.seconds, isGround, bytes: toBytes(toWindow, isGround ? { kind: 'ground', bytes: what.ground } : { kind: 'second', names: what.names, bytes: what.second }) })
    }
  }

  /** A few times in a second. */
  step(now: number): void {
    const all = this.all()
    for (const [window, since] of this.unknown) if (now - since > UNKNOWN) {
      this.unknown.delete(window)
      window.close()
    }
    for (const [key, room] of this.rooms) {
      if (all.has(key)) continue
      for (const window of room.windows) window.close()
      this.rooms.delete(key)
    }
    for (const [key, { match, late }] of all) {
      const room = this.roomOf(key)
      if (match !== null && now - room.askedAt >= ASKS) {
        room.askedAt = now
        this.machines.stream(match, room.has !== match)
      }
      const said = toBytes(toWindow, { kind: 'room', isPlaying: match !== null, late })
      if (String(said) !== String(room.said)) this.send(room, said)
      room.said = said
      for (const [of, played] of room.played) {
        if (of !== match) played.overAt ??= now
        if (of !== match && !room.waiting.some(piece => piece.match === of)) room.played.delete(of)
      }
      const ageOf = ({ match, at }: Piece): number => {
        const { seconds, overAt } = room.played.get(match)!
        return seconds - at + (overAt === null ? 0 : (now - overAt) / 1000)
      }
      let due = 0
      while (due < room.waiting.length && ageOf(room.waiting[due]!) >= late) due++
      for (const { bytes, isGround } of room.waiting.splice(0, due)) {
        if (isGround) [room.ground, room.second] = [bytes, null]
        else room.second = bytes
        this.send(room, bytes)
      }
    }
    this.spare()
  }
  private send(room: Room, bytes: Uint8Array): void { for (const window of room.windows) window.send(bytes) }
  private spare(): void {
    const sizes = [...this.rooms.values()].map(room => ({ room, size: room.waiting.reduce((sum, { bytes }) => sum + bytes.length, 0) }))
    for (let all = sizes.reduce((sum, { size }) => sum + size, 0); all > WAITING;) {
      const most = sizes.reduce((most, it) => (it.size > most.size ? it : most)), at = most.room.waiting.findIndex(({ isGround }) => !isGround)
      if (at < 0) return
      const [{ bytes }] = most.room.waiting.splice(at, 1) as [Piece]
      most.size -= bytes.length
      all -= bytes.length
    }
  }
}

/** For the window: null when it cannot be read. */
export function readForWindow(bytes: Uint8Array): ToWindow | null {
  try {
    return fromBytes(toWindow, bytes)
  } catch (error) {
    if (!(error instanceof Malformed)) throw error
    return null
  }
}
