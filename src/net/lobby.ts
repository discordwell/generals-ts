// What the engine needs of the room in which the players meet before and after a game. client.ts of this folder does it.

import type { Line } from './line.ts'
import type { Closed, Room, UpLetter } from './protocol.ts'

/** One stays from the first game of a room to the last. Until one begins, line.ts's events() is what is said in the room. */
export interface Lobby extends Line {
  /** Null until the relay has answered. Another object after each change. */
  readonly room: Room | null
  /** Why there is no way back. */
  readonly closed: Closed | null
  /** The room at the start of the game whose frames come, the same for all. Null until they come. */
  readonly setup: Room | null
  tell(letter: UpLetter): void
  /** Out of the room for good. */
  quit(): void
  /** Hears what has come and sends what waits. */
  step(): void
}
