// The machines that play matches for a room with Anti-maphack (rust/host), as the relay sees them: what a match is before its first frame, and what the two sides say about it. docs/hosted.md says how such a match works.
//
// The relay knows nothing of the game. It hands on what the room has agreed on as the line of settings that stands in the head of a recording too, and gives each who sits there a ticket.

import { blob, exactly, flag, list, message, record, text, uint, upTo, type ValueOf, word } from './bytes.ts'
import { type Deal, dealt, numberIn as number } from './dealt.ts'
import { type Army, army, MOST, type Room, type Seat, SLOTS, waiting } from './protocol.ts'
import { COMPUTERS, ending, recording } from './record.ts'
import { LARGEST_PIECE, names } from './streaming.ts'

/** The place of somebody who only watches. */
export const WATCHES = 255

/** With a balance set, which stands in them as a whole: MOST.list of src/engine/changes.ts */
export const MOST_SETTINGS = 0x50000
/** `away`: so many seconds he has been gone already, in a match that goes over to a machine while it runs. */
const seat = record({ ticket: exactly(16), slot: upTo(255), name: text(60), away: uint })
export type Ticketed = ValueOf<typeof seat>
/** rust/host/src/setup.rs has the same. */
export const setup = record({
  /** Two machines that stand by for each other, and a relay that has started again, know a match by it. */
  name: text(40),
  /** The matches of a room are counted from 1. */
  number: uint,
  settings: text(MOST_SETTINGS), steps: uint,
  /** How long somebody may be gone, and what becomes of his army then, as the host has said it. `strength`: of the computer that plays for him, 0 to 2 */
  wait: waiting, strength: uint,
  /** Seconds that those who only watch are behind the match, and that it waits at its beginning for those who are not there yet */
  watchDelay: uint, gathering: uint,
  seats: list(seat, SLOTS + 200),
  /** The ticket of the host of the room: with more than eight players he alone can have a pause. */
  host: exactly(16),
  /** A map of the host's own, as his page has packed it for the others. Empty when it is one of the game's or of ours. */
  map: blob(MOST.file),
})
export type Match = ValueOf<typeof setup>
/** Bytes of a match that go at once. */
export const PIECE = 1 << 16

/** So many bytes of frames at once */
export const MOST_FRAMES = 1 << 22

