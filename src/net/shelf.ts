// What is kept of a room, so that it stands again when the relay's program has ended: who is there, what the players have agreed on, and the stream of the last game as it grows. A frame is written down before anybody gets
// it, so nobody has more than the relay will have. No address is in it. Where it is kept is for others to say (tools/relay/shelf.ts).

import { blob, exactly, flag, fromBytes, joined, list, Malformed, oneOf, parts, record, text, toBytes, uint, upTo, type ValueOf, withLength, word } from './bytes.ts'
import { CHANGES } from './line.ts'
import { MOST, PLACES, PROTOCOL, room, SLOTS } from './protocol.ts'
import { begun, MOST_OPEN } from './results.ts'
import { mark, savedState } from './saves.ts'
import { lengthIn, sumOn } from './streams.ts'

/** Each room has a place of its own with its code for a name, and so has each state of an engine (saves.ts), whose name has a `-` in it. Writing says whether it has worked: a disk may be full. */
export interface Shelf {
  /** In the place of all that was kept there. */
  begin(name: string, bytes: Uint8Array): boolean
  /** Behind it. */
  add(name: string, bytes: Uint8Array): boolean
  /** Null when there is nothing. */
  read(name: string): Uint8Array | null
  remove(name: string): void
}

const LARGEST = 0x7FFFFFFF
const TOKEN = 32
export const keptRoom = record({
  /** As those who come see it. What changes all the time is left out: who is here, delays, votes. */
  room,
  /** The host has not said how long everybody waits. */
  isUsualWait: flag,
  /** Its link was given away before anybody was there, by whoever runs the relay. */
  isStanding: flag,
  isPaused: flag,
  /** The codes that it had before. */
  before: list(text(MOST.name), 0xFF),
  /** The game has 30 steps a second in place of 60. */
  isHalved: flag,
  members: list(record({
    place: upTo(PLACES - 1), token: text(TOKEN), isOwner: flag, hasLeft: flag, bearsFull: flag,
    /** Is one of those who play this game, and has not lost it by being gone. What the others have lost by him, in milliseconds. */
    isPlaying: flag, lost: uint, waited: uint,
    /** The host has taken his name away. */
    isNameless: flag,
    /** The code of the room beside this one in which he plays. */
    beside: text(MOST.name),
    /** Whom he does not hear: these, or nobody at all. */
    hearsNobody: flag, muted: list(uint, PLACES),
  }), PLACES),
  /** Whoever was sent away, once for each time. */
  sentAway: list(text(TOKEN), 0xFFFF),
  /** What happens to players in the next frame. */
  pending: list(record({ slot: upTo(SLOTS - 1), change: oneOf(...CHANGES) }), SLOTS * 4),
  /** Who has begun the last game, at which place. */
  began: list(record({ place: upTo(SLOTS - 1), token: text(TOKEN) }), SLOTS),
  /** Who of them has come later, and taken the army of a computer behind this frame. */
  came: list(record({ token: text(TOKEN), frame: uint }), SLOTS),
  /** From where it can go on (saves.ts). It has gone on itself behind the frame `from`, and games before it have come to `reached`. */
  marks: list(mark, 0xFF), states: list(savedState, 0xFF), from: uint, reached: uint,
  /** The word that opens the window of its stream, how late that is, and who has been told it, when its host has asked for one */
  stream: list(record({ key: exactly(16), late: uint, told: list(text(TOKEN), 0xFF) }), 1),
  /** The match that a machine plays for this room, if one does, and who has which ticket. */
  played: list(record({ name: text(40), tickets: list(record({ token: text(TOKEN), ticket: exactly(16) }), 0xFFFF) }), 1),
  /** Matches of which it is not known yet how they have ended (results.ts). */
  begun: list(begun, MOST_OPEN),
})
export type KeptRoom = ValueOf<typeof keptRoom>

const entry = parts({
  /** Of the program that has written it: another one cannot read it. */
  protocol: uint,
  /** When something of it is another one than before. */
  room: keptRoom,
  /** What has come to the stream of the game. */
  bytes: blob(LARGEST),
})
/** One piece of what is kept. What belongs together is in one, since a file may end in the middle of it. */
export function toEntry(room: KeptRoom | null, bytes: Uint8Array): Uint8Array {
  const content = toBytes(entry, { ...(room && { protocol: PROTOCOL, room }), bytes })
  const sum = toBytes(word, sumOn(0, content))
  return withLength(joined([sum, content]))
}

/** All whole entries from the beginning on, up to the first one that is cut off or spoilt. `size` is their length. Null when nothing can be made of it. */
export function fromEntries(bytes: Uint8Array): { kept: KeptRoom; stream: Uint8Array; size: number } | null {
  let kept: KeptRoom | null = null
  const pieces: Uint8Array[] = []
  let size = 0
  for (;;) {
    let to: number
    try {
      const length = lengthIn(bytes, size)
      if (!length) break
      const from = size + length.head
      to = from + length.size
      if (to > bytes.length || length.size < 4) break
      const content = bytes.subarray(from + 4, to)
      if (fromBytes(word, bytes.subarray(from, from + 4)) !== sumOn(0, content)) break
      const { protocol, room, bytes: piece } = fromBytes(entry, content)
      if (protocol !== undefined && protocol !== PROTOCOL) break
      kept = room ?? kept
      if (piece) pieces.push(piece)
    } catch (error) {
      if (!(error instanceof Malformed)) throw error
      break
    }
    size = to
  }
  return kept && { kept, stream: joined(pieces), size }
}
