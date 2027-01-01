// What has changed in a room since it was last told. Of a room for 64 the whole has some thousand bytes, and it changes all the time while people come, choose and load.

import { toBytes } from './bytes.ts'
import { type Changed, downLetter, type Room, roomHead, seatState, seatWho } from './protocol.ts'

export const isSame = (a: Uint8Array | undefined, b: Uint8Array): boolean => a !== undefined && a.length === b.length && a.every((byte, i) => byte === b[i])

/** At the relay. */
export class News {
  /** Is counted up each time. Whoever knows the one before needs only the changes. */
  version: number = 0
  private head: Uint8Array | undefined
  private who = new Map<number, Uint8Array>()
  private states = new Map<number, Uint8Array>()

  /** The letter for those who know the version before. `me` is its last byte. */
  next(room: Room): Uint8Array {
    const head = toBytes(roomHead, room)
    const who = new Map(room.seats.map(seat => [seat.place, toBytes(seatWho, seat)]))
    const states = new Map(room.seats.map(seat => [seat.place, toBytes(seatState, seat)]))
    const letter: Changed = {
      head: isSame(this.head, head) ? null : room,
      gone: [...this.who.keys()].filter(place => !who.has(place)),
      who: room.seats.filter(({ place }) => !isSame(this.who.get(place), who.get(place)!)),
      states: room.seats.filter(({ place }) => !isSame(this.states.get(place), states.get(place)!)),
      me: room.me,
    }
    Object.assign(this, { head, who, states })
    ++this.version
    return toBytes(downLetter, { kind: 'changed', ...letter })
  }
}

/** At the player. */
export function changed(room: Room, { head, gone, who, states, me }: Changed): Room {
  const seats = new Map(room.seats.filter(({ place }) => !gone.includes(place)).map(seat => [seat.place, seat]))
  // Somebody new is in both lists.
  for (const seat of [...who, ...states]) seats.set(seat.place, { ...seats.get(seat.place), ...seat } as Room['seats'][number])
  return { ...room, ...head, me, seats: [...seats.values()].sort((a, b) => a.place - b.place) }
}
