// Somebody in a room of the relay, with or without a connection.

import { toBytes } from './bytes.ts'
import type { Game } from './game.ts'
import { CLOSED, type Closed, type DownLetter, downLetter, downPacket, type Seat } from './protocol.ts'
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

export class Member {
  readonly token: string
  seat: Seat
  connection: Connection | null = null
  /** Where he came from last. It is compared and never told. */
  address: string = ''
  /** The room is his. */
  isOwner = false
  goneAt: number
  /** Which page of the player it is that holds the other ends of the streams. */
  life: number
  inflow = new Inflow()
  letters = new Outflow(new Store())
  /** The game that he plays or watches, and what he has of it. */
  game: Game | null = null
  frames: Outflow | null = null
  /** He knows that it is over. */
  isToldOver = false
  /** Frames of it that he has run. */
  ran: number = 0
  /** The clock stands still for him. */
  isWaitedFor = false
  /** Has left the game by himself, and wants nothing more of it. */
  hasLeft = false
  /** Milliseconds that the others have lost by him: since the clock stands still or is slow for him, and in the whole game. */
  waited: number = 0
  waitedInAll: number = 0
  troubledAt: number = -Infinity
  asksPauseAt: number = 0
  /** When the others last went on without him. */
  letGoAt: number = -Infinity
  owesConfirm = false
  /** The room has changed since he was told. */
  isStale = false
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

  constructor(token: string, life: number, seat: Seat, now: number) {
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
    }
    this.connection = connection
    this.seat.isHere = this.isStale = this.owesConfirm = true
    this.letters.restart()
    this.frames?.restart()
    return isNew
  }
  watch(game: Game | null): void {
    this.game = game
    this.frames = game && new Outflow(game.stream)
    this.ran = this.ranBefore = this.behindNow = this.behindBefore = 0
    this.isWaitedFor = this.isToldOver = this.hasLeft = false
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
