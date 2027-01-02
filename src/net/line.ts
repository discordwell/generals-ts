// What the engine and the page need of the line to the other players. docs/multiplayer.md says how a game over the relay works.

/** One order in a frame. The relay does not look into the bytes: src/engine/network.ts makes them of a GameMessage and a GameMessage of them. */
export interface FrameOrder {
  slot: number
  bytes: Uint8Array
}
/**
 * What the relay writes into the frames beside orders, so that it happens in the same frame for everybody: a player has left, or has been gone or too slow for as long as the room allows. Then he has lost, or his allies
 * get what he has, or a computer player plays for him, or his army stands still. After these two he may be back.
 */
const OF_PLAYERS = ['left', 'lost', 'allies', 'computer', 'stands', 'back'] as const
/** And what happens to the game: from this frame on it has so many steps a second, since the machine of the one in this slot cannot do more, or can again. */
const OF_THE_GAME = ['steps30', 'steps60'] as const
export const CHANGES = [...OF_PLAYERS, ...OF_THE_GAME] as const
export interface PlayerChange {
  slot: number
  change: (typeof OF_PLAYERS)[number]
}
export interface FrameChange {
  slot: number
  change: (typeof CHANGES)[number]
}
export type FrameEntry = FrameOrder | FrameChange
export const isOfPlayer = (entry: FrameChange): entry is PlayerChange => entry.change !== 'steps30' && entry.change !== 'steps60'

export type LineEvent =
  /** Slot -1: from somebody who watches. */
  | { kind: 'chat'; slot: number; name: string; text: string }
  /** The relay's clock stands still: for these slots, or since somebody has asked for a pause. */
  | { kind: 'held'; reason: 'behind' | 'gone' | 'pause'; slots: readonly number[] }
  | { kind: 'goes on' }
  | { kind: 'gone' | 'back'; slot: number }
  /** How far a player's map is, in percent. */
  | { kind: 'loads'; slot: number; percent: number }
  /** In this frame the players' states are no longer the same. */
  | { kind: 'differs'; frame: number; sums: { slot: number; sum: number }[] }
  /** To somebody who has not left by himself: all others have, and this was the last frame. */
  | { kind: 'over' }
  | { kind: 'closed'; reason: string }

/**
 * For an engine that can give all of its state as bytes and go on from that of another one, so that nobody has to play a long game again who comes late or has parted from the others (handover.ts), and that can go on with half of its steps. A line that is opened with `hasStates`
 * has this beside Line, and its engine asks for both behind each frame.
 */
export interface States {
  /** What the others need of this machine behind this frame: a sum for Line.ran, also when it is none of those that have one anyway, or the state too. */
  asks(frame: number): 'sum' | 'state' | null
  /** All that another machine needs to go on exactly like this one, as small as it can be made. Nothing of this player's screen, options and sound. */
  give(frame: number, bytes: Uint8Array): void
  /** What this machine needs: the state behind a frame, earlier or later than its own. It says the sum that it has with it by `took`, and goes on with the next frame. When that was not right the game begins anew (Client.setup). */
  state(): { readonly frame: number; readonly bytes: Uint8Array } | null
  took(sum: number): void
  /** After 'differs': this machine has worked out the last seconds again, and these are its sums behind those frames now. So whoever had a fault is back, and nobody needs a state. */
  again(sums: readonly { frame: number; sum: number }[]): void
  /** Whether this machine bears the 60 steps a second that the game has, or can have again. Else it goes on with 30 for all. */
  bears(isFull: boolean): void
  /** It has done so, and it is still out of step: it needs the state of another one. When nobody is in the majority, and all say so, the others get that of whoever sits in the first slot. */
  stuck(frame: number): void
}

/** A frame may come so many frames late, and nobody sees it: for as long the pictures show what moves on the way that it had. */
export const BRIDGED = 1

/**
 * The line of one player. Nothing here waits: what has come since the last call is there. An order that is sent comes back in the frame in which it counts, for the sender too.
 */
export interface Line {
  /** The place in the game, or -1 for somebody who watches. */
  readonly slot: number
  /** All entries of a frame in the order in which everybody runs them, or null as long as it has not come. A frame is asked for once, one after the other from 1 on. */
  take(frame: number): readonly FrameEntry[] | null
  /** So many frames of the logic shall run now, at most `most`: 0 when it is not time yet, several to catch up. */
  due(now: number, most: number): number
  /** Milliseconds until the next frame that has come is due, 0 or less when it is, and Infinity when none has come. */
  wait(now: number): number
  /** Milliseconds until this frame is due, which has come or not. Only for rules that go by a clock of their own. */
  until?(frame: number, now: number): number
  /** The frame whose time it is, with the part of the next one that has passed: what a picture shows. The logic may be somewhat before it, and behind it when a frame is late. */
  time(now: number): number
  /** Those that are given at the same time go together. */
  send(...orders: Uint8Array[]): void
  /** After each frame of the logic, with the checksum of the state when there is one. */
  ran(frame: number, sum: number | null): void
  /** While the map loads, in percent. The clock begins when all have said 100. */
  loaded(percent: number): void
  /** To these slots, WATCHERS of protocol.ts among them, or with null to all. */
  chat(text: string, to: readonly number[] | null): void
  askPause(isPaused: boolean): void
  /** For good: the others go on without this player. */
  leave(): void
  /** What has happened since the last call. */
  events(): LineEvent[]
  /** Milliseconds from an order to the frame in which it counts, as measured over the last orders. */
  readonly delay: number
  /** So many milliseconds what comes now is longer on its way than over the line when it is free. */
  behind?(now: number): number
}
