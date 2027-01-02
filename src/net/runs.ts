// Who works the match of a room out: one machine for all, or each page for itself. The relay decides it, and whoever sits in the room reads it there. docs/hosted.md says what comes of it.

import { ANTI_MAPHACK, OTHER_GAME, type Room, type Seat, SLOTS, USUAL_SLOTS, type Values } from './protocol.ts'

/**
 * Whether one machine plays every match of more than eight, without anybody choosing it. Among two to eight each page works it out, unless the host has chosen otherwise ('Anti-maphack'). Off, and turned on by the lead alone: on 3 January 2027 at
 * 09:30Z at the earliest, when everybody has had the new engine for a day. ONE_RUNS=1 in the environment of a relay turns it on for our tools, and ONE_RUNS=0 off.
 */
export const ONE_RUNS = false

/** The game's value that says who: SERVER, ALL, NOBODY, or the id of the person on whose computer it is (Seat.id). Without it each page does, among two to eight. The relay alone writes it. */
export const RUNS = 'runs'
/** Beside it, where that is the computer of a player: the id of somebody else whose computer plays the match along, or will when it has begun, so that it goes on when the first one is gone. All of the match is there too. */
export const STANDS_BY = 'standsby'
/**
 * And who could play it for all, in a room where each page works it out until the host chooses 'Anti-maphack': SERVER or such an id. Without it nobody can now, and the room has not the box for it. Also written by the relay alone.
 */
export const COULD_RUN = 'couldrun'
/** So many armies that think the computer of a player carries: docs/hosted.md, "The download". */
export const THINKERS = 16
export const SERVER = 'server'
/** Each page for itself, though they are more than eight. */
export const ALL = 'all'
/** A battle that was saved goes on only where a machine plays it, and none is free. */
export const NOBODY = 'nobody'

/**
 * When a match that each page works out goes over to one machine while it runs (goesover.ts): when somebody has been out of step so many times, or has not come right again after so many milliseconds (`heals`), and when somebody's computer has been too slow for so many (`slow`, Game.isTooSlow). What lies fewer frames apart is the
 * same time. When it has not come to it, it is tried again after so many milliseconds, and so long orders still come from pages that did not know it yet. So long it waits at most for the lines of the pages before it leads.
 */
export const GOES_OVER = { times: 2, apart: 300, heals: 10_000, slow: 8000, again: 60_000, late: 5000, opens: 2000 } as const

/** A machine plays this match, if there is one. The game's value ANTI_MAPHACK is the choice of the host, and beyond eight nobody's. */
export const wantsOne = (values: Values, slots: number): boolean => !values.get(OTHER_GAME) && (slots > USUAL_SLOTS || values.get(ANTI_MAPHACK) === '1')

/** The lead's words (2027-01-01), for the room and for the chat of a match that runs */
export const standsByWords = (name: string): string => `${name}'s computer stands by and could see everything too.`

/** As a page shows it. `name`: of the person on whose computer it is. `plays`: he has an army in the match. */
export interface Runner {
  on: 'server' | 'all' | 'nobody' | 'person'
  name: string
  plays: boolean
  /** Whose computer has all of it too, or '' */
  standsBy: string
}
type Said = Pick<Room, 'values' | 'seats'>
/** Null: there is nothing to say, each page works it out as usual. */
export const runnerOf = (room: Said): Runner | null => saidIn(room, RUNS)
/** Null: nobody can. */
export const couldRun = (room: Said): Runner | null => saidIn(room, COULD_RUN)
function saidIn({ values, seats }: Said, name: typeof RUNS | typeof COULD_RUN): Runner | null {
  const value = values.get(name)
  if (!value) return null
  const seatOf = (id: string | undefined): Seat | undefined => seats.find(seat => String(seat.id) === id), standsBy = seatOf(values.get(STANDS_BY))?.name ?? ''
  if (value === SERVER || value === ALL || value === NOBODY) return { on: value, name: '', plays: false, standsBy }
  const seat = seatOf(value)
  return seat ? { on: 'person', name: seat.name, plays: seat.place < SLOTS, standsBy } : { on: 'server', name: '', plays: false, standsBy }
}
