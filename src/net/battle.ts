// A battle that is saved and goes on another day: a file on the computer of whoever hosted it. Opened in a room it gives each his place again, and computers play for those who do not come. docs/multiplayer.md, "Another day".
//
// It is made of what the relay and the machine that plays keep of a match anyway (saves.ts, rust/host/src/log.rs). There is no address in it, no word with which somebody comes in, and nothing of anybody but what he called himself. Who reads it with a
// program of his own can see the whole battle.

import { blob, fromBytes, joined, list, Malformed, record, text, toBytes, uint, type ValueOf } from './bytes.ts'
import { MOST, PROTOCOL, room, SLOTS } from './protocol.ts'
import { mark, savedState } from './saves.ts'

/** A file of the room with this name, and the one that the host has opened, with its sum behind it. */
export const BATTLE = 'battle'
/** The first bytes of each, so that nobody takes another file for one. */
const SIGN = new TextEncoder().encode('Generals battle\n')

export const battle = record({
  /** The room as it was at the start of the match. */
  room,
  /** Who has a place in it, and is not out of it for good. */
  people: list(record({ place: uint, name: text(MOST.name) }), SLOTS),
  seconds: uint,
  /** Where each page works it out: the stream of its frames behind the room, and the moment from which it goes on. Places in the stream are counted from there. `states` has one or none. */
  stream: blob(MOST.battle), mark, states: list(record({ state: savedState, bytes: blob(MOST.state) }), 1),
  /** Where a machine plays it: what that one has given. Else empty. */
  match: blob(MOST.battle),
  /** What the host alone had: a balance set, a map, a pack. */
  files: list(record({ name: text(MOST.name), bytes: blob(MOST.file) }), 3),
})
export type Battle = ValueOf<typeof battle>

export const toFile = (it: Battle): Uint8Array => joined([SIGN, toBytes(uint, PROTOCOL), toBytes(battle, it)])
/** 'other': no battle at all. 'version': one of another version of this program. */
export function fromFile(bytes: Uint8Array): Battle | 'other' | 'version' {
  if (SIGN.some((byte, i) => bytes[i] !== byte)) return 'other'
  const own = toBytes(uint, PROTOCOL), rest = bytes.subarray(SIGN.length)
  if (own.some((byte, i) => rest[i] !== byte)) return 'version'
  try {
    const it = fromBytes(battle, rest.subarray(own.length)), slots = it.room.seats.filter(({ place }) => place < SLOTS)
    return slots.every(({ place }, i) => place === i) && it.people.length > 0 && it.people.every(({ place }) => place < slots.length) ? it : 'other'
  } catch (error) {
    if (error instanceof Malformed) return 'other'
    throw error
  }
}
/** What the host's page calls it in the room: everybody sees another one as another. */
export const wordOf = (bytes: Uint8Array, seconds: number): string => `${sumOf(bytes).toString(16).padStart(8, '0')}${bytes.length.toString(16).padStart(8, '0')} ${seconds}`
function sumOf(bytes: Uint8Array): number {
  let sum = 0x811c9dc5
  for (const byte of bytes) sum = Math.imul(sum ^ byte, 0x01000193)
  return sum >>> 0
}
/** The name of its file for the relay. */
export const fileOfBattle = (word: string): string => word === '' ? '' : `${BATTLE} ${word.slice(0, 16)}`