/** From the relay to a machine. The first thing is the key that both have. */
export const toMachine = message({
  /** Nothing else is played there. */
  begin: { setup, absent: list(upTo(SLOTS - 1), SLOTS) },
  /** Somebody more who watches. */
  seat: { match: text(40), ticket: exactly(16), name: text(60) },
  /** The room is no more, or its host ends the match. */
  end: { match: text(40) },
  /** Somebody has been sent away, or has left the room after he had only watched: his ticket is good for nothing any more. */
  unseat: { match: text(40), ticket: exactly(16) },
  /** The host ends the match: all see the score, as when somebody has won. */
  over: { match: text(40) },
  /** It goes on from the last state that is kept of this second of it, or of an earlier one. */
  back: { match: text(40), seconds: uint },
  /** Somebody else is the host of the room now. */
  host: { match: text(40), ticket: exactly(16) },
  /** He is called so from now on, for everybody and in the score too. */
  name: { match: text(40), ticket: exactly(16), name: text(60) },
  /** Somebody who has come late takes the army of the computer in this slot. */
  sit: { match: text(40), ticket: exactly(16), name: text(60), slot: upTo(SLOTS - 1) },
  /** Who had the ticket `was` has this one from now on, since he comes from another computer. With the old one nobody gets in any more. */
  again: { match: text(40), was: exactly(16), ticket: exactly(16) },
  /** The host wants to go on another day: the machine gives what it takes, in pieces ('saved'). */
  save: { match: text(40) },
  /** Before the match of this name begins: a piece of what a machine has given then, from this place on. */
  saved: { match: text(40), at: uint, bytes: blob(PIECE) },
  /** For ten seconds from now on it says each second of the match as rust/warmap writes it, for the window of a stream. `wantsGround`: with the ground before it. */
  stream: { match: text(40), wantsGround: flag },
  /** The pages of a room work this match out, and the machine shall play it along (goesover.ts): from the state of one of them, which has come as `saved` before, or from its first frame. `map`: as in the match that begins. */
  along: { match: text(40), settings: text(MOST_SETTINGS), map: blob(MOST.file) },
  /** What is in the next frames: of each the length of its entries, four bytes, and these (entries.ts). */
  frames: { match: text(40), bytes: blob(MOST_FRAMES) },
  /** It leads the match from behind the last of them. */
  leads: { setup },
  /** Somebody has given this order when his page did not know yet that a machine leads. */
  order: { match: text(40), slot: upTo(SLOTS - 1), bytes: blob(MOST_FRAMES) },
})
/** From a machine to the relay, each second and whenever it changes. */
export const fromMachine = message({
  /** It leads this match, or '': nothing. `back`: the second of the last state from at least a minute ago, to which it can go back, or 0. */
  state: { match: text(40), seconds: uint, here: uint, isOver: flag, back: uint },
  /** Its map is broken, or asks for something that the rules do not have. */
  cannot: { match: text(40) },
  /** What its computers have, now and then: those whom nobody has taken, and who are not beaten. */
  armies: { match: text(40), armies: list(army, SLOTS) },
  /** A piece of the match as it was at this second, from this place on. `size` is that of all of it. */
  saved: { match: text(40), seconds: uint, size: uint, at: uint, bytes: blob(PIECE) },
  /** The ground and who takes part, and then each second. All of it is of this moment, and tells everything: how late somebody may see it the relay knows. */
  ground: { match: text(40), bytes: blob(LARGEST_PIECE) },
  second: { match: text(40), names, bytes: blob(LARGEST_PIECE) },
  /** So many frames it has played along, and the words that it has come to behind some of them, as a page says them. */
  along: { match: text(40), frame: uint, words: list(record({ frame: uint, sum: word }), 1000) },
  /** It is over, and this is what stays of it. `settings`: by which it was played, which are others than those of the room when it was saved on another day. Said more than once. */
  record: { match: text(40), settings: text(MOST_SETTINGS), ...ending, recording },
  /** It does not begin here: another one is played. */
  busy: { match: text(40) },
})
export type ToMachine = ValueOf<typeof toMachine>
export type FromMachine = ValueOf<typeof fromMachine>

const LEVELS: ReadonlyMap<string | undefined, string> = new Map(Object.entries(COMPUTERS).map(([letter, level]) => [level, letter]))
/** A list of changes as src/engine/changes.ts writes it, and nothing that could be a slot or another setting */
const SET = /^B\d+\*[\x20-\x39\x3c-\x7e]*$/
/** Nothing that would end a slot or the line. */
const plain = (value: string): string => value.replace(/[:;\x00-\x1f]/g, '')

function slotOf({ kind, place, values }: Seat, deal: Deal | null): string {
  const { color, start, team } = deal?.(place) ?? { color: number(values.get('color'), -1), start: number(values.get('start'), -1), team: number(values.get('team'), -1) }
  const choices = `${color},${number(values.get('side'), -1)},${start},${team}`
  if (kind === 'player') return `HP${place + 1},0,0,TT,${choices},1:`
  return kind === 'computer' ? `C${LEVELS.get(values.get('level')) ?? 'E'},${choices}:` : 'X:'
}
/** A map that only the host has lies with the page under this name: src/engine/gamestate.ts. */
export const isOwnMap = (path: string): boolean => /^userdata[\\/]/i.test(path)
/** What a room has agreed on, as GameInfoToAsciiString (src/engine/gameinfo.ts) writes it. Names of people stand beside it, in the seats. `set`: the list of its balance set (docs/balance.md), as the host has sent it. */
export function settingsOf({ seats, values }: Pick<Room, 'seats' | 'values'>, seed: number, set = ''): string {
  const map = plain(values.get('map') ?? '').replaceAll('\\', '/').replace(/\/[^/]*\.map$/i, '')
  // For its recording: which file of the map it was (fileOfGame in src/engine/maputil.ts).
  const sum = Number.parseInt(values.get('mapCRC') ?? '', 10) >>> 0
  const sitting = seats.filter(({ place }) => place < SLOTS), deal = dealt(sitting.length, values)
  const slots = sitting.map(seat => slotOf(seat, deal))
  while (slots.length < 8) slots.push('X:')
  const more = [['R', values.get('rules') ?? '0'], ['P', values.get('pro') ?? ''], ['Z', values.get('reach') ?? '']].filter(([, value]) => value !== '' && value !== '0').map(([name, value]) => `${name}${plain(value!)}:`)
  return `US=1;M=07${map};MC=${sum.toString(16).toUpperCase()};MS=0;SD=${seed};C=100;SR=${number(values.get('limit'), 0)};SC=${number(values.get('cash'), 0)};O=N;S=${slots.join('')}${more.join('')}${SET.test(set) ? `${set}:` : ''};`
}

