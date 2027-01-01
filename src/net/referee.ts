// One more machine that plays a game along, which nobody owns and nobody sees (rust/line/src/referee.rs, started by tools/relay/referee.ts). What it comes to counts like that of a player, and where the most do not agree it is right. It gives its state
// to whoever needs one, so that no player has to. docs/multiplayer.md says when a room has one.

import type { Store } from './streams.ts'

/** The place that a mark in the stream names when it is the referee who shall give his state. Nobody sits there. */
export const REFEREE = 254

export interface Referee {
  /** It reads what has come to the stream of the game since the last time. */
  follow(stream: Store): void
  /** What it has come to since the last question. */
  sums(): readonly { frame: number; sum: number }[]
  /** Its whole state behind this frame, where a mark in the stream has asked for it. Null: not yet. */
  state(frame: number): { readonly sum: number; readonly bytes: Uint8Array } | null
  /** The slots of those who have won, when it is over and it has said so */
  readonly winners: readonly number[] | null
  /** It plays no more, or could not begin. */
  readonly isGone: boolean
  /** The game is over, or has to do without it. */
  end(why: 'over' | 'wrong'): void
}
export interface Referees {
  /** `settings`: as in the head of a recording. Null: none is free. */
  attend(name: string, settings: string, slots: number): Referee | null
}
