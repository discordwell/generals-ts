// Somebody in a room of the relay, with or without a connection.

import { toBytes } from './bytes.ts'
import type { Game } from './game.ts'
import { CLOSED, type Closed, type DownLetter, downLetter, downPacket, type Hello, type Seat } from './protocol.ts'
import { Inflow, Outflow, Store } from './streams.ts'

/** A line to one player, as the server makes it. */
export interface Connection {
  /** Bytes that fit into one packet. */
  readonly most: number
  /** As in Transport. */
  readonly repeats: number
  send(packet: Uint8Array): void
  close(): void
}

export function closeWith(connection: Connection, reason: Closed): void {
  connection.send(toBytes(downPacket, { closed: CLOSED[CLOSED.indexOf(reason)]! }))
  connection.close()
}

export const emptySeat = (place: number): Seat => ({
  place, kind: 'open', name: '', isHere: false, isReady: false, loaded: 0, isOut: false, isLetGo: false, left: 0, asksPause: false, without: [], delay: 0, values: new Map(),
})

/** So many bytes of letters may wait for somebody whose line is slow. */
const WAITING = 0x10000
/** Bytes that a player may send: at once, and for a long time in a second. */
const BURST = 256_000
const RATE = 48_000

/** Milliseconds: since the trouble began, and in the whole game. */
export class Toll {
  once: number = 0
  inAll: number = 0
  add(time: number, isLoading: boolean): void {
    this.once += time
    if (!isLoading) this.inAll += time
  }
}

export class Member {
  readonly token: string
  seat: Seat
  connection: Connection | null = null
  /** Where he came from last. It is compared and never told. */
  address: string = ''
  /** The room is his. */
  isOwner = false
  goneAt: number
  /** Which page of the player it is that holds the other ends of the streams. Null: none, since the relay has started again. */
  life: number | null
  inflow = new Inflow()
  letters = new Outflow(new Store())
  /** The game that he plays or watches, and what he has of it. */
  game: Game | null = null
  frames: Outflow | null = null
  /** What he has of it, when that is more than the relay has. */
  lacking: NonNullable<Hello['has']> | null = null
  /** His engine can give its state and take that of another one (handover.ts). Until then it is not asked, since it has given one that was not right, or none. */
  hasStates = false
  isNotAskedUntil = -Infinity
  /** His state is another one than that of most. */
  isParted = false
  /** So many times he has gone on from the state of another one in this game, or has thrown one away. */
  took = 0
  /** He goes on from the state of another one, and until then he has time to run what has come since. */
  takesUpUntil = -Infinity
  /** He knows that it is over. */
  isToldOver = false
  /** Frames of it that he has run, and that were on their way when he was last sent something. */
  ran: number = 0
  sentFrames: number = 0
  sentAt: number = -Infinity
  /** The clock stands still for him. */
  isWaitedFor = false
  /** Has left the game by himself, and wants nothing more of it. */
  hasLeft = false
  /** What the others have lost by him since the clock stands still or is slow for him, and what of it has cost him of his own time. */
  lost = new Toll()
  waited = new Toll()
  troubledAt: number = -Infinity
  asksPauseAt: number = 0
  /** When the others last went on without him. */
  letGoAt: number = -Infinity
  /** It was for his slow machine, and the others bear with it: until he is back the clock goes a little slower for him, as long as nobody feels it. */
  isHelpedBack = false
  owesConfirm = false
  /** What he has asked at `at`, until it is answered. */
  ping: { id: number; at: number } | null = null
  /** The version of the room that he has been told, and -1 before that. */
  knows: number = -1
  /** The file that he lacks, and the next piece of it. -1: it is not announced yet. */
  wants: { name: string; next: number } | null = null
  private behindNow: number = 0
  private behindBefore: number = 0
  private behindSince: number = 0
  private ranBefore: number = 0
  /** Frames that he runs in a second. */
  rate: number = 0
  private budget: number = BURST
  private budgetAt: number

  constructor(token: string, life: number | null, seat: Seat, now: number) {
    this.token = token
    this.life = life
    this.seat = seat
    this.goneAt = this.budgetAt = now
  }
  /** True when the page is another one, which knows nothing. */
  connect(connection: Connection, life: number): boolean {
    const isNew = life !== this.life
    if (isNew) {
      this.life = life
      this.inflow = new Inflow()
      this.letters = new Outflow(new Store())
      this.wants = null
      this.knows = -1
    }
    this.connection = connection
    this.seat.isHere = this.owesConfirm = true
    this.ping = null
    this.sentAt = -Infinity
    this.letters.restart()
    this.frames?.restart()
    return isNew
  }
  /** `from`: he has so many bytes of it. */
  watch(game: Game | null, from = 0): void {
    this.game = game
    this.frames = game && new Outflow(game.stream, 1, from)
    if (this.frames) this.frames.more = this.letters.more
    this.ran = this.sentFrames = this.ranBefore = this.behindNow = this.behindBefore = 0
    this.isWaitedFor = this.isToldOver = this.hasLeft = this.isParted = false
    this.takesUpUntil = -Infinity
    this.took = 0
    this.lacking = null
  }
  /** What he says of his line. */
  loses(isMissing: boolean, more: number): void {
    for (const stream of [this.letters, this.frames]) {
      if (!stream) continue
      stream.more = more
      if (isMissing) stream.restart()
    }
    if (isMissing) this.sentAt = -Infinity
  }
  tell(letter: DownLetter): void {
    this.tellBytes(toBytes(downLetter, letter))
  }
  tellBytes(letter: Uint8Array): void {
    this.letters.store.block(letter)
  }
  /** Too much waits for him already. Whoever tells him something asks this first, or the relay's memory fills up for somebody who hears nothing. */
  get isFull(): boolean {
    return this.letters.waiting >= WAITING
  }
  /** The least that he was behind in the last seconds, in frames. A machine that has only stumbled comes to 0 again, one that is too slow does not. */
  get behind(): number {
    return Math.min(this.behindNow, this.behindBefore)
  }
  isBehind(frames: number, now: number): void {
    if (now - this.behindSince > 750) {
      this.rate = (this.ran - this.ranBefore) * 1000 / (now - this.behindSince)
      this.ranBefore = this.ran
      this.behindBefore = this.behindNow
      this.behindNow = frames
      this.behindSince = now
    } else this.behindNow = Math.min(this.behindNow, frames)
  }
  maySend(now: number): boolean {
    this.budget = Math.min(BURST, this.budget + (now - this.budgetAt) * RATE / 1000)
    this.budgetAt = now
    return this.budget > 0
  }
  pay(cost: number): void {
    this.budget -= cost
  }
}