/** What a machine has to be there for. */
export interface Purpose {
  /** The match is one beside a large one: only a machine that is there for such ones plays it. */
  isBeside: boolean
  /** More than eight can play. Some machines are kept for these. */
  isMany: boolean
  /** The relay lends this room one of its own, and not only that of somebody who sits there. */
  isLent: boolean
}
/** Where a match would be played for all: on a server, here on the computer of the relay, or by the page of the person of this room with this token. `standsBy`: the page of this one would play it along, and has all of it too. */
export type Free = 'server' | 'here' | { token: string; standsBy?: string | null }
/** Whoever can play matches for the rooms of this relay. */
export interface Machines {
  /** Is it there, then a room has a machine only when its host has said this word, which whoever runs the relay has given him: a relay for everybody lends none to strangers. */
  readonly takesPass?: ((word: string) => boolean) | undefined
  /** For the next match of this room. Null: no machine is free. */
  freeFor(room: string, purpose: Purpose): Free | null
  /** A match of this name begins. False: no machine is free. `saved`: it goes on with what a machine has given of it, and the people of these slots have not come. */
  begin(match: Match, purpose: Purpose, saved?: { bytes: Uint8Array; absent: number[] }): boolean
  /** It plays a match along that the pages of its room work out, to lead it soon. `state`: as a page has given it, or null from the first frame on. False: no machine is free. */
  along(match: string, purpose: Purpose, settings: string, map: Uint8Array, state: Uint8Array | null): boolean
  frames(match: string, bytes: Uint8Array): void
  /** What it has come to since the last call. Null: it cannot play it along, or is gone. */
  cameOf(match: string): { frame: number; words: readonly { frame: number; sum: number }[] } | null
  /** So many people have opened a line to a match that is played along: it keeps what they say until it leads. */
  comeTo(match: string): number
  /** It leads what it has played along, from behind the last frame that it was given. */
  leads(match: Match): void
  order(match: string, slot: number, bytes: Uint8Array): void
  /** The match as it is, for another day: it comes into `savedOf`. */
  save(match: string): void
  /** Null: it has not come yet. Asked for once it is gone. */
  savedOf(match: string): { seconds: number; bytes: Uint8Array } | null
  /** Whether one of those is free. */
  readonly canPlayBeside: boolean
  /** Somebody more who watches, or takes the army of the computer in this slot. */
  seat(match: string, ticket: Uint8Array, name: string, slot?: number): void
  unseat(match: string, ticket: Uint8Array): void
  end(match: string): void
  over(match: string): void
  back(match: string, seconds: number): void
  host(match: string, ticket: Uint8Array): void
  name(match: string, ticket: Uint8Array, name: string): void
  /** Who had the ticket `was` has another one. Said twice it changes nothing more. */
  again(match: string, was: Uint8Array, ticket: Uint8Array): void
  /** What stays of a match that is over. Null: it has not come yet. Asked for once it is gone. `isOfPage`: the computer of a player has played it for all, and could say what he likes. */
  recordOf(match: string): (Extract<FromMachine, { kind: 'record' }> & { isOfPage: boolean }) | null
  /** Null: no machine has said anything of it for a while, or ever. `isRefused`: it does not begin, and with `isFull` only since others were quicker and every place is taken. */
  stateOf(match: string): { seconds: number; isOver: boolean; back: number; isRefused?: boolean; isFull?: boolean } | null
  /** The armies of its computers, as it has said them last. */
  armiesOf(match: string): readonly Army[]
  /** On whose computer it runs now, when that is a player's or this one: another one goes on with it when he is gone. Null: on a server, or on none at this moment. */
  runsOn(match: string): Free | null
  /** Bytes that the relay keeps of a match which the page of a player works out. */
  sizeOf(match: string): number
  /** Whether a room can have Anti-maphack now. */
  readonly areThere: boolean
}
