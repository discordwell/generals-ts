// What the engine needs of the room in which the players meet before and after a game. client.ts of this folder does it.

import type { Line } from './line.ts'
import type { Asking } from './claims.ts'
import type { Army, Closed, Room, UpLetter } from './protocol.ts'
import type { Result } from './record.ts'

/** One stays from the first game of a room to the last. Until one begins, line.ts's events() is what is said in the room. */
export interface Lobby extends Line {
  /** Null until the relay has answered. Another object after each change. */
  readonly room: Room | null
  /** Why there is no way back. */
  readonly closed: Closed | null
  /** The room at the start of the game whose frames come, the same for all. Null until they come. */
  readonly setup: Room | null
  /** A machine plays this game of the room for all, and lets this player in with the ticket (hosted.ts). With the game 0 none was free. Another object each time it is said. */
  readonly played: { game: number; match: string; ticket: Uint8Array } | null
  /** The room beside this one in which he can play now, as the answer to the letter 'aside'. '': there is no place. Another object each time. */
  readonly aside: { code: string } | null
  /** The armies of computers that he can take, as the answer to the letter 'armies', or to `takeArmy` when he has not got it. Another object each time. */
  readonly armies: readonly Army[] | null
  /** The word that opens the window of a stream for this room, and how many seconds late it is: the answer to the letter 'stream'. Another object each time. */
  readonly streamWindow: { key: string; late: number } | null
  /** He takes the army of the computer in this slot, and plays from now on. The game begins anew for him. */
  takeArmy(slot: number): void
  /** Of the game, 1 or less: a machine that is too slow for it makes it slower for all. */
  readonly speed: number
  /** Nothing comes from the relay any more, and the line tries again. */
  readonly isLost: boolean
  /** Frames that have run here, and that the relay has closed. */
  readonly progress: { ran: number; closed: number }
  /** Whom this player does not hear: these (Seat.id), or nobody at all. */
  readonly muted: { isAll: boolean; ids: readonly number[] }
  /** Where the others point with their mouse, by their places: the last word of each. Whoever shows it takes `isNew` away. */
  readonly pointers: Map<number, { bytes: Uint8Array; isNew: boolean }>
  /** These say at the start page that they were playing in this match. Only the host and whoever stands in for him hears of them, and answers. */
  readonly claims: readonly Asking[]
  /** What stays of the matches of this room that are over. Only the host hears of them. Another list after each change. */
  readonly results: readonly Result[]
  tell(letter: UpLetter): void
  /** He has lost, or gives up, and sees the rest of the game so many seconds later. It begins anew for him. */
  lookOn(seconds: number): void
  /** Has seen the room as it is now, and is ready. */
  ready(): void
  /** Has a file for those who lack it, as the host, and no more the one of the name `old`. */
  offer(name: string, bytes: Uint8Array, old?: string): void
  /** Asks for a file, which comes into `file`. */
  fetch(name: string): void
  /** `bytes` is null until all has come. */
  readonly file: { name: string; size: number; have: number; bytes: Uint8Array | null } | null
  /** Out of the room for good. */
  quit(): void
  /** Hears what has come and sends what waits. */
  step(): void
}
